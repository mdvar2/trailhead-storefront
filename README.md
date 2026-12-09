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

## Club decisions

Assignment 14.3. Written before any code was changed or any workflow built. Where a test on the store was needed to
answer, the plan is here, and what the store actually did is added under **Found**.

### 1. One order, from the cart to the Flow runs

| Step | Handled by | What this repo does |
| --- | --- | --- |
| Add to cart, change a quantity, apply or remove a code | Hydrogen's cart store in the browser, then `/api/cart` on Oxygen, then the Storefront API's cart | Draws the cart and the code field, and decides what each code's status says (`codeStatus`, question 2) |
| Is the code good for this cart? | Shopify's discount engine, answering in the cart's `discountCodes[].applicable` | Shows the answer. It never decides a discount itself |
| Who's buying | The Customer Account API (sign-in) and the cart's buyer identity | Signs the customer in, and links their cart to them, so the cart and checkout know who they are |
| Checkout: email, address, payment | Shopify Checkout, with the Test payment gateway | Nothing: the cart hands over its `checkoutUrl` |
| The order, and the customer's total spend | Shopify (the order, and the customer's `amountSpent`) | Nothing |
| The club tag | Flow, workflow 1, on Order created | Nothing. The tag is never written by this code |
| The low-stock email | Flow, workflow 2, on Product variant inventory quantity changed | Nothing |
| The account page: orders and what was saved | The Customer Account API | Queries each order's discounts and draws them |

When something goes wrong: a code's answer is in the cart JSON (`GET /api/cart`); a checkout's in the order's
timeline in the admin; a tag or email in Flow's **Recent runs**.

### 2. How the cart tells a buyer whether a code worked

A code is a request. The cart shows exactly one of these for each code, decided by one function, `codeStatus` in
`app/lib/discount-codes.ts`, which knows nothing of React or Shopify and is tested on its own:

| Status | When | Says |
| --- | --- | --- |
| Checking | The code is in the cart store's pending set: the request is in flight | "Checking…", never "Applied" |
| Applied | Shopify answered, `applicable: true`, and Shopify knew who was buying (question 3) | "Applied" |
| Confirmed at checkout | Shopify answered `applicable: true`, but the code is for members and the cart doesn't know who's buying yet | "Members' code: confirmed at checkout" |
| Doesn't apply | Shopify answered `applicable: false` | "Doesn't apply to this cart" |

Pending is checked **first**. A new code reads `applicable: false` until Shopify answers, so a function that read
`applicable` first would flash "Doesn't apply" on every new code. One of the checks below breaks this on purpose.
Each code has its own remove button, and applying or removing one keeps the others: the form sends one code with
`discount-apply` or `discount-remove`, and Hydrogen reads the current codes and writes the new list. A quantity change
can change a code's answer (a minimum spend, say), so the status is read from every new cart, not kept from the moment
the code was typed.

### 3. CLUB10: who's in the club, and when Shopify knows

**Who's in.** Only the discount knows. CLUB10's eligibility is the customer segment **Trail Club members**,
`customer_tags CONTAINS 'club-member'`. Nothing in this repo checks a tag, a total or a customer: the cart shows what
Shopify answered.

**When Shopify knows.** Only once it knows the customer. A signed-in buyer's cart carries their identity (the cart
handlers are given the customer session), so Shopify can answer in the cart. A guest is anonymous until they type an
email at checkout.

**The plan for the message.** "Members' code: confirmed at checkout" shows when Shopify said `applicable: true`, the
code is a members' code, and the cart has no signed-in customer. A signed-in buyer gets Shopify's own answer: "Applied"
or "Doesn't apply". The members' codes are named in one list (`MEMBERS_CODES`), which says only that a code depends on
who's buying, not who qualifies.

**Found:** to be added after the three test buyers.

### 4. The two workflows, and every case where they should do nothing

