# Frontend Acceptance Checklist

Status reflects the current frontend-only implementation as of 2026-12-07. “Complete” means the visible mock interaction exists in client state; it does not mean data persists after refresh.

## Completed

- [x] React routes for login, dashboard, booking, customers, customer profile, orders, measurements, settings, and cutting schedule.
- [x] Unified customer-to-order booking form; existing customer search and booking prefill; reuse from history remains available.
- [x] Search by customer name/mobile; customer edit dialog with basic validation.
- [x] Fourteen centralized garment categories; multi-select; repeated garment lines; independent quantity, price, measurements, fitting, instructions, and cutting status.
- [x] Standard/sample measurement mode, inches/centimetres, garment-specific button options, and kurta measurement diagram with all nine field labels.
- [x] Provisional demo rates are visibly identified; order totals, line totals, advance, balance, and payment status calculate in frontend state.
- [x] Kolkata-local booking date, configurable default delivery days, delivery date validation, derived delivery-minus-three cutting date.
- [x] Booking review dialog before saving an explicitly temporary mock order.
- [x] Measurement versions append without overwriting old versions; orders retain their measurement version IDs.
- [x] Cutting schedule has per-garment completion, date filtering, overdue/today/upcoming/completed filters, and urgency ordering.
- [x] Dashboard surfaces urgent cutting tasks and order/delivery counts; orders can update status and delivery date.
- [x] Empty states, booking validation, temporary-data labels, keyboard focus styling, and mobile navigation drawer.

## Partially completed

- [ ] Responsive acceptance at 1440, 1280, 768, 390, and 360 px: CSS breakpoints and contained table scrolling are implemented, but browser visual/device testing has not been performed in this environment.
- [ ] Order detail/edit: detail preview, status, and delivery date are editable; there is no dedicated full order editor for garments, measurements, or payment history.
- [ ] Measurement history view/reuse is present; explicit version numbering/source-order browsing is not.
- [ ] Payment totals/status are shown; a chronological payment ledger is absent from mock data.
- [ ] Garment illustrations now distinguish categories with separate silhouettes, but are lightweight inline SVGs and need tailor review for production terminology and shape accuracy.
- [ ] Settings edits are in memory for the current session; catalogue editing, staff management, and backup are informational/backend-dependent.
- [ ] Login is a UI demonstration accepting any non-empty credentials; it is not authentication.
- [ ] Mock changes are lost on refresh; no permanent-save claim is made.

## Missing / future backend integration

- [ ] Persistent customer, order, measurement, cutting, payment, and settings storage.
- [ ] Real authentication, user roles, staff management, password recovery, and audit history.
- [ ] Payment history and verified financial records.
- [ ] Reliable unique slip-number allocation across concurrent staff/users.
- [ ] Server-side backup/export, recovery, and data access controls.
- [ ] Client-approved garment price list; current catalogue charges are provisional demo values.
- [ ] Production validation of sample measurement terminology/diagram positions and garment drawings by the tailoring team.

## Remaining UI decisions

- [ ] Confirm whether a booking should support multiple separate lines of the same garment with different measurements, or use quantity on one line.
- [ ] Confirm customer address/contact fields and the final mobile-number validation rules for the shop’s service area.
- [ ] Confirm the wording and operational meanings of order statuses and cutting completion.
