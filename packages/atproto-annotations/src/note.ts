// An annotation's record on the account: `at.margin.note`, Margin's (https://margin.at) W3C Web
// Annotation. Margin indexes the records of every account, so writing one is publishing it there,
// with no Margin account and none of its API.

import { createHash } from "node:crypto"
import { jsonToLex } from "@atproto/lex"
import * as NoteLexicon from "./lexicons/at/margin/note.defs.ts"

export const MARGIN_NOTE = "at.margin.note"

/** What made a record, and the mark a sync knows its own records by. */
export interface Generator {
  /** An address of its own: records with another, such as those made in Margin, are never touched. */
  id: string
  name: string
  homepage: string
}

/** An annotation to publish. */
export interface MarginNote {
  /** The annotation's own lasting id. With `createdAt`, it decides the record's key. */
  id: string
  /** What it says, as plain text: Margin draws no Markdown. */
  text: string
  /** Where it is published in full. Always the last line of the record's text. */
  link: string
  /** The address of the document it is on, and that document's title, if known. */
  source: string
  title?: string | undefined
  /** The passage it is on; none for the whole document. */
  quote?: { exact: string; prefix?: string | undefined; suffix?: string | undefined } | undefined
  tags?: readonly string[]
  createdAt: string
  modifiedAt?: string | undefined
}

// The lexicon's limits.
const TEXT = { graphemes: 3000, bytes: 10_000 }
const QUOTE = { graphemes: 1500, bytes: 5000 }
const CONTEXT = { graphemes: 150, bytes: 500 }
const TITLE = { graphemes: 500, bytes: 500 }
const TAG = { graphemes: 32, bytes: 64 }
const TAGS = 10

type Limit = typeof TEXT
const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" })
const graphemes = (text: string): string[] => Array.from(segmenter.segment(text), ({ segment }) => segment)

/** As much of `text` as a limit has room for, beside `reserved`: its start, or with `end` its end. */
function within(text: string, limit: Limit, reserved = "", end = false): string {
  let bytes = limit.bytes - Buffer.byteLength(reserved)
  let count = limit.graphemes - graphemes(reserved).length
  const all = graphemes(text)
  if (end) all.reverse()
  const kept: string[] = []
  for (const grapheme of all) {
    bytes -= Buffer.byteLength(grapheme)
    if (bytes < 0 || --count < 0) break
    kept.push(grapheme)
  }
  return (end ? kept.reverse() : kept).join("")
}

const ending = (link: string) => `\n\n${link}`

/** Whether a note's text goes in its record whole. */
export const fits = ({ text, link }: Pick<MarginNote, "text" | "link">): boolean => within(text, TEXT, ending(link)) === text

const TID_DIGITS = "234567abcdefghijklmnopqrstuvwxyz"

/**
 * A note's record key, a TID, always the same for the same note: its creation time in microseconds
 * and a clock's id, where what the time doesn't say is taken from the note's id. So nothing has to
 * remember which record is whose. Changing how it is made would publish every note again.
 */
export function keyOf({ id, createdAt }: Pick<MarginNote, "id" | "createdAt">): string {
  const time = Date.parse(createdAt)
  if (Number.isNaN(time)) throw new Error(`${id} was made at ${JSON.stringify(createdAt)}, which is no time`)
  const hash = createHash("sha256").update(id).digest()
  let bits = ((BigInt(time) * 1000n + BigInt(hash.readUInt16BE(0) % 1000)) << 10n) | BigInt(hash.readUInt16BE(2) % 1024)
  let tid = ""
  for (let digit = 0; digit < 13; digit++, bits >>= 5n) tid = TID_DIGITS[Number(bits & 31n)] + tid
  return tid
}

/** A note's record. Text too long for one is cut short, before the link. An invalid one throws, saying what is wrong with it. */
export function noteRecord(note: MarginNote, generator: Generator): Record<string, unknown> {
  const end = ending(note.link)
  const text = fits(note) ? note.text : `${within(note.text, TEXT, `…${end}`).trimEnd()}…`
  const tags = (note.tags ?? []).map((tag) => within(tag, TAG)).filter(Boolean).slice(0, TAGS)
  const { quote } = note
  const record: Record<string, unknown> = {
    $type: MARGIN_NOTE,
    motivation: "commenting",
    body: { value: text + end, format: "text/plain" },
    target: {
      source: note.source,
      ...(note.title && { title: within(note.title, TITLE) }),
      // One selector is all the lexicon takes, and the quote is the one Margin finds a passage by.
      ...(quote && {
        selector: {
          type: "TextQuoteSelector",
          exact: within(quote.exact, QUOTE),
          ...(quote.prefix && { prefix: within(quote.prefix, CONTEXT, "", true) }),
          ...(quote.suffix && { suffix: within(quote.suffix, CONTEXT) }),
        },
      }),
    },
    ...(tags.length > 0 && { tags }),
    generator: { id: generator.id, name: generator.name, homepage: generator.homepage },
    createdAt: note.createdAt,
    ...(note.modifiedAt && note.modifiedAt !== note.createdAt && { modifiedAt: note.modifiedAt }),
  }
  const checked = NoteLexicon.$safeValidate(jsonToLex(record as Parameters<typeof jsonToLex>[0]))
  if (!checked.success) throw new Error(`${note.link} makes no valid ${MARGIN_NOTE}: ${checked.reason.message}`)
  return record
}
