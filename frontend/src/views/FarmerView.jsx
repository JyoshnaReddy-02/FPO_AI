import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { CROPS_MASTER, STATES_MASTER, SEASONS_MASTER } from '../data/agriMaster';
import { submitPrediction, fetchPredictions, createListing } from '../services/api';
import {
  Sprout,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  HelpCircle,
  Volume2,
  VolumeX,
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
  Check,
  DollarSign,
  Store,
  Tag,
} from 'lucide-react';

const INITIAL_CROPS = [
  {
    id: 'cycle_001',
    crop: 'Paddy (Rice)',
    variety: 'Ponni BPT 5204',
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
    isListed: true,
    listedPrice: 28500,
    explanationEn: 'Your predicted Paddy (Rice) yield is 4.52 tonnes/ha thanks to favorable monsoon rains and optimal nitrogen levels.',
    explanationTa: 'உங்கள் Paddy (Rice) பயிரின் கணிக்கப்பட்ட விளைச்சல் 4.52 டன்கள்/ஹெக்டேர். சரியான பாசனத்தை பராமரித்து ஊட்டச்சத்துக்களை வழங்குங்கள்.',
    explanationHi: 'आपकी Paddy (Rice) फ़सल की अनुमानित उपज 4.52 टन/हेक्टेयर है. संतुलित सिंचाई बनाए रखें.',
  },
  {
    id: 'cycle_002',
    crop: 'Blackgram (Urad)',
    variety: 'VBN 8 High Yield',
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
    isListed: false,
    listedPrice: 68000,
    explanationEn: 'Balanced harvest forecast matching local district consumption.',
    explanationTa: 'சமநிலையான அறுவடை கணிப்பு, உள்ளூர் மாவட்ட தேவைக்கு ஏற்றது.',
    explanationHi: 'संतुलित उपज पूर्वानुमान, स्थानीय ज़िला मांग के अनुरूप.',
  },
];

