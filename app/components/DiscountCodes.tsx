import { useId } from "react";

import { useCart, useCartForm } from "~/lib/cart";
import { CODE_STATUS_TEXT, cartCodes, type CodeStatus } from "~/lib/discount-codes";

const statusClass: Record<CodeStatus, string> = {
  checking: "text-on-surface-secondary",
  applied: "text-success",
  "confirmed-at-checkout": "text-on-surface-secondary",
  "not-applicable": "text-critical",
};

const buttonClass =
  "rounded-button button-outline focus-visible:outline-accent inline-flex h-11 shrink-0 cursor-pointer items-center justify-center px-4 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

/**
 * The discount code field, and each code with what Shopify said about it. One code
 * is applied or removed at a time; Hydrogen keeps the others.
 */
export function DiscountCodes() {
  const { formProps, register } = useCartForm();
  const codes = useCart((state) => state.data.discountCodes);
  const pending = useCart((state) => state.pending.discountCodes);
  // A cart linked to a signed-in customer carries their email: Shopify knows who's buying.
  // A signed-in customer, or a buyer who has given an email: Shopify can then
  // judge a members-only code in the cart itself.
  const buyerKnown = useCart((state) =>
    Boolean(state.data.buyerIdentity?.customer?.id || state.data.buyerIdentity?.email),
  );
  const codeErrors = useCart((state) => state.errors.discountCodes);
  const inputId = useId();
  const listed = cartCodes(codes, pending, buyerKnown);

  return (
    <section aria-label="Discount codes" className="grid gap-2">
      <form
        {...formProps({
          afterSubmit: (event) => (event.currentTarget as HTMLFormElement | null)?.reset(),
        })}
        className="flex items-end gap-2"
      >
        <div className="grid flex-1 gap-1">
          <label htmlFor={inputId} className="text-on-surface text-sm font-medium">
            Discount code
          </label>
          <input
            id={inputId}
            {...register("discountCode", { defaultValue: "" })}
            required
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="rounded-input border-border bg-surface text-on-surface h-11 w-full border px-3 text-sm"
          />
        </div>
        <button type="submit" {...register("discount-apply")} className={buttonClass}>
          Apply
        </button>
      </form>
      {listed.length > 0 ? (
        <ul role="list" className="grid gap-2" aria-live="polite">
          {listed.map(({ code, status }) => {
            const message = codeErrors.get(code)?.userErrors[0]?.message;
            return (
              <li
                key={code}
                className="border-border flex items-center justify-between gap-3 rounded border px-3 py-2"
                data-code={code}
                data-code-status={status}
                {...(status === "checking" ? { "aria-busy": "true" } : {})}
              >
                <div className="min-w-0">
                  <p className="text-on-surface text-sm font-medium">{code}</p>
                  <p className={`text-xs ${statusClass[status]}`}>{CODE_STATUS_TEXT[status]}</p>
                  {message ? <p className="text-critical text-xs">{message}</p> : null}
                </div>
                <form {...formProps()}>
                  <input type="hidden" {...register("discountCode", { value: code })} />
                  <button
                    type="submit"
                    {...register("discount-remove")}
                    disabled={status === "checking"}
                    className="text-on-surface-secondary hover:text-on-surface cursor-pointer text-xs underline underline-offset-4 disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label={`Remove code ${code}`}
                  >
                    Remove
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
