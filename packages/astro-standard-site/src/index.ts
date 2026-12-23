// Announces a site's posts as standard.site records on an ATProto account. The parts for Astro are
// `./integration` and `./loader`, and those for Bluesky `./bluesky`: this loads neither.

export { documentRecord, DOCUMENT, PUBLICATION, readDocuments, type DocumentRecord, type Post } from "./documents.ts"
export { listRecords, parseAtUri, resolvePds, signIn, type AtUri, type ResolveOptions, type Session, type StoredRecord, type StrongRef } from "./pds.ts"
export { planSync, refusal, syncDocuments, type Plan, type PlanOptions } from "./sync.ts"
