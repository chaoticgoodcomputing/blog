#!/usr/bin/env node
// Benchmarks the Hypothesis client's anchoring and selection, at git refs of the client, on large
// generated pages with and without shadow roots, in headless Chromium.
//
//   node packages/annotator/hypothesis-client/bench/run.mjs [ref ...] [--runs=3]
//
// Each ref (default: annotator, and the client's checked-out HEAD) is checked out in a worktree of
// the client under .scratch/hypothesis-client-bench/, sharing the client's node_modules, and its
// own HTMLIntegration and range-util are bundled with esbuild. What is timed is what the guest
// calls: HTMLIntegration#describe and #anchor, and selectedRange and isSelectionBackwards.
//
// esbuild is the Annotator plugin's, and Playwright the client's own: neither is this project's.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../../..');
const clientDir = path.resolve(here, '../client');
const scratch = path.join(repoRoot, '.scratch/hypothesis-client-bench');

const esbuild = createRequire(path.join(repoRoot, 'packages/annotator/plugin/package.json'))('esbuild');
const { chromium } = createRequire(path.join(clientDir, 'package.json'))('playwright');

const args = process.argv.slice(2);
const runs = Number(args.find(a => a.startsWith('--runs='))?.split('=')[1] ?? 3);
const refs = args.filter(a => !a.startsWith('--'));
if (refs.length === 0) {
  refs.push('annotator', 'HEAD');
}

const git = (...gitArgs) =>
  execFileSync('git', ['-C', clientDir, ...gitArgs], { encoding: 'utf8' }).trim();

/** Bundle the client's HTMLIntegration and range-util at `ref`, returning the bundle's source. */
async function bundle(ref) {
  const sha = git('rev-parse', '--short', `${ref}^{commit}`);
  const worktree = path.join(scratch, 'worktrees', sha);
  if (!fs.existsSync(worktree)) {
    fs.mkdirSync(path.dirname(worktree), { recursive: true });
    git('worktree', 'add', '--detach', worktree, sha);
  }
  const nodeModules = path.join(worktree, 'node_modules');
  if (!fs.existsSync(nodeModules)) {
    fs.symlinkSync(path.join(clientDir, 'node_modules'), nodeModules);
  }
  const result = await esbuild.build({
    stdin: {
      contents: `
        import { FeatureFlags } from './features';
        import { HTMLIntegration } from './integrations/html';
        import { isSelectionBackwards, selectedRange } from './range-util';
        window.bench = { FeatureFlags, HTMLIntegration, isSelectionBackwards, selectedRange };
      `,
      resolveDir: path.join(worktree, 'src/annotator'),
      loader: 'ts',
    },
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'es2021',
    write: false,
    logLevel: 'error',
    jsx: 'automatic',
    jsxImportSource: 'preact',
    loader: { '.svg': 'text' },
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  return { sha, code: result.outputFiles[0].text };
}

/**
 * The page and the measurements, run in the browser. Times are in milliseconds.
 *
 * The page is `paragraphs` paragraphs of generated prose in an <article>, each with an <em> and a
 * <strong>, and `hosts` web components among them, each with `hostParagraphs` paragraphs in an
 * open shadow root.
 */
async function measure({ paragraphs, hosts, hostParagraphs, annotations }) {
  const { FeatureFlags, HTMLIntegration, isSelectionBackwards, selectedRange } = window.bench;

  let seed = 1;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const words = 'the of and to in a is that for it as was with on by be at this from or'.split(' ');
  const sentence = (n, tag) =>
    Array.from({ length: n }, () => words[Math.floor(random() * words.length)]).join(' ') +
    ` ${tag}.`;

  const article = document.createElement('article');
  const hostEvery = hosts ? Math.floor(paragraphs / hosts) : Infinity;
  const shadowParagraphs = [];
  for (let i = 0; i < paragraphs; i++) {
    const p = document.createElement('p');
    p.append(sentence(8, `p${i}a`), ' ');
    const em = document.createElement('em');
    em.textContent = sentence(3, `p${i}b`);
    const strong = document.createElement('strong');
    strong.textContent = sentence(3, `p${i}c`);
    p.append(em, ' ', strong, ' ', sentence(6, `p${i}d`));
    article.append(p);
    if (i % hostEvery === 0 && shadowParagraphs.length < hosts * hostParagraphs) {
      const host = document.createElement('bench-card');
      host.innerHTML = `<p>${sentence(6, `h${i}light`)}</p>`;
      const shadowRoot = host.attachShadow({ mode: 'open' });
      for (let j = 0; j < hostParagraphs; j++) {
        const sp = document.createElement('p');
        sp.textContent = sentence(14, `h${i}s${j}`);
        shadowRoot.append(sp);
        shadowParagraphs.push(sp);
      }
      article.append(host);
    }
  }
  document.body.append(article);

  const elementCount = document.querySelectorAll('*').length;
  const integration = new HTMLIntegration({ features: new FeatureFlags() });
  const root = document.body;
  const time = async fn => {
    const start = performance.now();
    await fn();
    return performance.now() - start;
  };
  const pick = (list, n) =>
    Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]);
  const middleOf = p => {
    const text = p.firstChild;
    const range = new Range();
    range.setStart(text, 4);
    range.setEnd(text, Math.min(text.data.length, 24));
    return range;
  };
  const results = { elements: elementCount };

  // Describing and anchoring text in the light DOM.
  const lightRanges = pick([...article.querySelectorAll(':scope > p')], annotations).map(middleOf);
  let lightSelectors;
  results['describe light (per annotation)'] =
    (await time(() => {
      lightSelectors = lightRanges.map(range => integration.describe(root, range));
    })) / annotations;
  results['anchor light (per annotation)'] =
    (await time(async () => {
      for (const selectors of lightSelectors) {
        await integration.anchor(root, selectors);
      }
    })) / annotations;

  // Anchoring which fails: annotations of text no longer on the page.
  const orphanCount = Math.max(1, Math.floor(annotations / 10));
  results['anchor orphan (per annotation)'] =
    (await time(async () => {
      for (let i = 0; i < orphanCount; i++) {
        await integration
          .anchor(root, [
            { type: 'TextPositionSelector', start: 1e9, end: 1e9 + 10 },
            { type: 'TextQuoteSelector', exact: `missing text number ${i} zq` },
          ])
          .catch(() => {});
      }
    })) / orphanCount;

  // Selections, as the guest reads them on each selection change.
  const selection = document.getSelection();
  const readSelection = () => {
    selectedRange(selection);
    isSelectionBackwards(selection);
  };
  const firstText = article.querySelector('p').firstChild;
  selection.setBaseAndExtent(firstText, 0, firstText, 10);
  const smallReads = 200;
  results['selection small (per read)'] =
    (await time(() => {
      for (let i = 0; i < smallReads; i++) readSelection();
    })) / smallReads;
  selection.selectAllChildren(article);
  const allReads = 20;
  results['selection whole page (per read)'] =
    (await time(() => {
      for (let i = 0; i < allReads; i++) readSelection();
    })) / allReads;
  selection.removeAllRanges();

  // Describing and anchoring text in shadow roots, where the ref supports it.
  if (shadowParagraphs.length) {
    const shadowRanges = pick(shadowParagraphs, Math.min(annotations, shadowParagraphs.length)).map(
      middleOf,
    );
    let shadowSelectors;
    results['describe shadow (per annotation)'] =
      (await time(() => {
        shadowSelectors = shadowRanges.map(range => integration.describe(root, range));
      })) / shadowRanges.length;
    // An annotation counts as anchored only at the text it was made on.
    let anchored = 0;
    results['anchor shadow (per annotation)'] =
      (await time(async () => {
        for (const [i, selectors] of shadowSelectors.entries()) {
          const range = await integration.anchor(root, selectors).catch(() => null);
          const made = shadowRanges[i];
          if (
            range?.startContainer === made.startContainer &&
            range.toString() === made.toString()
          ) {
            anchored++;
          }
        }
      })) / shadowRanges.length;
    results['shadow annotations anchored'] = `${anchored}/${shadowRanges.length}`;
  }

  integration.destroy();
  return results;
}

