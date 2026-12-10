import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { orderSavings } from "../app/lib/order-savings.ts";

const rands = (amount: string) => ({ amount, currencyCode: "ZAR" });
// One line per amount, each with one discount allocation.
const lines = (...amounts: string[]) => ({
  nodes: amounts.map((amount) => ({ discountAllocations: [{ allocatedAmount: rands(amount) }] })),
});

describe("orderSavings", () => {
  test("a code: what it saved, and the code", () => {
    assert.deepEqual(
      orderSavings({
        lineItems: lines("189.9"),
        discountApplications: { nodes: [{ __typename: "DiscountCodeApplication", code: "CLUB10" }] },
      }),
      { amount: rands("189.90"), reasons: [{ kind: "code", label: "CLUB10" }] },
    );
  });

  test("an automatic discount: what it saved, and its name", () => {
    assert.deepEqual(
      orderSavings({
        lineItems: lines("150.0"),
        discountApplications: {
          nodes: [{ __typename: "AutomaticDiscountApplication", title: "Kit deal" }],
        },
      }),
      { amount: rands("150.00"), reasons: [{ kind: "automatic", label: "Kit deal" }] },
    );
  });

  test("a code and an automatic discount together: both, in order", () => {
    const { reasons } = orderSavings({
      lineItems: lines("300.0"),
      discountApplications: {
        nodes: [
          { __typename: "AutomaticDiscountApplication", title: "Kit deal" },
          { __typename: "DiscountCodeApplication", code: "CLUB10" },
        ],
      },
    });
    assert.deepEqual(reasons, [
      { kind: "automatic", label: "Kit deal" },
      { kind: "code", label: "CLUB10" },
    ]);
  });

  test("the same discount on several lines is named once", () => {
    const { reasons } = orderSavings({
      lineItems: lines("40.0"),
      discountApplications: {
        nodes: [
          { __typename: "DiscountCodeApplication", code: "CLUB10" },
          { __typename: "DiscountCodeApplication", code: "CLUB10" },
        ],
      },
    });
    assert.deepEqual(reasons, [{ kind: "code", label: "CLUB10" }]);
  });

  test("a staff discount or a script has a title: shown, as other", () => {
    const { reasons } = orderSavings({
      lineItems: lines("10.0"),
      discountApplications: {
        nodes: [
          { __typename: "ManualDiscountApplication", title: "Damaged box" },
          { __typename: "ScriptDiscountApplication", title: "Old script" },
        ],
      },
    });
    assert.deepEqual(reasons, [
      { kind: "other", label: "Damaged box" },
      { kind: "other", label: "Old script" },
    ]);
  });

  test("nothing saved: no amount and no reasons", () => {
    assert.deepEqual(
      orderSavings({
        lineItems: lines("0.0"),
        discountApplications: { nodes: [] },
      }),
      { amount: null, reasons: [] },
    );
  });

  test("missing fields are nothing saved, never an error", () => {
    assert.deepEqual(orderSavings({}), { amount: null, reasons: [] });
    assert.deepEqual(
      orderSavings({ lineItems: null, shippingDiscountAllocations: null, discountApplications: null }),
      { amount: null, reasons: [] },
    );
    assert.deepEqual(orderSavings({ lineItems: { nodes: [{ discountAllocations: null }] } }), {
      amount: null,
      reasons: [],
    });
  });

  test("an application with no code or title is skipped", () => {
    const { reasons } = orderSavings({
      lineItems: lines("5.0"),
      discountApplications: {
        nodes: [{ __typename: "DiscountCodeApplication", code: "  " }, { __typename: "Unknown" }],
      },
    });
    assert.deepEqual(reasons, []);
  });

  test("the total adds up every line's discount, in cents", () => {
    const { amount } = orderSavings({ lineItems: lines("10.10", "20.20", "0.0") });
    assert.deepEqual(amount, rands("30.30"));
  });

  test("a discount on shipping counts too", () => {
    const { amount } = orderSavings({
      lineItems: lines("100.0"),
      shippingDiscountAllocations: [{ allocatedAmount: rands("80.0") }],
    });
    assert.deepEqual(amount, rands("180.00"));
  });

  test("a line with two discounts, a product one and an order-level one, counts both", () => {
    const { amount } = orderSavings({
      lineItems: {
        nodes: [
          {
            discountAllocations: [{ allocatedAmount: rands("150.0") }, { allocatedAmount: rands("79.9") }],
          },
        ],
      },
    });
    assert.deepEqual(amount, rands("229.90"));
  });
});
