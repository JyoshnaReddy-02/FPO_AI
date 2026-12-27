import React, { useState, useEffect, useRef } from 'react';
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
  Sliders,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';

import { submitPrediction, simulatePrediction } from '../services/api';

const riskColorFor = (status) =>
  status === 'Potential Surplus Risk'
    ? 'amber'
    : status === 'Shortage Risk'
    ? 'red'
    : 'emerald';

export const PredictionView = () => {
  const { t, i18n } = useTranslation();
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

  // What-If Simulator State
  const [simulatorEnabled, setSimulatorEnabled] = useState(true);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simError, setSimError] = useState('');
  const [baselineYield, setBaselineYield] = useState(4.52);
  const [cropComparisons, setCropComparisons] = useState([]);
  const firstMountRef = useRef(true);

  // Result State
  const [predictionResult, setPredictionResult] = useState({
    predictedYield: 4.52, // Tonnes/Ha
    predictedProduction: 13.56, // Tonnes
    estimatedDemand: 11.55, // Tonnes
    potentialSurplus: 2.01, // Tonnes
    riskStatus: 'Potential Surplus Risk',
    riskPercentage: '+17.4%',
    riskColor: 'amber',
    baseExpectedYield: 2.92,
    predictionInterval: {
      confidence_level: 0.9,
      yield_lower_t_per_ha: 3.55,
      yield_upper_t_per_ha: 5.49,
      half_width_t_per_ha: 0.969,
      production_lower_tonnes: 10.65,
      production_upper_tonnes: 16.47,
      scope: 'per-crop',
      calibration_samples: 54,
      method: 'Split Conformal (2019-2020 validation residuals)',
    },
    shapFeatures: [
      { name: 'Lagged Historical Yield (3-Yr Mean)', impact: '+0.77 t/ha', isPositive: true, raw: 0.77 },
      { name: 'Crop Base (Paddy Rice)', impact: '+0.80 t/ha', isPositive: true, raw: 0.80 },
      { name: 'Seasonal Monsoon Rainfall', impact: '+0.08 t/ha', isPositive: true, raw: 0.08 },
      { name: 'Season Kharif/Kuruvai Cycle', impact: '-0.20 t/ha', isPositive: false, raw: -0.20 },
      { name: 'Daytime Temperature Profile', impact: '-0.06 t/ha', isPositive: false, raw: -0.06 },
    ],
    farmerAdvice: 'Your predicted Paddy (Rice) yield is 4.52 tonnes/ha thanks to favorable monsoon rains and optimal nitrogen levels. Recommended action: Lock in forward procurement agreements with the FPO federation.',
  });

  const availableDistricts =
    STATES_MASTER.find((s) => s.name === selectedState)?.districts || ['Thanjavur'];

  const applyApiResult = (res, updateBaseline = false) => {
    const lang = i18n.language;
    const advice =
      lang === 'ta'
        ? res.explanation.explanations.ta
        : lang === 'hi'
        ? res.explanation.explanations.hi
        : res.explanation.explanations.en;

    const formattedShap = res.explanation.all_attributions.slice(0, 6).map((f) => ({
      name: f.feature.replace('num__', '').replace('cat__', ''),
      impact: `${f.shap_impact_t_per_ha >= 0 ? '+' : ''}${f.shap_impact_t_per_ha.toFixed(2)} t/ha`,
      isPositive: f.is_positive,
      raw: f.shap_impact_t_per_ha,
    }));

    setPredictionResult({
      predictedYield: res.predicted_yield_t_per_ha,
      predictedProduction: res.predicted_production_tonnes,
      estimatedDemand: res.estimated_demand_tonnes,
      potentialSurplus: res.potential_surplus_tonnes,
      riskStatus: res.risk_status,
      riskPercentage: `${res.risk_percentage > 0 ? '+' : ''}${res.risk_percentage}%`,
      riskColor: riskColorFor(res.risk_status),
      baseExpectedYield: res.explanation.base_expected_yield_t_per_ha,
      predictionInterval: res.prediction_interval || null,
      shapFeatures: formattedShap,
      farmerAdvice: advice,
    });

    if (updateBaseline) {
      setBaselineYield(res.predicted_yield_t_per_ha);
    }
    if (Array.isArray(res.crop_comparisons)) {
      setCropComparisons(res.crop_comparisons);
    }
  };

  // Debounced live What-If simulation (zero DB writes)
  useEffect(() => {
    if (!simulatorEnabled) return;
    const delayMs = firstMountRef.current ? 50 : 220;
    const isInitial = firstMountRef.current;
    firstMountRef.current = false;

    const timer = setTimeout(async () => {
      setIsSimulating(true);
      setSimError('');
      try {
        const res = await simulatePrediction({
          state: selectedState,
          district: selectedDistrict,
          crop: selectedCrop,
          season: selectedSeason,
          cultivated_area_ha: Math.max(0.1, parseFloat(cultivatedArea) || 1.0),
          rainfall_mm: Math.max(0, parseFloat(rainfallMm) || 0),
          soil_nitrogen: Math.max(0, parseFloat(soilNitrogen) || 0),
          soil_ph: Math.min(14, Math.max(0, parseFloat(soilPH) || 6.8)),
          user_id: user?.id || 'usr_farmer_001',
        });
        applyApiResult(res, isInitial);
      } catch (err) {
        setSimError('Backend offline — start FastAPI on port 8000 for live simulation.');
      } finally {
        setIsSimulating(false);
      }
    }, delayMs);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedState, selectedDistrict, selectedCrop, selectedSeason, cultivatedArea, rainfallMm, soilNitrogen, soilPH, simulatorEnabled, i18n.language]);

  const handlePredict = async (e) => {
    e.preventDefault();
    setIsPredicting(true);

    try {
      const res = await submitPrediction({
        state: selectedState,
        district: selectedDistrict,
        crop: selectedCrop,
        season: selectedSeason,
        cultivated_area_ha: parseFloat(cultivatedArea) || 1.0,
        rainfall_mm: parseFloat(rainfallMm) || 980.0,
        soil_nitrogen: parseFloat(soilNitrogen) || 240.0,
        soil_ph: parseFloat(soilPH) || 6.8,
        user_id: user.id,
      });
      applyApiResult(res, true);
    } catch (err) {
      alert(`API Prediction call failed: ${err.message}. Ensure backend is running.`);
    } finally {
      setIsPredicting(false);
    }
  };

  const handleResetSimulator = () => {
    setSelectedState('Tamil Nadu');
    setSelectedDistrict('Thanjavur');
    setSelectedCrop('Paddy (Rice)');
    setSelectedSeason('Kuruvai');
    setCultivatedArea(3.0);
    setRainfallMm(980);
    setSoilNitrogen(240);
    setSoilPH(6.8);
  };

  const yieldDelta = Number((predictionResult.predictedYield - baselineYield).toFixed(2));
  const interval = predictionResult.predictionInterval;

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

            {/* Live What-If Simulator Sliders */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 flex items-center space-x-1.5">
                  <Sliders className="w-3.5 h-3.5" />
                  <span>What-If Simulator</span>
                </span>
                <div className="flex items-center space-x-2">
                  <label className="flex items-center space-x-1 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={simulatorEnabled}
                      onChange={(e) => setSimulatorEnabled(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Live</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleResetSimulator}
                    className="inline-flex items-center space-x-1 text-[11px] font-semibold text-slate-500 hover:text-emerald-600 transition-colors"
                    title="Reset inputs to baseline"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              {/* Rainfall Slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Season Rainfall</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{rainfallMm} mm</span>
                </div>
                <input
                  id="sim-rainfall-slider"
                  type="range"
                  min="300"
                  max="1500"
                  step="10"
                  value={rainfallMm}
                  onChange={(e) => setRainfallMm(parseFloat(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Drought (300)</span>
                  <span>Normal (900)</span>
                  <span>Heavy (1500)</span>
                </div>
              </div>

              {/* Soil Nitrogen Slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Soil Nitrogen (N)</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{soilNitrogen} kg/ha</span>
                </div>
                <input
                  id="sim-nitrogen-slider"
                  type="range"
                  min="100"
                  max="350"
                  step="5"
                  value={soilNitrogen}
                  onChange={(e) => setSoilNitrogen(parseFloat(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Low (100)</span>
                  <span>Optimal (240)</span>
                  <span>High (350)</span>
                </div>
              </div>

              {/* Soil pH Slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Soil pH</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{soilPH.toFixed(1)}</span>
                </div>
                <input
                  id="sim-ph-slider"
                  type="range"
                  min="4.5"
                  max="9.0"
                  step="0.1"
                  value={soilPH}
                  onChange={(e) => setSoilPH(parseFloat(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Acidic (4.5)</span>
                  <span>Neutral (7.0)</span>
                  <span>Alkaline (9.0)</span>
                </div>
              </div>

              {/* Area Quick Slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Plot Area</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{cultivatedArea} ha</span>
                </div>
                <input
                  id="sim-area-slider"
                  type="range"
                  min="0.5"
                  max="50"
                  step="0.5"
                  value={Math.min(50, cultivatedArea)}
                  onChange={(e) => setCultivatedArea(parseFloat(e.target.value))}
                  className="w-full accent-teal-600 cursor-pointer"
                />
              </div>

              {simError && (
                <div className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg px-2.5 py-1.5">
                  {simError}
                </div>
              )}
              {isSimulating && (
                <div className="text-[11px] text-purple-600 dark:text-purple-400 font-medium">
                  Simulating scenario…
                </div>
              )}
            </div>

            <button
              id="predict-submit-button"
              type="submit"
              disabled={isPredicting}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center space-x-2 transition-all"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isPredicting ? 'Saving Forecast...' : 'Save Forecast & SHAP Snapshot'}</span>
            </button>
          </form>
        </div>

        {/* Prediction Results & SHAP Column */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Primary Result Card */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Predicted Yield &amp; 90% Prediction Interval
                </span>
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 mt-0.5">
                  <span className="text-3xl font-black text-slate-900 dark:text-white">
                    {predictionResult.predictedYield}
                  </span>
                  <span className="text-sm font-semibold text-emerald-600">tonnes / ha</span>
                  {Math.abs(yieldDelta) >= 0.01 && (
                    <span
                      className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full ${
                        yieldDelta > 0
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                      }`}
                    >
                      {yieldDelta > 0 ? `+${yieldDelta.toFixed(2)}` : yieldDelta.toFixed(2)} t/ha vs baseline
                    </span>
                  )}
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

            {/* 90% Split-Conformal Prediction Interval Band */}
            {interval && (
              <div className="p-3.5 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-sky-900 dark:text-sky-200 flex items-center space-x-1.5">
                    <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <span>90% Prediction Interval ({interval.scope})</span>
                  </span>
                  <span className="font-mono font-extrabold text-sky-900 dark:text-sky-100">
                    {interval.yield_lower_t_per_ha.toFixed(2)} – {interval.yield_upper_t_per_ha.toFixed(2)} t/ha
                    <span className="text-[11px] font-normal text-sky-700 dark:text-sky-300 ml-1">
                      (±{interval.half_width_t_per_ha.toFixed(2)})
                    </span>
                  </span>
                </div>
                <div className="relative h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  {(() => {
                    const maxScale = Math.max(8.0, interval.yield_upper_t_per_ha + 0.5);
                    const leftPct = Math.max(0, (interval.yield_lower_t_per_ha / maxScale) * 100);
                    const widthPct = Math.max(2, ((interval.yield_upper_t_per_ha - interval.yield_lower_t_per_ha) / maxScale) * 100);
                    const dotPct = Math.min(99, Math.max(1, (predictionResult.predictedYield / maxScale) * 100));
                    return (
                      <>
                        <div
                          className="absolute top-0 bottom-0 bg-sky-500/70 rounded-full"
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        />
                        <div
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-slate-900 dark:bg-white border-2 border-white dark:border-slate-900 shadow"
                          style={{ left: `${dotPct}%` }}
                        />
                      </>
                    );
                  })()}
                </div>
                <div className="text-[10px] text-sky-800/80 dark:text-sky-300/80 flex justify-between">
                  <span>{interval.method} • n={interval.calibration_samples} val rows</span>
                  <span>Production 90% CI: {interval.production_lower_tonnes} – {interval.production_upper_tonnes} t</span>
                </div>
              </div>
            )}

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
              <span className="text-[11px] text-slate-400">
                Baseline Mean: {Number(predictionResult.baseExpectedYield).toFixed(2)} t/ha
              </span>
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

          {/* All-6-Crop What-If Comparison Table */}
          {cropComparisons.length > 0 && (
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                  <Layers className="w-4 h-4 text-teal-600" />
                  <span>Alternate Crop Comparison (Same Plot Conditions)</span>
                </h3>
                <span className="text-[10px] text-slate-400">Click any crop to switch</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="text-[10px] uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2 pr-3">Crop</th>
                      <th className="py-2 px-2">Yield (t/ha)</th>
                      <th className="py-2 px-2">90% Interval</th>
                      <th className="py-2 px-2">Production (t)</th>
                      <th className="py-2 px-2">Risk Status</th>
                      <th className="py-2 pl-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {cropComparisons.map((c) => {
                      const rc = riskColorFor(c.risk_status);
                      return (
                        <tr
                          key={c.crop}
                          className={
                            c.is_selected
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 font-semibold'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }
                        >
                          <td className="py-2 pr-3 text-slate-900 dark:text-white">{c.crop}</td>
                          <td className="py-2 px-2 font-mono font-bold text-slate-900 dark:text-white">
                            {c.predicted_yield_t_per_ha.toFixed(2)}
                          </td>
                          <td className="py-2 px-2 font-mono text-slate-500 dark:text-slate-400">
                            {c.yield_lower_t_per_ha.toFixed(2)}–{c.yield_upper_t_per_ha.toFixed(2)}
                          </td>
                          <td className="py-2 px-2 font-mono text-slate-700 dark:text-slate-300">
                            {c.predicted_production_tonnes.toFixed(1)}
                          </td>
                          <td className="py-2 px-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                rc === 'amber'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                  : rc === 'red'
                                  ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              }`}
                            >
                              {c.risk_status}
                            </span>
                          </td>
                          <td className="py-2 pl-2 text-right">
                            {c.is_selected ? (
                              <span className="text-[10px] font-bold text-emerald-600">Selected</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setSelectedCrop(c.crop)}
                                className="text-[10px] font-bold text-purple-600 hover:underline"
                              >
                                Switch
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
