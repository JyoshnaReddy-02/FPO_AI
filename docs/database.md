# FPO AI: Supabase PostgreSQL Database Architecture

## Overview
FPO AI is built on PostgreSQL hosted via Supabase, enforcing strict relational integrity, automated auditing, foreign key constraints, and database-level authorization via Row Level Security (RLS).

## Schema Taxonomy & Migrations

### Migration Files
1. **`supabase/migrations/01_schema.sql`**:
   - 20 relational tables covering core masters, users, farms, crop cycles, data pipeline sources, predictions, SHAP explanations, marketplace listings, buyer requests, transactions, activity logs, and notifications.
   - Generated columns for yield (`production_tonnes / area_ha`) and transaction totals (`quantity * price`).
   - Strategic B-tree indexes for fast analytical lookups.
2. **`supabase/migrations/02_rls_policies.sql`**:
   - Enforces zero unauthorized cross-tenant data access.
   - Helper functions: `public.is_admin()`, `public.current_user_id()`.
   - Role-based policies for `farmer`, `buyer`, `admin`, and anonymous consumers.
3. **`supabase/migrations/03_seed_data.sql`**:
   - Master states: Tamil Nadu, Andhra Pradesh, Karnataka, Maharashtra.
   - Master districts: Cauvery delta and major agrarian hubs.
   - Master crops: Paddy, Maize, Groundnut, Blackgram, Greengram, Cotton.
   - Master seasons: Kharif, Rabi, Summer, Kuruvai, Samba, Navarai.
   - Champion model version registry entry (`v1.0-latest`).

## Entity Relationship Overview
```mermaid
erDiagram
    users ||--o{ farms : owns
    farms ||--o{ crop_cycles : contains
    crops ||--o{ crop_cycles : specifies
    seasons ||--o{ crop_cycles : occurs_in
    users ||--o{ predictions : requests
    predictions ||--|| prediction_explanations : explains
    users ||--o{ crop_listings : publishes
    crop_listings ||--o{ buyer_requests : receives
    buyer_requests ||--o{ transactions : fulfills
```

## Connecting to Supabase
1. Run `01_schema.sql`, `02_rls_policies.sql`, and `03_seed_data.sql` sequentially in the Supabase SQL Editor.
2. Copy `SUPABASE_URL` and `SUPABASE_ANON_KEY` to `.env`.
3. The backend dual-mode adapter automatically activates live Supabase Postgres connections.
