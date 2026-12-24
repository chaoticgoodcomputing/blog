// The ways a page offers to be shared, in the section after it (src/components/ShareLinks.astro):
// two the page does itself, copying its address and showing it as a QR code, and the rest a link to
// a service's share intent, a page of the service's own that opens its composer with the page's
// address in it. On a phone, the service's app opens it, where it is installed: the intents are
// addresses the apps claim, so a link to one needs no script.

import { bluesky } from "../site.config.ts"

/** A way to share a page: what it is called, and the icon id it is drawn with. */
export interface ShareMethod {
  /** What it is called: what its button or link says. */
  name: string
  /** An icon id: `mdi:qrcode`, `custom:bluesky`. */
  icon: string
  /** A service's: the address of its share intent for the page. The page's own have none. */
  href?: string
  /** A button's: what pressing it does, `services` being to list its services in a dialog. */
  action?: "copy" | "qr" | "services"
  /** The services a dialog lists, each with the address of its share intent, and the line over them. */
  services?: { label: string; icon: string; url: string }[]
  description?: string
}

/** The page to share. */
export interface SharedPage {
  title: string
  /** Its whole address, on the site's domain. */
  address: string
  /** The `at://` address of its document record (CONTEXT.md), when it has one. */
  record?: string
}

/**
 * Hacker News's submit form for a page, with its address and title filled in. Its form reads a `+`
 * as a `+`, not a space, so each value is percent-encoded, a space as `%20`.
 */
export const hackerNewsSubmitUrl = ({ title, address }: SharedPage): string =>
  `https://news.ycombinator.com/submitlink?u=${encodeURIComponent(address)}&t=${encodeURIComponent(title)}`

const withQuery = (base: string, query: Record<string, string>) => `${base}?${new URLSearchParams(query)}`

/**
 * The ways to share a page, in the order they are drawn. Those with an ATProto account are in one
 * dialog, as the ways to subscribe with one are. Redthat shares a page by its record alone, so a page
 * with none, such as a tag's, has only Bluesky, which is then a link and no dialog. Leaflet and Pckt
 * have no address that opens a composer.
 */
export function shareMethods({ title, address, record }: SharedPage): ShareMethod[] {
  // The composer takes the post's text alone, and makes a card of the address in it. It names the
  // site's account, which Bluesky makes a mention of as the post is made, so that the account hears
  // of it.
  const text = `"${title}" by @${bluesky.handle}\n\n${address}`
  const compose = { icon: "custom:bluesky", url: withQuery("https://bsky.app/intent/compose", { text }) }
  return [
    { name: "Copy link", icon: "mdi:link-variant", action: "copy" },
    { name: "QR code", icon: "mdi:qrcode", action: "qr" },
    record === undefined
      ? { name: "Bluesky", icon: compose.icon, href: compose.url }
      : {
          name: "Atmosphere",
          icon: "mdi:at",
          action: "services",
          description: "Share with your Bluesky or other Atmosphere account, on:",
          services: [
            { label: "Bluesky", ...compose },
            { label: "Redthat", icon: "mdi:forum", url: withQuery("https://redth.at/submit", { article: record }) },
          ],
        },
    {
      name: "Hacker News",
      icon: "mdi:hackernews",
      // Its submit form, with the address and the title filled in. An address submitted lately
      // goes to that submission's thread instead, as an upvote of it.
      href: hackerNewsSubmitUrl({ title, address }),
    },
    // Not offered for now.
    // {
    //   name: "Reddit",
    //   icon: "mdi:reddit",
    //   // Its submit form, where the reader picks the subreddit.
    //   href: withQuery("https://www.reddit.com/submit", { url: address, title }),
    // },
    // {
    //   name: "LinkedIn",
    //   icon: "mdi:linkedin",
    //   // LinkedIn takes the address alone, and reads the title and share card from the page itself.
    //   href: withQuery("https://www.linkedin.com/sharing/share-offsite/", { url: address }),
    // },
    // {
    //   name: "X",
    //   icon: "custom:x",
    //   href: withQuery("https://x.com/intent/post", { text: title, url: address }),
    // },
  ]
}
