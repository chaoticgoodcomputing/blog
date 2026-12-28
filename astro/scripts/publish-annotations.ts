// Makes the site's annotations on Margin (https://margin.at) match its public annotation notes: an
// `at.margin.note` record on the site's ATProto account for each annotation (src/lib/margin.ts),
// which Margin indexes. The deploy runs it once the site is published (.github/workflows/deploy.yaml).
// It reads the assembled vault, and needs no build.
//
//   pnpm run publish-annotations               write what differs, with ATPROTO_POST_KEY, an app password
//   pnpm run publish-annotations --dry-run     say what it would write, with no password
//   pnpm run publish-annotations --backfill    create any number of records at once: the first run
//
// It refuses to create more than a hundred records without `--backfill`, and to delete more than ten
// without `--delete`. A record it didn't make is never touched.

import { fits, planNotes, readNotes, refusal, syncNotes, type Generator } from "@chaoticgoodcomputing/atproto-annotations"
import { parseAtUri, signIn } from "@chaoticgoodcomputing/astro-standard-site"
import { marginNotes } from "../src/lib/margin.ts"
import { getNoteIndex } from "../src/lib/notes.ts"
import { getVault } from "../src/lib/vault.ts"
import { margin, site, standardSite } from "../src/site.config.ts"

const SITE = new URL("https://blog.chaoticgood.computer")
const flags = new Set(process.argv.slice(2))
for (const flag of flags) {
  if (!["--dry-run", "--backfill", "--delete"].includes(flag)) {
    console.error(`${flag} is not --dry-run, --backfill or --delete.`)
    process.exit(1)
  }
}

const generator: Generator = { id: margin.generatorId, name: site.title, homepage: SITE.origin }
const { notes, skipped, untitled } = marginNotes({ index: getNoteIndex(), vault: getVault(), site: SITE, titles: margin.documentTitles })
const limits = {
  ...(flags.has("--backfill") && { maxCreated: Infinity }),
  ...(flags.has("--delete") && { maxDeleted: Infinity }),
}

const { did } = parseAtUri(standardSite.publication)
let plan
if (flags.has("--dry-run")) plan = planNotes(notes, await readNotes(did, generator), generator)
else {
  const password = process.env.ATPROTO_POST_KEY
  if (!password) {
    console.error("ATPROTO_POST_KEY, the account's app password, is not set. With --dry-run, none is needed.")
    process.exit(1)
  }
  plan = await syncNotes(await signIn({ did, password }), notes, generator, limits)
}

/** How many there are of each. */
const tally = (names: string[]) => [...Map.groupBy(names, (name) => name)].map(([name, { length }]) => `${String(length).padStart(5)}  ${name}`)

const pageOf = (link: string) => link.replace(/#.*$/, "")
for (const line of tally(plan.create.map(({ item }) => pageOf(item.link)))) console.log(`+ ${line}`)
for (const { item, fields } of plan.update) console.log(`~ ${item.link}: ${fields.join(", ")}`)
for (const { rkey, value } of plan.delete) console.log(`- ${rkey}, on ${(value.target as { source?: string } | undefined)?.source}`)
for (const line of tally(skipped.map(({ link, why }) => `${pageOf(link)}: ${why}`))) console.warn(`! ${line}`)
for (const note of notes) if (!fits(note)) console.warn(`! ${note.link} is too long, and is cut short`)
for (const address of untitled) console.warn(`! ${address} has no title in the site's configuration (margin.documentTitles)`)

const count = `${plan.create.length} created, ${plan.update.length} updated, ${plan.delete.length} deleted, ${plan.unchanged} unchanged`
if (flags.has("--dry-run")) {
  console.log(`\nA dry run, nothing written: ${count}.`)
  const refused = refusal(plan, limits)
  if (refused) console.log(`It would be refused as it is. ${refused}`)
} else console.log(`\n${count}.`)
