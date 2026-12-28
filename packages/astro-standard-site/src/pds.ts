// An ATProto account and the server that keeps its records, its PDS. Whose server it is makes no
// difference here: it is found from the account's own DID document, and asked only what every PDS
// answers (`com.atproto.*`).

import type { BlobFile, BlobRef } from "./blobs.ts"

/** An `at://` address of a record: its account's DID, its collection and its key. */
export interface AtUri {
  did: string
  collection: string
  rkey: string
}

/** The parts of a record's `at://` address, which must name the account by its DID. */
export function parseAtUri(uri: string): AtUri {
  const match = /^at:\/\/(did:[a-z0-9]+:[^/]+)\/([^/]+)\/([^/]+)$/.exec(uri)
  if (!match) throw new Error(`${JSON.stringify(uri)} is not a record's address, at://<did>/<collection>/<key>`)
  return { did: match[1]!, collection: match[2]!, rkey: match[3]! }
}

/** A record as its PDS gives it. */
export interface StoredRecord {
  uri: string
  cid: string
  value: Record<string, unknown>
}

/** A reference to one version of a record (`com.atproto.repo.strongRef`). */
export interface StrongRef {
  uri: string
  cid: string
}

type Fetch = typeof fetch

/** Where an account's DID is looked up. Each has a public default that belongs to no app. */
export interface ResolveOptions {
  fetch?: Fetch
  /** The directory of `did:plc` identities. */
  plcDirectory?: string
}

async function answer(response: Response, asked: string): Promise<unknown> {
  const text = await response.text()
  if (!response.ok) throw new Error(`${asked} answered ${response.status}: ${text.slice(0, 300)}`)
  return text === "" ? {} : JSON.parse(text)
}

/** The address of the PDS that keeps an account's records, from its DID document. */
export async function resolvePds(did: string, options: ResolveOptions = {}): Promise<string> {
  const { fetch: get = fetch, plcDirectory = "https://plc.directory" } = options
  let address: string
  if (did.startsWith("did:plc:")) address = `${plcDirectory}/${did}`
  else if (/^did:web:[^:]+$/.test(did)) address = `https://${decodeURIComponent(did.slice("did:web:".length))}/.well-known/did.json`
  else throw new Error(`${did} is not a DID an ATProto account can have, did:plc or did:web`)

  const document = (await answer(await get(address), address)) as {
    id?: string
    service?: { id: string; type: string; serviceEndpoint: string }[]
  }
  if (document.id !== did) throw new Error(`${address} describes ${document.id}, not ${did}`)
  const pds = document.service?.find(({ id, type }) => id.endsWith("#atproto_pds") && type === "AtprotoPersonalDataServer")
  if (!pds) throw new Error(`${did} names no PDS`)
  return pds.serviceEndpoint.replace(/\/$/, "")
}

/** Asks a PDS for `method`, sending `body` as JSON, or `file` as it is. */
async function xrpc<T>(
  { pds, fetch: get = fetch, accessJwt }: { pds: string; fetch?: Fetch; accessJwt?: string },
  method: string,
  { query, body, file }: { query?: Record<string, string>; body?: unknown; file?: BlobFile },
): Promise<T> {
  const url = new URL(`/xrpc/${method}`, pds)
  for (const [key, value] of Object.entries(query ?? {})) url.searchParams.set(key, value)
  const response = await get(url, {
    method: body === undefined && !file ? "GET" : "POST",
    headers: {
      ...(body !== undefined && { "Content-Type": "application/json" }),
      ...(file && { "Content-Type": file.mimeType }),
      ...(accessJwt !== undefined && { Authorization: `Bearer ${accessJwt}` }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
    ...(file && { body: file.bytes as Uint8Array<ArrayBuffer> }),
  })
  return (await answer(response, `${method} at ${url.host}`)) as T
}

/** Every record an account has in a collection. Public: it needs no sign-in. */
export async function listRecords(did: string, collection: string, options: ResolveOptions = {}): Promise<StoredRecord[]> {
  const pds = await resolvePds(did, options)
  const records: StoredRecord[] = []
  let cursor: string | undefined
  do {
    const page = await xrpc<{ records: StoredRecord[]; cursor?: string }>({ pds, ...options }, "com.atproto.repo.listRecords", {
      query: { repo: did, collection, limit: "100", ...(cursor !== undefined && { cursor }) },
    })
    records.push(...page.records)
    cursor = page.records.length > 0 ? page.cursor : undefined
  } while (cursor !== undefined)
  return records
}

/**
 * What writing an account's records takes. `signIn` makes one from an app password; anything else
 * that can write to a PDS, such as an OAuth session, can be made into one.
 */
export interface Session {
  did: string
  create(collection: string, rkey: string, record: Record<string, unknown>): Promise<StrongRef>
  /** Replaces the version of a record that was read, `cid`, and no other: a newer one is an error. */
  replace(collection: string, rkey: string, record: Record<string, unknown>, cid: string): Promise<StrongRef>
  delete(collection: string, rkey: string): Promise<void>
  /** Gives the account a file, which it keeps once a record refers to it. */
  upload(file: BlobFile): Promise<BlobRef>
}

/** Signs in to an account's own PDS with an app password. */
export async function signIn({ did, password, ...options }: { did: string; password: string } & ResolveOptions): Promise<Session> {
  const at = { pds: await resolvePds(did, options), ...options }
  const session = await xrpc<{ did: string; accessJwt: string }>(at, "com.atproto.server.createSession", {
    body: { identifier: did, password },
  })
  if (session.did !== did) throw new Error(`Signed in as ${session.did}, not ${did}`)
  const signedIn = { ...at, accessJwt: session.accessJwt }
  return {
    did,
    async create(collection, rkey, record) {
      const { uri, cid } = await xrpc<StrongRef>(signedIn, "com.atproto.repo.createRecord", {
        body: { repo: did, collection, rkey, record },
      })
      return { uri, cid }
    },
    async replace(collection, rkey, record, replaced) {
      const { uri, cid } = await xrpc<StrongRef>(signedIn, "com.atproto.repo.putRecord", {
        body: { repo: did, collection, rkey, record, swapRecord: replaced },
      })
      return { uri, cid }
    },
    async delete(collection, rkey) {
      await xrpc(signedIn, "com.atproto.repo.deleteRecord", { body: { repo: did, collection, rkey } })
    },
    async upload(file) {
      return (await xrpc<{ blob: BlobRef }>(signedIn, "com.atproto.repo.uploadBlob", { file })).blob
    },
  }
}

const TID_DIGITS = "234567abcdefghijklmnopqrstuvwxyz"
let lastTid = 0n

/** A new record key: a TID, the time in microseconds and a clock's id, later than any made before it here. */
export function newTid(): string {
  const now = BigInt(Date.now()) * 1000n
  lastTid = now > lastTid ? now : lastTid + 1n
  let bits = (lastTid << 10n) | BigInt(Math.floor(Math.random() * 1024))
  let tid = ""
  for (let digit = 0; digit < 13; digit++, bits >>= 5n) tid = TID_DIGITS[Number(bits & 31n)] + tid
  return tid
}
