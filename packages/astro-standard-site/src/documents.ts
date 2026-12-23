// A post's record on the account: `site.standard.document`, which says what the post is and where it
// is published. It points to the post and never holds its text, so the site stays the one place a
// post is published.

import { jsonToLex } from "@atproto/lex"
import * as DocumentLexicon from "./lexicons/site/standard/document.defs.ts"
import { listRecords, parseAtUri, type ResolveOptions, type StoredRecord, type StrongRef } from "./pds.ts"

export const DOCUMENT = "site.standard.document"
export const PUBLICATION = "site.standard.publication"

/** A post to announce. */
export interface Post {
  /** Where the post is, from the publication's address: `/notes/dashes`. */
  path: string
  title: string
  description?: string | undefined
  publishedAt: Date
  updatedAt?: Date | undefined
  tags?: string[]
  /** A Bluesky post about it, whose replies are its comments. With none given, a record's own is kept. */
  bskyPostRef?: StrongRef | undefined
}

/** A document record as its PDS gives it. */
export interface DocumentRecord extends StoredRecord {
  path: string | undefined
}

/** The fields a post decides. Any other a record has is left as it is, but for the post's text. */
const DECIDED = ["$type", "site", "path", "title", "description", "publishedAt", "updatedAt", "tags"] as const
/** What a record never holds: the post itself. */
const TEXT = ["content", "textContent"] as const

/** A post's record, in place of `existing` when it has one. An invalid one throws, saying what is wrong with it. */
export function documentRecord(post: Post, publication: string, existing: Record<string, unknown> = {}): Record<string, unknown> {
  if (!post.path.startsWith("/")) throw new Error(`${post.path} must start with a slash`)
  const kept = Object.fromEntries(
    Object.entries(existing).filter(([field]) => !(DECIDED as readonly string[]).includes(field) && !(TEXT as readonly string[]).includes(field)),
  )
  const record: Record<string, unknown> = {
    ...kept,
    $type: DOCUMENT,
    site: publication,
    path: post.path,
    title: post.title,
    ...(post.description !== undefined && { description: post.description }),
    publishedAt: post.publishedAt.toISOString(),
    ...(post.updatedAt && { updatedAt: post.updatedAt.toISOString() }),
    ...(post.tags && post.tags.length > 0 && { tags: post.tags }),
    ...(post.bskyPostRef && { bskyPostRef: { uri: post.bskyPostRef.uri, cid: post.bskyPostRef.cid } }),
  }
  const checked = DocumentLexicon.$safeValidate(jsonToLex(record as Parameters<typeof jsonToLex>[0]))
  if (!checked.success) throw new Error(`${post.path} makes no valid ${DOCUMENT}: ${checked.reason.message}`)
  return record
}

/** The publication's document records, from its account's PDS. Public: it needs no sign-in. */
export async function readDocuments(publication: string, options: ResolveOptions = {}): Promise<DocumentRecord[]> {
  const { did, collection } = parseAtUri(publication)
  if (collection !== PUBLICATION) throw new Error(`${publication} is not a ${PUBLICATION}`)
  return documentsOf(await listRecords(did, DOCUMENT, options), publication)
}

/** Those of an account's document records that are the publication's. */
export const documentsOf = (records: StoredRecord[], publication: string): DocumentRecord[] =>
  records
    .filter(({ value }) => value.site === publication)
    .map((record) => ({ ...record, path: typeof record.value.path === "string" ? record.value.path : undefined }))
