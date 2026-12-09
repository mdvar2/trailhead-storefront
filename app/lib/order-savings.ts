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

export type OrderSavingsSource = {
  discountInformation?: { totalDiscounts?: Money | null } | null;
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

export function orderSavings(order: OrderSavingsSource): OrderSavings {
  const total = order.discountInformation?.totalDiscounts;
  const amount = total && Number(total.amount) > 0 ? total : null;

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
