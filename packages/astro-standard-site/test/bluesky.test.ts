import assert from "node:assert/strict"
import fs from "node:fs"
import { test } from "node:test"
import { associatedRefs, readRecords, referToPost } from "../src/bluesky.ts"
import { documentRecord, signIn } from "../src/index.ts"
import { PLC, standIn } from "./stand-in.ts"

const PUBLICATION = `at://${PLC}/site.standard.publication/3aaaaaaaaaaaa`
const pds = standIn(PLC, {
  "site.standard.publication/3aaaaaaaaaaaa": { $type: "site.standard.publication", url: "https://writer.example", name: "A" },
  "site.standard.document/a": documentRecord({ path: "/a", title: "A", publishedAt: new Date(0) }, PUBLICATION),
})

test("a link card refers to the post's record, then the publication's, and to nothing where the post has none", async () => {
  const records = await readRecords(PUBLICATION, pds)
  assert.deepEqual(associatedRefs("/a", records), [
    { $type: "com.atproto.repo.strongRef", uri: `at://${PLC}/site.standard.document/a`, cid: "cid2" },
    { $type: "com.atproto.repo.strongRef", uri: PUBLICATION, cid: "cid1" },
  ])
  assert.equal(associatedRefs("/b", records), undefined)
})

test("a post's record is made to refer to the Bluesky post", async () => {
  const session = await signIn({ did: PLC, password: pds.password, fetch: pds.fetch })
  const ref = { uri: `at://${PLC}/app.bsky.feed.post/b`, cid: "bafy" }
  await referToPost(session, "/a", ref, await readRecords(PUBLICATION, pds))
  assert.deepEqual((await readRecords(PUBLICATION, pds)).documents[0]!.value.bskyPostRef, ref)
})

test("the package names no Bluesky host, and nothing but ./bluesky speaks of its records", () => {
  const src = new URL("../src/", import.meta.url)
  for (const file of fs.readdirSync(src).filter((name) => name.endsWith(".ts"))) {
    const text = fs.readFileSync(new URL(file, src), "utf8")
    assert.doesNotMatch(text, /bsky\.(social|app|network)|app\.bsky\./, file)
    if (file !== "bluesky.ts") assert.doesNotMatch(text, /from "\.\/bluesky\.ts"/, file)
  }
})
