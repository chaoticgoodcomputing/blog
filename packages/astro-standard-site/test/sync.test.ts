import assert from "node:assert/strict"
import { test } from "node:test"
import { basicTheme, documentRecord, listRecords, parseAtUri, planSync, readDocuments, resolvePds, signIn, syncDocuments, syncTheme, type Post } from "../src/index.ts"
import { newTid } from "../src/pds.ts"
import { PDS, PLC, standIn, WEB } from "./stand-in.ts"

const publicationOf = (did: string) => `at://${did}/site.standard.publication/3aaaaaaaaaaaa`
const PUBLICATION = publicationOf(PLC)
const post = (path: string, more: Partial<Post> = {}): Post => ({
  path,
  title: `At ${path}`,
  description: "What it says.",
  publishedAt: new Date("2026-01-10"),
  updatedAt: new Date("2026-01-22"),
  tags: ["ai", "notes"],
  ...more,
})
const REF = { uri: `at://${PLC}/app.bsky.feed.post/3bbbbbbbbbbbb`, cid: "bafyreiccbabhlbdxqbjh3ssonnwuyr4tfzfvkog2o7wl4j5weacwrss4x4" }

/** A stand-in with a record at each path, by the key given, and a session on it. */
async function account(records: Record<string, string>, did = PLC, more: Record<string, unknown> = {}) {
  const pds = standIn(
    did,
    Object.fromEntries(
      Object.entries(records).map(([rkey, path]) => [`site.standard.document/${rkey}`, { ...documentRecord(post(path), publicationOf(did)), ...more }]),
    ),
  )
  const session = await signIn({ did, password: pds.password, fetch: pds.fetch })
  return { pds, session, read: () => readDocuments(publicationOf(did), { fetch: pds.fetch }) }
}

test("an account's PDS is found from its DID, of either kind", async () => {
  assert.equal(await resolvePds(PLC, standIn(PLC)), PDS)
  assert.equal(await resolvePds(WEB, standIn(WEB)), PDS)
  await assert.rejects(resolvePds("did:key:z6Mk", standIn()), /is not a DID an ATProto account can have/)
})

test("every record is read, a page at a time", async () => {
  const { pds } = await account({ a: "/a", b: "/b", c: "/c", d: "/d", e: "/e" })
  assert.equal((await listRecords(PLC, "site.standard.document", pds)).length, 5)
})

test("a first sync gives each post a record, and a second writes nothing, on either kind of account", async () => {
  for (const did of [PLC, WEB]) {
    const { pds, session, read } = await account({}, did)
    const posts = [post("/a"), post("/b", { bskyPostRef: REF })]
    const first = await syncDocuments(session, publicationOf(did), posts, { fetch: pds.fetch })
    assert.equal(first.create.length, 2)
    const records = await read()
    assert.deepEqual(records[1]!.value, {
      $type: "site.standard.document",
      site: publicationOf(did),
      path: "/b",
      title: "At /b",
      description: "What it says.",
      publishedAt: "2026-01-10T00:00:00.000Z",
      updatedAt: "2026-01-22T00:00:00.000Z",
      tags: ["ai", "notes"],
      bskyPostRef: REF,
    })
    pds.writes.length = 0
    const second = await syncDocuments(session, publicationOf(did), posts, { fetch: pds.fetch })
    assert.equal(second.unchanged, 2)
    assert.deepEqual(pds.writes, [])
  }
})

const PNG = { bytes: new TextEncoder().encode("hello world"), mimeType: "image/png" }
const THEME = basicTheme({ background: "#faf8f8", foreground: "#2b2b2b", accent: "#0070CC" })
const BUILT: Partial<Post> = {
  coverImage: PNG,
  content: { $type: "at.markpub.markdown", text: { $type: "at.markpub.text", markdown: "*All* of it." } },
  textContent: "All of it.",
  links: { $type: "example.links", refs: [{ rel: "related", uri: "https://a.example/" }] },
  basicTheme: THEME,
}

test("what only a built site knows is written when given, and kept when not", async () => {
  const { pds, session, read } = await account({ a: "/a" })
  const sync = (more: Partial<Post>) => syncDocuments(session, PUBLICATION, [post("/a", more)], { fetch: pds.fetch })
  await sync(BUILT)
  assert.deepEqual(pds.writes, ["upload 11", "put a"])
  const { value } = (await read())[0]!
  assert.deepEqual(value.coverImage, { $type: "blob", ref: { $link: "bafkreifzjut3te2nhyekklss27nh3k72ysco7y32koao5eei66wof36n5e" }, mimeType: "image/png", size: 11 })
  assert.deepEqual([value.content, value.textContent, value.links, value.basicTheme], [BUILT.content, BUILT.textContent, BUILT.links, THEME])
  assert.equal((await sync({})).unchanged, 1)
  assert.equal((await sync(BUILT)).unchanged, 1)
  await sync({ ...BUILT, textContent: "More." })
  assert.deepEqual(pds.writes, ["upload 11", "put a", "put a"])
})