const scenarios = [
  { name: 'page without shadow roots', paragraphs: 30000, hosts: 0, hostParagraphs: 0, annotations: 200 },
  { name: 'page with shadow roots', paragraphs: 30000, hosts: 300, hostParagraphs: 5, annotations: 200 },
];

const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

const bundles = [];
for (const ref of refs) {
  bundles.push({ ref, ...(await bundle(ref)) });
}

const browser = await chromium.launch();
const report = {};
for (const scenario of scenarios) {
  report[scenario.name] = {};
  for (const { ref, sha, code } of bundles) {
    const samples = [];
    for (let run = 0; run < runs; run++) {
      const page = await browser.newPage();
      await page.setContent('<!doctype html><html><body></body></html>');
      await page.addScriptTag({ content: code });
      samples.push(await page.evaluate(measure, scenario));
      await page.close();
    }
    const summary = {};
    for (const key of Object.keys(samples[0])) {
      const values = samples.map(sample => sample[key]);
      summary[key] = typeof values[0] === 'number' ? median(values) : values[0];
    }
    report[scenario.name][`${ref} (${sha})`] = summary;
  }
}
await browser.close();

fs.mkdirSync(scratch, { recursive: true });
const out = path.join(scratch, `results-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(out, JSON.stringify(report, null, 2));

const format = value =>
  typeof value === 'number' ? (Number.isInteger(value) ? String(value) : value.toFixed(3)) : value;
for (const [scenario, byRef] of Object.entries(report)) {
  const columns = Object.keys(byRef);
  const metrics = [...new Set(columns.flatMap(column => Object.keys(byRef[column])))];
  console.log(`\n### ${scenario} (median of ${runs} runs, ms)\n`);
  console.log(`| metric | ${columns.join(' | ')} |`);
  console.log(`|---|${columns.map(() => '---:').join('|')}|`);
  for (const metric of metrics) {
    console.log(`| ${metric} | ${columns.map(c => format(byRef[c][metric] ?? '—')).join(' | ')} |`);
  }
}
console.log(`\nResults: ${path.relative(repoRoot, out)}`);
