-- ====================================================================
-- FPO AI Platform - Supabase PostgreSQL Database Schema
-- Migration 01: Core Tables, Relationships, Constraints, and Indexes
-- ====================================================================

-- Enable necessary PostgreSQL extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enum Types
DO $$ BEGIN
    CREATE TYPE user_role_enum AS ENUM ('farmer', 'buyer', 'admin');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE risk_status_enum AS ENUM ('Potential Surplus Risk', 'Balanced', 'Shortage Risk');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE listing_status_enum AS ENUM ('active', 'in_negotiation', 'fulfilled', 'cancelled');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE request_status_enum AS ENUM ('pending', 'accepted', 'rejected', 'counter_offered', 'fulfilled');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE transaction_status_enum AS ENUM ('agreed', 'in_transit', 'delivered', 'completed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- --------------------------------------------------------------------
-- 1. Master Tables (Configurable Geography & Crops)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.states (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,
    code VARCHAR(10) NOT NULL UNIQUE,
    country VARCHAR(50) DEFAULT 'India',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.districts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    state_id UUID NOT NULL REFERENCES public.states(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20),
    agro_climatic_zone VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(state_id, name)
);

CREATE TABLE IF NOT EXISTS public.seasons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) NOT NULL UNIQUE,
    code VARCHAR(20) NOT NULL UNIQUE,
    start_month INT CHECK (start_month BETWEEN 1 AND 12),
    end_month INT CHECK (end_month BETWEEN 1 AND 12),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.crops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,
    scientific_name VARCHAR(150),
    category VARCHAR(50) NOT NULL, -- 'Cereal', 'Pulse', 'Oilseed', 'Fiber'
    yield_unit VARCHAR(30) DEFAULT 'tonnes/ha',
    typical_min_yield NUMERIC(6,3) DEFAULT 0.5,
    typical_max_yield NUMERIC(6,3) DEFAULT 10.0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- --------------------------------------------------------------------
-- 2. Users & Profiles (Federated with Supabase auth.users)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_id UUID UNIQUE, -- References auth.users(id) when Supabase Auth is enabled
    email VARCHAR(255) UNIQUE,
    phone VARCHAR(30) UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    role user_role_enum NOT NULL DEFAULT 'farmer',
    fpo_name VARCHAR(200),
    state_id UUID REFERENCES public.states(id) ON DELETE SET NULL,
    district_id UUID REFERENCES public.districts(id) ON DELETE SET NULL,
    preferred_language VARCHAR(10) DEFAULT 'en' CHECK (preferred_language IN ('en', 'ta', 'hi')),
    high_contrast BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- --------------------------------------------------------------------
-- 3. Farms and Plot Management
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.farms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    farm_name VARCHAR(150) NOT NULL,
    total_area_ha NUMERIC(8,2) NOT NULL CHECK (total_area_ha > 0),
    survey_number VARCHAR(100),
    irrigation_type VARCHAR(50) DEFAULT 'Canal/Borewell',
    soil_type VARCHAR(50) DEFAULT 'Alluvial/Clay',
    latitude NUMERIC(10,6),
    longitude NUMERIC(10,6),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.crop_cycles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE RESTRICT,
    season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE RESTRICT,
    cultivated_area_ha NUMERIC(8,2) NOT NULL CHECK (cultivated_area_ha > 0),
    sowing_date DATE NOT NULL,
    expected_harvest_date DATE,
    status VARCHAR(50) DEFAULT 'growing', -- 'planned', 'growing', 'harvested', 'completed'
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- --------------------------------------------------------------------
-- 4. Historical, Weather, Soil & Market Data Pipeline Tables
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.historical_production (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    state_id UUID NOT NULL REFERENCES public.states(id) ON DELETE CASCADE,
    district_id UUID NOT NULL REFERENCES public.districts(id) ON DELETE CASCADE,
    crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE CASCADE,
    season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
    crop_year INT NOT NULL CHECK (crop_year >= 1990),
    area_ha NUMERIC(12,2) NOT NULL CHECK (area_ha >= 0),
    production_tonnes NUMERIC(12,2) NOT NULL CHECK (production_tonnes >= 0),
    yield_tonnes_per_ha NUMERIC(8,4) GENERATED ALWAYS AS (
        CASE WHEN area_ha > 0 THEN production_tonnes / area_ha ELSE 0 END
    ) STORED,
    data_source VARCHAR(100) DEFAULT 'India OGD / data.gov.in',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(state_id, district_id, crop_id, season_id, crop_year)
);

