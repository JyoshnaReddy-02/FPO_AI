import React from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  TrendingUp,
  ShieldCheck,
  Cpu,
  ShoppingBag,
  ArrowRight,
  Sparkles,
  BarChart,
  Users,
  Wheat,
  Scale,
  MapPin,
  Volume2,
} from 'lucide-react';

export const HomeView = ({ setCurrentView }) => {
  const { t } = useTranslation();
  const { switchRole, isAuthenticated, setShowAuthModal, setAuthIntentPortal } = useAuth();
  const { speakText } = useTheme();

  const handlePortalSelect = (targetRole) => {
    if (!isAuthenticated) {
      if (setAuthIntentPortal) setAuthIntentPortal(targetRole);
      setShowAuthModal(true);
      return;
    }
    switchRole(targetRole);
    setCurrentView(targetRole);
  };

  return (
    <div className="space-y-12 pb-12">
      
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-900 via-slate-900 to-green-950 text-white p-8 sm:p-12 md:p-16 shadow-2xl border border-emerald-800/40">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-96 h-96 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-96 h-96 rounded-full bg-green-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl space-y-6">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-semibold backdrop-blur-md">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Research-Grade Explainable Agricultural AI</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
            Empowering Indian FPOs with <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-green-300">Explainable Yield Intelligence</span> & Fair Marketplace
          </h1>

          <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl">
            Precision crop yield forecasting in tonnes/hectare, multi-source weather and soil feature attribution, transparent <strong>"Estimated Demand"</strong> risk modeling, and collective trade for Farmer Producer Organizations.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              id="hero-btn-predict"
              onClick={() => setCurrentView('prediction')}
              className="px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/30 flex items-center space-x-2 transition-all transform hover:-translate-y-0.5"
            >
              <TrendingUp className="w-4 h-4" />
              <span>Forecast Crop Yield & Risk</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              id="hero-btn-marketplace"
              onClick={() => setCurrentView('marketplace')}
              className="px-6 py-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-white font-semibold text-sm border border-slate-700 backdrop-blur-md flex items-center space-x-2 transition-all"
            >
              <ShoppingBag className="w-4 h-4 text-emerald-400" />
              <span>Explore Produce Marketplace</span>
            </button>
          </div>

          <div className="flex items-center space-x-6 pt-4 text-xs text-slate-400 border-t border-slate-800/80">
            <div className="flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Zero Temporal Leakage</span>
            </div>
            <div className="flex items-center space-x-2">
              <Cpu className="w-4 h-4 text-emerald-400" />
              <span>SHAP Feature Attribution</span>
            </div>
            <div className="flex items-center space-x-2">
              <Scale className="w-4 h-4 text-emerald-400" />
              <span>Tonnes/Hectare Validated</span>
            </div>
          </div>
        </div>
      </section>

      {/* Role-Specific Workflows Cards */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Designed for the Agricultural Ecosystem
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tailored workflows for farmers, institutional buyers, and FPO directors
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Farmer Card */}
          <div
            id="card-role-farmer"
            onClick={() => handlePortalSelect('farmer')}
            className="group cursor-pointer p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 hover:shadow-xl transition-all"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Wheat className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2 flex items-center justify-between">
              <span>{t('roles.farmer')}</span>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-500 group-hover:translate-x-1 transition-all" />
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
              Enter your district, crop, and plot area to receive local weather-adjusted yield estimates and explainable suggestions in Tamil, Hindi, or English.
            </p>
            <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <span>Go to Farmer Center</span>
            </div>
          </div>

          {/* Buyer Card */}
          <div
            id="card-role-buyer"
            onClick={() => handlePortalSelect('buyer')}
            className="group cursor-pointer p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 hover:shadow-xl transition-all"
          >
            <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2 flex items-center justify-between">
              <span>{t('roles.buyer')}</span>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-500 group-hover:translate-x-1 transition-all" />
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
              Direct procurement from certified FPO farm collectives. Filter by crop, harvest window, state, and minimum order quantity with transparent pricing.
            </p>
            <div className="flex items-center space-x-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
              <span>Explore Marketplace</span>
            </div>
          </div>

          {/* Admin Card */}
          <div
            id="card-role-admin"
            onClick={() => handlePortalSelect('admin')}
            className="group cursor-pointer p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 hover:shadow-xl transition-all"
          >
            <div className="w-12 h-12 rounded-xl bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <BarChart className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2 flex items-center justify-between">
              <span>{t('roles.admin')}</span>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-purple-500 group-hover:translate-x-1 transition-all" />
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
              Real-time ML telemetry, model experiment leaderboards (MAE, RMSE, R²), SHAP summary rankings, and aggregate FPO production tracking.
            </p>
            <div className="flex items-center space-x-2 text-xs font-semibold text-purple-600 dark:text-purple-400">
              <span>Access ML Ops & Admin</span>
            </div>
          </div>
        </div>
      </section>

      {/* Core Methodology Highlights */}
      <section className="p-8 rounded-2xl bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
        <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
          Core Research Contributions & Operational Pipeline
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1.5">
            <div className="font-semibold text-emerald-600 dark:text-emerald-400">1. Unit Conversion Rigor</div>
            <p className="text-slate-600 dark:text-slate-300">
              Yield is strictly formulated as <code>Production (Tonnes) / Cultivated Area (Hectares)</code>. Production is derived as <code>Predicted Yield × Area</code>.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1.5">
            <div className="font-semibold text-emerald-600 dark:text-emerald-400">2. Estimated Demand</div>
            <p className="text-slate-600 dark:text-slate-300">
              Demand estimates are derived from NSSO HCES 2023–24 consumption per capita multiplied by demographic metrics, transparently labeled to avoid false certainty.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1.5">
            <div className="font-semibold text-emerald-600 dark:text-emerald-400">3. Risk Classification</div>
            <p className="text-slate-600 dark:text-slate-300">
              Dynamic bounds compute surplus or shortage: <em>Potential Surplus Risk</em> (&gt;+15%), <em>Balanced</em> (±15%), or <em>Shortage Risk</em> (&lt;-15%).
            </p>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1.5">
            <div className="font-semibold text-emerald-600 dark:text-emerald-400">4. SHAP Feature Attribution</div>
            <p className="text-slate-600 dark:text-slate-300">
              Explains exact positive and negative contributions of rainfall, soil nitrogen, temperature, and seasonality in farmer-friendly language.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