**Workflow 1, Trail Club: tag customers who reach R5 000.**
Trigger: Order created. Condition: the order has a customer, **and** their total spend is R5 000 or more, **and** their
tags don't already contain `club-member`. Action: add the tag `club-member` to the customer.

It should do nothing for: a guest order (no customer); a customer still under R5 000; a customer who's already a
member (no second tag, no error).

**Workflow 2, Low stock: tell the warehouse once per drop.**
Trigger: Product variant inventory quantity changed. Condition: the quantity **before** the change was 5 or more
(`inventoryQuantityPrior`), **and** the quantity now is under 5. Action: one internal email to the warehouse naming the
product, the variant and the quantity.

It should do nothing for: a change that leaves 5 or more; a variant already under 5 selling again (the quantity before
was already under 5); a restock. A restock followed by a new drop under 5 sends a new email, because the quantity
before that drop was 5 or more again.

### 5. Why Flow, and not a webhook or a discount function

Both jobs react to something that already happened (an order, a stock change) with an action Shopify already has (a
tag, an email). Flow does that with no server, keeps a record of every run, and lets the owner read and change the
rule without a developer. The membership check itself is the discount's own eligibility (a customer segment), the
fourth tool.

- **A webhook to an app** when the reaction needs our own code or another system: updating a warehouse's stock
  system, or a rule Flow's conditions can't express.
- **A discount function** when the decision belongs inside the price, at the moment Shopify works out the cart, like
  the Kit Deal in 14.1. A function can't tag a customer or send an email, and it runs on every cart change, not once
  after an order.

### 6. Sign-in needs HTTPS that isn't localhost

The Customer Account API signs a customer in with OAuth. Shopify only sends the customer back to an HTTPS address
registered for the storefront, and refuses `localhost`. The session cookie is also `Secure` (`__Host-session`), so a
browser won't keep it over plain HTTP, and this code doesn't even offer sign-in over HTTP.

`npm run dev:https` serves the site at `https://local.tryhydrogen.dev:5173`. That name points to this computer, and
Hydrogen's `localHttps` Vite plugin makes a certificate for it, signed by a local certificate authority it installs on
the first run (the one-time prompt).

On a laptop where that authority can't be installed, I'd sign in on the Oxygen preview deployment that every push
makes, which is HTTPS already. Or I'd run `npm run dev` behind an HTTPS tunnel (`cloudflared tunnel --url
http://localhost:5173`) and register the tunnel's address in the storefront's Customer Account API settings.

### 7. Test customers and test orders

Flow keeps runs for 14 days, so each run is screenshotted as it happens.

| Who | Signed in | Buys | CLUB10 | Club tag | Stock |
| --- | --- | --- | --- | --- | --- |
| A guest, with a non-member's email typed at checkout | No | One small item | Cart: confirmed at checkout. Checkout: refused | None. Workflow 1 runs and ends at its condition | No change worth a warning |
| An under-R5 000 customer (`imigwinya+trail-under`) | Yes | About R1 000 | Cart: doesn't apply. Checkout: refused | None. Workflow 1 runs and ends at its condition | No warning |
| A new member (`imigwinya+trail-member`), first order | Yes | Over R5 000, no code | Not used | Added by workflow 1 | No warning |
| The same member, next order | Yes | Anything | Cart: applied. On the order and the account page | Already there. Workflow 1 runs and changes nothing | No warning |
| Low-stock variant, sale 1 | Any | Takes it from 5 or more to under 5 | Not used | None | One email |
| Low-stock variant, sale 2 | Any | One more, still under 5 | Not used | None | No email |
| Low-stock variant, restocked to 5 or more, then sale 3 | Any | Takes it under 5 again | Not used | None | A new email |

The member's orders and the stock sales can be the same checkouts. Every order goes through the headless storefront
and its checkout, and is paid with the Test payment gateway.

## License

MIT, as Shopify's template. See [LICENSE](LICENSE).
