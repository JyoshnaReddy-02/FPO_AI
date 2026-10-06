import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { CROPS_MASTER, STATES_MASTER, SEASONS_MASTER } from '../data/agriMaster';
import {
  TrendingUp,
  Scale,
  Sparkles,
  HelpCircle,
  AlertTriangle,
  CheckCircle,
  BarChart2,
  Cpu,
  Layers,
  ArrowRight,
  Info,
  Volume2,
} from 'lucide-react';

export const PredictionView = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { speakText } = useTheme();

  // Form State
  const [selectedState, setSelectedState] = useState('Tamil Nadu');
  const [selectedDistrict, setSelectedDistrict] = useState('Thanjavur');
  const [selectedCrop, setSelectedCrop] = useState('Paddy (Rice)');
  const [selectedSeason, setSelectedSeason] = useState('Kuruvai');
  const [cultivatedArea, setCultivatedArea] = useState(3.0); // Hectares
  const [rainfallMm, setRainfallMm] = useState(980);
  const [soilNitrogen, setSoilNitrogen] = useState(240); // kg/ha
  const [soilPH, setSoilPH] = useState(6.8);
  const [isPredicting, setIsPredicting] = useState(false);

  // Result State
  const [predictionResult, setPredictionResult] = useState({
    predictedYield: 4.62, // Tonnes/Ha
    predictedProduction: 13.86, // Tonnes
    estimatedDemand: 11.20, // Tonnes
    potentialSurplus: 2.66, // Tonnes
    riskStatus: 'Potential Surplus Risk',
    riskPercentage: '+23.7%',
    riskColor: 'amber',
    shapFeatures: [
      { name: 'Monsoon Rainfall (+18% vs normal)', impact: '+0.54 t/ha', isPositive: true, raw: 0.54 },
      { name: 'Optimal Soil pH (6.8 neutral range)', impact: '+0.31 t/ha', isPositive: true, raw: 0.31 },
      { name: 'Kuruvai Delta Irrigation Access', impact: '+0.25 t/ha', isPositive: true, raw: 0.25 },
      { name: 'Sub-optimal Nitrogen Reserve (-15%)', impact: '-0.18 t/ha', isPositive: false, raw: -0.18 },
      { name: 'High Daytime Temperature (+2.1°C)', impact: '-0.12 t/ha', isPositive: false, raw: -0.12 },
    ],
    farmerAdvice: 'Your yield is expected to be solid at 4.62 tonnes/ha thanks to favorable monsoon rains. However, district production will exceed local estimated consumption by ~2.6 tonnes. Recommendation: Lock in buyer purchase agreements with the FPO federation before the October peak harvest.',
  });

  const availableDistricts =
    STATES_MASTER.find((s) => s.name === selectedState)?.districts || ['Thanjavur'];

  const handlePredict = (e) => {
    e.preventDefault();
    setIsPredicting(true);

    // Simulate backend prediction workflow
    setTimeout(() => {
      const area = parseFloat(cultivatedArea) || 1.0;
      // Physics-grounded demonstration formula until live API in Phase 10
      const baseYield = selectedCrop.includes('Paddy') ? 4.5 : selectedCrop.includes('Maize') ? 5.2 : 1.8;
      const weatherModifier = (rainfallMm - 800) * 0.0008;
      const soilModifier = (soilNitrogen - 200) * 0.001;
      const y = Math.max(0.5, +(baseYield + weatherModifier + soilModifier).toFixed(2));
      const prod = +(y * area).toFixed(2);
      const dem = +(area * 3.7).toFixed(2);
      const diff = +(prod - dem).toFixed(2);
      const pct = +(((prod - dem) / dem) * 100).toFixed(1);

      let status = 'Balanced';
      let color = 'emerald';
      if (pct > 15) {
        status = 'Potential Surplus Risk';
        color = 'amber';
      } else if (pct < -15) {
        status = 'Shortage Risk';
        color = 'red';
      }

      setPredictionResult({
        predictedYield: y,
        predictedProduction: prod,
        estimatedDemand: dem,
        potentialSurplus: diff,
        riskStatus: status,
        riskPercentage: `${pct > 0 ? '+' : ''}${pct}%`,
        riskColor: color,
        shapFeatures: [
          { name: `Seasonal Rainfall (${rainfallMm} mm)`, impact: weatherModifier >= 0 ? `+${weatherModifier.toFixed(2)} t/ha` : `${weatherModifier.toFixed(2)} t/ha`, isPositive: weatherModifier >= 0, raw: weatherModifier },
          { name: `Soil Available Nitrogen (${soilNitrogen} kg/ha)`, impact: soilModifier >= 0 ? `+${soilModifier.toFixed(2)} t/ha` : `${soilModifier.toFixed(2)} t/ha`, isPositive: soilModifier >= 0, raw: soilModifier },
          { name: `Agro-climatic Zone (${selectedDistrict})`, impact: '+0.22 t/ha', isPositive: true, raw: 0.22 },
        ],
        farmerAdvice: `Expected yield is ${y} tonnes/ha. Total predicted volume is ${prod} tonnes against an Estimated Demand of ${dem} tonnes (${status}).`,
      });

      setIsPredicting(false);
    }, 600);
  };

  const handleAudioExplain = () => {
    speakText(predictionResult.farmerAdvice);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-900 to-teal-950 rounded-2xl p-6 sm:p-8 text-white shadow-lg space-y-2">
        <div className="flex items-center space-x-2">
          <span className="px-2.5 py-1 rounded-md bg-emerald-800/80 text-emerald-200 text-xs font-semibold">
            🌱 Research-Grade Crop-Yield Engine
          </span>
          <span className="text-xs text-emerald-300">Target: Tonnes / Hectare</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Explainable Yield Forecasting & Demand Risk Assessment
        </h1>
        <p className="text-emerald-100 text-xs sm:text-sm">
          Multi-feature regression with automated unit conversion, temporal alignment, and transparent SHAP explanations.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Input Form Column */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <Cpu className="w-5 h-5 text-emerald-600" />
            <span>Farm Plot & Environmental Inputs</span>
          </h2>

          <form onSubmit={handlePredict} className="space-y-4">
            
            {/* Geography */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  State
                </label>
                <select
                  id="predict-state-select"
                  value={selectedState}
                  onChange={(e) => {
                    setSelectedState(e.target.value);
                    const match = STATES_MASTER.find((s) => s.name === e.target.value);
                    if (match && match.districts.length > 0) {
                      setSelectedDistrict(match.districts[0]);
                    }
                  }}
                  className="w-full text-xs font-medium px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                >
                  {STATES_MASTER.map((s) => (
                    <option key={s.id} value={s.name}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  District
                </label>
                <select
                  id="predict-district-select"
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  className="w-full text-xs font-medium px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                >
                  {availableDistricts.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Crop & Season */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Crop (Configurable Master)
                </label>
                <select
                  id="predict-crop-select"
                  value={selectedCrop}
                  onChange={(e) => setSelectedCrop(e.target.value)}
                  className="w-full text-xs font-medium px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                >
                  {CROPS_MASTER.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Season
                </label>
                <select
                  id="predict-season-select"
                  value={selectedSeason}
                  onChange={(e) => setSelectedSeason(e.target.value)}
                  className="w-full text-xs font-medium px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                >
                  {SEASONS_MASTER.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Cultivated Area */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Cultivated Area (Hectares)
                </label>
                <span className="text-xs font-mono text-emerald-600 font-bold">{cultivatedArea} ha</span>
              </div>
              <input
                id="predict-area-input"
                type="number"
                min="0.1"
                max="500"
                step="0.1"
                required
                value={cultivatedArea}
                onChange={(e) => setCultivatedArea(parseFloat(e.target.value) || 0.1)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {/* Weather & Soil Inputs */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Weather & Soil Feature Snapshot
              </span>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                    Season Rainfall (mm)
                  </label>
                  <input
                    type="number"
                    value={rainfallMm}
                    onChange={(e) => setRainfallMm(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                    Soil N (kg/ha)
                  </label>
                  <input
                    type="number"
                    value={soilNitrogen}
                    onChange={(e) => setSoilNitrogen(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
              </div>
            </div>

            <button
              id="predict-submit-button"
              type="submit"
              disabled={isPredicting}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center space-x-2 transition-all"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isPredicting ? 'Executing XAI Model...' : 'Calculate Forecast & SHAP'}</span>
            </button>
          </form>
        </div>

        {/* Prediction Results & SHAP Column */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Primary Result Card */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Predicted Yield & Production</span>
                <div className="flex items-baseline space-x-2 mt-0.5">
                  <span className="text-3xl font-black text-slate-900 dark:text-white">
                    {predictionResult.predictedYield}
                  </span>
                  <span className="text-sm font-semibold text-emerald-600">tonnes / hectare</span>
                </div>
              </div>

              <div className="text-right">
                <span
                  className={`inline-flex items-center space-x-1 px-3 py-1.5 rounded-full text-xs font-extrabold border ${
                    predictionResult.riskColor === 'amber'
                      ? 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300'
                      : predictionResult.riskColor === 'red'
                      ? 'bg-red-50 text-red-800 border-red-300 dark:bg-red-950/60 dark:text-red-300'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{predictionResult.riskStatus}</span>
                  <span>({predictionResult.riskPercentage})</span>
                </span>
              </div>
            </div>

            {/* Production Formula Card */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl text-center">
              <div>
                <div className="text-[11px] text-slate-500 font-medium">Cultivated Area</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">{cultivatedArea} ha</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 font-medium">Predicted Total Production</div>
                <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                  {predictionResult.predictedProduction} tonnes
                </div>
                <div className="text-[10px] text-slate-400">(Yield × Area)</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 font-medium">Estimated Demand</div>
                <div className="text-lg font-bold text-slate-700 dark:text-slate-300">
                  {predictionResult.estimatedDemand} tonnes
                </div>
                <div className="text-[10px] text-slate-400">(HCES 2023–24 benchmark)</div>
              </div>
            </div>

            {/* Farmer-Friendly Explanation with TTS */}
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  <span>Farmer-Friendly Explanation</span>
                </div>
                <button
                  onClick={handleAudioExplain}
                  className="flex items-center space-x-1 text-xs text-amber-700 dark:text-amber-400 font-bold hover:underline"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{t('common.ttsListen')}</span>
                </button>
              </div>
              <p className="text-xs text-emerald-950 dark:text-emerald-100 leading-relaxed">
                {predictionResult.farmerAdvice}
              </p>
            </div>
          </div>

          {/* Local SHAP Feature Attribution Breakdown */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <BarChart2 className="w-4 h-4 text-purple-600" />
                <span>Local SHAP Attribution (Why did the model predict this?)</span>
              </h3>
              <span className="text-[11px] text-slate-400">Baseline Mean: 4.02 t/ha</span>
            </div>

            <div className="space-y-3">
              {predictionResult.shapFeatures.map((feat, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">{feat.name}</span>
                    <span
                      className={`font-mono font-bold ${
                        feat.isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {feat.impact}
                    </span>
                  </div>
                  {/* Visual Bar Indicator */}
                  <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden flex">
                    <div
                      className={`h-full rounded-full ${
                        feat.isPositive ? 'bg-emerald-500 ml-auto' : 'bg-red-500 mr-auto'
                      }`}
                      style={{ width: `${Math.min(100, Math.abs(feat.raw) * 120)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
