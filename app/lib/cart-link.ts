import { gql, type StorefrontClient } from "@shopify/hydrogen";

/**
 * Links a signed-in customer's cart to them when Hydrogen's own sync missed it.
 *
 * Hydrogen attaches the customer when it creates a cart for a signed-in
 * shopper, and again at sign-in. Neither covers a cart that already existed
 * but had expired or been checked out: at sign-in the sync fails ("The
 * specified cart does not exist") and the next cart is created without the
 * customer. Shopify then judges a members-only code as if for a guest, and the
 * checkout opens without the customer's details. This runs on page loads, so the
 * cart is linked by the time the shopper sees it.
 */
const CART_LINK_CUSTOMER = gql(`
  mutation CartLinkCustomer($cartId: ID!, $customerAccessToken: String!) {
    cartBuyerIdentityUpdate(
      cartId: $cartId
      buyerIdentity: { customerAccessToken: $customerAccessToken }
    ) {
      cart {
        id
      }
      userErrors {
        message
      }
    }
  }
`);

type LinkableCart = {
  id?: string | null;
  buyerIdentity?: { customer?: { id: string } | null } | null;
};

/** The cart's id when it could need linking: there is a cart, and it has no customer. */
export function cartIdNeedingCustomer(cart: LinkableCart | null | undefined): string | null {
  return cart?.id && !cart.buyerIdentity?.customer?.id ? cart.id : null;
}

/** Returns true when Shopify linked the cart. Never throws: an unlinked cart still works. */
export async function linkCartToCustomer(
  storefrontClient: StorefrontClient,
  cartId: string,
  customerAccessToken: string,
): Promise<boolean> {
  try {
    const { data, errors } = await storefrontClient.graphql(CART_LINK_CUSTOMER, {
      variables: { cartId, customerAccessToken },
    });
    return Boolean(!errors && data?.cartBuyerIdentityUpdate?.cart && !data.cartBuyerIdentityUpdate.userErrors.length);
  } catch {
    return false;
  }
}
