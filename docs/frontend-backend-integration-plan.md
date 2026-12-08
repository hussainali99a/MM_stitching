# Frontend to FastAPI Integration Plan

This rebuild is ready for FastAPI integration.

## API client

The existing `src/js/api/api-client.js` is the browser HTTP boundary for FastAPI:

- configure the base API URL
- attach the future authenticated session token
- normalize request and response errors
- expose loading and retry states
- provide typed resource methods for later JavaScript DTOs

## Migration sequence

1. Replace initial frontend state with GET resource calls.
2. Replace customer and booking mutations with POST endpoints.
3. Replace order status/delivery/payment mutations with PATCH endpoints.
4. Replace cutting status mutations with garment-level PATCH endpoints.
5. Replace settings and catalogue mutations with authenticated PUT/PATCH endpoints.
6. Introduce server-side authentication and remove the prototype login state.
7. Move catalogue prices and old order snapshots to the PostgreSQL-backed API.

## Frontend invariants

- Every order garment keeps its own measurements, price, fitting, instructions and cutting status.
- Repricing the catalogue must not mutate existing order garment prices.
- Cutting dates are always delivery date minus three calendar days.
- Delivery dates are editable and calculated initially from the shop default.
