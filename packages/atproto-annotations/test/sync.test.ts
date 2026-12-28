import assert from "node:assert/strict"
import { test } from "node:test"
import { signIn } from "@chaoticgoodcomputing/astro-standard-site"
import { PLC, standIn } from "../../astro-standard-site/test/stand-in.ts"
import { fits, keyOf, noteRecord, readNotes, syncNotes, type MarginNote } from "../src/index.ts"

const GENERATOR = { id: "https://writer.example/#annotations", name: "Writer", homepage: "https://writer.example" }
const note = (n: number, more: Partial<MarginNote> = {}): MarginNote => ({
  id: `urn:uuid:00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  text: `Comment ${n}.`,
  link: `https://writer.example/notes/a#^${n}`,
  source: "https://example.com/paper.pdf",
  title: "A Paper",
  quote: { exact: "a passage", prefix: "before ", suffix: " after" },
  createdAt: "2026-03-26T16:16:11.698Z",
  ...more,
})
const notes = (count: number) => Array.from({ length: count }, (_, i) => note(i))

async function account(records: Record<string, Record<string, unknown>> = {}) {
  const pds = standIn(PLC, records)
  const session = await signIn({ did: PLC, password: pds.password, fetch: pds.fetch })
  const sync = (list: MarginNote[], limits = {}) => syncNotes(session, list, GENERATOR, { fetch: pds.fetch, ...limits })
  return { pds, sync, read: () => readNotes(PLC, GENERATOR, { fetch: pds.fetch }) }
}
const value = (more: Partial<MarginNote>) => (noteRecord(note(1, more), GENERATOR).body as { value: string }).value

test("a record is what Margin takes: the text, then the link, on the quoted passage", () => {
  assert.deepEqual(noteRecord(note(1, { tags: ["legal"], modifiedAt: "2026-04-01T00:00:00.000Z" }), GENERATOR), {
    $type: "at.margin.note",
    motivation: "commenting",
    body: { value: "Comment 1.\n\nhttps://writer.example/notes/a#^1", format: "text/plain" },
    target: {
      source: "https://example.com/paper.pdf",
      title: "A Paper",
      selector: { type: "TextQuoteSelector", exact: "a passage", prefix: "before ", suffix: " after" },
    },
    tags: ["legal"],
    generator: GENERATOR,
    createdAt: "2026-03-26T16:16:11.698Z",
    modifiedAt: "2026-04-01T00:00:00.000Z",
  })
})

test("a note's key is its own, and never changes", () => {
  // The key a published annotation has: another would publish it a second time.
  assert.equal(keyOf({ id: "urn:uuid:9fc7bb68-fe14-4e3b-817e-e422cf8236f8", createdAt: "2026-11-18T16:25:09.854Z" }), "3n2lxuakutmdm")
  assert.equal(new Set(notes(50).map(keyOf)).size, 50)
  assert.throws(() => keyOf({ id: "a", createdAt: "yesterday" }), /no time/)
})

test("text too long, in characters or in bytes, is cut before its link", () => {
  for (const text of ["word ".repeat(1000), "👩‍👩‍👧‍👦".repeat(900)]) {
    assert.equal(fits(note(1, { text })), false)
    assert.match(value({ text }), /…\n\nhttps:\/\/writer\.example\/notes\/a#\^1$/)
  }
  assert.equal(value({ text: "short" }), "short\n\nhttps://writer.example/notes/a#^1")
})

test("a long quote keeps its start, and its context what is nearest it", () => {
  const { selector } = noteRecord(note(1, { quote: { exact: "q".repeat(2000), prefix: `far${"p".repeat(150)}`, suffix: `${"s".repeat(150)}far` } }), GENERATOR)
    .target as { selector: Record<string, string> }
  assert.deepEqual([selector.exact!.length, selector.prefix, selector.suffix], [1500, "p".repeat(150), "s".repeat(150)])
})

test("a first sync creates, a second writes nothing", async () => {
  const { pds, sync } = await account()
  assert.equal((await sync(notes(3))).create.length, 3)
  pds.writes.length = 0
  assert.equal((await sync(notes(3))).unchanged, 3)
  assert.deepEqual(pds.writes, [])
})

test("an edited note changes its record in place, and one that is gone loses it", async () => {
  const { pds, sync, read } = await account()
  await sync(notes(3))
  pds.writes.length = 0
  const plan = await sync([note(0), note(1, { text: "Better." })])
  assert.deepEqual(plan.update.map(({ fields }) => fields), [["body"]])
  assert.deepEqual(pds.writes, [`put ${keyOf(note(1))}`, `delete ${keyOf(note(2))}`])
  assert.equal((await read()).length, 2)
})

test("records made by anything else are never touched", async () => {
  const theirs = { ...noteRecord(note(9), GENERATOR), generator: { id: "https://margin.at", name: "Margin" } }
  const { generator: _none, ...unmarked } = theirs
  const { pds, sync } = await account({ "at.margin.note/theirs": theirs, "at.margin.note/unmarked": unmarked })
  await sync(notes(1))
  assert.deepEqual(pds.writes, [`create ${keyOf(note(0))}`])
})

test("nothing is written where there are no notes, or too many to create or delete unasked", async () => {
  const { pds, sync } = await account()
  await assert.rejects(sync([]), /nothing to publish/)
  await assert.rejects(sync(notes(3), { maxCreated: 2 }), /would create 3 records/)
  assert.deepEqual(pds.writes, [])
  await sync(notes(3))
  pds.writes.length = 0
  await assert.rejects(sync(notes(1), { maxDeleted: 1 }), /would delete 2 records/)
  await assert.rejects(sync([...notes(1), ...notes(1)]), /are one annotation/)
  assert.deepEqual(pds.writes, [])
})
