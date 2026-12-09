/**
 * What the cart says about each discount code. No React and no Shopify here: the
 * cart passes in what Shopify answered and what's still in flight.
 */

/**
 * Codes whose answer depends on who's buying. Shopify's discount decides who
 * qualifies (CLUB10's customer segment); this list only says the cart can't
 * know the answer until Shopify knows the buyer.
 */
export const MEMBERS_CODES: readonly string[] = ["CLUB10"];

export type CodeStatus = "checking" | "applied" | "confirmed-at-checkout" | "not-applicable";

export type CodeInput = {
  /** The code as typed, or as the cart returned it. */
  code: string;
  /** Shopify's answer. A new code reads `false` until Shopify answers. */
  applicable: boolean | null | undefined;
  /** An apply or remove for this code is still in flight. */
  pending: boolean;
  /** The cart is linked to a signed-in customer, so Shopify knows who's buying. */
  buyerKnown: boolean;
};

export function isMembersCode(code: string, membersCodes: readonly string[] = MEMBERS_CODES) {
  const wanted = code.trim().toUpperCase();
  return membersCodes.some((members) => members.toUpperCase() === wanted);
}

export function codeStatus(
  input: CodeInput,
  membersCodes: readonly string[] = MEMBERS_CODES,
): CodeStatus {
  // First: until Shopify answers, `applicable` is meaningless.
  if (input.pending) return "checking";
  // Shopify can't judge a members' code for an anonymous cart; checkout will, once it has the email.
  if (!input.buyerKnown && isMembersCode(input.code, membersCodes)) return "confirmed-at-checkout";
  return input.applicable === true ? "applied" : "not-applicable";
}

export const CODE_STATUS_TEXT: Record<CodeStatus, string> = {
  checking: "Checking…",
  applied: "Applied",
  "confirmed-at-checkout": "Members' code: confirmed at checkout",
  "not-applicable": "Doesn't apply to this cart",
};

type CartCode = { code: string; applicable?: boolean | null };

/**
 * Every code the cart should list, in the cart's order, plus codes still being
 * applied that the cart doesn't have yet. Codes compare without case, as Shopify's do.
 */
export function cartCodes(
  codes: readonly CartCode[],
  pending: ReadonlySet<string>,
  buyerKnown: boolean,
  membersCodes: readonly string[] = MEMBERS_CODES,
): Array<{ code: string; status: CodeStatus }> {
  const isPending = (code: string) =>
    [...pending].some((pendingCode) => pendingCode.toUpperCase() === code.toUpperCase());
  const listed = codes.map((entry) => ({
    code: entry.code,
    status: codeStatus(
      { code: entry.code, applicable: entry.applicable, pending: isPending(entry.code), buyerKnown },
      membersCodes,
    ),
  }));
  const known = new Set(codes.map((entry) => entry.code.toUpperCase()));
  const added = [...pending]
    .filter((code) => !known.has(code.toUpperCase()))
    .map((code) => ({ code, status: "checking" as const }));
  return [...listed, ...added];
}
