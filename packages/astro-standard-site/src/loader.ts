// The posts' records as an Astro content collection, so that each post's page can link to its own.

import fs from "node:fs"
import type { Loader } from "astro/loaders"
import { documentsOf, readDocuments } from "./documents.ts"
import type { StoredRecord } from "./pds.ts"

/** An entry: a post's record, by the post's path. */
export interface DocumentEntry {
  /** The record's address, `at://…`, for `<link rel="site.standard.document">`. */
  uri: string
}

/**
 * Loads the publication's document records, read afresh on each build, each by its `path`. With
 * `file`, they are read from it instead, `listRecords`'s answer as JSON, and the network is not
 * asked. Where they can't be read, the collection is empty, and the site is built without its links.
 */
export function documentsLoader({ publication, file }: { publication: string; file?: string | undefined }): Loader {
  return {
    name: "standard-site-documents",
    async load({ store, logger, parseData }) {
      store.clear()
      try {
        const documents = file
          ? documentsOf((JSON.parse(fs.readFileSync(file, "utf8")) as { records: StoredRecord[] }).records, publication)
          : await readDocuments(publication)
        for (const { path, uri } of documents) {
          if (path === undefined || store.has(path)) continue
          store.set({ id: path, data: await parseData({ id: path, data: { uri } }) })
        }
        logger.info(`${documents.length} document records.`)
      } catch (error) {
        logger.warn(`No page links to its document record: ${(error as Error).message}`)
      }
    },
  }
}
