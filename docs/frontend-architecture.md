# Frontend Architecture

## Runtime

- HTML5
- CSS3
- Vanilla JavaScript ES6+
- Vite

React, TypeScript, Tailwind, Firebase, and backend frameworks are not used by this frontend.

## Source organization

- `src/js/app.js`: application state, login, shell, routing and dashboard composition
- `src/js/router.js`: browser history routing
- `src/js/api/api-client.js`: future FastAPI-ready request interface
- `src/js/data/demo-data.js`: initial frontend customers, orders, measurements and settings
- `src/js/data/garment-catalogue.js`: centralized garment names, fields and placeholder prices
- `src/js/modules/`: page-level workflows
- `src/js/components/`: sidebar icons and notifications
- `src/js/utils/dates.js`: Asia/Kolkata date, delivery and cutting-date helpers
- `src/css/`: variables, reset/base styles, layout, components and responsive rules

## State

The frontend uses a single in-memory application state. It is intentionally not presented as a database and is not persisted to localStorage.

## Future API boundary

`DemoApiClient` is a replaceable interface. Production code should replace demo-state mutations with FastAPI resource calls for customers, orders, measurements, payments and settings.
