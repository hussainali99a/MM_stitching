# Frontend Audit — M.M Stitching

Audit date: 2026-12-07  
Scope: current React/Vite frontend and current working tree. All records are in-memory mock data; no backend or browser persistence was found.

## Project and implementation baseline

- Stack: React 19, TypeScript 7, Vite 8, React Router 7, Tailwind CSS 4, Lucide React. No additional dependency is needed for the audited work.
- Routes: `/login`, `/dashboard`, `/booking`, `/customers`, `/customers/:customerId`, `/orders`, `/measurements`, `/settings`; `/` redirects to dashboard. No cutting route is registered in the working tree.
- Shared code: `AppLayout`, `AppContext`, centralized garment catalogue, types, and Kolkata-safe date helpers.
- Existing interaction coverage: session-state customer/order creation, customer and order search, order status/delivery updates, measurement reuse, booking validation, garment quantities/prices, payment calculations, settings form controls, responsive mobile drawer.
- Baseline `npm.cmd run build`: PASS (TypeScript and Vite production build).
- No `AGENTS.md` instructions were found. The working tree already contains uncommitted edits, including removal of `CuttingSchedule.tsx` and its route; the audit reflects that state and does not assume those edits are disposable.

## Requirement status

Legend: **COMPLETE**, **PARTIALLY COMPLETE**, **MISSING**, **NEEDS IMPROVEMENT**.

### A. Dashboard

| Requirement | Status | Finding |
|---|---|---|
| Total customers and orders | PARTIALLY COMPLETE | Customers and active orders are shown; total orders are not separately shown. |
| Pending, in-progress, ready, overdue orders | PARTIALLY COMPLETE | Pending, ready, overdue delivery and active counts exist; in-progress has no separate count. |
| Today's deliveries and recent orders | COMPLETE | Delivery list and recent bookings render from mock state. |
| Today's/pending/overdue/upcoming cutting tasks | MISSING | Cutting module and cutting fields are absent. |
| Urgency hierarchy | NEEDS IMPROVEMENT | Delivery and cutting priorities are not clearly prioritized. |

### B. Customer management

| Requirement | Status | Finding |
|---|---|---|
| Listing and search by first name, surname, mobile | COMPLETE | Field selector and case-insensitive/name/mobile filtering work with mock data. |
| Profile and previous order/measurement/delivery history | PARTIALLY COMPLETE | Profile shows history; order action and edit controls are inert; measurement records do not link to their source order. |
| Edit customer information | MISSING | Edit buttons have no action. |
| Start booking for existing customer | COMPLETE | Booking query parameter preselects customer; profile/list actions navigate to booking. |

### C. New booking

| Requirement | Status | Finding |
|---|---|---|
| One continuous customer-to-order workflow | COMPLETE | Customer, dates, garments, measurements, fitting, instructions, and billing are one form. |
| Preserve values across form sections | COMPLETE | Controlled component state retains values while scrolling. |
| Existing customer selection and prior data reuse | PARTIALLY COMPLETE | Search and explicit reuse routes exist; selecting a customer automatically copies the previous order's garments, which may be surprising. |
| Review before saving | PARTIALLY COMPLETE | Billing summary exists, but there is no confirmation/review step or dialog. |
| Save frontend-only booking without persistence claims | PARTIALLY COMPLETE | Order is in context state and feedback says mock; data resets on reload. Measurement-save behavior can append duplicate versions on repeated clicks. |

### D. Booking dates

| Requirement | Status | Finding |
|---|---|---|
| Shop-local booking date default | COMPLETE | Uses `Asia/Kolkata` date helper. |
| Delivery date default +15 calendar days | PARTIALLY COMPLETE | Current literal is 15, but it does not use the editable settings default. |
| Editable delivery date | COMPLETE | Controlled date field. |
| Cutting date = delivery -3 days and updates when delivery changes | MISSING | Removed from current booking/type/context state. |
| Avoid UTC/local date shifts | COMPLETE | Date helpers parse/format date-only values with UTC arithmetic. |

### E. Garment catalogue

| Requirement | Status | Finding |
|---|---|---|
| All 14 categories; multi-select; selected highlight/check; custom Other name | COMPLETE | Catalogue and selection controls exist. “Add Another Garment” duplicates the last selected type, but order supports only one selection per type. |
| Individual, consistent garment illustrations | NEEDS IMPROVEMENT | One generic SVG is reused and recolored by a few category groups; garments do not have distinct silhouettes. |
| Garment label and stitching price | PARTIALLY COMPLETE | Name and current hardcoded values are visible. The price list has not been verified as client-approved, despite a local note that prices are in config. |
| Centralized mock price data, clearly marked placeholders until approval | NEEDS IMPROVEMENT | Values are centralized but appear as actual prices and are used in payment totals. |

### F. Individual garment measurements

| Requirement | Status | Finding |
|---|---|---|
| Garment-specific fields and independent values | COMPLETE | Each selected garment gets separate fields from catalogue config. |
| Inches/cm with explicit labels | COMPLETE | Per-garment unit selector and input suffixes. |
| Instructions and independent fitting | COMPLETE | Present per garment. |
| Kurta Normal/Fancy and Pathani Normal/Clip button options only | COMPLETE | Correctly limited to those two types. |
| Add/update measurement actions | PARTIALLY COMPLETE | “Save Measurements” appends versions; “Update Measurements” only shows a static message and does not update a selected version. |

### G. Sample measurement

| Requirement | Status | Finding |
|---|---|---|
| Separate sample mode and editable sample fields/unit | PARTIALLY COMPLETE | Sample mode exists; form fields are editable. |
| Clear front-view kurta diagram and all nine labeled positions | NEEDS IMPROVEMENT | Diagram is generic and omits Sleeve Monde, Sleeve Length, and Neck labels; measurement arrows/positions do not clearly match tailor terminology. |

