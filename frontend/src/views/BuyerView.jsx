import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { CROPS_MASTER, STATES_MASTER } from '../data/agriMaster';
import { fetchListings, submitBuyerRequest, fetchTransactions } from '../services/api';
import {
  ShoppingBag,
  Search,
  Filter,
  CheckCircle,
  Truck,
  Building,
  MapPin,
  Calendar,
  Layers,
  ArrowRight,
  ShieldCheck,
  Send,
  RefreshCw,
  Clock,
  PackageCheck,
  X,
  Volume2,
  VolumeX,
  Plus,
  Minus,
  Calculator,
} from 'lucide-react';

export const BuyerView = () => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { speakText, isSpeaking, stopSpeaking } = useTheme();

  const [activeTab, setActiveTab] = useState('browse'); // 'browse' | 'transactions'
  const [selectedCrop, setSelectedCrop] = useState('All');
  const [selectedState, setSelectedState] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [organicOnly, setOrganicOnly] = useState(false);
  const [loading, setLoading] = useState(false);

  const [listings, setListings] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [rfqModalOpen, setRfqModalOpen] = useState(false);
  const [activeListingForRfq, setActiveListingForRfq] = useState(null);
  const [rfqQuantity, setRfqQuantity] = useState('');
  const [rfqNotes, setRfqNotes] = useState('');
  const [isSubmittingRfq, setIsSubmittingRfq] = useState(false);

  // Card-level interactive order quantity state: { [listingId]: number }
  const [orderQuantities, setOrderQuantities] = useState({});

  const getSelectedQty = (item) => {
    if (orderQuantities[item.id] !== undefined) {
      return orderQuantities[item.id];
    }
    return item.min_order_quantity_tonnes || 5;
  };

  const handleQtyChange = (itemId, val, minQty, maxQty) => {
    const parsed = parseFloat(val);
    if (isNaN(parsed)) {
      setOrderQuantities((prev) => ({ ...prev, [itemId]: minQty || 1 }));
      return;
    }
    const clamped = Math.max(minQty || 1, Math.min(maxQty || 1000, parsed));
    setOrderQuantities((prev) => ({ ...prev, [itemId]: clamped }));
  };

  const handleQtyStep = (item, delta) => {
    const current = getSelectedQty(item);
    const minQty = item.min_order_quantity_tonnes || 1;
    const maxQty = item.available_quantity_tonnes || 1000;
    const next = Math.max(minQty, Math.min(maxQty, parseFloat((current + delta).toFixed(1))));
    setOrderQuantities((prev) => ({ ...prev, [item.id]: next }));
  };

  // Load listings from backend API
  const loadListings = async () => {
    setLoading(true);
    try {
      const res = await fetchListings({
        crop: selectedCrop,
        state: selectedState,
        organicOnly,
        query: searchTerm,
      });
      setListings(res.listings || []);
    } catch (err) {
      console.warn('Backend unavailable, keeping default listings', err);
    } finally {
      setLoading(false);
    }
  };

  const loadTransactions = async () => {
    try {
      const res = await fetchTransactions(user.id);
      setTransactions(res.transactions || []);
    } catch (err) {
      console.warn('Failed to load transactions', err);
    }
  };

  useEffect(() => {
    loadListings();
  }, [selectedCrop, selectedState, organicOnly]);

  useEffect(() => {
    if (activeTab === 'transactions') {
      loadTransactions();
    }
  }, [activeTab]);

  const handleOpenRfq = (listing, preferredQty) => {
    setActiveListingForRfq(listing);
    setRfqQuantity(preferredQty !== undefined ? preferredQty : getSelectedQty(listing));
    setRfqNotes('');
    setRfqModalOpen(true);
  };

  const handleSubmitRfq = async (e) => {
    e.preventDefault();
    setIsSubmittingRfq(true);

    try {
      const qty = parseFloat(rfqQuantity);
      const totalAmount = Math.round(qty * (activeListingForRfq.price_per_tonne_inr || 0));

      await submitBuyerRequest({
        buyer_id: user.id || 'usr_buyer_001',
        listing_id: activeListingForRfq.id,
        requested_quantity_tonnes: qty,
        delivery_terms: rfqNotes ? `${rfqNotes} (Total Estimated: ₹${totalAmount.toLocaleString('en-IN')})` : `Total Estimated: ₹${totalAmount.toLocaleString('en-IN')}`,
      });

      alert(`Purchase inquiry for ${qty} Tonnes (Total: ₹${totalAmount.toLocaleString('en-IN')}) sent to ${activeListingForRfq.fpo_name}! The FPO has been notified.`);
      setRfqModalOpen(false);
    } catch (err) {
      alert(`Inquiry failed: ${err.message}`);
    } finally {
      setIsSubmittingRfq(false);
    }
  };

  const readBuyerPageAudio = () => {
    const lang = i18n.language || 'en';
    const narrations = {
      en: `Welcome to the Institutional Buyer Procurement Portal. Here you can source verified agricultural commodities directly from farmer producer organizations with zero middlemen. For every produce listing, select your required order quantity in tonnes using the plus or minus buttons or quick presets. The total order value will be calculated automatically based on the wholesale price per tonne. When ready, click Submit Purchase Inquiry to initiate procurement.`,
      ta: `வாங்குபவர் மொத்த கொள்முதல் போர்டலுக்கு வரவேற்கிறோம். இங்கே இடைத்தரகர்கள் இல்லாமல் சான்றளிக்கப்பட்ட உழவர் உற்பத்தியாளர் நிறுவனங்களிடமிருந்து நேரடியாக விவசாய விளைபொருட்களை வாங்கலாம். ஒவ்வொரு விளைபொருள் அட்டைக்கும் உங்களுக்கு தேவையான அளவை டன்களில் கூட்டல் கழித்தல் பொத்தான்கள் மூலம் தேர்ந்தெடுக்கவும். டன் ஒன்றுக்கான மொத்த விற்பனை விலைக்கு ஏற்ப மொத்த தொகை உடனுக்குடன் தானாக கணக்கிடப்படும். பின்னர் உழவர் நிறுவனத்திற்கு கொள்முதல் கோரிக்கை அனுப்ப பொத்தானை அழுத்தவும்.`,
      hi: `संस्थागत खरीदार खरीद पोर्टल में आपका स्वागत है. यहाँ आप बिचौलियों के बिना सीधे प्रमाणित किसान उत्पादक संगठनों से कृषि उपज खरीद सकते हैं. प्रत्येक उत्पाद कार्ड पर प्लस या माइनस बटन दबाकर अपनी आवश्यक टन मात्रा चुनें. प्रति टन थोक मूल्य के आधार पर कुल ऑर्डर लागत तुरंत स्वचालित रूप से जुड़ जाएगी. इसके बाद किसान संगठन को खरीद अनुरोध भेजने के लिए सबमिट बटन पर क्लिक करें.`,
      te: `సంస్థాగత కొనుగోలుదారుల సేకరణ పోర్టల్‌కు స్వాగతం. ఇక్కడ మీరు దళారులు లేకుండా నేరుగా ధృవీకరించబడిన రైతు ఉత్పత్తిదారుల సంఘాల నుండి వ్యవసాయ ఉత్పత్తులను కొనుగోలు చేయవచ్చు. ప్రతి ఉత్పత్తికి ప్లస్ లేదా మైనస్ బటన్లను ఉపయోగించి మీకు అవసరమైన ఆర్డర్ పరిమాణాన్ని టన్నులలో ఎంచుకోండి. టన్ను హోల్‌సేల్ ధర ఆధారంగా మొత్తం విలువ స్వయంచాలకంగా లెక్కించబడుతుంది. ఆపై కొనుగోలు విచారణను పంపడానికి బటన్‌ను క్లిక్ చేయండి.`,
    };

    speakText(narrations[lang] || narrations.en);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl border border-blue-800/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-1 rounded-md bg-blue-800/80 text-blue-200 text-xs font-semibold">
              🏢 {t('buyer.headerBadge')}
            </span>
            <span className="text-xs text-blue-300">
              {t('buyer.headerSub')}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t('buyer.title')}
          </h1>
          <p className="text-blue-100 text-xs sm:text-sm max-w-2xl">
            {t('buyer.subtitle')}
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            id="buyer-audio-narrate-btn"
            onClick={readBuyerPageAudio}
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center space-x-2 shadow-xs transition-all ${
              isSpeaking
                ? 'bg-amber-400 text-slate-950 border-amber-300 animate-pulse'
                : 'bg-blue-800/60 hover:bg-blue-700/80 text-white border-blue-600/60'
            }`}
            title="Listen to Buyer Portal audio overview"
          >
            {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-blue-200" />}
            <span>{isSpeaking ? t('farmer.stopAudio') : t('buyer.listenPageGuide')}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 space-x-4">
        <button
          onClick={() => setActiveTab('browse')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center space-x-1.5 ${
            activeTab === 'browse'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>{t('buyer.browseHarvests')} ({listings.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('transactions')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center space-x-1.5 ${
            activeTab === 'transactions'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>{t('buyer.myContracts')}</span>
        </button>
      </div>

      {/* Browse Tab */}
      {activeTab === 'browse' && (
        <div className="space-y-6">
          {/* Filters Bar */}
          <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex-1 min-w-[200px] relative">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="Search crop, variety, or FPO collective..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              />
            </div>

            <div className="flex items-center space-x-3 flex-wrap">
              <select
                value={selectedCrop}
                onChange={(e) => setSelectedCrop(e.target.value)}
                className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 font-medium"
              >
                <option value="All">All Crops</option>
                {CROPS_MASTER.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>

              <select
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
                className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 font-medium"
              >
                <option value="All">All States</option>
                {STATES_MASTER.map((s) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>

              <label className="flex items-center space-x-1.5 text-xs text-slate-600 dark:text-slate-300 px-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={organicOnly}
                  onChange={(e) => setOrganicOnly(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <span>Organic Only</span>
              </label>

              <button
                onClick={loadListings}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-300"
                title="Refresh Listings"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Listings Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {listings.map((item) => {
              const selectedQty = getSelectedQty(item);
              const wholesalePrice = item.price_per_tonne_inr || 28500;
              const calculatedTotal = Math.round(selectedQty * wholesalePrice);

              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 shadow-sm hover:shadow-lg transition-all p-5 sm:p-6 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3.5">
                    {/* Header */}
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                          {item.crop}
                        </span>
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                          {item.variety || 'Standard High-Yield'}
                        </h3>
                      </div>
                      {item.certified_organic && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                          Organic
                        </span>
                      )}
                    </div>

                    {/* Producer & Location Details */}
                    <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
                      <div className="flex items-center space-x-1.5 font-medium text-slate-700 dark:text-slate-300">
                        <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{item.fpo_name}</span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{item.district}, {item.state}</span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>Harvest Window: {item.harvest_window}</span>
                      </div>
                    </div>

                    {/* Stock & Base Price */}
                    <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Available:</span>
                        <span className="font-bold text-slate-900 dark:text-white">{item.available_quantity_tonnes} Tonnes</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Min Order:</span>
                        <span className="font-medium text-slate-700 dark:text-slate-300">{item.min_order_quantity_tonnes} Tonnes</span>
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-700">
                        <span className="text-slate-500 dark:text-slate-400">Wholesale Price:</span>
                        <span className="font-extrabold text-blue-600 dark:text-blue-400 text-sm">
                          ₹{wholesalePrice.toLocaleString('en-IN')}/t
                        </span>
                      </div>
                    </div>

                    {/* Interactive Order Quantity Selector & Live Total */}
                    <div className="p-3.5 bg-blue-50/70 dark:bg-blue-950/40 rounded-xl border border-blue-200 dark:border-blue-900/60 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          Order Quantity:
                        </span>
                        <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                          (Min: {item.min_order_quantity_tonnes}t / Max: {item.available_quantity_tonnes}t)
                        </span>
                      </div>

                      {/* Stepper with +/- */}
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          id={`qty-minus-${item.id}`}
                          onClick={() => handleQtyStep(item, -1)}
                          disabled={selectedQty <= (item.min_order_quantity_tonnes || 1)}
                          className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-extrabold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 flex items-center justify-center shadow-xs transition-colors"
                          title="Decrease 1 tonne"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>

                        <div className="flex-1 relative">
                          <input
                            type="number"
                            id={`qty-input-${item.id}`}
                            min={item.min_order_quantity_tonnes || 1}
                            max={item.available_quantity_tonnes || 1000}
                            step="0.5"
                            value={selectedQty}
                            onChange={(e) =>
                              handleQtyChange(
                                item.id,
                                e.target.value,
                                item.min_order_quantity_tonnes,
                                item.available_quantity_tonnes
                              )
                            }
                            className="w-full text-center font-extrabold text-sm py-1.5 px-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                          />
                          <span className="absolute right-2 top-2 text-[10px] font-bold text-slate-400 pointer-events-none">
                            t
                          </span>
                        </div>

                        <button
                          type="button"
                          id={`qty-plus-${item.id}`}
                          onClick={() => handleQtyStep(item, 1)}
                          disabled={selectedQty >= (item.available_quantity_tonnes || 1000)}
                          className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-extrabold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 flex items-center justify-center shadow-xs transition-colors"
                          title="Increase 1 tonne"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Quick Presets */}
                      <div className="flex items-center space-x-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleQtyChange(
                              item.id,
                              item.min_order_quantity_tonnes,
                              item.min_order_quantity_tonnes,
                              item.available_quantity_tonnes
                            )
                          }
                          className="flex-1 py-1 text-[10px] font-bold rounded-md bg-white dark:bg-slate-800 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
                        >
                          Min ({item.min_order_quantity_tonnes}t)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleQtyChange(
                              item.id,
                              Math.min(item.available_quantity_tonnes, 10),
                              item.min_order_quantity_tonnes,
                              item.available_quantity_tonnes
                            )
                          }
                          className="flex-1 py-1 text-[10px] font-bold rounded-md bg-white dark:bg-slate-800 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
                        >
                          10t
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleQtyChange(
                              item.id,
                              item.available_quantity_tonnes,
                              item.min_order_quantity_tonnes,
                              item.available_quantity_tonnes
                            )
                          }
                          className="flex-1 py-1 text-[10px] font-bold rounded-md bg-white dark:bg-slate-800 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
                        >
                          All ({item.available_quantity_tonnes}t)
                        </button>
                      </div>

                      {/* Dynamic Calculated Total */}
                      <div className="pt-2 border-t border-blue-200 dark:border-blue-900/60 flex items-center justify-between">
                        <div>
                          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block">
                            Calculated Total:
                          </span>
                          <span className="text-[10px] text-slate-400">
                            ({selectedQty}t × ₹{wholesalePrice.toLocaleString('en-IN')})
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-base font-black text-blue-700 dark:text-blue-300">
                            ₹{calculatedTotal.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Submission Action Button */}
                  <button
                    id={`rfq-btn-${item.id}`}
                    onClick={() => handleOpenRfq(item, selectedQty)}
                    className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center space-x-1.5 shadow-md shadow-blue-600/20 transition-all hover:scale-[1.01]"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Submit Inquiry • {selectedQty}t (₹{calculatedTotal.toLocaleString('en-IN')})</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Transactions Tab */}
      {activeTab === 'transactions' && (
        <div className="space-y-4">
          <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
              <Truck className="w-4 h-4 text-blue-600" />
              <span>Active Contracts & Delivery Tracking</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Peer-to-peer agreed procurements between your organization and certified FPO producer federations.
            </p>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {[
                {
                  id: 'tx_001',
                  crop: 'Paddy (Rice)',
                  fpo: 'Thanjavur Delta Organic Farmer Co.',
                  qty: 15.0,
                  totalPrice: '₹4,27,500',
                  status: 'in_transit',
                  deliveryDate: 'Expected Oct 28, 2026',
                },
                {
                  id: 'tx_002',
                  crop: 'Cotton (Long Staple)',
                  fpo: 'Coimbatore Cotton & Pulse Federation',
                  qty: 5.0,
                  totalPrice: '₹3,20,000',
                  status: 'agreed',
                  deliveryDate: 'Scheduled Nov 10, 2026',
                },
              ].map((tx) => (
                <div key={tx.id} className="py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-sm text-slate-900 dark:text-white">{tx.crop} • {tx.qty} Tonnes</div>
                    <div className="text-slate-500">Seller: {tx.fpo}</div>
                    <div className="text-[11px] text-slate-400">{tx.deliveryDate}</div>
                  </div>

                  <div className="flex items-center space-x-3">
                    <span className="font-bold text-blue-600 dark:text-blue-400 text-sm">{tx.totalPrice}</span>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                      🚚 {tx.status === 'in_transit' ? 'In Transit' : 'Contract Agreed'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* RFQ Modal with Synchronized Live Total */}
      {rfqModalOpen && activeListingForRfq && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center space-x-2">
                <ShoppingBag className="w-5 h-5 text-blue-600" />
                <span>Purchase Inquiry: {activeListingForRfq.crop}</span>
              </h3>
              <button
                onClick={() => setRfqModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Submitting direct procurement inquiry to: <strong>{activeListingForRfq.fpo_name}</strong>
            </p>

            <form onSubmit={handleSubmitRfq} className="space-y-4 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">
                    Requested Volume (Tonnes)
                  </label>
                  <span className="text-[11px] text-blue-600 dark:text-blue-400">
                    Min: {activeListingForRfq.min_order_quantity_tonnes}t | Max: {activeListingForRfq.available_quantity_tonnes}t
                  </span>
                </div>
                <input
                  type="number"
                  min={activeListingForRfq.min_order_quantity_tonnes}
                  max={activeListingForRfq.available_quantity_tonnes}
                  step="0.5"
                  required
                  value={rfqQuantity}
                  onChange={(e) => setRfqQuantity(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl font-bold text-sm focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>

              {/* Dynamic Calculation Summary Box */}
              <div className="p-3 bg-blue-50 dark:bg-blue-950/50 rounded-xl border border-blue-200 dark:border-blue-900/60 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
                    Calculated Total Value:
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    ₹{activeListingForRfq.price_per_tonne_inr?.toLocaleString('en-IN')}/tonne wholesale
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-lg font-black text-blue-700 dark:text-blue-300">
                    ₹{Math.round((parseFloat(rfqQuantity) || 0) * (activeListingForRfq.price_per_tonne_inr || 0)).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Delivery Destination & Packaging Notes
                </label>
                <textarea
                  rows="3"
                  placeholder="e.g. Delivery required at Coimbatore processing facility in 50kg standard jute bags."
                  value={rfqNotes}
                  onChange={(e) => setRfqNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>

              <div className="flex items-center space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRfqModalOpen(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingRfq || !rfqQuantity}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold shadow-md shadow-blue-600/20 transition-all flex items-center justify-center space-x-1.5"
                >
                  {isSubmittingRfq ? (
                    <span>Submitting...</span>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Confirm & Send Inquiry</span>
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