export const FarmerView = ({ setCurrentView }) => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { speakText, isSpeaking, largeText } = useTheme();

  // Helper to load or initialize plots personalized for the logged-in farmer
  const getInitialCropsForUser = (currentUser) => {
    if (!currentUser) return INITIAL_CROPS;
    const userKey = `fpo_farmer_crops_${currentUser.id}`;
    try {
      const stored = localStorage.getItem(userKey);
      if (stored) return JSON.parse(stored);
    } catch {}

    // Default demo farmer keeps the multi-plot benchmark
    if (currentUser.id === 'usr_farmer_001') {
      return INITIAL_CROPS;
    }

    // New farmer (e.g. Nayana) initializes with their own entered registered land area and primary crop
    const area = parseFloat(currentUser.cultivatedArea) || 2.5;
    const crop = currentUser.primaryCrop || 'Paddy (Rice)';
    const season = currentUser.season || 'Kuruvai';
    const district = currentUser.district || 'Thanjavur';
    const state = currentUser.state || 'Tamil Nadu';
    const yieldEst = crop.includes('Rice') || crop.includes('Paddy') ? 4.52 : crop.includes('Corn') || crop.includes('Maize') ? 5.10 : crop.includes('Groundnut') ? 2.15 : crop.includes('Cotton') ? 1.85 : 0.88;
    const prodEst = parseFloat((area * yieldEst).toFixed(2));
    const demandEst = parseFloat((prodEst * 0.86).toFixed(2));
    const surplusEst = parseFloat((prodEst - demandEst).toFixed(2));

    const personalized = [
      {
        id: `plot_${currentUser.id}_01`,
        crop: crop,
        variety: `${crop} Certified Commercial Variety`,
        season: season,
        area: area,
        predictedYield: yieldEst,
        predictedProduction: prodEst,
        estimatedDemand: demandEst,
        potentialSurplus: surplusEst,
        riskStatus: 'Balanced',
        riskPercentage: '+4.5%',
        riskColor: 'emerald',
        district: district,
        state: state,
        harvestDate: 'Nov 2026',
        isListed: false,
        listedPrice: crop.includes('Rice') ? 28500 : crop.includes('Cotton') ? 64000 : 32000,
        explanationEn: `Registered ${area} ha parcel in ${district}, ${state}. Baseline yield predicted at ${yieldEst} tonnes/ha for ${season} season.`,
        explanationTa: `${district} மாவட்டத்தில் பதிவுசெய்யப்பட்ட ${area} ஹெக்டேர் நிலம். ${season} பருவ விளைச்சல் கணிக்கப்பட்டது.`,
        explanationHi: `${district} में पंजीकृत ${area} हेक्टेयर खेत. ${season} मौसम के लिए अनुमानित उपज ${yieldEst} टन/हेक्टेयर.`,
        explanationTe: `${district} జిల్లాలో నమోదు చేయబడిన ${area} హెక్టార్ల సాగు భూమి. ${season} సీజన్‌కు అంచనా వేసిన దిగుబడి ${yieldEst} టన్నులు/హెక్టార్.`,
      },
    ];

    try {
      localStorage.setItem(userKey, JSON.stringify(personalized));
    } catch {}
    return personalized;
  };

  // Persistent crop plots stored in localStorage scoped per user
  const [activeCrops, setActiveCrops] = useState(() => getInitialCropsForUser(user));

  // Re-sync crops whenever active user changes
  useEffect(() => {
    setActiveCrops(getInitialCropsForUser(user));
  }, [user?.id]);

  useEffect(() => {
    if (user?.id) {
      localStorage.setItem(`fpo_farmer_crops_${user.id}`, JSON.stringify(activeCrops));
    }
  }, [activeCrops, user?.id]);

  const [isPredictModalOpen, setIsPredictModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newPlotForm, setNewPlotForm] = useState({
    crop: user?.primaryCrop || 'Maize (Corn)',
    season: user?.season || 'Kharif',
    area: user?.cultivatedArea || 2.0,
    district: user?.district || 'Thanjavur',
    state: user?.state || 'Tamil Nadu',
  });

  // Marketplace Direct Listing Modal State
  const [isListingModalOpen, setIsListingModalOpen] = useState(false);
  const [activeCropToList, setActiveCropToList] = useState(null);
  const [listingForm, setListingForm] = useState({
    variety: '',
    available_quantity_tonnes: 10.0,
    min_order_quantity_tonnes: 2.0,
    price_per_tonne_inr: 28500,
    harvest_window: 'Nov 2026',
    certified_organic: true,
    quality_grade: 'Grade A Export',
  });
  const [isSubmittingListing, setIsSubmittingListing] = useState(false);

  // Calculate totals
  const totalArea = activeCrops.reduce((acc, c) => acc + (parseFloat(c.area) || 0), 0).toFixed(1);
  const totalProduction = activeCrops.reduce((acc, c) => acc + (parseFloat(c.predictedProduction) || 0), 0).toFixed(2);
  const totalDemand = activeCrops.reduce((acc, c) => acc + (parseFloat(c.estimatedDemand) || 0), 0).toFixed(2);

  const handleRunNewPrediction = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const res = await submitPrediction({
        state: newPlotForm.state,
        district: newPlotForm.district,
        crop: newPlotForm.crop,
        season: newPlotForm.season,
        cultivated_area_ha: parseFloat(newPlotForm.area),
        user_id: user?.id || 'usr_farmer_001',
      });

      const newCycle = {
        id: res.id || `cycle_${Date.now()}`,
        crop: res.crop,
        variety: `${res.crop} Standard High-Yield`,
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
        isListed: false,
        listedPrice: res.crop.includes('Rice') ? 28500 : res.crop.includes('Cotton') ? 64000 : 32000,
        explanationEn: res.explanation?.explanations?.en || `Predicted yield for ${res.crop} is ${res.predicted_yield_t_per_ha} tonnes/ha based on district climate patterns.`,
        explanationTa: res.explanation?.explanations?.ta || `${res.crop} பயிருக்கான கணிக்கப்பட்ட விளைச்சல் ஹெக்டேருக்கு ${res.predicted_yield_t_per_ha} டன்கள்.`,
        explanationHi: res.explanation?.explanations?.hi || `${res.crop} फ़सल के लिए अनुमानित उपज ${res.predicted_yield_t_per_ha} टन प्रति हेक्टेयर है.`,
      };

      const updated = [newCycle, ...activeCrops];
      setActiveCrops(updated);
      setIsPredictModalOpen(false);

      // Play voice explanation in active language
      const lang = i18n.language || 'en';
      const speechText = lang === 'ta' ? newCycle.explanationTa : lang === 'hi' ? newCycle.explanationHi : newCycle.explanationEn;
      speakText(speechText);
    } catch (err) {
      alert(`Prediction request failed: ${err.message}. Ensure backend is running.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenListingModal = (crop) => {
    setActiveCropToList(crop);
    setListingForm({
      variety: crop.variety || `${crop.crop} Premium Grade`,
      available_quantity_tonnes: crop.predictedProduction || 10.0,
      min_order_quantity_tonnes: Math.min(2.0, crop.predictedProduction || 2.0),
      price_per_tonne_inr: crop.listedPrice || (crop.crop.includes('Rice') ? 28500 : crop.crop.includes('Urad') ? 68000 : 32000),
      harvest_window: crop.harvestDate || 'Nov 2026',
      certified_organic: true,
      quality_grade: 'Grade A Export',
    });
    setIsListingModalOpen(true);
  };

  const handlePublishListingSubmit = async (e) => {
    e.preventDefault();
    setIsSubmittingListing(true);

    try {
      const payload = {
        user_id: user?.id || 'usr_farmer_001',
        crop: activeCropToList.crop,
        variety: listingForm.variety,
        available_quantity_tonnes: parseFloat(listingForm.available_quantity_tonnes),
        min_order_quantity_tonnes: parseFloat(listingForm.min_order_quantity_tonnes),
        price_per_tonne_inr: parseFloat(listingForm.price_per_tonne_inr),
        harvest_window: listingForm.harvest_window,
        certified_organic: Boolean(listingForm.certified_organic),
        quality_grade: listingForm.quality_grade,
        state: activeCropToList.state || user?.state || 'Tamil Nadu',
        district: activeCropToList.district || user?.district || 'Thanjavur',
        fpo_name: user?.fpoName || 'Thanjavur Delta Organic Farmer Co.',
      };

      await createListing(payload);

      // Update crop state to reflect published status
      const updated = activeCrops.map((c) =>
        c.id === activeCropToList.id
          ? {
              ...c,
              isListed: true,
              listedPrice: parseFloat(listingForm.price_per_tonne_inr),
              variety: listingForm.variety,
            }
          : c
      );

      setActiveCrops(updated);
      setIsListingModalOpen(false);
      alert(`Harvest batch of ${activeCropToList.crop} has been published to the B2B Marketplace at ₹${Number(listingForm.price_per_tonne_inr).toLocaleString('en-IN')}/tonne! Institutional buyers can now order.`);
    } catch (err) {
      alert(`Failed to publish listing: ${err.message}`);
    } finally {
      setIsSubmittingListing(false);
    }
  };

  const readFarmerSummary = () => {
    const lang = i18n.language || 'en';
    let announcement = '';
    const firstCrop = activeCrops[0]?.crop || 'Crops';
    const firstYield = activeCrops[0]?.predictedYield || 4.52;
    if (lang === 'ta') {
      announcement = `வணக்கம் ${user?.name || 'உழவரே'}. நீங்கள் ${activeCrops.length} பதிவு செய்யப்பட்ட நிலங்களைக் கொண்டுள்ளீர்கள். மொத்த பதிவு செய்யப்பட்ட சாகுபடி பரப்பு ${totalArea} ஹெக்டேர். மொத்த கணிக்கப்பட்ட உற்பத்தி ${totalProduction} டன்கள். மதிப்பிடப்பட்ட தேவை ${totalDemand} டன்கள். உங்கள் ${firstCrop} பயிருக்கு கணிக்கப்பட்ட விளைச்சல் ${firstYield} டன்கள். விளைபொருட்களை நேரடியாக சந்தையில் விற்க அல்லது புதிய பயிர் சேர்க்க விருப்பங்களை பயன்படுத்தவும்.`;
    } else if (lang === 'hi') {
      announcement = `नमस्ते ${user?.name || 'किसान भाई'}. आपके पास ${activeCrops.length} पंजीकृत खेत हैं. कुल पंजीकृत खेती क्षेत्र ${totalArea} हेक्टेयर है. कुल अनुमानित उत्पादन ${totalProduction} टन है. अनुमानित मांग ${totalDemand} टन है. आपकी ${firstCrop} फसल के लिए अनुमानित उपज ${firstYield} टन प्रति हेक्टेयर है. उत्पाद को बाज़ार में बेचने के लिए नीचे दिए गए बटन पर क्लिक करें.`;
    } else if (lang === 'te') {
      announcement = `నమస్కారం ${user?.name || 'రైతు సోదరా'}. మీకు ${activeCrops.length} నమోదైన పొలాలు ఉన్నాయి. మొత్తం నమోదిత సాగు విస్తీర్ణం ${totalArea} హెక్టార్లు. మొత్తం అంచనా ఉత్పత్తి ${totalProduction} టన్నులు. అంచనా డిమాండ్ ${totalDemand} టన్నులు. మీ ${firstCrop} పంటకు అంచనా దిగుబడి ${firstYield} టన్నులు. పంటలను మార్కెట్‌లో విక్రయించడానికి లేదా కొత్త పంటను జోడించడానికి క్రింది ఎంపికలను ఉపయోగించండి.`;
    } else {
      announcement = `Hello ${user?.name || 'Farmer'}. You have ${activeCrops.length} active registered plots in ${user?.district || 'your district'}. Total registered cultivated area is ${totalArea} hectares. Total predicted production is ${totalProduction} tonnes against an Estimated Demand of ${totalDemand} tonnes. ${firstCrop} shows ${firstYield} tonnes/ha yield forecast.`;
    }
    speakText(announcement);
  };

  return (
    <div className={`space-y-8 pb-12 ${largeText ? 'text-lg' : ''}`}>
      
      {/* Farmer Greeting Banner with Voice Assist */}
      <div className="bg-gradient-to-r from-emerald-800 to-green-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-emerald-700/50">
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-1 rounded-md bg-emerald-700/60 text-emerald-200 text-xs font-semibold">
              🌾 {user?.fpoName || 'Thanjavur Delta Agri Producer Co.'}
            </span>
            <span className="text-xs text-emerald-300">
              Verified Farmer Member #{user?.id || 'FPO-TN-042'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t('common.welcome')}, {user?.name || 'Muthukumar S.'}
          </h1>
          <p className="text-emerald-100 text-xs sm:text-sm max-w-2xl">
            {t('farmer.overviewTagline')}
          </p>
        </div>

        <div className="flex items-center space-x-3 w-full md:w-auto">
          <button
            id="farmer-voice-summary-btn"
            onClick={readFarmerSummary}
            className={`flex-1 md:flex-none px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center space-x-2 shadow-xs transition-all ${
              isSpeaking
                ? 'bg-amber-400 text-slate-950 border-amber-300 animate-pulse'
                : 'bg-emerald-700/70 hover:bg-emerald-600 text-white border-emerald-500/50'
            }`}
            title="Read summary in active language"
          >
            {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-emerald-200" />}
            <span>{isSpeaking ? t('farmer.stopAudio') : t('farmer.listenOverview')}</span>
          </button>

          <button
            id="farmer-add-crop-btn"
            onClick={() => setIsPredictModalOpen(true)}
            className="flex-1 md:flex-none px-4 py-2.5 rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 font-bold text-xs shadow-md transition-all flex items-center justify-center space-x-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{t('farmer.addNewCropPlot')}</span>
          </button>
        </div>
      </div>

      {/* Aggregate KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t('farmer.registeredCultivationArea')}</span>
            <MapPin className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {totalArea} <span className="text-xs font-semibold text-slate-400">{t('common.hectares')}</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {t('farmer.acrossPlots', { count: activeCrops.length })}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t('farmer.predictedHarvestProduction')}</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {totalProduction} <span className="text-xs font-semibold text-slate-400">{t('common.tonnes')}</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {t('farmer.formulaProduction')}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t('common.estimatedDemand')}</span>
            <Scale className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {totalDemand} <span className="text-xs font-semibold text-slate-400">{t('common.tonnes')}</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {t('farmer.consumptionTarget')}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t('farmer.marketplaceListings')}</span>
            <Store className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {activeCrops.filter(c => c.isListed).length} / {activeCrops.length}
          </div>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
            {t('farmer.readyForBuyers')}
          </p>
        </div>
      </div>

      {/* Active Crop Parcels & Produce Management */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <Sprout className="w-5 h-5 text-emerald-600" />
            <span>{t('farmer.activeCropPlots')}</span>
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {t('farmer.clickToMakeAvailable')}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {activeCrops.map((c) => {
            const lang = i18n.language || 'en';
            const explanationText = lang === 'ta' ? c.explanationTa : lang === 'hi' ? c.explanationHi : c.explanationEn;

            return (
              <div
                key={c.id}
                className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-emerald-500/50 transition-all space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                          {t(`seasons.${c.season.toLowerCase()}`, `${c.season} Season`)}
                        </span>
                        {c.isListed && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                            ✅ {t('farmer.activeOnMarketplace')}
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                        {c.crop}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {c.variety || 'High-Yield Standard Cultivar'} • {c.area} {t('common.hectares')} {c.district}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${
                        c.riskStatus === 'Potential Surplus Risk'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300'
                          : c.riskStatus === 'Shortage Risk'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300'
                      }`}>
                        {c.riskStatus === 'Potential Surplus Risk' ? t('common.potentialSurplusRisk') : c.riskStatus === 'Shortage Risk' ? t('common.shortageRisk') : t('common.balanced')} ({c.riskPercentage})
                      </span>
                    </div>
                  </div>

                  {/* Production & Demand Breakdown */}
                  <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl text-center text-xs">
                    <div>
                      <span className="text-slate-400 text-[10px] block">{t('farmer.predictedYield')}</span>
                      <span className="font-extrabold text-slate-800 dark:text-slate-200">{c.predictedYield} t/ha</span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] block">{t('farmer.totalHarvest')}</span>
                      <span className="font-black text-emerald-600 dark:text-emerald-400">{c.predictedProduction} {t('common.tonnes')}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] block">{t('common.estimatedDemand')}</span>
                      <span className="font-extrabold text-blue-600 dark:text-blue-400">{c.estimatedDemand} {t('common.tonnes')}</span>
                    </div>
                  </div>

                  {/* Explainable AI Driver Advice with Audio */}
                  <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-xl border border-emerald-200/60 dark:border-emerald-900/60 text-xs text-emerald-950 dark:text-emerald-200 space-y-1.5">
                    <div className="flex items-center justify-between font-bold text-emerald-900 dark:text-emerald-300">
                      <span className="flex items-center space-x-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{t('farmer.aiYieldDrivers')}</span>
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
                </div>

                {/* Card Actions: List on Marketplace & Predict */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 gap-2">
                  <button
                    onClick={() => setCurrentView('prediction')}
                    className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center space-x-1"
                  >
                    <span>{t('farmer.viewShapDrivers')}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>

                  <button
                    id={`btn-list-market-${c.id}`}
                    onClick={() => handleOpenListingModal(c)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow-xs transition-all ${
                      c.isListed
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{c.isListed ? t('farmer.listedAt', { price: c.listedPrice?.toLocaleString('en-IN') || '28,500' }) : t('farmer.listCropOnMarketplace')}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal 1: Publish Crop Batch to Marketplace */}
      {isListingModalOpen && activeCropToList && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center space-x-2">
                <Store className="w-5 h-5 text-emerald-600" />
                <span>List {activeCropToList.crop} on Marketplace</span>
              </h3>
              <button
                onClick={() => setIsListingModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Publish this crop batch directly to institutional commodity buyers. Verified buyers will submit purchase inquiries.
            </p>

            <form onSubmit={handlePublishListingSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Variety / Cultivar Name
                </label>
                <input
                  type="text"
                  required
                  value={listingForm.variety}
                  onChange={(e) => setListingForm({ ...listingForm, variety: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    Available Volume (Tonnes)
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    step="0.1"
                    required
                    value={listingForm.available_quantity_tonnes}
                    onChange={(e) => setListingForm({ ...listingForm, available_quantity_tonnes: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    Min Order Quantity (Tonnes)
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    required
                    value={listingForm.min_order_quantity_tonnes}
                    onChange={(e) => setListingForm({ ...listingForm, min_order_quantity_tonnes: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Expected Wholesale Price (₹ / Tonne)
                </label>
                <input
                  type="number"
                  min="1000"
                  step="100"
                  required
                  value={listingForm.price_per_tonne_inr}
                  onChange={(e) => setListingForm({ ...listingForm, price_per_tonne_inr: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold text-sm text-emerald-600 dark:text-emerald-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    Harvest Window
                  </label>
                  <input
                    type="text"
                    required
                    value={listingForm.harvest_window}
                    onChange={(e) => setListingForm({ ...listingForm, harvest_window: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-medium"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    Quality Grade
                  </label>
                  <select
                    value={listingForm.quality_grade}
                    onChange={(e) => setListingForm({ ...listingForm, quality_grade: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-medium"
                  >
                    <option value="Grade A Export">Grade A Export</option>
                    <option value="Grade A">Grade A Standard</option>
                    <option value="Grade B">Grade B Commercial</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center space-x-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={listingForm.certified_organic}
                  onChange={(e) => setListingForm({ ...listingForm, certified_organic: e.target.checked })}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span>Certified Organic Batch</span>
              </label>

              <div className="flex items-center space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsListingModalOpen(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingListing}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center space-x-1.5"
                >
                  {isSubmittingListing ? (
                    <span>Publishing...</span>
                  ) : (
                    <>
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Publish to Marketplace</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: New Plot Forecast Modal */}
      {isPredictModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in zoom-in-95 duration-150">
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
                    {t('farmer.cultivatedArea')} (ha)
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
