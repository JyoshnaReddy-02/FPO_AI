import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { CROPS_MASTER, STATES_MASTER } from '../data/agriMaster';
import { fetchMarketplaceListings, submitPurchaseRequest } from '../services/api';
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
} from 'lucide-react';

export const BuyerView = () => {
  const { t } = useTranslation();
  const { user } = useAuth();

  const [selectedCrop, setSelectedCrop] = useState('All');
  const [selectedState, setSelectedState] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [rfqModalOpen, setRfqModalOpen] = useState(false);
  const [activeListingForRfq, setActiveListingForRfq] = useState(null);
  const [rfqQuantity, setRfqQuantity] = useState('');
  const [rfqNotes, setRfqNotes] = useState('');
  const [requestSent, setRequestSent] = useState(false);
  const [isSubmittingRfq, setIsSubmittingRfq] = useState(false);
  const [isLoadingListings, setIsLoadingListings] = useState(false);

  const [listings, setListings] = useState([
    {
      id: 'list_001',
      fpo_name: 'Thanjavur Delta Organic Collective',
      crop: 'Paddy (Rice)',
      variety: 'Ponni BPT 5204',
      state: 'Tamil Nadu',
      district: 'Thanjavur',
      available_quantity_tonnes: 45.0,
      min_order_quantity_tonnes: 5.0,
      price_per_tonne_inr: 28500,
      harvest_window: 'Oct 2026 - Nov 2026',
      certified_organic: true,
      quality_grade: 'Grade A Export',
    },
    {
      id: 'list_002',
      fpo_name: 'Coimbatore Cotton & Pulse Federation',
      crop: 'Cotton',
      variety: 'MCU 5 Long Staple',
      state: 'Tamil Nadu',
      district: 'Coimbatore',
      available_quantity_tonnes: 20.0,
      min_order_quantity_tonnes: 2.0,
      price_per_tonne_inr: 64000,
      harvest_window: 'Nov 2026',
      certified_organic: false,
      quality_grade: 'Super Standard',
    },
    {
      id: 'list_003',
      fpo_name: 'Godavari Delta Growers Society',
      crop: 'Blackgram (Urad)',
      variety: 'LBG 752',
      state: 'Andhra Pradesh',
      district: 'East Godavari',
      available_quantity_tonnes: 18.5,
      min_order_quantity_tonnes: 3.0,
      price_per_tonne_inr: 82000,
      harvest_window: 'Dec 2026',
      certified_organic: true,
      quality_grade: 'Grade A Export',
    },
  ]);

  useEffect(() => {
    loadListings();
  }, [selectedCrop, selectedState]);

  const loadListings = async () => {
    setIsLoadingListings(true);
    try {
      const data = await fetchMarketplaceListings({
        crop: selectedCrop,
        state: selectedState,
      });
      if (Array.isArray(data) && data.length > 0) {
        setListings(data);
      }
    } catch (e) {
      console.log('Using cached listings:', e);
    } finally {
      setIsLoadingListings(false);
    }
  };

  const filteredListings = listings.filter((item) => {
    const fpo = item.fpo_name || item.fpoName || '';
    const matchCrop = selectedCrop === 'All' || item.crop.toLowerCase().includes(selectedCrop.toLowerCase());
    const matchState = selectedState === 'All' || item.state === selectedState;
    const matchSearch =
      fpo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.crop.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.district.toLowerCase().includes(searchTerm.toLowerCase());
    return matchCrop && matchState && matchSearch;
  });

  const handleOpenRfq = (listing) => {
    setActiveListingForRfq(listing);
    setRfqQuantity(listing.min_order_quantity_tonnes || listing.minOrderQuantity || 1.0);
    setRequestSent(false);
    setRfqModalOpen(true);
  };

  const handleSubmitRfq = async (e) => {
    e.preventDefault();
    setIsSubmittingRfq(true);

    try {
      await submitPurchaseRequest({
        listing_id: activeListingForRfq.id,
        buyer_id: user.id || 'usr_buyer_001',
        buyer_name: user.name || 'Institutional Buyer',
        requested_quantity_tonnes: parseFloat(rfqQuantity),
        offered_price_per_tonne_inr: activeListingForRfq.price_per_tonne_inr || activeListingForRfq.pricePerTonne,
        delivery_terms: rfqNotes || 'Direct pickup from FPO cluster godown.',
      });

      setRequestSent(true);
      setTimeout(() => {
        setRfqModalOpen(false);
        setRequestSent(false);
        alert(`Purchase RFQ successfully registered! The FPO administrator has been notified.`);
      }, 700);
    } catch (err) {
      alert(`RFQ submission failed: ${err.message}`);
    } finally {
      setIsSubmittingRfq(false);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-900 to-indigo-950 rounded-2xl p-6 sm:p-8 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-1 rounded-md bg-blue-800/80 text-blue-200 text-xs font-semibold">
              🏢 Institutional Procurement
            </span>
            <span className="text-xs text-blue-300">
              Verified Farmer Producer Organizations Only
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Direct Farm Produce Procurement
          </h1>
          <p className="text-blue-100 text-xs sm:text-sm">
            Source bulk agricultural commodities with complete harvest provenance and verified yield data.
          </p>
        </div>

        <div className="text-xs text-blue-200 bg-blue-800/40 border border-blue-700/60 p-3 rounded-xl max-w-xs">
          <strong>Fair Trade Commitment:</strong> Transactions are peer-to-peer between registered buyers and FPOs.
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            id="buyer-search-input"
            type="text"
            placeholder="Search FPO name, crop, or district..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            id="buyer-filter-crop"
            value={selectedCrop}
            onChange={(e) => setSelectedCrop(e.target.value)}
            className="flex-1 md:flex-initial text-xs font-medium px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-blue-500"
          >
            <option value="All">All Crops</option>
            {CROPS_MASTER.map((c) => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>

          <select
            id="buyer-filter-state"
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            className="flex-1 md:flex-initial text-xs font-medium px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-blue-500"
          >
            <option value="All">All States</option>
            {STATES_MASTER.map((s) => (
              <option key={s.id} value={s.name}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Listings Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {filteredListings.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 shadow-xs hover:shadow-md transition-all p-6 space-y-4 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                    {item.crop}
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {item.variety}
                  </h3>
                </div>
                {item.certifiedOrganic && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                    Organic
                  </span>
                )}
              </div>

              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <div className="flex items-center space-x-1.5 font-medium text-slate-700 dark:text-slate-300">
                  <Building className="w-3.5 h-3.5 text-slate-400" />
                  <span>{item.fpo_name || item.fpoName}</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{item.district}, {item.state}</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Harvest: {item.harvest_window || item.harvestWindow || 'Immediate'}</span>
                </div>
              </div>

              {/* Specs & Pricing */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Available:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {item.available_quantity_tonnes ?? item.availableQuantity} Tonnes
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Min Order:</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {item.min_order_quantity_tonnes ?? item.minOrderQuantity} Tonnes
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400">Indicative Price:</span>
                  <span className="font-extrabold text-blue-600 dark:text-blue-400 text-sm">
                    ₹{(item.price_per_tonne_inr ?? item.pricePerTonne ?? 0).toLocaleString('en-IN')}/t
                  </span>
                </div>
              </div>
            </div>

            <button
              id={`rfq-btn-${item.id}`}
              onClick={() => handleOpenRfq(item)}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center justify-center space-x-2 shadow-xs transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit Purchase Request</span>
            </button>
          </div>
        ))}
      </div>

      {/* RFQ Modal */}
      {rfqModalOpen && activeListingForRfq && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Purchase Inquiry for {activeListingForRfq.crop}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Direct inquiry to: <strong>{activeListingForRfq.fpo_name || activeListingForRfq.fpoName}</strong>
            </p>

            <form onSubmit={handleSubmitRfq} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Requested Quantity (Tonnes, Min: {activeListingForRfq.min_order_quantity_tonnes ?? activeListingForRfq.minOrderQuantity ?? 1})
                </label>
                <input
                  type="number"
                  min={activeListingForRfq.min_order_quantity_tonnes ?? activeListingForRfq.minOrderQuantity ?? 1}
                  max={activeListingForRfq.available_quantity_tonnes ?? activeListingForRfq.availableQuantity ?? 1000}
                  step="0.5"
                  required
                  value={rfqQuantity}
                  onChange={(e) => setRfqQuantity(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Delivery Terms or Special Instructions
                </label>
                <textarea
                  rows="3"
                  placeholder="e.g. Delivery required at Coimbatore processing facility in burlap bags."
                  value={rfqNotes}
                  onChange={(e) => setRfqNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRfqModalOpen(false)}
                  className="flex-1 py-2 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors"
                >
                  Confirm Inquiry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
