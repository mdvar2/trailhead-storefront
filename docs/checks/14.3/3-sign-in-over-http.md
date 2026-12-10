# Check 3: signing in on http://localhost:5173 fails

Run with `npm run dev` (plain HTTP) instead of `npm run dev:https`.

- `/account` says Customer Accounts aren't set up and names the cause, HTTPS:
  `3-http-localhost-account.png`.
- `/account/login` is a 404: `3-http-localhost-login-404.png`. Over HTTP the
  app never registers the sign-in routes (`app/lib/customer-account.ts`,
  `if (new URL(request.url).protocol !== "https:") return;`), because Shopify's
  Customer Account API only redirects back to an HTTPS callback, and the session
  cookie is `__Host-` and `Secure`, which a browser won't keep over HTTP.

Undone by running `npm run dev:https` again: https://local.tryhydrogen.dev:5173
signs in (`docs/evidence/14.3/account-*` and the buyer screenshots).
