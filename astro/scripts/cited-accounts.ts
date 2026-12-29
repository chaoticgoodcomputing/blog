// The Bluesky accounts the site's notes cite that speen.us doesn't follow yet, each with the
// paragraphs that cite it: for following them by hand, and telling them, if that seems right. It
// writes nothing anywhere, and needs no password.
//
// A note cites an account when it links to a page on a domain that is the account's handle, or on a
// domain under it (quartz.jzhao.xyz is jzhao.xyz's), or to one of the account's posts on bsky.app.
// What a note links to is the webmention manifest's (src/lib/mention-excerpts.ts), and what it says
// there is the mention excerpt's paragraphs.
//
//   pnpm run cited-accounts                   from the live site
//   pnpm run cited-accounts --dist            from the last build, in dist/
//   pnpm run cited-accounts --json            as JSON, not Markdown

import fs from "node:fs"
import { fileURLToPath } from "node:url"
import { parse } from "node-html-parser"
import { MENTION_MANIFEST, type ManifestEntry } from "../src/lib/mention-excerpts.ts"
import { builtFileOf } from "../src/lib/built-files.ts"
import { PUBLIC_API } from "../src/lib/bluesky/client.ts"

const SITE = new URL("https://blog.chaoticgood.computer")
/** Whose follows are read. */
const FOLLOWER = "speen.us"
/** The owner's accounts, never listed. */
const OWN = new Set(["speen.us", "chaoticgood.computer"])
/**
 * Domains whose account is the platform's, not the author's of a page on it: a link to a GitHub
 * repository doesn't cite @github.com. Matched as the domain or one under it.
 */
const PLATFORMS = [
  "github.com", "github.io", "gitlab.com", "youtube.com", "youtu.be", "wikipedia.org", "medium.com",
  "substack.com", "wordpress.com", "blogspot.com", "reddit.com", "x.com", "twitter.com", "google.com",
  "apple.com", "amazon.com", "arxiv.org", "archive.org", "npmjs.com", "news.ycombinator.com",
  "linkedin.com", "theverge.com", "nytimes.com",
]

const flags = new Set(process.argv.slice(2))
for (const flag of flags) {
  if (!["--dist", "--json"].includes(flag)) {
    console.error(`${flag} is not --dist or --json.`)
    process.exit(1)
  }
}
const DIST = fileURLToPath(new URL("../dist/", import.meta.url))

/** A file of the site, by its address from the root: the build's, or the live site's. */
async function read(path: string): Promise<string> {
  if (flags.has("--dist")) return fs.readFileSync(DIST + (path.endsWith(".json") ? path.slice(1) : builtFileOf(path)), "utf8")
  const response = await fetch(new URL(path, SITE))
  if (!response.ok) throw new Error(`${path} answered ${response.status}`)
  return response.text()
}

async function api<T>(method: string, query: [string, string][]): Promise<T> {
  const url = new URL(`/xrpc/${method}`, PUBLIC_API)
  for (const [key, value] of query) url.searchParams.append(key, value)
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${method} answered ${response.status}: ${(await response.text()).slice(0, 200)}`)
  return response.json() as Promise<T>
}

interface Profile {
  did: string
  handle: string
  displayName?: string
}

/** The accounts of `actors`, handles or DIDs, by each as asked; one that is no account is left out. */
async function profiles(actors: string[]): Promise<Map<string, Profile>> {
  const found = new Map<string, Profile>()
  for (let at = 0; at < actors.length; at += 25) {
    const batch = actors.slice(at, at + 25)
    const { profiles } = await api<{ profiles: Profile[] }>("app.bsky.actor.getProfiles", batch.map((actor) => ["actors", actor]))
    for (const profile of profiles) {
      const asked = batch.find((actor) => actor === profile.did || actor === profile.handle)
      if (asked && profile.handle !== "handle.invalid") found.set(asked, profile)
    }
  }
  return found
}

/** Every DID `actor` follows. */
async function follows(actor: string): Promise<Set<string>> {
  const dids = new Set<string>()
  let cursor: string | undefined
  do {
    const page = await api<{ follows: { did: string }[]; cursor?: string }>("app.bsky.graph.getFollows", [
      ["actor", actor],
      ["limit", "100"],
      ...(cursor ? [["cursor", cursor] as [string, string]] : []),
    ])
    for (const { did } of page.follows) dids.add(did)
    cursor = page.follows.length > 0 ? page.cursor : undefined
  } while (cursor)
  return dids
}

const under = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`)