### H. Order management

| Requirement | Status | Finding |
|---|---|---|
| Multiple garment lines, quantities, editable charges, line totals | PARTIALLY COMPLETE | Quantity/charge/totals work; duplicate category lines are not supported through the catalogue. |
| Slip/date/status/detail view | PARTIALLY COMPLETE | Slip/date/status and a text preview exist; no structured details route/dialog and no order edit flow. |
| Add garment, save/update measurements, save order, review | PARTIALLY COMPLETE | Add/save controls exist, update is inert in effect, and there is no explicit review confirmation. |
| Frontend calculations | COMPLETE | Amounts are computed from mock state only. |

### I. Measurement history

| Requirement | Status | Finding |
|---|---|---|
| Previous versions visible and distinguishable | PARTIALLY COMPLETE | Versions have date and unit but no version number/source-order reference. |
| View and reuse previous versions | PARTIALLY COMPLETE | Reuse navigates to booking; “view” is absent. |
| New versions preserve old values and order reference | PARTIALLY COMPLETE | New records append and order retains a version ID, but repeated Save Measurements may duplicate an ID; no source order is stored. |

### J. Daily cutting schedule

| Requirement | Status | Finding |
|---|---|---|
| Today's, pending, overdue, completed and upcoming tasks | MISSING | Current route/component/model removed from working tree. Historical `HEAD` version depended on removed order-level dates and garment statuses, sorted only by date, and filtered tasks to one date. |
| Customer/mobile/slip/garment/delivery/cutting/status fields | MISSING | Not represented in current app. |
| Priority ordering and per-garment completion history | MISSING | No current status/date fields; prior implementation did not ensure overdue-first/oldest-first ordering or persistent history. |
| Delivery date recalculates cutting date; no duplicate tasks | MISSING | No current cutting data or derivation rule. |

### K. Payments

| Requirement | Status | Finding |
|---|---|---|
| Order total, advance, balance, paid/partial/unpaid, history | PARTIALLY COMPLETE | Booking calculates totals and payment status; order list shows total/balance; no payment history or payment adjustment action. Mock seed values are illustrative, not verified financial records. |

### L. Settings

| Requirement | Status | Finding |
|---|---|---|
| Shop information and measurement preference | PARTIALLY COMPLETE | Editable in context; save confirmation is session-only. |
| Staff/admin management | PARTIALLY COMPLETE | Admin UI is descriptive only; login accepts any nonempty credentials and is explicitly mock. |
| Garment catalogue/charges | PARTIALLY COMPLETE | Catalogue is central; no UI editor and prices need owner verification. |
| Backup/export | PARTIALLY COMPLETE | Export is disabled and clearly marked backend-required. |

### Shared UX, quality, and responsive behavior

| Requirement | Status | Finding |
|---|---|---|
| Sidebar links and mobile navigation | COMPLETE | Routes and drawer controls are wired; no cutting link currently exists. |
| Forms and validation | PARTIALLY COMPLETE | Booking validates required values; other editable forms have limited validation. |
| Search, filters, selects, status actions | COMPLETE | Customer/order/measurement search and order filters are controlled. |
| All visible buttons do meaningful work | NEEDS IMPROVEMENT | Customer edit, profile edit, order view icon, and booking Update Measurements are inert or misleading; settings export is intentionally disabled with explanation. |
| Loading/error/empty states | PARTIALLY COMPLETE | Empty states and booking errors exist; static mock app has no loading states and some pages lack explicit error handling. |
| Shared components, types, date utilities | PARTIALLY COMPLETE | Centralized types/config/date helpers exist; layouts and features are mostly page-local; CSS is compressed into dense rules. |
| Desktop/tablet/mobile at specified widths | NEEDS IMPROVEMENT | Breakpoints exist at 1100/820/560px; not browser-verified at requested dimensions. Tables retain a 700px minimum width and scroll horizontally on small screens. |
| No horizontal overflow; touch-friendly controls | NEEDS IMPROVEMENT | Tables intentionally scroll; icon targets are 34px and some mobile booking layouts need real viewport review. |
| TypeScript/build | COMPLETE | Baseline production build passes. |

## Backend integration boundary

Authentication, persistent storage, customer/order/measurement/payment CRUD, staff management, and export/backup require future backend work. This frontend uses React context state only and must continue to label saved examples as temporary. No database or API work is in scope.

## Implementation priorities from this audit

1. Restore a coherent cutting workflow with derived cutting dates and independent per-garment status, priority sorting, and a route/nav entry.
2. Make delivery date and derived cutting date visible and consistent in booking and order management.
3. Fix misleading/inert controls (customer edit, order detail, measurement update/save duplication).
4. Improve dashboard urgency and responsive/mobile access to tables, forms, and garment selection.
5. Make unapproved garment prices visibly provisional while retaining centralized mock calculations.
6. Improve measurement history references and sample diagram completeness; retain the unified booking workflow.

## Post-audit implementation update

The following audit gaps were addressed in this pass: a cutting route/model was restored with per-garment completion and derived dates; dashboard urgency and in-progress/total counts were added; booking review and delivery-date validation were added; measurement saves now avoid identical duplicate versions and preserve changed values as new versions; customer edit controls now work; inert customer/order view buttons were removed or connected; sample diagram keys cover all nine measurement labels; garment illustrations have category-specific silhouettes; and mobile drawer/form/table styles were tightened. See `frontend-checklist.md` for current acceptance status and `frontend-testing-report.md` for verification limits and remaining backend work.
