// The publication's own record, which its owner makes. All that is written here is its theme.

import { isDeepStrictEqual } from "node:util"
import { jsonToLex } from "@atproto/lex"
import { PUBLICATION } from "./documents.ts"
import * as PublicationLexicon from "./lexicons/site/standard/publication.defs.ts"
import { listRecords, parseAtUri, type ResolveOptions, type Session, type StoredRecord } from "./pds.ts"
import type { BasicTheme } from "./theme.ts"

async function readPublication(publication: string, options: ResolveOptions): Promise<StoredRecord> {
  const { did } = parseAtUri(publication)
  const record = (await listRecords(did, PUBLICATION, options)).find(({ uri }) => uri === publication)
  if (!record) throw new Error(`${publication} is not on its account`)
  return record
}

/** Whether the publication's theme is another than `theme`. Public: it needs no sign-in. */
export const themeDiffers = async (publication: string, theme: BasicTheme, options: ResolveOptions = {}): Promise<boolean> =>
  !isDeepStrictEqual((await readPublication(publication, options)).value.basicTheme, theme)

/** Gives the publication `theme`, and leaves the rest of its record as it is. Returns whether it wrote. */
export async function syncTheme(session: Session, publication: string, theme: BasicTheme, options: ResolveOptions = {}): Promise<boolean> {
  const { value, cid } = await readPublication(publication, options)
  if (isDeepStrictEqual(value.basicTheme, theme)) return false
  const record = { ...value, basicTheme: theme }
  const checked = PublicationLexicon.$safeValidate(jsonToLex(record as unknown as Parameters<typeof jsonToLex>[0]))
  if (!checked.success) throw new Error(`The theme makes no valid ${PUBLICATION}: ${checked.reason.message}`)
  await session.replace(PUBLICATION, parseAtUri(publication).rkey, record, cid)
  return true
}
