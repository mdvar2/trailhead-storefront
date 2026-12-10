import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { cartIdNeedingCustomer } from "../app/lib/cart-link.ts";

describe("cartIdNeedingCustomer", () => {
  test("a cart without a customer could need linking", () => {
    assert.equal(cartIdNeedingCustomer({ id: "gid://shopify/Cart/1", buyerIdentity: { customer: null } }), "gid://shopify/Cart/1");
    assert.equal(cartIdNeedingCustomer({ id: "gid://shopify/Cart/1" }), "gid://shopify/Cart/1");
  });

  test("a cart already linked is left alone", () => {
    assert.equal(
      cartIdNeedingCustomer({ id: "gid://shopify/Cart/1", buyerIdentity: { customer: { id: "gid://shopify/Customer/9" } } }),
      null,
    );
  });

  test("no cart, nothing to link", () => {
    assert.equal(cartIdNeedingCustomer(null), null);
    assert.equal(cartIdNeedingCustomer(undefined), null);
    assert.equal(cartIdNeedingCustomer({ id: null }), null);
  });
});
