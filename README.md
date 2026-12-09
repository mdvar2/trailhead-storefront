# Trailhead Gear storefront

Trailhead Gear's second storefront: [Hydrogen](https://shopify.dev/docs/storefronts/headless/hydrogen) 2026-10 and
React Router 7, on Oxygen. It sells the same 30 products as the Liquid theme, from the same store. It began as Shopify's
React Router template, untouched in `main`'s first two commits (`Initial commit` and
`Create a new Hydrogen project`).

## Run it

You need **Node 22.12 or newer, or 24** (developed on 24), and a login to the Trailhead Gear dev store with access to
the Hydrogen channel. Ask the store owner for one.

```bash
git clone https://github.com/mdvar2/trailhead-storefront.git
cd trailhead-storefront
npm ci
npx shopify hydrogen link --storefront "Trailhead Storefront"   # opens a browser to log in
npx shopify hydrogen env pull                                   # writes .env
npm run dev                                                     # http://localhost:5173
```

**Where the data comes from.** Products, prices, specs and filters come from the Trailhead Gear store, through the
Storefront API. `env pull` writes the store's address and tokens to `.env`. Without them the template quietly shows
Shopify's demo shop instead, so **snowboards or beanies on localhost mean `env pull` hasn't run**. `.env` holds a
private token: git ignores it, and it must never be committed or pasted anywhere.

A good first page is <http://localhost:5173/collections/jackets-and-tents>. (`/collections/all` is a page the Liquid
theme makes up. No such collection exists for the Storefront API to return, so the store has a real one,
`/collections/all-gear`.)

Before every push:

```bash
npm run typecheck    # types, then every GraphQL query against Shopify's schema
npm test             # the specs function
```

`typecheck` runs [scripts/gql-check.mjs](scripts/gql-check.mjs) in place of `hydrogen gql check`, which stops with a
network error on Windows. The script says why.

| Branch | Where it deploys |
| --- | --- |
| `main` | Production, on every push |
| any other | A preview deployment of its own, on every push |

## Storefront decisions

Assignment 14.2. Written before any route was changed.

### 1. Would I advise Trailhead Gear to go headless?

No. A 30-product shop with one market gets everything it needs from its theme, which the merchant can edit without a
developer, and a second storefront is a second place for every future change. I'd change my answer if they wanted
something a theme can't do (a trip planner that builds a packing list, say, or the shop inside another app) and had a
developer to look after it.

### 2. Every spec: where it lives, what the API returns, how it's shown

Real values, from the Ridgeline Rain Jacket except where stated. All are product metafields in the `custom` namespace.
The Storefront API returns every `value` as a string, whatever the type.

| Spec | Key | Type | The Storefront API's `value` | Shown as |
| --- | --- | --- | --- | --- |
| Weight | `weight` | `weight` | `{"value":420.0,"unit":"GRAMS"}` | `420 g` |
| Weight, Trek Pack 45 L | `weight` | `weight` | `{"value":1.6,"unit":"KILOGRAMS"}` | `1.6 kg` |
| Waterproof rating | `waterproof_rating` | `single_line_text_field` | `Waterproof 20 000 mm` | the same words |
| Materials | `materials` | `list.single_line_text_field` | `["3-layer nylon shell","PU membrane"]` | a list, one material a line |
| Size chart | `size_chart` | `metaobject_reference` | `gid://shopify/Metaobject/…`, so the query follows `reference` to the entry's fields | a table |

The weight and the lists are JSON, so they're read with `JSON.parse` inside a `try`. One function does it all:
`readSpecs` in `app/lib/specs.ts`, which knows nothing of React or Shopify.

The brief asks for three specs. The theme shows a fourth, the size chart, so this page must too (Part 3).

All 30 products have been compared on both storefronts: [the same specs on each](docs/evidence/14.2/twist-1-all-30-products.txt).

### 3. The theme's rule for a missing spec

From the theme's `snippets/product-specs.liquid` (13.3):

1. A spec is a row **only when the product has a value for it**. There is no "N/A" and no empty row.
2. A product with **no specs at all shows nothing**: no heading, no empty box.

The order is Weight, Waterproof rating, Materials, then the Size chart, under the heading "Specs". A weight is turned
into grams and rounded, then shown in grams under 1 000 g and in kilograms from there up, with one decimal and no
".0". Blank materials and blank chart rows are skipped.

`readSpecs` follows the same rules: it leaves a missing spec out, and returns `null` when nothing is left, so the page
draws nothing. A value it can't read (broken JSON, an unknown unit) counts as missing: better no row than a wrong one.

### 4. What needs storefront access, and where I checked

Five definitions. Each is read by the Storefront API only if its own **Storefronts access** is on. When it's off the
API returns `null`, with no error.

| Definition | Kind | Storefronts access |
| --- | --- | --- |
| `custom.weight` | Product metafield | On (`PUBLIC_READ`) |
| `custom.waterproof_rating` | Product metafield | On (`PUBLIC_READ`) |
| `custom.materials` | Product metafield | On (`PUBLIC_READ`) |
| `custom.size_chart` | Product metafield (the pointer) | On (`PUBLIC_READ`) |
| `size_chart` | Metaobject (the chart it points to) | On (`PUBLIC_READ`) |

Checked two ways on 8 December 2026: the Admin API's `access { storefront }` on `metafieldDefinitions` and
`metaobjectDefinitions`, and a Storefront API query for a product that has all four specs, which returned all four.

**The theme won't warn us.** With access turned off on Materials, the theme still showed it and this page didn't, with
no error anywhere ([check 3](docs/checks/14.2/3-storefront-access-off.txt)). After any change to a definition, look at
both storefronts.

### 5. Where the waterproof filter's values come from

From the merchant. They choose the ratings in the metafield's definition, and **Search & Discovery** has a filter on
that metafield. The Storefront API then returns `filters` beside a collection's products: each value's label, how many
products have it, and the `input` to send back to filter by it. The page draws what it's given and puts the choice in
the URL, so Shopify does the filtering and no rating appears anywhere in this code.

When the merchant adds a rating and gives it to a product, the collection lists it with its count on a later load. No
code changes and nothing is deployed. When tried, it took about a minute to appear. A rating that no product in the
collection has isn't listed.

### 6. What runs where, and the private token

| Runs on the server (Oxygen) | Runs in the browser |
| --- | --- |
| `server.ts`, `app/entry.server.tsx`, every route's `loader`, and the Storefront API client in `app/lib/storefront.ts` | The route components, after the server has drawn them once: variant buttons, filters, cart drawer |

The private token is an Oxygen environment variable. `server.ts` passes the environment to the loaders, and the
Storefront client sends the token to Shopify from there. A loader returns only the product data it read. When the
browser moves between pages it asks **this site** for that data, never Shopify with a token.

How I know: React Router removes loaders from the browser build, the variable isn't named `VITE_…` (the only names Vite
copies into browser code), and after `npm run build` a search of `dist/client` for the token's value finds nothing
([check 4](docs/checks/14.2/4-private-token.txt)).

### 7. Who can see the deployment, and how the reviewer will

**Only people with a staff or collaborator login to the Trailhead Gear store.** Anyone else is sent to Shopify's login.
A share link ("Anyone with the link") isn't offered on this dev store: the deployment page has no Share option
(checked 8 December 2026). **The reviewer needs a staff login**, which the store owner sends from Settings, Users.

## License

MIT, as Shopify's template. See [LICENSE](LICENSE).
