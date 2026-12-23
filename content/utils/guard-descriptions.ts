// `nx run vault:guard-descriptions`: fails if a post has no description of its author's own. Read-only.
//
// A post is announced by the feed, by the deploy's Bluesky post and by its record on ATProto, each
// with its description. A note without one is still published, but announced nowhere
// (astro/src/lib/notes.ts, `isAnnounced`), so this says so before it is committed.
//
// Asked of each public note that would be announced: one in an article folder that is not a draft or
// a drawing, nor under a private tag or a fragment tag. Those are the site's to name
// (astro/src/site.config.ts). A blank `description:` is none.
//
// With `--staged`, it checks the notes the next commit adds or changes, as staged (the pre-commit
// hook, .githooks/pre-commit); without it, every note on disk.

import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import matter from "gray-matter"
import { site } from "../../astro/src/site.config.ts"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const PUBLIC = "content/public/"

const isNote = (file: string) => /\.mdx?$/i.test(file)

/** A note's tags: its frontmatter's, a list or one string of them, and those written in its text. */
function tagsOf(data: Record<string, unknown>, body: string): string[] {
  const written = data.tags ?? data.tag
  const listed = Array.isArray(written) ? written : typeof written === "string" ? written.split(/[,\s]+/) : []
  const inline = [...body.matchAll(/(?:^|\s)#([\p{L}\p{N}_/-]+)/gu)].map((match) => match[1]!)
  return [...listed.filter((tag) => tag != null).map(String), ...inline].map((tag) => tag.trim().replace(/^#/, "").toLowerCase())
}

const under = (tags: string[], parents: string[]) =>
  tags.some((tag) => parents.some((parent) => tag === parent || tag.startsWith(`${parent}/`)))

/** Whether a note, at `file` in the vault with `text`, would be announced but for having no description. */
export function lacksDescription(file: string, text: string): boolean {
  if (!isNote(file) || !site.articleFolders.some((folder) => file.startsWith(`${folder}/`))) return false
  const { data, content } = matter(text)
  if (data.draft === true || String(data.draft).toLowerCase() === "true" || "excalidraw-plugin" in data) return false
  const tags = tagsOf(data, content)
  if (under(tags, site.private.tags) || under(tags, site.fragments.tags)) return false
  return typeof data.description !== "string" || data.description.trim() === ""
}

const git = (args: string[]) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 30 })

function staged(): [string, string][] {
  const files = git(["diff", "--cached", "--name-only", "-z", "--diff-filter=ACMR", "--", PUBLIC])
  return files.split("\0").filter(isNote).map((file) => [file, git(["show", `:${file}`])])
}

function onDisk(): [string, string][] {
  const files = fs.readdirSync(path.join(ROOT, PUBLIC), { recursive: true, encoding: "utf8" }).filter(isNote)
  return files.map((file) => [`${PUBLIC}${file.split(path.sep).join("/")}`, fs.readFileSync(path.join(ROOT, PUBLIC, file), "utf8")])
}

function main() {
  const notes = process.argv.includes("--staged") ? staged() : onDisk()
  const missing = notes.filter(([file, text]) => lacksDescription(file.slice(PUBLIC.length), text)).map(([file]) => file)
  if (missing.length === 0) return console.log("✅ Every post has a description.")
  console.error(`❌ ${missing.length} post(s) have no \`description\`, and would not be announced:\n`)
  for (const file of missing) console.error(`  ${file}`)
  console.error("\nWrite one in each note's frontmatter, or mark a note that isn't finished `draft: true`.")
  process.exit(1)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
