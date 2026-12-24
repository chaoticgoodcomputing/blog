import { expect, test } from "vitest"
import { hasIcon } from "../src/lib/icons.ts"
import { bluesky, standardSite, subscribe } from "../src/site.config.ts"

const services = subscribe.ways.flatMap((way) => ("services" in way ? way.services : []))
const urlOf = (label: string) => services.find((service) => service.label === label)?.url

test("each ATProto service's link is to the site's own account or publication", () => {
  const [did, , key] = standardSite.publication.replace("at://", "").split("/")
  expect(urlOf("Bluesky")).toBe(`https://bsky.app/profile/${bluesky.handle}`)
  expect(urlOf("Leaflet")).toBe(`https://leaflet.pub/lish/${did}/${key}/subscribe`)
  // Not offered for now (src/site.config.ts).
  // expect(urlOf("Pckt")).toBe(`https://pckt.blog/@${did}`)
  expect(urlOf("Redthat")).toBe(`https://redth.at/publication/${did}/${key}`)
})

test("each message has a link that opens each dialog", () => {
  for (const { message } of [subscribe, subscribe.tagPage]) {
    for (const opens of ["subscribe", "share"]) expect(message).toMatch(new RegExp(`\\[[^\\]]+\\]\\(${opens}\\)`))
  }
})

test("each way, and each service, has an icon the site can draw", () => {
  for (const { icon } of [...subscribe.ways, ...services]) expect(hasIcon(icon), icon).toBe(true)
})
