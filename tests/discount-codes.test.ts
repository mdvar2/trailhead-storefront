import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  CODE_STATUS_TEXT,
  cartCodes,
  codeStatus,
  isMembersCode,
} from "../app/lib/discount-codes.ts";

const known = { buyerKnown: true };
const guest = { buyerKnown: false };

describe("codeStatus: before Shopify answers", () => {
  test("a new code is checking, though it reads applicable: false", () => {
    assert.equal(codeStatus({ code: "WINTER", applicable: false, pending: true, ...known }), "checking");
  });

  test("a code being re-checked is checking, even if it was applicable", () => {
    assert.equal(codeStatus({ code: "WINTER", applicable: true, pending: true, ...known }), "checking");
  });

  test("a members' code in flight is checking, not confirmed at checkout", () => {
    assert.equal(codeStatus({ code: "CLUB10", applicable: false, pending: true, ...guest }), "checking");
  });

  test("never says applied before Shopify answers", () => {
    for (const applicable of [true, false, null, undefined]) {
      for (const buyerKnown of [true, false]) {
        const status = codeStatus({ code: "WINTER", applicable, pending: true, buyerKnown });
        assert.notEqual(status, "applied");
      }
    }
  });
});

describe("codeStatus: after Shopify answers", () => {
  test("applicable is applied", () => {
    assert.equal(codeStatus({ code: "WINTER", applicable: true, pending: false, ...known }), "applied");
  });

  test("not applicable is not applicable", () => {
    assert.equal(
      codeStatus({ code: "WINTER", applicable: false, pending: false, ...known }),
      "not-applicable",
    );
  });

  test("no answer at all is not applicable, never applied", () => {
    assert.equal(
      codeStatus({ code: "WINTER", applicable: null, pending: false, ...known }),
      "not-applicable",
    );
    assert.equal(
      codeStatus({ code: "WINTER", applicable: undefined, pending: false, ...known }),
      "not-applicable",
    );
  });

  test("an ordinary code for a guest is Shopify's answer", () => {
    assert.equal(codeStatus({ code: "WINTER", applicable: true, pending: false, ...guest }), "applied");
    assert.equal(
      codeStatus({ code: "WINTER", applicable: false, pending: false, ...guest }),
      "not-applicable",
    );
  });
});

describe("codeStatus: a members' code", () => {
  test("for a guest, applicable, is confirmed at checkout, not applied", () => {
    assert.equal(
      codeStatus({ code: "CLUB10", applicable: true, pending: false, ...guest }),
      "confirmed-at-checkout",
    );
  });

  test("for a guest, not applicable, is still confirmed at checkout: a member may be a guest", () => {
    assert.equal(
      codeStatus({ code: "CLUB10", applicable: false, pending: false, ...guest }),
      "confirmed-at-checkout",
    );
  });

  test("for a signed-in member, Shopify said applicable: applied", () => {
    assert.equal(codeStatus({ code: "CLUB10", applicable: true, pending: false, ...known }), "applied");
  });

  test("for a signed-in customer who isn't a member: not applicable", () => {
    assert.equal(
      codeStatus({ code: "CLUB10", applicable: false, pending: false, ...known }),
      "not-applicable",
    );
  });

  test("is matched without case, as Shopify matches codes", () => {
    assert.equal(
      codeStatus({ code: "club10", applicable: true, pending: false, ...guest }),
      "confirmed-at-checkout",
    );
    assert.equal(isMembersCode(" Club10 "), true);
    assert.equal(isMembersCode("CLUB100"), false);
  });

  test("uses the list it's given", () => {
    assert.equal(
      codeStatus({ code: "CLUB10", applicable: true, pending: false, ...guest }, []),
      "applied",
    );
    assert.equal(
      codeStatus({ code: "VIP", applicable: true, pending: false, ...guest }, ["VIP"]),
      "confirmed-at-checkout",
    );
  });
});

describe("the words", () => {
  test("each status has its own words, and only applied says Applied", () => {
    assert.equal(CODE_STATUS_TEXT.applied, "Applied");
    assert.equal(CODE_STATUS_TEXT.checking, "Checking…");
    assert.equal(CODE_STATUS_TEXT["confirmed-at-checkout"], "Members' code: confirmed at checkout");
    assert.equal(CODE_STATUS_TEXT["not-applicable"], "Doesn't apply to this cart");
    const others = Object.entries(CODE_STATUS_TEXT).filter(([status]) => status !== "applied");
    for (const [, text] of others) assert.doesNotMatch(text, /^applied/i);
  });
});

describe("cartCodes", () => {
  test("keeps every code, in the cart's order, each with its own status", () => {
    const codes = [
      { code: "WINTER", applicable: true },
      { code: "CLUB10", applicable: false },
      { code: "OLD", applicable: false },
    ];
    assert.deepEqual(cartCodes(codes, new Set(), true), [
      { code: "WINTER", status: "applied" },
      { code: "CLUB10", status: "not-applicable" },
      { code: "OLD", status: "not-applicable" },
    ]);
  });

  test("a code being applied shows as checking, beside the codes already there", () => {
    const codes = [{ code: "WINTER", applicable: true }];
    assert.deepEqual(cartCodes(codes, new Set(["CLUB10"]), false), [
      { code: "WINTER", status: "applied" },
      { code: "CLUB10", status: "checking" },
    ]);
  });

  test("a pending code the cart already lists isn't listed twice, whatever its case", () => {
    const codes = [{ code: "CLUB10", applicable: false }];
    assert.deepEqual(cartCodes(codes, new Set(["club10"]), true), [
      { code: "CLUB10", status: "checking" },
    ]);
  });

  test("a code being removed is checking until Shopify answers", () => {
    const codes = [
      { code: "WINTER", applicable: true },
      { code: "OLD", applicable: false },
    ];
    assert.deepEqual(cartCodes(codes, new Set(["OLD"]), true), [
      { code: "WINTER", status: "applied" },
      { code: "OLD", status: "checking" },
    ]);
  });

  test("no codes is an empty list", () => {
    assert.deepEqual(cartCodes([], new Set(), false), []);
  });
});