test("links that are a bare list are refused, as the lexicon does", () => {
  assert.throws(() => documentRecord(post("/a", { links: [{ rel: "related", uri: "https://a.example/" }] as never }), PUBLICATION), /no valid/)
})

test("text on an accent is whichever colour reads better, and the publication's theme alone is changed", async () => {
  assert.deepEqual(THEME.accentForeground, THEME.background)
  assert.equal(basicTheme({ background: "#ffffff", foreground: "#000000", accent: "#FFFF00" }).accentForeground.r, 0)
  const own = { $type: "site.standard.publication", url: "https://writer.example", name: "Writer", preferences: { showInDiscover: true } }
  const pds = standIn(PLC, { "site.standard.publication/3aaaaaaaaaaaa": own })
  const session = await signIn({ did: PLC, password: pds.password, fetch: pds.fetch })
  assert.equal(await syncTheme(session, PUBLICATION, THEME, { fetch: pds.fetch }), true)
  assert.deepEqual(pds.store.get(PUBLICATION)!.value, { ...own, basicTheme: THEME })
  assert.equal(await syncTheme(session, PUBLICATION, THEME, { fetch: pds.fetch }), false)
})

test("a changed post changes its record in place, and what the sync doesn't decide is kept", async () => {
  const { pds, session, read } = await account({ a: "/a" }, PLC, { bskyPostRef: REF, contributors: [{ did: PLC }] })
  const plan = await syncDocuments(session, PUBLICATION, [post("/a", { title: "New", tags: [] })], { fetch: pds.fetch })
  assert.deepEqual(plan.update.map(({ fields }) => fields.sort()), [["tags", "title"]])
  const [record] = await read()
  assert.equal(parseAtUri(record!.uri).rkey, "a")
  assert.deepEqual([record!.value.title, record!.value.bskyPostRef, record!.value.contributors], ["New", REF, [{ did: PLC }]])
})

test("a post that moved keeps its record", async () => {
  const { pds, session, read } = await account({ a: "/old" })
  await syncDocuments(session, PUBLICATION, [post("/new")], { fetch: pds.fetch, resolve: (path) => (path === "/old" ? "/new" : path) })
  assert.deepEqual(pds.writes, ["put a"])
  assert.equal((await read())[0]!.path, "/new")
})

test("a post that is gone loses its record, unless its path is to be kept", async () => {
  const { pds, session, read } = await account({ a: "/a", b: "/private", c: "/undescribed" })
  const plan = await syncDocuments(session, PUBLICATION, [post("/a")], { fetch: pds.fetch, keep: ["/undescribed"] })
  assert.deepEqual(pds.writes, ["delete b"])
  assert.deepEqual(plan.kept, ["/undescribed"])
  assert.equal((await read()).length, 2)
})

test("a second record of one post is deleted", async () => {
  const { pds, session } = await account({ a: "/a", b: "/a" })
  await syncDocuments(session, PUBLICATION, [post("/a")], { fetch: pds.fetch })
  assert.deepEqual(pds.writes, ["delete b"])
})

test("nothing is written where there are no posts, or too many to delete or create unasked", async () => {
  const { pds, session } = await account({ a: "/a", b: "/b", c: "/c", d: "/d", e: "/e" })
  const sync = (posts: Post[], options = {}) => syncDocuments(session, PUBLICATION, posts, { fetch: pds.fetch, ...options })
  await assert.rejects(sync([]), /There are no posts/)
  await assert.rejects(sync([post("/a")]), /would delete 4 records/)
  const many = [..."abcdefghijklmnopq"].map((letter) => post(`/${letter}`))
  await assert.rejects(sync(many), /would create 12 records/)
  assert.deepEqual(pds.writes, [])
  await sync(many, { maxCreated: Infinity })
  assert.equal(pds.writes.length, 12)
})

test("another publication's records are never touched", async () => {
  const { pds, session } = await account({ a: "/a" })
  const other = `at://${PLC}/site.standard.publication/3ccccccccccccc`
  const plan = await syncDocuments(session, other, [post("/b")], { fetch: pds.fetch })
  assert.deepEqual([plan.create.length, plan.delete.length], [1, 0])
  await assert.rejects(syncDocuments(session, publicationOf(WEB), [post("/b")], { fetch: pds.fetch }), /is not did:plc/)
})

test("a post the lexicon doesn't allow, or two at one path, is an error before anything is written", () => {
  assert.throws(() => planSync([post("/a", { title: "x".repeat(6000) })], [], PUBLICATION), /\/a makes no valid site\.standard\.document/)
  assert.throws(() => planSync([post("/a"), post("/a")], [], PUBLICATION), /Two posts are at \/a/)
  assert.throws(() => documentRecord(post("a"), PUBLICATION), /must start with a slash/)
})

test("a wrong password is an error", async () => {
  await assert.rejects(signIn({ did: PLC, password: "wrong", fetch: standIn().fetch }), /answered 401/)
})

test("a new key is a TID, later than the one before it", () => {
  const keys = Array.from({ length: 50 }, newTid)
  for (const key of keys) assert.match(key, /^[2-7a-j][2-7a-z]{12}$/)
  assert.deepEqual([...keys].sort(), keys)
})
