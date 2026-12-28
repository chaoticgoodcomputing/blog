// A file an account keeps beside its records, as a record refers to it: a blob. Its address is made from
// its bytes, so whether a record has it already is known without asking.

import { createHash } from "node:crypto"

export interface BlobFile {
  bytes: Uint8Array
  mimeType: string
}

/** A record's reference to a blob. */
export interface BlobRef {
  $type: "blob"
  ref: { $link: string }
  mimeType: string
  size: number
}

const BASE32 = "abcdefghijklmnopqrstuvwxyz234567"

function base32(bytes: Uint8Array): string {
  let out = ""
  let bits = 0
  let held = 0
  for (const byte of bytes) {
    held = (held << 8) | byte
    bits += 8
    while (bits >= 5) out += BASE32[(held >> (bits -= 5)) & 31]
    held &= (1 << bits) - 1
  }
  return bits > 0 ? out + BASE32[(held << (5 - bits)) & 31] : out
}

/** The reference to a file: its CID (version 1, raw bytes, SHA-256), type and size. */
export function blobRef({ bytes, mimeType }: BlobFile): BlobRef {
  const cid = new Uint8Array([0x01, 0x55, 0x12, 0x20, ...createHash("sha256").update(bytes).digest()])
  return { $type: "blob", ref: { $link: `b${base32(cid)}` }, mimeType, size: bytes.length }
}
