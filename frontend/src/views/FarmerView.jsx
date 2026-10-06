import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { CROPS_MASTER, STATES_MASTER, SEASONS_MASTER } from '../data/agriMaster';
import { submitPrediction, fetchPredictions } from '../services/api';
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
  RefreshCw,
  Scale,
  X,
  FileCheck,
} from 'lucide-react';

export const FarmerView = ({ setCurrentView }) => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { speakText, largeText } = useTheme();

  const [activeCrops, setActiveCrops] = useState([
    {
      id: 'cycle_001',
      crop: 'Paddy (Rice)',
      season: 'Kuruvai',
      area: 2.5,
      predictedYield: 4.52,
      predictedProduction: 11.30,
      estimatedDemand: 9.63,
      potentialSurplus: 1.67,
      riskStatus: 'Potential Surplus Risk',
      riskPercentage: '+17.4%',
      riskColor: 'amber',
      district: 'Thanjavur',
      state: 'Tamil Nadu',
      harvestDate: 'Nov 2026',
      explanationEn: 'Your predicted Paddy (Rice) yield is 4.52 tonnes/ha thanks to favorable monsoon rains and optimal nitrogen levels.',
      explanationTa: 'உங்கள் Paddy (Rice) பயிரின் கணிக்கப்பட்ட விளைச்சல் 4.52 டன்கள்/ஹெக்டேர். சரியான பாசனத்தை பராமரித்து ஊட்டச்சத்துக்களை வழங்குங்கள்.',
      explanationHi: 'आपकी Paddy (Rice) फ़सल की अनुमानित उपज 4.52 टन/हेक्टेयर है. संतुलित सिंचाई बनाए रखें.',
    },
    {
      id: 'cycle_002',
      crop: 'Blackgram (Urad)',
      season: 'Rabi',
      area: 1.2,
      predictedYield: 0.88,
      predictedProduction: 1.06,
      estimatedDemand: 1.02,
      potentialSurplus: 0.04,
      riskStatus: 'Balanced',
      riskPercentage: '+3.9%',
      riskColor: 'emerald',
      district: 'Thanjavur',
      state: 'Tamil Nadu',
      harvestDate: 'Jan 2027',
      explanationEn: 'Balanced harvest forecast matching local district consumption.',
      explanationTa: 'சமநிலையான அறுவடை கணிப்பு, உள்ளூர் மாவட்ட தேவைக்கு ஏற்றது.',
      explanationHi: 'संतुलित उपज पूर्वानुमान, स्थानीय ज़िला मांग के अनुरूप.',
    },
  ]);

  const [isPredictModalOpen, setIsPredictModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newPlotForm, setNewPlotForm] = useState({
    crop: 'Maize (Corn)',
    season: 'Kharif',
    area: 2.0,
    district: user.district || 'Thanjavur',
    state: user.state || 'Tamil Nadu',
  });

  // Calculate totals
  const totalArea = activeCrops.reduce((acc, c) => acc + c.area, 0).toFixed(1);
  const totalProduction = activeCrops.reduce((acc, c) => acc + c.predictedProduction, 0).toFixed(2);
  const totalDemand = activeCrops.reduce((acc, c) => acc + c.estimatedDemand, 0).toFixed(2);

  const handleRunNewPrediction = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // Live API call to FastAPI backend
      const res = await submitPrediction({
        state: newPlotForm.state,
        district: newPlotForm.district,
        crop: newPlotForm.crop,
        season: newPlotForm.season,
        cultivated_area_ha: parseFloat(newPlotForm.area),
        user_id: user.id,
      });

      const newCycle = {
        id: res.id,
        crop: res.crop,
        season: res.season,
        area: res.cultivated_area_ha,
        predictedYield: res.predicted_yield_t_per_ha,
        predictedProduction: res.predicted_production_tonnes,
        estimatedDemand: res.estimated_demand_tonnes,
        potentialSurplus: res.potential_surplus_tonnes,
        riskStatus: res.risk_status,
        riskPercentage: `${res.risk_percentage > 0 ? '+' : ''}${res.risk_percentage}%`,
        riskColor: res.risk_status === 'Potential Surplus Risk' ? 'amber' : res.risk_status === 'Shortage Risk' ? 'red' : 'emerald',
        district: res.district,
        state: res.state,
        harvestDate: 'Dec 2026',
        explanationEn: res.explanation.explanations.en,
        explanationTa: res.explanation.explanations.ta,
        explanationHi: res.explanation.explanations.hi,
      };

      setActiveCrops([newCycle, ...activeCrops]);
      setIsPredictModalOpen(false);

      // Play voice explanation in active language
      const lang = i18n.language;
      const speechText = lang === 'ta' ? newCycle.explanationTa : lang === 'hi' ? newCycle.explanationHi : newCycle.explanationEn;
      speakText(speechText);
    } catch (err) {
      alert(`Prediction request failed: ${err.message}. Ensure backend is running.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const readFarmerSummary = () => {
    const lang = i18n.language;
    let announcement = '';
    if (lang === 'ta') {
      announcement = `வணக்கம் ${user.name}. நீங்கள் ${activeCrops.length} பதிவு செய்யப்பட்ட நிலங்களைக் கொண்டுள்ளீர்கள். மொத்த கணிக்கப்பட்ட உற்பத்தி ${totalProduction} டன்கள். மதிப்பிடப்பட்ட தேவை ${totalDemand} டன்கள்.`;
    } else if (lang === 'hi') {
      announcement = `नमस्ते ${user.name}. आपके पास ${activeCrops.length} पंजीकृत खेत हैं. कुल अनुमानित उत्पादन ${totalProduction} टन है. अनुमानित मांग ${totalDemand} टन है.`;
    } else {
      announcement = `Hello ${user.name}. You have ${activeCrops.length} active registered plots in ${user.district}. Total predicted production is ${totalProduction} tonnes, against an Estimated Demand of ${totalDemand} tonnes.`;
    }
    speakText(announcement);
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
            {t('farmer.welcomeSubtitle')}
          </p>
        </div>

        <div className="flex items-center space-x-3 w-full sm:w-auto">
          <button
            id="farmer-tts-button"
            onClick={readFarmerSummary}
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm shadow-md transition-colors"
          >
            <Volume2 className="w-4 h-4" />
            <span>{t('farmer.audioReport')}</span>
          </button>
          
          <button
            id="farmer-new-prediction-btn"
            onClick={() => setIsPredictModalOpen(true)}
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t('farmer.addPlotForecast')}</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>{t('farmer.totalArea')}</span>
            <MapPin className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {totalArea} <span className="text-xs font-semibold text-slate-500">{t('common.hectares')}</span>
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            {activeCrops.length} {t('farmer.activePlots')}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>{t('farmer.predictedProduction')}</span>
            <TrendingUp className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {totalProduction} <span className="text-xs font-semibold text-slate-500">{t('common.tonnes')}</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {t('farmer.formulaProduction')}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>{t('farmer.estimatedLocalDemand')}</span>
            <Layers className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {totalDemand} <span className="text-xs font-semibold text-slate-500">{t('common.tonnes')}</span>
          </div>
          <div className="text-[11px] text-amber-600 font-medium">
            {t('farmer.strictlyDemand')}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>{t('farmer.marketRisk')}</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-lg font-black text-amber-600 dark:text-amber-400">
            {t('common.potentialSurplusRisk')}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {t('farmer.recommendAction')}
          </div>
        </div>
      </div>

      {/* Active Crop Cycles & Yield Forecasts */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <Sprout className="w-5 h-5 text-emerald-600" />
            <span>{t('farmer.activePlotsTitle')}</span>
          </h2>
          <button
            onClick={() => setIsPredictModalOpen(true)}
            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center space-x-1"
          >
            <span>+ {t('farmer.addAnotherPlot')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {activeCrops.map((crop) => {
            const currentLang = i18n.language;
            const explanationText =
              currentLang === 'ta'
                ? crop.explanationTa
                : currentLang === 'hi'
                ? crop.explanationHi
                : crop.explanationEn;

            return (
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
                      Season: {crop.season} • Area: {crop.area} Hectares • Harvest: {crop.harvestDate}
                    </p>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold border ${
                      crop.riskColor === 'amber'
                        ? 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700'
                        : crop.riskColor === 'red'
                        ? 'bg-red-50 text-red-800 border-red-300 dark:bg-red-950/60 dark:text-red-300 dark:border-red-700'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700'
                    }`}
                  >
                    {crop.riskStatus} ({crop.riskPercentage})
                  </span>
                </div>

                {/* Forecast Metric Grid */}
                <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl text-center">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{t('farmer.predictedYield')}</div>
                    <div className="text-base font-bold text-slate-900 dark:text-white">{crop.predictedYield} t/ha</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{t('farmer.predictedProduction')}</div>
                    <div className="text-base font-bold text-emerald-600 dark:text-emerald-400">{crop.predictedProduction} t</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{t('common.estimatedDemand')}</div>
                    <div className="text-base font-bold text-slate-700 dark:text-slate-300">{crop.estimatedDemand} t</div>
                  </div>
                </div>

                {/* Farmer Friendly Explanation Preview with Audio */}
                <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-xl border border-emerald-200/60 dark:border-emerald-900/60 text-xs text-emerald-950 dark:text-emerald-200 space-y-1.5">
                  <div className="flex items-center justify-between font-bold text-emerald-900 dark:text-emerald-300">
                    <span className="flex items-center space-x-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{t('farmer.whyThisPrediction')}</span>
                    </span>
                    <button
                      onClick={() => speakText(explanationText)}
                      className="text-amber-700 dark:text-amber-400 hover:underline flex items-center space-x-1 font-semibold"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{t('common.ttsListen')}</span>
                    </button>
                  </div>
                  <p className="leading-relaxed">
                    {explanationText}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-2">
                  <button
                    onClick={() => setCurrentView('prediction')}
                    className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    {t('nav.yieldPrediction')}
                  </button>
                  <button
                    onClick={() => setCurrentView('marketplace')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center space-x-1"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{t('farmer.postBatchToMarket')}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* New Plot Forecast Modal */}
      {isPredictModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center space-x-2">
                <Sprout className="w-5 h-5 text-emerald-600" />
                <span>{t('farmer.createNewForecast')}</span>
              </h3>
              <button
                onClick={() => setIsPredictModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('farmer.enterPlotDetails')}
            </p>

            <form onSubmit={handleRunNewPrediction} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  {t('farmer.cropCommodity')}
                </label>
                <select
                  value={newPlotForm.crop}
                  onChange={(e) => setNewPlotForm({ ...newPlotForm, crop: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-medium"
                >
                  {CROPS_MASTER.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    {t('common.season')}
                  </label>
                  <select
                    value={newPlotForm.season}
                    onChange={(e) => setNewPlotForm({ ...newPlotForm, season: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-medium"
                  >
                    {SEASONS_MASTER.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    {t('farmer.cultivatedArea')}
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    max="100"
                    step="0.1"
                    required
                    value={newPlotForm.area}
                    onChange={(e) => setNewPlotForm({ ...newPlotForm, area: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-medium"
                  />
                </div>
              </div>

              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-900 text-[11px] text-emerald-900 dark:text-emerald-300">
                🌱 District weather & soil parameters for <strong>{newPlotForm.district}</strong> will be automatically retrieved from official public archives.
              </div>

              <div className="flex items-center space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPredictModalOpen(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold shadow-md shadow-emerald-600/20 transition-colors flex items-center justify-center space-x-1.5"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>{t('farmer.calculating')}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t('farmer.calculateForecast')}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
