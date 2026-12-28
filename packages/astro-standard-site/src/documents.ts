// A post's record on the account: `site.standard.document`, which says what the post is and where it
// is published. It can hold the post's text as well, for a reader that shows or searches it, where the
// site gives one.

import { jsonToLex } from "@atproto/lex"
import * as DocumentLexicon from "./lexicons/site/standard/document.defs.ts"
import { blobRef, type BlobFile } from "./blobs.ts"
import { listRecords, parseAtUri, type ResolveOptions, type StoredRecord, type StrongRef } from "./pds.ts"
import type { BasicTheme } from "./theme.ts"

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
  // What a site may know only once it is built. With none given, a record's own is kept.
  /** Its cover image, of less than a megabyte. */
  coverImage?: BlobFile | undefined
  /** Its text, as an object of whatever lexicon it is written in, which `$type` names. */
  content?: Typed | undefined
  /** Its text as plain text, for search. */
  textContent?: string | undefined
  /** What it links to. standard.site leaves the object's lexicon open, as it does `content`'s. */
  links?: Typed | undefined
  /** The colours to draw it in. standard.site has a theme on publications alone: a reader may not look here. */
  basicTheme?: BasicTheme | undefined
}

/** An object of the lexicon its `$type` names. */
export type Typed = { $type: string } & Record<string, unknown>

/** The most a cover image may weigh, by the lexicon. */
const COVER_BYTES = 1_000_000

/** A document record as its PDS gives it. */
export interface DocumentRecord extends StoredRecord {
  path: string | undefined
}

/** The fields a post always decides. Any other a record has is left as it is, unless the post gives one. */
const DECIDED = ["$type", "site", "path", "title", "description", "publishedAt", "updatedAt", "tags"] as const

/** A post's record, in place of `existing` when it has one. An invalid one throws, saying what is wrong with it. */
export function documentRecord(post: Post, publication: string, existing: Record<string, unknown> = {}): Record<string, unknown> {
  if (!post.path.startsWith("/")) throw new Error(`${post.path} must start with a slash`)
  const kept = Object.fromEntries(
    Object.entries(existing).filter(([field]) => !(DECIDED as readonly string[]).includes(field)),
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
    ...(post.coverImage && { coverImage: blobRef(post.coverImage) }),
    ...(post.content && { content: post.content }),
    ...(post.textContent !== undefined && { textContent: post.textContent }),
    ...(post.links && { links: post.links }),
    ...(post.basicTheme && { basicTheme: post.basicTheme }),
  }
  if (post.coverImage && post.coverImage.bytes.length > COVER_BYTES) throw new Error(`${post.path} has a cover image of more than a megabyte`)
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