CREATE TABLE IF NOT EXISTS public.weather_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    district_id UUID NOT NULL REFERENCES public.districts(id) ON DELETE CASCADE,
    season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
    crop_year INT NOT NULL CHECK (crop_year >= 1990),
    rainfall_mm NUMERIC(8,2) NOT NULL CHECK (rainfall_mm >= 0),
    temp_min_c NUMERIC(5,2),
    temp_max_c NUMERIC(5,2),
    relative_humidity_pct NUMERIC(5,2),
    data_source VARCHAR(100) DEFAULT 'IMD Gridded / NASA POWER',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(district_id, season_id, crop_year)
);

CREATE TABLE IF NOT EXISTS public.soil_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    district_id UUID NOT NULL REFERENCES public.districts(id) ON DELETE CASCADE,
    ph NUMERIC(4,2) CHECK (ph BETWEEN 0 AND 14),
    nitrogen_kg_per_ha NUMERIC(8,2) CHECK (nitrogen_kg_per_ha >= 0),
    phosphorus_kg_per_ha NUMERIC(8,2) CHECK (phosphorus_kg_per_ha >= 0),
    potassium_kg_per_ha NUMERIC(8,2) CHECK (potassium_kg_per_ha >= 0),
    organic_carbon_pct NUMERIC(5,2) CHECK (organic_carbon_pct >= 0),
    data_source VARCHAR(100) DEFAULT 'Soil Health Card / NRSC',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(district_id)
);

CREATE TABLE IF NOT EXISTS public.market_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    district_id UUID NOT NULL REFERENCES public.districts(id) ON DELETE CASCADE,
    crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE CASCADE,
    record_date DATE NOT NULL,
    arrivals_tonnes NUMERIC(10,2) DEFAULT 0 CHECK (arrivals_tonnes >= 0),
    min_price_per_tonne NUMERIC(10,2),
    max_price_per_tonne NUMERIC(10,2),
    modal_price_per_tonne NUMERIC(10,2) NOT NULL,
    data_source VARCHAR(100) DEFAULT 'AGMARKNET',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(district_id, crop_id, record_date)
);

CREATE TABLE IF NOT EXISTS public.demand_estimates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    state_id UUID NOT NULL REFERENCES public.states(id) ON DELETE CASCADE,
    district_id UUID NOT NULL REFERENCES public.districts(id) ON DELETE CASCADE,
    crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE CASCADE,
    season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
    crop_year INT NOT NULL,
    estimated_population INT NOT NULL,
    per_capita_consumption_kg_per_year NUMERIC(8,2) NOT NULL,
    estimated_demand_tonnes NUMERIC(12,2) NOT NULL,
    methodology_label VARCHAR(100) DEFAULT 'Estimated Demand (HCES 2023-24)',
    assumptions_doc TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(district_id, crop_id, season_id, crop_year)
);

