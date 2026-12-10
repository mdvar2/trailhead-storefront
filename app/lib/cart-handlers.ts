import { createCartServerHandlers, gql } from "@shopify/hydrogen";

/**
 * Adds the cart's customer to Hydrogen's default cart fields. A signed-in
 * customer's cart has `buyerIdentity.customer` but a null `buyerIdentity.email`
 * (the Storefront API leaves email for guests to type at checkout), so the
 * discount code list reads `customer` to know whether Shopify knows the buyer.
 */
export const CART_FRAGMENT = gql(`
  fragment CartFragment on Cart {
    buyerIdentity {
      customer {
        id
      }
    }
  }
`);

export const cartHandlers = createCartServerHandlers({ fragment: CART_FRAGMENT });
