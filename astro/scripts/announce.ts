// Makes the records of the site's posts on ATProto match its posts: a record for each announced note
// (src/lib/notes.ts, `isAnnounced`), saying what it is and where. The deploy runs it before the build,
// so that a new post's page links to its record from its first deploy, and again with `--built` once
// the site is published, for what only a built page knows: the post's text, links, share card and
// colours (src/lib/document-records.ts), and the publication's own colours
// (.github/workflows/deploy.yaml). Without `--built` it reads the assembled vault and needs no build,
// and a record keeps those as they are.
//
//   pnpm run announce               write what differs, with ATPROTO_POST_KEY, an app password
//   pnpm run announce --dry-run     say what it would write, with no password
//   pnpm run announce --built       also what the pages of the last build, in dist/, say
//   pnpm run announce --backfill    create any number of records at once: the first run
//
// It refuses to create more than ten records without `--backfill`, and to delete more than three
// without `--delete`.

import fs from "node:fs"
import { fileURLToPath } from "node:url"
import { parseAtUri, planSync, readDocuments, refusal, signIn, syncDocuments, syncTheme, themeDiffers, type Post } from "@chaoticgoodcomputing/astro-standard-site"
import { getAddressMap } from "../src/lib/addresses.ts"
import { builtFileOf } from "../src/lib/built-files.ts"
import { fetchAll, postsOfNotes } from "../src/lib/bluesky-posts.ts"
import { pageFields, shareCardOfPage, themeOf } from "../src/lib/document-records.ts"
import { feedCategories } from "../src/lib/feed.ts"
import { getNoteIndex, getNotes, isAnnounced, lacksDescription, newestFirst, type Note } from "../src/lib/notes.ts"
import { bluesky, standardSite } from "../src/site.config.ts"

const SITE = new URL("https://blog.chaoticgood.computer")
const flags = new Set(process.argv.slice(2))
for (const flag of flags) {
  if (!["--dry-run", "--built", "--backfill", "--delete"].includes(flag)) {
    console.error(`${flag} is not --dry-run, --built, --backfill or --delete.`)
    process.exit(1)
  }
}

const { resolve } = getAddressMap()
const notes = getNotes()

// Each post's Bluesky post, for its record to refer to. Without them, a record keeps the one it has.
const blueskyPosts = await fetchAll(bluesky.handle).then(
  (feed) => postsOfNotes(feed, { site: SITE, handle: bluesky.handle, resolve }),
  (error: Error) => {
    console.warn(`No record is given a Bluesky post: ${error.message}`)
    return undefined
  },
)

const { publication } = standardSite
const built = flags.has("--built")
const records = new Map(built ? (await readDocuments(publication)).map(({ path, uri }) => [path, uri]) : [])
const DIST = fileURLToPath(new URL("../dist", import.meta.url))

/** What a note's built page adds to its record. */
function fromPage(note: Note): Partial<Post> {
  const file = `${DIST}/${builtFileOf(note.url)}`
  if (!fs.existsSync(file)) throw new Error(`${note.url} is not in dist/: build the site first`)
  const html = fs.readFileSync(file, "utf8")
  const card = shareCardOfPage(html)
  return {
    ...pageFields(note, html, { index: getNoteIndex(), site: SITE, recordOf: (url) => records.get(url) }),
    ...(card && { coverImage: { bytes: fs.readFileSync(DIST + card), mimeType: "image/png" } }),
  }
}

const posts: Post[] = notes
  .filter(isAnnounced)
  .sort(newestFirst)
  .map((note) => {
    const post = blueskyPosts?.get(note.url)
    return {
      path: note.url,
      title: note.title,
      description: note.description!,
      publishedAt: note.date ?? note.modified,
      updatedAt: note.modified,
      tags: feedCategories(note.tags),
      ...(post?.cid !== undefined && { bskyPostRef: { uri: post.uri, cid: post.cid } }),
      ...(built && fromPage(note)),
    }
  })

const options = {
  resolve,
  // A post that lost its description keeps its record: a slip in its frontmatter takes nothing down.
  keep: notes.filter(lacksDescription).map((note) => note.url),
  ...(flags.has("--backfill") && { maxCreated: Infinity }),
  ...(flags.has("--delete") && { maxDeleted: Infinity }),
}

let plan
let themed = false
if (flags.has("--dry-run")) {
  plan = planSync(posts, await readDocuments(publication), publication, options)
  themed = built && (await themeDiffers(publication, themeOf()))
} else {
  const password = process.env.ATPROTO_POST_KEY
  if (!password) {
    console.error("ATPROTO_POST_KEY, the account's app password, is not set. With --dry-run, none is needed.")
    process.exit(1)
  }
  const session = await signIn({ did: parseAtUri(publication).did, password })
  plan = await syncDocuments(session, publication, posts, options)
  themed = built && (await syncTheme(session, publication, themeOf()))
}

const day = (value: unknown) => String(value).slice(0, 10)
for (const { path, record } of plan.create) {
  console.log(`+ ${path}\n    ${record.title}\n    ${record.description}\n    ${day(record.publishedAt)}, updated ${day(record.updatedAt)}; ${((record.tags as string[]) ?? []).join(", ") || "no tags"}${record.bskyPostRef ? "; on Bluesky" : ""}`)
}
for (const { path, fields } of plan.update) console.log(`~ ${path}: ${fields.join(", ")}`)
for (const { path } of plan.delete) console.log(`- ${path}`)
if (themed) console.log("~ the publication: basicTheme")
for (const path of plan.kept) console.warn(`! ${path} has no description now: its record is left as it was`)
const count = `${plan.create.length} created, ${plan.update.length} updated, ${plan.delete.length} deleted, ${plan.unchanged} unchanged`
if (flags.has("--dry-run")) {
  console.log(`\nA dry run, nothing written: ${count}.`)
  const refused = refusal(plan, posts, options)
  if (refused) console.log(`It would be refused as it is. ${refused}`)
} else console.log(`\n${count}.`)
