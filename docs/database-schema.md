# Initial Database Schema

## Migration policy

Use ordered Alembic migrations under `backend/alembic/versions/` as the source of truth.
Suggested initial sequence:

1. Extensions and shared types/functions
2. Core entities and foreign keys
3. Garment seed data
4. Transactional booking and cutting functions
5. RLS and least-privilege grants
6. Backend authentication and session tables
7. Test fixtures and automated database tests

No migration should create duplicate names or replace frontend-only state without
explicit data migration instructions.

## Approved initial decisions

- Duplicate customer mobile numbers are allowed.
- Existing frontend garment prices remain in the seed as visibly identified placeholder
  prices until the approved price list is supplied.
- The frontend uses one quantity-bearing line for repeated selections of the same garment
  type; the database supports separate order garment rows but no duplicate rule is imposed.

## Core tables

### `admin_users`

- `id uuid primary key`
- `username text unique not null`
- `password_hash text not null`
- `display_name text`
- `is_active boolean not null default true`
- `created_at timestamptz not null`
- `updated_at timestamptz not null`

No plaintext passwords or permanent credentials are stored.

### `admin_sessions`

- `id uuid primary key`
- `admin_user_id uuid not null references admin_users(id)`
- `token_hash bytea or text not null unique`
- `expires_at timestamptz not null`
- `revoked_at timestamptz`
- `created_at timestamptz not null`
- `last_used_at timestamptz`
- optional IP/user-agent metadata

Only hashed session tokens are stored.

### `audit_logs`

- `id uuid primary key`
- `admin_user_id uuid`
- `action text not null`
- `entity_type text`
- `entity_id uuid`
- `metadata jsonb`
- `created_at timestamptz not null`

### `customers`

- `id uuid`
- `first_name text`
- `surname text`
- `mobile text`
- `address text`
- `is_active boolean`
- timestamps

A unique mobile rule will be implemented after the owner confirms duplicate mobile
behavior. The recommended rule is one active customer per normalized mobile number.

### `customer_notes`

- `id uuid`
- `customer_id uuid references customers(id)`
- `note text`
- `created_by_admin_id uuid references admin_users(id)`
- timestamps

### `garments`

- `id uuid`
- `slug text unique`
- `name text`
- `default_stitching_price numeric(12,2)`
- `illustration_path text`
- `is_active boolean`
- `sort_order integer`

Initial records:
Kurta, Saya, Trouser, Pant, Shirt, Safari Suit, Pathani Suit, Sherwani, Coat Pant,
2 Piece Suit, 3 Piece Suit, Perhan, Nehru Jacket, Other Garments.

Existing frontend charges are provisional demo values. The database seed must use a
clearly identifiable placeholder price, such as `0.00`, until the approved price list
is supplied.

### `measurement_templates`

- `id uuid`
- `garment_id uuid references garments(id)`
- `field_key text`
- `label text`
- `sort_order integer`
- unit-independent template data

### `orders`

- `id uuid`
- `customer_id uuid references customers(id)`
- `slip_number text unique`
- `booking_date date`
- `delivery_date date`
- `status text/check constraint`
- timestamps

Cutting date is derived from delivery date and stored/referenced in cutting tasks, not
calculated through UTC timestamps.

### `order_garments`

- `id uuid`
- `order_id uuid references orders(id) on delete restrict`
- `garment_id uuid references garments(id)`
- `custom_garment_name text`
- `quantity integer positive`
- `unit_price numeric(12,2)`
- `line_total numeric(12,2)`
- `measurement_profile_id uuid`
- timestamps or status fields where needed

Line totals are snapshot values and must not change when catalogue prices change.

### `garment_instructions`

- `id uuid`
- `order_garment_id uuid references order_garments(id)`
- `button_option text`
- `fitting text`
- `special_instructions text`
- `measurement_mode text`
- optional sample measurement metadata

### `measurement_profiles`

- `id uuid`
- `customer_id uuid references customers(id)`
- `garment_id uuid references garments(id)`
- `garment_name_snapshot text`
- `measurement_mode text`
- `unit text inches or centimetres`
- `version integer`
- `created_at timestamptz`
- optional source order/garment or reuse source

Versions are append-only for a customer/garment combination.

### `measurement_values`

- `id uuid`
- `measurement_profile_id uuid references measurement_profiles(id)`
- `field_key text`
- `field_label text`
- `value numeric`

Unique constraint: `(measurement_profile_id, field_key)`.

### `cutting_tasks`

- `id uuid`
- `order_garment_id uuid references order_garments(id) unique`
- `scheduled_date date`
- `status text`
- `completed_at timestamptz`
- `completed_by_admin_id uuid references admin_users(id)`

The unique constraint on `order_garment_id` ensures one task per garment line.

### `payments`

- `id uuid`
- `order_id uuid references orders(id)`
- `amount numeric(12,2) positive`
- `payment_date date`
- `payment_method text`
- `notes text`
- timestamps

### `app_settings`

- `key text primary key`
- `value jsonb not null`
- timestamps

## Relationships

```text
customers 1--many orders
orders 1--many order_garments
garments 1--many order_garments
order_garments 1--1 garment_instructions
order_garments 1--1 cutting_tasks
order_garments many--1 measurement_profiles
customers 1--many measurement_profiles
measurement_profiles 1--many measurement_values
orders 1--many payments
admin_users 1--many admin_sessions
admin_users 1--many audit_logs
```

## Cutting priority

Pending tasks are ordered by scheduled date ascending:

1. overdue
2. today
3. future

Older tasks precede newer tasks at the same priority. Completed tasks remain visible
in history and are excluded from pending queues unless the UI explicitly requests history.
