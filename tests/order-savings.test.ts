import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { orderSavings } from "../app/lib/order-savings.ts";

const rands = (amount: string) => ({ amount, currencyCode: "ZAR" });

describe("orderSavings", () => {
  test("a code: what it saved, and the code", () => {
    assert.deepEqual(
      orderSavings({
        discountInformation: { totalDiscounts: rands("189.9") },
        discountApplications: { nodes: [{ __typename: "DiscountCodeApplication", code: "CLUB10" }] },
      }),
      { amount: rands("189.9"), reasons: [{ kind: "code", label: "CLUB10" }] },
    );
  });

  test("an automatic discount: what it saved, and its name", () => {
    assert.deepEqual(
      orderSavings({
        discountInformation: { totalDiscounts: rands("150.0") },
        discountApplications: {
          nodes: [{ __typename: "AutomaticDiscountApplication", title: "Kit deal" }],
        },
      }),
      { amount: rands("150.0"), reasons: [{ kind: "automatic", label: "Kit deal" }] },
    );
  });

  test("a code and an automatic discount together: both, in order", () => {
    const { reasons } = orderSavings({
      discountInformation: { totalDiscounts: rands("300.0") },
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
      discountInformation: { totalDiscounts: rands("40.0") },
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
      discountInformation: { totalDiscounts: rands("10.0") },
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
        discountInformation: { totalDiscounts: rands("0.0") },
        discountApplications: { nodes: [] },
      }),
      { amount: null, reasons: [] },
    );
  });

  test("missing fields are nothing saved, never an error", () => {
    assert.deepEqual(orderSavings({}), { amount: null, reasons: [] });
    assert.deepEqual(orderSavings({ discountInformation: null, discountApplications: null }), {
      amount: null,
      reasons: [],
    });
    assert.deepEqual(orderSavings({ discountInformation: { totalDiscounts: null } }), {
      amount: null,
      reasons: [],
    });
  });

  test("an application with no code or title is skipped", () => {
    const { reasons } = orderSavings({
      discountInformation: { totalDiscounts: rands("5.0") },
      discountApplications: {
        nodes: [{ __typename: "DiscountCodeApplication", code: "  " }, { __typename: "Unknown" }],
      },
    });
    assert.deepEqual(reasons, []);
  });
});
