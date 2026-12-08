# Frontend to FastAPI Integration Plan

## Current state

The frontend uses its prepared in-memory development state while the independent FastAPI backend provides
configuration and health endpoints and connects to PostgreSQL through SQLAlchemy.

## Integration sequence

1. Define typed API resources for FastAPI.
2. Replace demonstration state initialization with GET requests.
3. Replace customer and booking mutations with POST endpoints.
4. Replace order status, delivery, and payment mutations with PATCH endpoints.
5. Replace cutting status mutations with garment-level PATCH endpoints.
6. Replace settings and catalogue mutations with authenticated PUT/PATCH endpoints.
7. Introduce server-side authentication and remove prototype login state.
8. Move catalogue prices and order snapshots into PostgreSQL-backed API resources.

## API boundary

The existing `src/js/api/api-client.js` remains the browser HTTP boundary:

- configure the FastAPI base URL
- attach the future authenticated session
- normalize request and response errors
- expose loading and retry states
- provide resource-specific methods

The browser must never receive database credentials or connect directly to PostgreSQL.
