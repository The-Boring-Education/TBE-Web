---
status: proposed
---

# DSA Yatra and On-Campus are one-time products whose access lives in access records

DSA Yatra and On-Campus are sold as One-Time Products: one plan each, paid once, lifetime access. Unlike interview sheets and courses, their access is not inferred from a successful payment for a plan key; it is held in Access Records. We chose this for three reasons:

- admins must be able to grant and revoke access without a payment
- people who bought time-limited DSA Yatra and On-Campus plans must be grandfathered to lifetime access
- the On-Campus paywalls must not depend on which plan key a learner happened to buy

The product catalog in code fixes each product's pricing model. The per-environment plan catalog only supplies prices and copy, so a time-limited plan left active can never sell lifetime access.

## Considered Options

- **Payment-based ownership, as for interview sheets.** Rejected: there is no way to grant or revoke without faking payments, and past On-Campus purchases use four different plan keys.
- **Plan-driven model**, where each plan's access type and duration (editable in Admin) decide what a purchase grants. Rejected: one admin edit or a forgotten active plan could sell lifetime access at a one-month price, and "one-time" would stop being a guarantee at the product level.
- **Falling back to successful payments when no Access Record exists.** Rejected: a revoke must always take effect. #1412 already removed this fallback, and the one-time backfill repairs the few past purchases that have no record.

## Consequences

- The access check branches on where a product's access lives (Access Records or payments), not on whether the product expires.
- Coupons match plan keys only, so plan keys must be unique across products: DSA Yatra uses `lifetime` and On-Campus uses `oncampus`.
- The one-time backfill must run in Prod before #1412's expiry enforcement is released there. Otherwise grandfathered learners lose access at deploy.
