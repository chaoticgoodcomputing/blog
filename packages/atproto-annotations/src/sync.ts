// Makes the account's records match a list of annotations. The account is the only
// state: its records are read, matched to the list by key, and what differs is written.

import { isDeepStrictEqual } from "node:util"
import { listRecords, parseAtUri, type ResolveOptions, type Session, type StoredRecord } from "@chaoticgoodcomputing/astro-standard-site"
import { keyOf, MARGIN_NOTE, noteRecord, type Generator, type MarginNote } from "./note.ts"

/** What a sync may do unasked. */
export interface SyncLimits {
  /** The most records to create at once. More is refused: a first sync asks for it by name. */
  maxCreated?: number
  /** The most records to delete at once. More is refused: it is likelier a mistake than a wish. */
  maxDeleted?: number
}

export interface Plan {
  create: { rkey: string; item: MarginNote; record: Record<string, unknown> }[]
  update: { rkey: string; item: MarginNote; cid: string; record: Record<string, unknown>; fields: string[] }[]
  delete: { rkey: string; value: Record<string, unknown> }[]
  unchanged: number
}

/** Why a plan is not to be carried out unasked, if it isn't. */
export function refusal(plan: Plan, { maxCreated = 100, maxDeleted = 10 }: SyncLimits = {}): string | undefined {
  if (plan.create.length + plan.update.length + plan.unchanged === 0) return "There is nothing to publish, which is likelier a mistake than a wish."
  if (plan.delete.length > maxDeleted) return `It would delete ${plan.delete.length} records, more than ${maxDeleted}.`
  if (plan.create.length > maxCreated) return `It would create ${plan.create.length} records, more than ${maxCreated}.`
  return undefined
}

/** The account's annotations that `generator` made. Public: it needs no sign-in. */
export async function readNotes(did: string, generator: Generator, options: ResolveOptions = {}): Promise<StoredRecord[]> {
  const records = await listRecords(did, MARGIN_NOTE, options)
  return records.filter(({ value }) => (value.generator as { id?: unknown } | undefined)?.id === generator.id)
}

/** What a sync would write, for `notes` and the generator's `existing` records. */
export function planNotes(notes: readonly MarginNote[], existing: readonly StoredRecord[], generator: Generator): Plan {
  const plan: Plan = { create: [], update: [], delete: [], unchanged: 0 }
  const stored = new Map(existing.map((record) => [parseAtUri(record.uri).rkey, record]))
  const wanted = new Map<string, MarginNote>()
  for (const item of notes) {
    const rkey = keyOf(item)
    const other = wanted.get(rkey)
    if (other) throw new Error(`${other.link} and ${item.link} are one annotation, ${item.id}`)
    wanted.set(rkey, item)

    const record = noteRecord(item, generator)
    const before = stored.get(rkey)
    if (!before) {
      plan.create.push({ rkey, item, record })
      continue
    }
    const fields = [...new Set([...Object.keys(before.value), ...Object.keys(record)])].filter((field) => !isDeepStrictEqual(before.value[field], record[field]))
    if (fields.length === 0) plan.unchanged++
    else plan.update.push({ rkey, item, cid: before.cid, record, fields })
  }
  for (const [rkey, { value }] of stored) if (!wanted.has(rkey)) plan.delete.push({ rkey, value })
  return plan
}

/**
 * Makes the generator's records match `notes`, and returns what it did. Throws, having written
 * nothing, where the plan is refused. One stopped partway is finished by running it again.
 */
export async function syncNotes(
  session: Session,
  notes: readonly MarginNote[],
  generator: Generator,
  options: SyncLimits & ResolveOptions = {},
): Promise<Plan> {
  const plan = planNotes(notes, await readNotes(session.did, generator, options), generator)
  const refused = refusal(plan, options)
  if (refused) throw new Error(`Nothing was written. ${refused}`)
  for (const { rkey, record } of plan.create) await session.create(MARGIN_NOTE, rkey, record)
  for (const { rkey, record, cid } of plan.update) await session.replace(MARGIN_NOTE, rkey, record, cid)
  for (const { rkey } of plan.delete) await session.delete(MARGIN_NOTE, rkey)
  return plan
}
