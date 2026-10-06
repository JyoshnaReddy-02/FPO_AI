import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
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
} from 'lucide-react';

export const BuyerView = () => {
  const { t } = useTranslation();
  const { user } = useAuth();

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

  const handleOpenRfq = (listing) => {
    setActiveListingForRfq(listing);
    setRfqQuantity(listing.min_order_quantity_tonnes || 5.0);
    setRfqNotes('');
    setRfqModalOpen(true);
  };

  const handleSubmitRfq = async (e) => {
    e.preventDefault();
    setIsSubmittingRfq(true);

    try {
      await submitBuyerRequest({
        buyer_id: user.id || 'usr_buyer_001',
        listing_id: activeListingForRfq.id,
        requested_quantity_tonnes: parseFloat(rfqQuantity),
        delivery_terms: rfqNotes,
      });

      alert(`Purchase inquiry sent to ${activeListingForRfq.fpo_name}! The FPO has been notified.`);
      setRfqModalOpen(false);
    } catch (err) {
      alert(`Inquiry failed: ${err.message}`);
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
            Source bulk commodities with complete harvest provenance and verified yield forecasting data.
          </p>
        </div>

        <div className="text-xs text-blue-200 bg-blue-800/40 border border-blue-700/60 p-3 rounded-xl max-w-xs">
          <strong>Fair Trade & Zero Brokerage:</strong> Transparent peer-to-peer contracting directly with federated FPOs.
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
          <span>Active Produce Catalog</span>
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
          <span>My Orders & Transactions</span>
        </button>
      </div>

      {/* Browse Tab */}
      {activeTab === 'browse' && (
        <div className="space-y-6">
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
                onKeyDown={(e) => e.key === 'Enter' && loadListings()}
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <select
                id="buyer-filter-crop"
                value={selectedCrop}
                onChange={(e) => setSelectedCrop(e.target.value)}
                className="text-xs font-medium px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-blue-500"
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
                className="text-xs font-medium px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-blue-500"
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
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Listings Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {listings.map((item) => (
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
                        {item.variety || 'Standard High-Yield'}
                      </h3>
                    </div>
                    {item.certified_organic && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                        Organic
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                    <div className="flex items-center space-x-1.5 font-medium text-slate-700 dark:text-slate-300">
                      <Building className="w-3.5 h-3.5 text-slate-400" />
                      <span>{item.fpo_name}</span>
                    </div>
                    <div className="flex items-center space-x-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>{item.district}, {item.state}</span>
                    </div>
                    <div className="flex items-center space-x-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>Harvest Window: {item.harvest_window}</span>
                    </div>
                  </div>

                  {/* Volume & Price */}
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-2 text-xs">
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
                        ₹{item.price_per_tonne_inr?.toLocaleString('en-IN')}/t
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  id={`rfq-btn-${item.id}`}
                  onClick={() => handleOpenRfq(item)}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center justify-center space-x-2 shadow-xs transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit Purchase Inquiry</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transactions Tab */}
      {activeTab === 'transactions' && (
        <div className="space-y-4">
          <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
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

      {/* RFQ Modal */}
      {rfqModalOpen && activeListingForRfq && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                Purchase Inquiry for {activeListingForRfq.crop}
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
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Requested Volume (Tonnes, Min: {activeListingForRfq.min_order_quantity_tonnes}t)
                </label>
                <input
                  type="number"
                  min={activeListingForRfq.min_order_quantity_tonnes}
                  max={activeListingForRfq.available_quantity_tonnes}
                  step="0.5"
                  required
                  value={rfqQuantity}
                  onChange={(e) => setRfqQuantity(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Delivery Destination & Packaging Notes
                </label>
                <textarea
                  rows="3"
                  placeholder="e.g. Delivery required at Coimbatore processing facility in 50kg bags."
                  value={rfqNotes}
                  onChange={(e) => setRfqNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRfqModalOpen(false)}
                  className="flex-1 py-2 px-4 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingRfq}
                  className="flex-1 py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold shadow-xs transition-colors flex items-center justify-center space-x-1"
                >
                  {isSubmittingRfq ? 'Submitting...' : 'Confirm Inquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
