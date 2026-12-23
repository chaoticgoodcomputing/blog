// Makes the records of the site's posts on ATProto match its posts: a record for each announced note
// (src/lib/notes.ts, `isAnnounced`), saying what it is and where, and never holding its text. The
// deploy runs it before the build, so that a new post's page links to its record from its first
// deploy (.github/workflows/deploy.yaml). It reads the assembled vault, and needs no build.
//
//   pnpm run announce               write what differs, with ATPROTO_POST_KEY, an app password
//   pnpm run announce --dry-run     say what it would write, with no password
//   pnpm run announce --backfill    create any number of records at once: the first run
//
// It refuses to create more than ten records without `--backfill`, and to delete more than three
// without `--delete`.

import { parseAtUri, planSync, readDocuments, refusal, signIn, syncDocuments, type Post } from "@chaoticgoodcomputing/astro-standard-site"
import { getAddressMap } from "../src/lib/addresses.ts"
import { fetchAll, postsOfNotes } from "../src/lib/bluesky-posts.ts"
import { feedCategories } from "../src/lib/feed.ts"
import { getNotes, isAnnounced, lacksDescription, newestFirst } from "../src/lib/notes.ts"
import { bluesky, standardSite } from "../src/site.config.ts"

const SITE = new URL("https://blog.chaoticgood.computer")
const flags = new Set(process.argv.slice(2))
for (const flag of flags) {
  if (!["--dry-run", "--backfill", "--delete"].includes(flag)) {
    console.error(`${flag} is not --dry-run, --backfill or --delete.`)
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

const posts: Post[] = notes
  .filter(isAnnounced)
  .sort(newestFirst)
  .map((note) => {
    const post = blueskyPosts?.get(note.url)
    return {
      path: note.url,
      title: note.title,
      description: note.writtenDescription!.trim().replace(/\s*\n\s*/g, " "),
      publishedAt: note.date ?? note.modified,
      updatedAt: note.modified,
      tags: feedCategories(note.tags),
      ...(post?.cid !== undefined && { bskyPostRef: { uri: post.uri, cid: post.cid } }),
    }
  })

const options = {
  resolve,
  // A post that lost its description keeps its record: a slip in its frontmatter takes nothing down.
  keep: notes.filter(lacksDescription).map((note) => note.url),
  ...(flags.has("--backfill") && { maxCreated: Infinity }),
  ...(flags.has("--delete") && { maxDeleted: Infinity }),
}

const { publication } = standardSite
let plan
if (flags.has("--dry-run")) {
  plan = planSync(posts, await readDocuments(publication), publication, options)
} else {
  const password = process.env.ATPROTO_POST_KEY
  if (!password) {
    console.error("ATPROTO_POST_KEY, the account's app password, is not set. With --dry-run, none is needed.")
    process.exit(1)
  }
  plan = await syncDocuments(await signIn({ did: parseAtUri(publication).did, password }), publication, posts, options)
}

const day = (value: unknown) => String(value).slice(0, 10)
for (const { path, record } of plan.create) {
  console.log(`+ ${path}\n    ${record.title}\n    ${record.description}\n    ${day(record.publishedAt)}, updated ${day(record.updatedAt)}; ${((record.tags as string[]) ?? []).join(", ") || "no tags"}${record.bskyPostRef ? "; on Bluesky" : ""}`)
}
for (const { path, fields } of plan.update) console.log(`~ ${path}: ${fields.join(", ")}`)
for (const { path } of plan.delete) console.log(`- ${path}`)
for (const path of plan.kept) console.warn(`! ${path} has no description now: its record is left as it was`)
const count = `${plan.create.length} created, ${plan.update.length} updated, ${plan.delete.length} deleted, ${plan.unchanged} unchanged`
if (flags.has("--dry-run")) {
  console.log(`\nA dry run, nothing written: ${count}.`)
  const refused = refusal(plan, posts, options)
  if (refused) console.log(`It would be refused as it is. ${refused}`)
} else console.log(`\n${count}.`)
