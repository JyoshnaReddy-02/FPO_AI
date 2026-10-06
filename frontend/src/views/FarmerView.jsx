import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  Sprout,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  HelpCircle,
  Volume2,
  Calendar,
  MapPin,
  ArrowRight,
  Plus,
  ShoppingBag,
  Layers,
  Sparkles,
} from 'lucide-react';

export const FarmerView = ({ setCurrentView }) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { speakText, largeText } = useTheme();

  // Mock initial farmer data for demonstration & prototype readiness
  const [activeCrops, setActiveCrops] = useState([
    {
      id: 'cycle_001',
      crop: 'Paddy (Rice)',
      season: 'Kuruvai',
      area: 2.5, // Hectares
      predictedYield: 4.8, // Tonnes/Ha
      predictedProduction: 12.0, // Tonnes
      estimatedDemand: 10.5, // Tonnes
      surplusStatus: 'Potential Surplus Risk',
      riskColor: 'amber',
      district: 'Thanjavur',
      state: 'Tamil Nadu',
      harvestDate: 'Nov 2026',
    },
    {
      id: 'cycle_002',
      crop: 'Blackgram (Urad)',
      season: 'Rabi',
      area: 1.2,
      predictedYield: 0.95,
      predictedProduction: 1.14,
      estimatedDemand: 1.20,
      surplusStatus: 'Balanced',
      riskColor: 'emerald',
      district: 'Thanjavur',
      state: 'Tamil Nadu',
      harvestDate: 'Jan 2027',
    },
  ]);

  const readFarmerSummary = () => {
    const text = `Hello ${user.name}. You have 2 registered plots in ${user.district}. Your Paddy crop has a predicted yield of 4.8 tonnes per hectare, giving total production of 12 tonnes. The market risk status is Potential Surplus Risk. Your Blackgram crop is balanced.`;
    speakText(text);
  };

  return (
    <div className={`space-y-8 pb-12 ${largeText ? 'text-lg' : ''}`}>
      
      {/* Farmer Greeting Banner with Voice Assist */}
      <div className="bg-gradient-to-r from-emerald-800 to-green-900 rounded-2xl p-6 sm:p-8 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-1 rounded-md bg-emerald-700/60 text-emerald-200 text-xs font-semibold">
              🌾 {user.fpoName || 'Delta Agri Producer FPO'}
            </span>
            <span className="text-xs text-emerald-300">
              📍 {user.district}, {user.state}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t('common.welcome')}, {user.name}
          </h1>
          <p className="text-emerald-100 text-xs sm:text-sm">
            Operational dashboard for your farm plots and collective produce listings.
          </p>
        </div>

        <div className="flex items-center space-x-3 w-full sm:w-auto">
          <button
            id="farmer-tts-button"
            onClick={readFarmerSummary}
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm shadow-md transition-colors"
          >
            <Volume2 className="w-4 h-4" />
            <span>{t('common.ttsListen')} (Audio Report)</span>
          </button>
          
          <button
            id="farmer-new-prediction-btn"
            onClick={() => setCurrentView('prediction')}
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Yield Forecast</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>Total Cultivated Area</span>
            <MapPin className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            3.7 <span className="text-xs font-semibold text-slate-500">Hectares</span>
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            2 Active Crop Cycles
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>Predicted Total Production</span>
            <TrendingUp className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            13.14 <span className="text-xs font-semibold text-slate-500">Tonnes</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Formula: Yield (t/ha) × Area (ha)
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>Estimated Local Demand</span>
            <Layers className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            11.70 <span className="text-xs font-semibold text-slate-500">Tonnes</span>
          </div>
          <div className="text-[11px] text-amber-600 font-medium">
            Strictly: "Estimated Demand"
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>Aggregate Risk Status</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-lg font-black text-amber-600 dark:text-amber-400">
            Potential Surplus Risk
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Recommend early collective contract
          </div>
        </div>
      </div>

      {/* Active Crop Cycles & Yield Forecasts */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <Sprout className="w-5 h-5 text-emerald-600" />
            <span>Active Plots & Explainable Forecasts</span>
          </h2>
          <button
            onClick={() => setCurrentView('prediction')}
            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center space-x-1"
          >
            <span>Run New XAI Forecast</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {activeCrops.map((crop) => (
            <div
              key={crop.id}
              className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-xl">🌾</span>
                    <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">
                      {crop.crop}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Season: {crop.season} • Area: {crop.area} Hectares
                  </p>
                </div>

                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    crop.riskColor === 'amber'
                      ? 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700'
                  }`}
                >
                  {crop.surplusStatus}
                </span>
              </div>

              {/* Forecast Details */}
              <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl text-center">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Predicted Yield</div>
                  <div className="text-base font-bold text-slate-900 dark:text-white">{crop.predictedYield} t/ha</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Predicted Production</div>
                  <div className="text-base font-bold text-emerald-600 dark:text-emerald-400">{crop.predictedProduction} t</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Estimated Demand</div>
                  <div className="text-base font-bold text-slate-700 dark:text-slate-300">{crop.estimatedDemand} t</div>
                </div>
              </div>

              {/* Farmer Friendly Explanation Preview */}
              <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-xl border border-emerald-200/60 dark:border-emerald-900/60 text-xs text-emerald-950 dark:text-emerald-200 flex items-start space-x-2">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <p>
                  <strong>Why this yield?</strong> Higher rainfall in {crop.district} (+18%) and optimal soil nitrogen levels boosted yield by +0.65 t/ha compared to district median.
                </p>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={() => setCurrentView('prediction')}
                  className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  View Full SHAP Breakdown
                </button>
                <button
                  onClick={() => setCurrentView('marketplace')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center space-x-1"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>List for Buyer Inquiry</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
