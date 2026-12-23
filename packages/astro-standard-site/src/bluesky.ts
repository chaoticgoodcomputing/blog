// What a Bluesky post and a post's record say of each other. Apart from the rest, which knows
// nothing of Bluesky: a site that posts nothing there never loads this.

import { DOCUMENT, PUBLICATION, readDocuments, type DocumentRecord } from "./documents.ts"
import { listRecords, parseAtUri, type ResolveOptions, type Session, type StrongRef } from "./pds.ts"

/** The publication, and its posts' records, to refer to from Bluesky posts. */
export interface Records {
  publication: StrongRef
  documents: DocumentRecord[]
}

/** Reads the publication's record and its documents'. */
export async function readRecords(publication: string, options: ResolveOptions = {}): Promise<Records> {
  const { did } = parseAtUri(publication)
  const found = (await listRecords(did, PUBLICATION, options)).find(({ uri }) => uri === publication)
  if (!found) throw new Error(`${did} has no record at ${publication}`)
  return { publication: { uri: found.uri, cid: found.cid }, documents: await readDocuments(publication, options) }
}

/**
 * The `associatedRefs` of a Bluesky post's link card, for the post at `path`: Bluesky then draws the
 * card as an article of the publication. None where the post has no record.
 */
export function associatedRefs(path: string, { publication, documents }: Records): ({ $type: string } & StrongRef)[] | undefined {
  const document = documents.find((each) => each.path === path)
  if (!document) return undefined
  return [document, publication].map(({ uri, cid }) => ({ $type: "com.atproto.repo.strongRef", uri, cid }))
}

/** Has the record of the post at `path` refer to the Bluesky post about it. */
export async function referToPost(session: Session, path: string, post: StrongRef, { documents }: Records): Promise<void> {
  const document = documents.find((each) => each.path === path)
  if (!document) throw new Error(`No record is of ${path}`)
  const record = { ...document.value, bskyPostRef: { uri: post.uri, cid: post.cid } }
  await session.replace(DOCUMENT, parseAtUri(document.uri).rkey, record, document.cid)
}
