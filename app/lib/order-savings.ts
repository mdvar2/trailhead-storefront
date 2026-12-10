/**
 * What an order saved, and why, from the Customer Account API's order. No React
 * and no Shopify here: the account page passes in what the API returned.
 */

type Money = { amount: string; currencyCode: string };

type Application =
  | { __typename: "DiscountCodeApplication"; code: string }
  | { __typename: "AutomaticDiscountApplication"; title: string }
  | { __typename: "ManualDiscountApplication"; title: string }
  | { __typename: "ScriptDiscountApplication"; title: string }
  | { __typename?: string };

// The live Customer Account API (2026-10) has no `Order.discountInformation`,
// though Hydrogen's bundled schema lists it; the query fails with "Field
// 'discountInformation' doesn't exist on type 'Order'". The total is therefore
// added up here from every discount allocation: each line's (product discounts,
// and order-level discounts such as CLUB10, which Shopify spreads across the
// lines) plus any on shipping. `LineItem.totalDiscount` is not enough: it is
// 0.0 on an order whose only discount is order-level.
export type OrderSavingsSource = {
  lineItems?: {
    nodes?: readonly { discountAllocations?: readonly { allocatedAmount?: Money | null }[] | null }[] | null;
  } | null;
  shippingDiscountAllocations?: readonly { allocatedAmount?: Money | null }[] | null;
  discountApplications?: { nodes?: readonly Application[] | null } | null;
};

export type Saving = { kind: "code" | "automatic" | "other"; label: string };

export type OrderSavings = {
  /** The total saved, or `null` when nothing was. */
  amount: Money | null;
  /** Why, in the order Shopify applied them, each named once. */
  reasons: Saving[];
};

function reasonFor(application: Application): Saving | null {
  if ("code" in application && typeof application.code === "string" && application.code.trim()) {
    return { kind: "code", label: application.code.trim() };
  }
  if ("title" in application && typeof application.title === "string" && application.title.trim()) {
    const kind = application.__typename === "AutomaticDiscountApplication" ? "automatic" : "other";
    return { kind, label: application.title.trim() };
  }
  return null;
}

function totalSaved(order: OrderSavingsSource): Money | null {
  const parts = [
    ...(order.lineItems?.nodes ?? []).flatMap((line) =>
      (line.discountAllocations ?? []).map((allocation) => allocation.allocatedAmount),
    ),
    ...(order.shippingDiscountAllocations ?? []).map((allocation) => allocation.allocatedAmount),
  ].filter((money): money is Money => Boolean(money));
  if (parts.length === 0) return null;

  // Sum in cents so R10.10 + R20.20 is R30.30, not R30.299999.
  const cents = parts.reduce((sum, money) => sum + Math.round(Number(money.amount) * 100), 0);
  if (!(cents > 0)) return null;
  return { amount: (cents / 100).toFixed(2), currencyCode: parts[0].currencyCode };
}

export function orderSavings(order: OrderSavingsSource): OrderSavings {
  const amount = totalSaved(order);

  const reasons: Saving[] = [];
  for (const application of order.discountApplications?.nodes ?? []) {
    const reason = reasonFor(application);
    if (!reason) continue;
    const seen = reasons.some(
      (existing) => existing.kind === reason.kind && existing.label === reason.label,
    );
    if (!seen) reasons.push(reason);
  }

  return { amount, reasons };
}
