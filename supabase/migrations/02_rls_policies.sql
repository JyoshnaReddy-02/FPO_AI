-- ====================================================================
-- FPO AI Platform - Supabase PostgreSQL Database Schema
-- Migration 02: Row Level Security (RLS) & Role-Based Access Control
-- ====================================================================

-- Helper function to check if the current authenticated user has 'admin' role
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.users
        WHERE auth_id = auth.uid() AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper function to get current user ID
CREATE OR REPLACE FUNCTION public.current_user_id()
RETURNS UUID AS $$
DECLARE
    uid UUID;
BEGIN
    SELECT id INTO uid FROM public.users WHERE auth_id = auth.uid() LIMIT 1;
    RETURN uid;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- --------------------------------------------------------------------
-- Enable RLS Across All Public Tables
-- --------------------------------------------------------------------
ALTER TABLE public.states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.districts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crop_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historical_production ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weather_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soil_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.market_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demand_estimates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prediction_explanations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crop_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyer_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- --------------------------------------------------------------------
-- Master Reference Tables (Public Read, Admin Write)
-- --------------------------------------------------------------------
CREATE POLICY "Public read access for states" ON public.states
    FOR SELECT USING (true);
CREATE POLICY "Admin write access for states" ON public.states
    FOR ALL USING (public.is_admin());

CREATE POLICY "Public read access for districts" ON public.districts
    FOR SELECT USING (true);
CREATE POLICY "Admin write access for districts" ON public.districts
    FOR ALL USING (public.is_admin());

CREATE POLICY "Public read access for crops" ON public.crops
    FOR SELECT USING (true);
CREATE POLICY "Admin write access for crops" ON public.crops
    FOR ALL USING (public.is_admin());

CREATE POLICY "Public read access for seasons" ON public.seasons
    FOR SELECT USING (true);
CREATE POLICY "Admin write access for seasons" ON public.seasons
    FOR ALL USING (public.is_admin());

-- --------------------------------------------------------------------
-- Historical, Weather, Soil & Market Data (Authenticated Read)
-- --------------------------------------------------------------------
CREATE POLICY "Read access for historical production" ON public.historical_production
    FOR SELECT USING (true);
CREATE POLICY "Admin manage historical production" ON public.historical_production
    FOR ALL USING (public.is_admin());

CREATE POLICY "Read access for weather data" ON public.weather_data
    FOR SELECT USING (true);
CREATE POLICY "Admin manage weather data" ON public.weather_data
    FOR ALL USING (public.is_admin());

CREATE POLICY "Read access for soil data" ON public.soil_data
    FOR SELECT USING (true);
CREATE POLICY "Admin manage soil data" ON public.soil_data
    FOR ALL USING (public.is_admin());

CREATE POLICY "Read access for market data" ON public.market_data
    FOR SELECT USING (true);
CREATE POLICY "Admin manage market data" ON public.market_data
    FOR ALL USING (public.is_admin());

CREATE POLICY "Read access for demand estimates" ON public.demand_estimates
    FOR SELECT USING (true);
CREATE POLICY "Admin manage demand estimates" ON public.demand_estimates
    FOR ALL USING (public.is_admin());

CREATE POLICY "Read access for model versions" ON public.model_versions
    FOR SELECT USING (true);
CREATE POLICY "Admin manage model versions" ON public.model_versions
    FOR ALL USING (public.is_admin());

-- --------------------------------------------------------------------
-- Users Policy
-- --------------------------------------------------------------------
CREATE POLICY "Users can read own profile or admin read all" ON public.users
    FOR SELECT USING (auth_id = auth.uid() OR public.is_admin());

CREATE POLICY "Users can update own profile" ON public.users
    FOR UPDATE USING (auth_id = auth.uid());

CREATE POLICY "Allow user registration" ON public.users
    FOR INSERT WITH CHECK (auth_id = auth.uid() OR auth.uid() IS NULL);

-- --------------------------------------------------------------------
-- Farms & Crop Cycles (Farmer Ownership)
-- --------------------------------------------------------------------
CREATE POLICY "Farmers can manage own farms" ON public.farms
    FOR ALL USING (user_id = public.current_user_id() OR public.is_admin());

CREATE POLICY "Farmers can manage own crop cycles" ON public.crop_cycles
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.farms
            WHERE farms.id = crop_cycles.farm_id AND farms.user_id = public.current_user_id()
        ) OR public.is_admin()
    );

-- --------------------------------------------------------------------
-- Predictions & Explanations
-- --------------------------------------------------------------------
CREATE POLICY "Users read own predictions or admin all" ON public.predictions
    FOR SELECT USING (user_id = public.current_user_id() OR public.is_admin());

CREATE POLICY "Users insert own predictions" ON public.predictions
    FOR INSERT WITH CHECK (user_id = public.current_user_id() OR public.is_admin());

CREATE POLICY "Users read explanations of accessible predictions" ON public.prediction_explanations
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.predictions
            WHERE predictions.id = prediction_explanations.prediction_id
              AND (predictions.user_id = public.current_user_id() OR public.is_admin())
        )
    );

CREATE POLICY "System insert explanations" ON public.prediction_explanations
    FOR INSERT WITH CHECK (true);

-- --------------------------------------------------------------------
-- Marketplace Listings, Requests, Transactions
-- --------------------------------------------------------------------
CREATE POLICY "Anyone can view active crop listings" ON public.crop_listings
    FOR SELECT USING (status = 'active' OR user_id = public.current_user_id() OR public.is_admin());

CREATE POLICY "Farmers manage own crop listings" ON public.crop_listings
    FOR ALL USING (user_id = public.current_user_id() OR public.is_admin());

CREATE POLICY "Buyers and sellers view relevant requests" ON public.buyer_requests
    FOR SELECT USING (
        buyer_id = public.current_user_id() OR
        EXISTS (
            SELECT 1 FROM public.crop_listings
            WHERE crop_listings.id = buyer_requests.listing_id
              AND crop_listings.user_id = public.current_user_id()
        ) OR public.is_admin()
    );

CREATE POLICY "Buyers create purchase requests" ON public.buyer_requests
    FOR INSERT WITH CHECK (buyer_id = public.current_user_id() OR public.is_admin());

CREATE POLICY "Sellers and buyers update requests" ON public.buyer_requests
    FOR UPDATE USING (
        buyer_id = public.current_user_id() OR
        EXISTS (
            SELECT 1 FROM public.crop_listings
            WHERE crop_listings.id = buyer_requests.listing_id
              AND crop_listings.user_id = public.current_user_id()
        ) OR public.is_admin()
    );

CREATE POLICY "Parties view their transactions" ON public.transactions
    FOR SELECT USING (
        seller_id = public.current_user_id() OR
        buyer_id = public.current_user_id() OR
        public.is_admin()
    );

CREATE POLICY "Parties update transaction status" ON public.transactions
    FOR UPDATE USING (
        seller_id = public.current_user_id() OR
        buyer_id = public.current_user_id() OR
        public.is_admin()
    );

-- --------------------------------------------------------------------
-- Notifications & Activity Logs
-- --------------------------------------------------------------------
CREATE POLICY "Users view and update own notifications" ON public.notifications
    FOR ALL USING (user_id = public.current_user_id() OR public.is_admin());

CREATE POLICY "Users view own activity logs" ON public.activity_logs
    FOR SELECT USING (user_id = public.current_user_id() OR public.is_admin());

CREATE POLICY "Allow logging activities" ON public.activity_logs
    FOR INSERT WITH CHECK (true);
