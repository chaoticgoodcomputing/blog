// Proves the site is the publication's: `/.well-known/site.standard.publication` holds the
// publication's address (https://standard.site/docs/verification/).

import fs from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import type { AstroIntegration } from "astro"
import { PUBLICATION } from "./documents.ts"
import { parseAtUri } from "./pds.ts"

/** Where a publication's address is, from its site's root. */
export const WELL_KNOWN = `.well-known/${PUBLICATION}`

/** Writes the publication's address where readers look for it, once the site is built. */
export function standardSite({ publication }: { publication: string }): AstroIntegration {
  if (parseAtUri(publication).collection !== PUBLICATION) throw new Error(`${publication} is not a ${PUBLICATION}`)
  return {
    name: "standard-site",
    hooks: {
      "astro:build:done": async ({ dir }) => {
        const file = path.join(fileURLToPath(dir), WELL_KNOWN)
        await fs.mkdir(path.dirname(file), { recursive: true })
        await fs.writeFile(file, publication)
      },
    },
  }
}
