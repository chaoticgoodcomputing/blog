# astro-standard-site

Announces an Astro site's posts on ATProto as [standard.site](https://standard.site) records. A record says what a post is and where it is published, and never holds its text. The site stays the one place a post is published. Readers such as Leaflet list the site by its records.

It works with an account on any PDS. The account is named by its DID, `did:plc` or `did:web`, and its PDS is found from its DID document. Only `com.atproto.*` methods are called.

You need a publication record on the account first (`site.standard.publication`), whose `url` is the site's. The package doesn't make it.

## In the site

```ts
// astro.config.ts: writes /.well-known/site.standard.publication
import { standardSite } from "@chaoticgoodcomputing/astro-standard-site/integration"
export default defineConfig({ integrations: [standardSite({ publication: "at://did:plc:…/site.standard.publication/…" })] })
```

```ts
// content.config.ts: the account's document records, by path
import { documentsLoader } from "@chaoticgoodcomputing/astro-standard-site/loader"
const standardDocuments = defineCollection({
  loader: documentsLoader({ publication }),
  schema: z.object({ uri: z.string() }),
})
```

```astro
---
const [document] = await getCollection("standardDocuments", ({ id }) => id === path)
---
{document && <link rel="site.standard.document" href={document.data.uri} />}
```

The build only reads. If the account can't be reached, it warns, and the pages have no links.

## Before the build

```ts
import { signIn, syncDocuments } from "@chaoticgoodcomputing/astro-standard-site"
const session = await signIn({ did, password }) // an app password; or any `Session` of your own
await syncDocuments(session, publication, posts, { resolve, keep })
```

`syncDocuments` makes the publication's document records match `posts`: it creates, updates and deletes what differs, matched by path, and writes nothing where nothing does. `resolve` gives the path a moved post has now, so it keeps its record. It refuses to run with no posts, to create more than 10 records at once or to delete more than 3; `maxCreated` and `maxDeleted` change that. `planSync` gives the same plan without writing.

## With Bluesky

`./bluesky` is optional, and nothing else loads it. `associatedRefs` gives a post's link card the records it is of, which Bluesky draws as an article. `referToPost` has a record refer back to the Bluesky post.

## Following the protocol

`lexicons/` holds the published `site.standard.*` lexicons, pinned by content in `lexicons.json`, and `src/lexicons/` the types and checks generated from them. `nx run @chaoticgoodcomputing/astro-standard-site:lexicons` fetches and generates both again.