/**
 * The handles a link could cite, the closest first: a bsky.app post's author, or the link's domain
 * and each domain above it, down to two labels. None for a platform's.
 */
export function candidates(target: string): string[] {
  const url = new URL(target)
  const host = url.hostname.replace(/^www\./, "").toLowerCase()
  if (host === "bsky.app") {
    const author = /^\/profile\/([^/]+)\/post\//.exec(url.pathname)?.[1]
    return author ? [decodeURIComponent(author)] : []
  }
  if (PLATFORMS.some((platform) => under(host, platform))) return []
  const labels = host.split(".")
  const out: string[] = []
  for (let from = 0; labels.length - from >= 2; from++) out.push(labels.slice(from).join("."))
  return out
}

/** A mention excerpt's note title and paragraphs, as text. */
function excerptOf(html: string): { title: string; paragraphs: string[] } {
  const root = parse(html)
  const text = (element: { textContent: string }) => element.textContent.replace(/\s+/g, " ").trim()
  const content = root.querySelector(".e-content")
  return {
    title: text(root.querySelector(".p-name") ?? { textContent: "" }),
    paragraphs: (content?.childNodes ?? []).map((node) => text(node)).filter(Boolean),
  }
}

interface Citation {
  note: string
  title: string
  target: string
  paragraphs: string[]
}

interface Cited {
  handle: string
  did: string
  displayName?: string
  /** How the handle was found: the link's own domain, a domain above it, or a post's author. */
  match: "domain" | "parent" | "post"
  citations: Citation[]
}

const manifest = JSON.parse(await read(`/${MENTION_MANIFEST}`)) as ManifestEntry[]
const byTarget = new Map(manifest.map((entry) => [entry.target, candidates(entry.target)]))
const accounts = await profiles([...new Set([...byTarget.values()].flat())].filter((handle) => !OWN.has(handle)))
const followed = await follows(FOLLOWER)
const own = await profiles([...OWN])
const ownDids = new Set([...own.values()].map(({ did }) => did))

const cited = new Map<string, Cited>()
for (const entry of manifest) {
  const names = byTarget.get(entry.target)!
  const handle = names.find((name) => accounts.has(name))
  if (!handle) continue
  const profile = accounts.get(handle)!
  if (followed.has(profile.did) || ownDids.has(profile.did)) continue
  const isPost = new URL(entry.target).hostname === "bsky.app"
  const account = cited.get(profile.did) ?? {
    handle: profile.handle,
    did: profile.did,
    ...(profile.displayName && { displayName: profile.displayName }),
    match: isPost ? "post" : handle === names[0] ? "domain" : "parent",
    citations: [],
  }
  const { title, paragraphs } = excerptOf(await read(new URL(entry.source).pathname))
  account.citations.push({ note: entry.note, title, target: entry.target, paragraphs })
  cited.set(profile.did, account)
}

const list = [...cited.values()].sort((a, b) => b.citations.length - a.citations.length || a.handle.localeCompare(b.handle))
if (flags.has("--json")) console.log(JSON.stringify(list, null, 2))
else {
  console.log(`# Cited accounts ${FOLLOWER} doesn't follow\n\n${list.length} accounts.\n`)
  for (const account of list) {
    const name = account.displayName ? `${account.displayName} (@${account.handle})` : `@${account.handle}`
    const how = { domain: "by its domain", parent: "by a domain above the link's", post: "by its post" }[account.match]
    console.log(`## ${name}\n\nhttps://bsky.app/profile/${account.handle}, found ${how}\n`)
    // A note that links to the account's pages at more than one address is under one heading.
    for (const [note, citations] of Map.groupBy(account.citations, ({ note }) => note)) {
      console.log(`### [${citations[0]!.title}](${note})\n`)
      for (const { target, paragraphs } of citations) {
        console.log(`Links to <${target}>\n`)
        for (const paragraph of paragraphs) console.log(`> ${paragraph}\n`)
      }
    }
  }
}
