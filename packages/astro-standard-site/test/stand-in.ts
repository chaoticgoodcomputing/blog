// A PDS on a made-up host, and the directories that lead to it, as a `fetch`. It answers
// `com.atproto.*` alone, and anything asked of another host is an error.

import { blobRef } from "../src/blobs.ts"
import type { StoredRecord } from "../src/pds.ts"

export const PDS = "https://pds.example"
export const PLC = "did:plc:abcdefghijklmnopqrstuvwx"
export const WEB = "did:web:writer.example"
const PASSWORD = "abcd-efgh-ijkl-mnop"

export function standIn(did: string = PLC, records: Record<string, Record<string, unknown>> = {}) {
  const store = new Map<string, StoredRecord>()
  let version = 0
  const keep = (uri: string, value: Record<string, unknown>) => {
    const record = { uri, cid: `cid${++version}`, value: structuredClone(value) }
    store.set(uri, record)
    return { uri, cid: record.cid }
  }
  for (const [at, value] of Object.entries(records)) keep(`at://${did}/${at}`, value)

  const writes: string[] = []
  const blobs = new Set<string>()
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

  const fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input))
    const document = { id: did, service: [{ id: "#atproto_pds", type: "AtprotoPersonalDataServer", serviceEndpoint: PDS }] }
    if (url.href === `https://plc.directory/${PLC}` || url.href === "https://writer.example/.well-known/did.json") return reply(document)
    if (url.origin !== PDS) throw new Error(`Asked ${url.href}`)

    const method = url.pathname.replace("/xrpc/", "")
    const upload = method === "com.atproto.repo.uploadBlob"
    const body = init?.body && !upload ? JSON.parse(String(init.body)) : {}
    if (method === "com.atproto.repo.listRecords") {
      // Two at a time, so that a reader has to ask for the rest.
      const all = [...store.values()].filter(({ uri }) => uri.startsWith(`at://${url.searchParams.get("repo")}/${url.searchParams.get("collection")}/`))
      const from = Number(url.searchParams.get("cursor") ?? 0)
      return reply({ records: all.slice(from, from + 2), ...(from + 2 < all.length && { cursor: String(from + 2) }) })
    }
    if (method === "com.atproto.server.createSession") {
      return body.password === PASSWORD ? reply({ did, accessJwt: "token" }) : reply({ error: "AuthenticationRequired" }, 401)
    }
    if (new Headers(init?.headers).get("authorization") !== "Bearer token") return reply({ error: "AuthMissing" }, 401)
    if (upload) {
      const blob = blobRef({ bytes: init!.body as Uint8Array, mimeType: new Headers(init!.headers).get("content-type")! })
      blobs.add(blob.ref.$link)
      writes.push(`upload ${blob.size}`)
      return reply({ blob })
    }
    const cover = body.record?.coverImage?.ref.$link
    if (cover && !blobs.has(cover)) return reply({ error: "BlobNotFound" }, 400)
    const uri = `at://${body.repo}/${body.collection}/${body.rkey}`
    if (method === "com.atproto.repo.createRecord") {
      if (store.has(uri)) return reply({ error: "InvalidRequest" }, 400)
      writes.push(`create ${body.rkey}`)
      return reply(keep(uri, body.record))
    }
    if (method === "com.atproto.repo.putRecord") {
      if (store.get(uri)?.cid !== body.swapRecord) return reply({ error: "InvalidSwap" }, 400)
      writes.push(`put ${body.rkey}`)
      return reply(keep(uri, body.record))
    }
    if (method === "com.atproto.repo.deleteRecord") {
      writes.push(`delete ${body.rkey}`)
      store.delete(uri)
      return reply({})
    }
    return reply({ error: "MethodNotImplemented" }, 501)
  }
  return { fetch: fetch as typeof globalThis.fetch, store, writes, password: PASSWORD }
}
