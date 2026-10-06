-- ====================================================================
-- FPO AI Platform - Supabase PostgreSQL Database Schema
-- Migration 03: Master Seed Data & Initial Model Registry Snapshot
-- ====================================================================

-- 1. States Master Seed
INSERT INTO public.states (id, name, code, country) VALUES
    ('a0000000-0000-0000-0000-000000000001', 'Tamil Nadu', 'TN', 'India'),
    ('a0000000-0000-0000-0000-000000000002', 'Andhra Pradesh', 'AP', 'India'),
    ('a0000000-0000-0000-0000-000000000003', 'Karnataka', 'KA', 'India'),
    ('a0000000-0000-0000-0000-000000000004', 'Maharashtra', 'MH', 'India')
ON CONFLICT (name) DO NOTHING;

-- 2. Districts Master Seed (Tamil Nadu Delta & Major Agri Hubs)
INSERT INTO public.districts (id, state_id, name, code, agro_climatic_zone) VALUES
    ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Thanjavur', 'TN-THJ', 'Cauvery Delta Zone'),
    ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'Tiruvarur', 'TN-TVR', 'Cauvery Delta Zone'),
    ('b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'Nagapattinam', 'TN-NGP', 'Coastal Delta Zone'),
    ('b0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'Coimbatore', 'TN-CBE', 'Western Zone'),
    ('b0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', 'Madurai', 'TN-MDU', 'Southern Zone'),
    ('b0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000001', 'Salem', 'TN-SLM', 'North Western Zone'),
    ('b0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000002', 'East Godavari', 'AP-EGD', 'Godavari Delta Zone'),
    ('b0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000002', 'Anantapur', 'AP-ATP', 'Scarce Rainfall Zone'),
    ('b0000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000003', 'Mandya', 'KA-MDY', 'Southern Dry Zone')
ON CONFLICT (state_id, name) DO NOTHING;

-- 3. Seasons Master Seed
INSERT INTO public.seasons (id, name, code, start_month, end_month) VALUES
    ('c0000000-0000-0000-0000-000000000001', 'Kharif', 'KHARIF', 6, 10),
    ('c0000000-0000-0000-0000-000000000002', 'Rabi', 'RABI', 10, 3),
    ('c0000000-0000-0000-0000-000000000003', 'Summer', 'SUMMER', 3, 6),
    ('c0000000-0000-0000-0000-000000000004', 'Kuruvai', 'KURUVAI', 6, 9),
    ('c0000000-0000-0000-0000-000000000005', 'Samba', 'SAMBA', 8, 1),
    ('c0000000-0000-0000-0000-000000000006', 'Navarai', 'NAVARAI', 12, 4)
ON CONFLICT (name) DO NOTHING;

-- 4. Crops Master Seed
INSERT INTO public.crops (id, name, scientific_name, category, yield_unit, typical_min_yield, typical_max_yield) VALUES
    ('d0000000-0000-0000-0000-000000000001', 'Paddy (Rice)', 'Oryza sativa', 'Cereal', 'tonnes/ha', 2.5, 7.0),
    ('d0000000-0000-0000-0000-000000000002', 'Maize (Corn)', 'Zea mays', 'Cereal', 'tonnes/ha', 2.0, 7.5),
    ('d0000000-0000-0000-0000-000000000003', 'Groundnut (Peanut)', 'Arachis hypogaea', 'Oilseed', 'tonnes/ha', 1.0, 3.5),
    ('d0000000-0000-0000-0000-000000000004', 'Blackgram (Urad)', 'Vigna mungo', 'Pulse', 'tonnes/ha', 0.4, 1.6),
    ('d0000000-0000-0000-0000-000000000005', 'Greengram (Moong)', 'Vigna radiata', 'Pulse', 'tonnes/ha', 0.4, 1.4),
    ('d0000000-0000-0000-0000-000000000006', 'Cotton', 'Gossypium hirsutum', 'Fiber', 'tonnes/ha', 0.8, 3.2)
ON CONFLICT (name) DO NOTHING;

-- 5. Seed Initial Model Version Entry
INSERT INTO public.model_versions (
    id, version_tag, algorithm, feature_schema, metrics_snapshot, artifact_path, is_active, notes
) VALUES (
    'e0000000-0000-0000-0000-000000000001',
    'v1.0-latest',
    'XGBoostRegressor',
    '{"features": ["crop", "state", "district", "season", "cultivated_area", "rainfall_mm", "temp_max_c", "soil_nitrogen", "soil_ph", "historical_yield_mean"]}',
    '{"mae": 0.382, "rmse": 0.514, "r2": 0.841, "mape": "8.4%"}',
    'D:\\FPO_AI\\models\\latest\\model.pkl',
    TRUE,
    'Production champion model trained on time-aware historical crop-yield datasets.'
) ON CONFLICT (version_tag) DO NOTHING;