-- --------------------------------------------------------------------
-- 5. Machine Learning Versioning, Predictions & XAI Explanations
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.model_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    version_tag VARCHAR(50) NOT NULL UNIQUE,
    algorithm VARCHAR(100) NOT NULL, -- 'XGBoostRegressor', 'RandomForestRegressor'
    feature_schema JSONB NOT NULL,
    metrics_snapshot JSONB NOT NULL, -- {"mae": 0.382, "rmse": 0.514, "r2": 0.841, "mape": "8.4%"}
    artifact_path VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT FALSE,
    trained_at TIMESTAMPTZ DEFAULT NOW(),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    crop_cycle_id UUID REFERENCES public.crop_cycles(id) ON DELETE SET NULL,
    state_id UUID NOT NULL REFERENCES public.states(id) ON DELETE RESTRICT,
    district_id UUID NOT NULL REFERENCES public.districts(id) ON DELETE RESTRICT,
    crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE RESTRICT,
    season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE RESTRICT,
    cultivated_area_ha NUMERIC(8,2) NOT NULL CHECK (cultivated_area_ha > 0),
    predicted_yield_t_per_ha NUMERIC(8,4) NOT NULL CHECK (predicted_yield_t_per_ha >= 0),
    predicted_production_tonnes NUMERIC(12,2) NOT NULL CHECK (predicted_production_tonnes >= 0),
    estimated_demand_tonnes NUMERIC(12,2) NOT NULL,
    potential_surplus_tonnes NUMERIC(12,2) NOT NULL,
    risk_status risk_status_enum NOT NULL,
    risk_percentage NUMERIC(6,2) NOT NULL,
    model_version_id UUID REFERENCES public.model_versions(id) ON DELETE SET NULL,
    feature_snapshot JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.prediction_explanations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prediction_id UUID NOT NULL UNIQUE REFERENCES public.predictions(id) ON DELETE CASCADE,
    base_value NUMERIC(8,4) NOT NULL,
    shap_values JSONB NOT NULL,
    top_positive_features JSONB NOT NULL,
    top_negative_features JSONB NOT NULL,
    farmer_friendly_explanation TEXT NOT NULL,
    translated_explanations JSONB, -- {"ta": "...", "hi": "..."}
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- --------------------------------------------------------------------
-- 6. Agricultural Marketplace, Purchase Requests & Transactions
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crop_listings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE RESTRICT,
    variety VARCHAR(100),
    available_quantity_tonnes NUMERIC(10,2) NOT NULL CHECK (available_quantity_tonnes > 0),
    min_order_quantity_tonnes NUMERIC(10,2) NOT NULL CHECK (min_order_quantity_tonnes > 0),
    price_per_tonne_inr NUMERIC(10,2) NOT NULL CHECK (price_per_tonne_inr > 0),
    harvest_window VARCHAR(100),
    certified_organic BOOLEAN DEFAULT FALSE,
    quality_grade VARCHAR(50) DEFAULT 'Standard',
    status listing_status_enum DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.buyer_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    buyer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    listing_id UUID NOT NULL REFERENCES public.crop_listings(id) ON DELETE CASCADE,
    requested_quantity_tonnes NUMERIC(10,2) NOT NULL CHECK (requested_quantity_tonnes > 0),
    offered_price_per_tonne_inr NUMERIC(10,2) CHECK (offered_price_per_tonne_inr > 0),
    delivery_terms TEXT,
    status request_status_enum DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id UUID NOT NULL REFERENCES public.crop_listings(id) ON DELETE RESTRICT,
    buyer_request_id UUID REFERENCES public.buyer_requests(id) ON DELETE SET NULL,
    seller_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    buyer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    final_quantity_tonnes NUMERIC(10,2) NOT NULL CHECK (final_quantity_tonnes > 0),
    final_price_per_tonne_inr NUMERIC(10,2) NOT NULL CHECK (final_price_per_tonne_inr > 0),
    total_amount_inr NUMERIC(14,2) GENERATED ALWAYS AS (
        final_quantity_tonnes * final_price_per_tonne_inr
    ) STORED,
    status transaction_status_enum DEFAULT 'agreed',
    settlement_terms TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- --------------------------------------------------------------------
-- 7. Audit Logging & System Notifications
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    action_type VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID,
    details JSONB,
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(50) DEFAULT 'info',
    is_read BOOLEAN DEFAULT FALSE,
    link_url VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- --------------------------------------------------------------------
-- 8. Performance Indexes
-- --------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_districts_state ON public.districts(state_id);
CREATE INDEX IF NOT EXISTS idx_farms_user ON public.farms(user_id);
CREATE INDEX IF NOT EXISTS idx_crop_cycles_farm ON public.crop_cycles(farm_id);
CREATE INDEX IF NOT EXISTS idx_crop_cycles_crop ON public.crop_cycles(crop_id);
CREATE INDEX IF NOT EXISTS idx_historical_prod_lookup ON public.historical_production(state_id, district_id, crop_id, crop_year);
CREATE INDEX IF NOT EXISTS idx_weather_lookup ON public.weather_data(district_id, crop_year);
CREATE INDEX IF NOT EXISTS idx_market_lookup ON public.market_data(district_id, crop_id, record_date);
CREATE INDEX IF NOT EXISTS idx_predictions_user ON public.predictions(user_id);
CREATE INDEX IF NOT EXISTS idx_predictions_crop_district ON public.predictions(crop_id, district_id);
CREATE INDEX IF NOT EXISTS idx_crop_listings_active ON public.crop_listings(status, crop_id);
CREATE INDEX IF NOT EXISTS idx_buyer_requests_listing ON public.buyer_requests(listing_id, buyer_id);
CREATE INDEX IF NOT EXISTS idx_transactions_parties ON public.transactions(seller_id, buyer_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON public.activity_logs(created_at DESC);
