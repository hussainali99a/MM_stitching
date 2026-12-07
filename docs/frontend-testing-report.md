# Frontend Testing Report

Run date: 2026-12-07  
Scope: frontend source and current local mock state only. No backend or Supabase access was used.

## Automated checks

| Check | Result | Evidence |
|---|---|---|
| TypeScript + production bundle | PASS | `npm.cmd run build` completes `tsc -b` and Vite production build. |
| Cutting priority and date smoke test | PASS | `npm.cmd run test:cutting` checks overdue-first ordering, oldest due date ordering, today/upcoming/completed ordering, task classification, delivery-minus-three, and calendar year rollover. |
| Oxlint | PASS WITH WARNINGS | `npm.cmd run lint` exits successfully. Existing warnings remain for context Fast Refresh exports, `Date.now()` in booking event/helper paths, and booking state initialization in effects. No lint errors. |
| Patch whitespace | PASS | `git diff --check` reports no whitespace errors. |

## Requirement checks performed

- **Routes:** inspected `App.tsx` route configuration and sidebar route targets; the cutting page is registered at `/cutting`. The build compiles all routed pages.
- **Booking:** reviewed controlled state, validation, customer lookup, 14-category selection, repeated garment lines, per-garment measurement fields/units/fitting/button options, review dialog, amount calculations, and mock-only save behavior. Existing customer selection does not silently copy an old order; explicit history reuse remains available.
- **Dates:** tested date-only arithmetic across a year boundary. Booking defaults use the shop setting; cutting date is derived from delivery date in the booking review, order list, dashboard, and cutting schedule.
- **Measurements:** save logic avoids adding an identical version twice and creates a new version when values change; each saved order retains a measurement-version ID.
- **Cutting schedule:** tested classification and sorting with overdue tasks at different dates, a task due today, an upcoming task, and a completed task. Completion updates one garment in frontend state; tasks derive from existing order garments, so rerendering does not create duplicate task records.
- **Search/actions:** inspected customer, order, and measurement filters; customer edit dialog now saves to context; order status/delivery controls update context; order and WhatsApp actions open previews.
- **Empty/error states:** checked booking validation, customer/order/measurement/cutting empty states, and temporary mock-data messaging in the UI.
- **Payments/settings:** booking totals/status recalculate in state. Payment ledger, catalogue editing, authentication, and export are explicitly marked incomplete or future integration items.

## Responsive review and limits

CSS breakpoints cover 1100, 820, 560, and 380 px. Layout rules were reviewed for 1440, 1280, 768, 390, and 360 px behavior: sidebar becomes a drawer on tablet/mobile, booking grids collapse, garment cards use fewer columns, and tables scroll inside their own wrappers.

Pixel-level browser verification was not available: no browser executable or browser automation package is installed in this workspace. Therefore the requested viewport sizes are code-reviewed, not screenshot-tested. Table contents remain horizontally scrollable on narrow screens. A follow-up visual pass in a browser is still recommended.

## Known limitations

- UI changes are session-only React context data and reset on refresh.
- Seeded customers/orders/payment amounts are illustrative mock records, not shop records.
- Current garment rates are provisional demo values pending the approved price list.
- Payment history is not modeled; current mock data stores advance, balance, total, and status only.
- Login is a mock form, and backup/export/staff management need backend services.
- A tailoring team should validate the diagram’s measurement positions and the distinct inline garment illustrations before operational print/use.
