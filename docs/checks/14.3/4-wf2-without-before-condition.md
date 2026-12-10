# Check 4: WF2 without its "before" condition sends a second email

WF2 ("Low stock: tell the warehouse once per drop") emails only when
`inventoryQuantityPrior >= 5` and `productVariant.inventoryQuantity < 5`: the
variant has just crossed the line.

1. The "Inventory quantity prior ≥ 5" criterion was deleted and the change
   applied, leaving only "inventory quantity < 5". The condition's description
   was marked as temporary for the check: `4-wf2-without-before-condition.png`.
2. Ridgeline Rain Jacket S was already low: it was at 4, after the second drop's
   email (6 → 4). One guest order took it to 3: `4-guest-order-4-to-3.png`.
3. The run's condition was true ("inventory quantity = 3 … is less than 5") and
   the email step ran: `4-wf2-run-4-to-3-condition-true.png`.
4. A second "is down to 3" email arrived, "Before: 4 Now: 3". This is the email
   the "before" condition exists to stop. Gmail threaded it under the first
   drop's "Before: 6 Now: 3": `4-second-email-4-to-3.png`.

Undone by adding "Inventory quantity prior ≥ 5" back, restoring the original
description and applying it: `4-wf2-restored.png`. With the condition in place,
the same kind of sale (3 → 2) ran with the condition false and sent nothing:
`docs/evidence/14.3/wf2-run-already-low-3-to-2-no-email.png`.
