import { createCartServerHandlers, type ShopifyRequestContext } from "@shopify/hydrogen";
import {
  createCustomerAccountClient,
  createCustomerAccountServerHandlers,
  createCustomerSession,
  type CustomerAccountClient,
  type CustomerSession,
  type WritableCustomerSessionManager,
} from "@shopify/hydrogen/customer-account";
import { createContext } from "react-router";

import { CART_FRAGMENT } from "~/lib/cart-handlers";
import type { Env } from "~/lib/env";
import { createRequestSessionManager } from "~/lib/session";
import { shouldUseMockShop } from "~/lib/shop";

export type CustomerAccount = {
  client: CustomerAccountClient;
  session: CustomerSession;
  sessionManager: WritableCustomerSessionManager;
  requestContext: ShopifyRequestContext;
};

// `null` when Customer Accounts are unavailable (see `createRequestCustomerAccount`).
export const customerAccountContext = createContext<CustomerAccount | null>(null);

// Reused across requests so concurrent token refreshes for the same customer
// share one request to Shopify.
let cached:
  | {
      key: string;
      session: ReturnType<typeof createCustomerSession>;
      handlers: ReturnType<typeof createCustomerAccountServerHandlers>;
      cartHandlers: ReturnType<typeof createCustomerCartHandlers>;
    }
  | undefined;

/**
 * Cart handlers that know the customer session: a signed-in customer's cart carries
 * their identity, so Shopify can judge a code like CLUB10 in the cart, and checkout
 * opens with their email filled in.
 */
function createCustomerCartHandlers(customerSession: ReturnType<typeof createCustomerSession>) {
  return createCartServerHandlers({ customerSession, fragment: CART_FRAGMENT });
}

/**
 * Customer Accounts need a real store, `SHOP_ID`, `PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID`,
 * `SESSION_SECRET`, and HTTPS (the OAuth callback must be an HTTPS origin).
 */
export async function createRequestCustomerAccount(
  request: Request,
  env: Env,
  requestContext: ShopifyRequestContext,
) {
  const {
    SHOP_ID: shopId,
    PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID: customerAccountApiClientId,
    SESSION_SECRET: sessionSecret,
  } = env;
  if (shouldUseMockShop(env) || !shopId || !customerAccountApiClientId || !sessionSecret) return;
  if (new URL(request.url).protocol !== "https:") return;

  const key = `${shopId}:${customerAccountApiClientId}`;
  if (cached?.key !== key) {
    const session = createCustomerSession({ shopId, customerAccountApiClientId });
    const cartHandlers = createCustomerCartHandlers(session);
    const handlers = createCustomerAccountServerHandlers({
      customerSession: session,
      // Signing in or out links the cart to the customer, or unlinks it.
      cartServerHandlers: cartHandlers,
      defaultPostLoginRedirectPathname: "/account",
    });
    cached = { key, session, handlers, cartHandlers };
  }

  return {
    handlers: cached.handlers,
    cartHandlers: cached.cartHandlers,
    customerAccount: {
      client: createCustomerAccountClient({ shopId, requestContext }),
      session: cached.session,
      sessionManager: await createRequestSessionManager(request, sessionSecret),
      requestContext,
    } satisfies CustomerAccount,
  };
}

// The customer-aware cart handlers for this request, or `null` without Customer Accounts.
export const customerCartHandlersContext = createContext<ReturnType<
  typeof createCustomerCartHandlers
> | null>(null);
