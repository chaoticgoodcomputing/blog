// Makes the account's document records match the site's posts. The account is the only state: its
// records are read, matched to the posts by path, and what differs is written. Run by a deploy or by
// hand, never by a build.

import { isDeepStrictEqual } from "node:util"
import { blobRef } from "./blobs.ts"
import { documentRecord, DOCUMENT, readDocuments, type DocumentRecord, type Post } from "./documents.ts"
import { newTid, parseAtUri, type ResolveOptions, type Session } from "./pds.ts"

/** How a sync matches records to posts, and what it may do unasked. */
export interface PlanOptions {
  /** Where an address leads now, for a post that moved: its record is given its new path. */
  resolve?: (path: string) => string
  /** Paths whose records are left as they are, though no post is there to announce. */
  keep?: Iterable<string>
  /** The most records to create at once. More is refused: a first sync asks for it by name. */
  maxCreated?: number
  /** The most records to delete at once. More is refused: it is likelier a mistake than a wish. */
  maxDeleted?: number
}

export interface Plan {
  create: { rkey: string; path: string; record: Record<string, unknown> }[]
  update: { rkey: string; path: string; cid: string; record: Record<string, unknown>; fields: string[] }[]
  delete: { rkey: string; path: string | undefined }[]
  unchanged: number
  /** Records left as they are because `keep` names their path. */
  kept: string[]
}

const same = (path: string) => path

/** What a sync would write, for `posts` and the publication's `existing` records. */
export function planSync(posts: Post[], existing: DocumentRecord[], publication: string, options: PlanOptions = {}): Plan {
  const { resolve = same } = options
  const keep = new Set(options.keep)
  const plan: Plan = { create: [], update: [], delete: [], unchanged: 0, kept: [] }

  const wanted = new Map<string, Post>()
  for (const post of posts) {
    if (wanted.has(post.path)) throw new Error(`Two posts are at ${post.path}`)
    wanted.set(post.path, post)
  }

  // A record at a post's own path is the post's before one at a path it had.
  const recordOf = new Map<string, DocumentRecord>()
  const spare: DocumentRecord[] = []
  for (const record of existing) {
    if (record.path !== undefined && wanted.has(record.path) && !recordOf.has(record.path)) recordOf.set(record.path, record)
    else spare.push(record)
  }
  for (const record of spare) {
    const { rkey } = parseAtUri(record.uri)
    const now = record.path === undefined ? undefined : resolve(record.path)
    if (now !== undefined && wanted.has(now) && !recordOf.has(now)) recordOf.set(now, record)
    else if (now !== undefined && keep.has(now)) plan.kept.push(now)
    else plan.delete.push({ rkey, path: record.path })
  }

  for (const [path, post] of wanted) {
    const record = recordOf.get(path)
    const next = documentRecord(post, publication, record?.value)
    if (!record) {
      plan.create.push({ rkey: newTid(), path, record: next })
      continue
    }
    const fields = [...new Set([...Object.keys(record.value), ...Object.keys(next)])].filter(
      (field) => !isDeepStrictEqual(record.value[field], next[field]),
    )
    if (fields.length === 0) plan.unchanged++
    else plan.update.push({ rkey: parseAtUri(record.uri).rkey, path, cid: record.cid, record: next, fields })
  }
  return plan
}

/** Why a plan is not to be carried out unasked, if it isn't. */
export function refusal(plan: Plan, posts: Post[], { maxCreated = 10, maxDeleted = 3 }: PlanOptions = {}): string | undefined {
  if (posts.length === 0) return "There are no posts, which is likelier a mistake than a wish."
  if (plan.delete.length > maxDeleted) return `It would delete ${plan.delete.length} records, more than ${maxDeleted}.`
  if (plan.create.length > maxCreated) return `It would create ${plan.create.length} records, more than ${maxCreated}.`
  return undefined
}

/**
 * Makes the publication's document records match `posts`, and returns what it did. Throws, having
 * written nothing, where the plan is refused.
 */
export async function syncDocuments(
  session: Session,
  publication: string,
  posts: Post[],
  options: PlanOptions & ResolveOptions = {},
): Promise<Plan> {
  if (parseAtUri(publication).did !== session.did) throw new Error(`${publication} is not ${session.did}'s`)
  const plan = planSync(posts, await readDocuments(publication, options), publication, options)
  const refused = refusal(plan, posts, options)
  if (refused) throw new Error(`Nothing was written. ${refused}`)
  // A record is refused if it refers to a file the account wasn't given first.
  const covers = new Map(posts.map(({ path, coverImage }) => [path, coverImage]))
  const upload = async (path: string) => {
    const cover = covers.get(path)
    if (!cover) return
    const [expected, { ref }] = [blobRef(cover), await session.upload(cover)]
    if (ref.$link !== expected.ref.$link) throw new Error(`${path}'s cover image was kept as ${ref.$link}, not ${expected.ref.$link}`)
  }
  for (const { path } of plan.create) await upload(path)
  for (const { path, fields } of plan.update) if (fields.includes("coverImage")) await upload(path)
  for (const { rkey, record } of plan.create) await session.create(DOCUMENT, rkey, record)
  for (const { rkey, record, cid } of plan.update) await session.replace(DOCUMENT, rkey, record, cid)
  for (const { rkey } of plan.delete) await session.delete(DOCUMENT, rkey)
  return plan
}
