import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { CROPS_MASTER } from '../data/agriMaster';
import {
  fetchListings,
  createListing,
  submitBuyerRequest,
  fetchBuyerRequests,
  fetchTransactions,
  updateRequestStatus,
} from '../services/api';
import {
  ShoppingBag,
  Plus,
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
  RefreshCw,
  X,
  Check,
  Ban,
  Clock,
  Sparkles,
  DollarSign,
  Send,
} from 'lucide-react';

export const MarketplaceView = () => {
  const { t } = useTranslation();
  const { user, role } = useAuth();

  const [activeTab, setActiveTab] = useState('browse'); // 'browse' | 'new_listing' | 'orders' | 'transactions'
  const [loading, setLoading] = useState(false);
  const [listings, setListings] = useState([]);
  const [requests, setRequests] = useState([]);
  const [transactions, setTransactions] = useState([]);

  // Filters
  const [selectedCrop, setSelectedCrop] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [organicOnly, setOrganicOnly] = useState(false);

  // New Listing Form
  const [listingForm, setListingForm] = useState({
    crop: 'Paddy (Rice)',
    variety: 'Ponni BPT 5204',
    available_quantity_tonnes: 25.0,
    min_order_quantity_tonnes: 2.0,
    price_per_tonne_inr: 28500.0,
    harvest_window: 'Nov 2026',
    certified_organic: false,
    quality_grade: 'Grade A Export',
    state: 'Tamil Nadu',
    district: 'Thanjavur',
    fpo_name: 'Thanjavur Delta Organic Collective',
  });
  const [submittingListing, setSubmittingListing] = useState(false);

  // RFQ Modal State
  const [selectedListingForRFQ, setSelectedListingForRFQ] = useState(null);
  const [rfqQuantity, setRfqQuantity] = useState('');
  const [rfqPrice, setRfqPrice] = useState('');
  const [rfqTerms, setRfqTerms] = useState('');
  const [submittingRFQ, setSubmittingRFQ] = useState(false);

  const [notification, setNotification] = useState(null);

  const showNotification = (msg, type = 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [listRes, reqRes, txRes] = await Promise.all([
        fetchListings({
          crop: selectedCrop,
          organicOnly,
          query: searchQuery,
        }).catch(() => ({ listings: [] })),
        fetchBuyerRequests().catch(() => ({ requests: [] })),
        fetchTransactions().catch(() => ({ transactions: [] })),
      ]);
      setListings(listRes.listings || []);
      setRequests(reqRes.requests || []);
      setTransactions(txRes.transactions || []);
    } catch (err) {
      console.error('Error fetching marketplace data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedCrop, organicOnly]);

  const handleSearch = (e) => {
    e.preventDefault();
    loadData();
  };

  const handleCreateListing = async (e) => {
    e.preventDefault();
    setSubmittingListing(true);
    try {
      const payload = {
        user_id: user?.id || 'usr_farmer_001',
        crop: listingForm.crop,
        variety: listingForm.variety,
        available_quantity_tonnes: parseFloat(listingForm.available_quantity_tonnes),
        min_order_quantity_tonnes: parseFloat(listingForm.min_order_quantity_tonnes),
        price_per_tonne_inr: parseFloat(listingForm.price_per_tonne_inr),
        harvest_window: listingForm.harvest_window,
        certified_organic: Boolean(listingForm.certified_organic),
        quality_grade: listingForm.quality_grade,
        state: listingForm.state,
        district: listingForm.district,
        fpo_name: listingForm.fpo_name,
      };

      await createListing(payload);
      showNotification('Produce batch successfully published to marketplace!');
      setActiveTab('browse');
      loadData();
    } catch (err) {
      alert(`Error publishing listing: ${err.message}`);
    } finally {
      setSubmittingListing(false);
    }
  };

  const handleOpenRFQModal = (item) => {
    setSelectedListingForRFQ(item);
    setRfqQuantity(item.min_order_quantity_tonnes || 5);
    setRfqPrice(item.price_per_tonne_inr || '');
    setRfqTerms('Direct warehouse delivery at FPO aggregation hub.');
  };

  const handleSubmitRFQ = async (e) => {
    e.preventDefault();
    if (!selectedListingForRFQ) return;
    setSubmittingRFQ(true);
    try {
      await submitBuyerRequest({
        buyer_id: user?.id || 'usr_buyer_001',
        listing_id: selectedListingForRFQ.id,
        requested_quantity_tonnes: parseFloat(rfqQuantity),
        offered_price_per_tonne_inr: parseFloat(rfqPrice),
        delivery_terms: rfqTerms,
      });
      showNotification(`Purchase inquiry sent to ${selectedListingForRFQ.fpo_name}!`);
      setSelectedListingForRFQ(null);
      loadData();
    } catch (err) {
      alert(`Error submitting inquiry: ${err.message}`);
    } finally {
      setSubmittingRFQ(false);
    }
  };

  const handleUpdateStatus = async (requestId, newStatus) => {
    try {
      await updateRequestStatus(requestId, newStatus);
      showNotification(
        newStatus === 'accepted'
          ? 'Contract accepted! Agreed transaction automatically generated.'
          : 'Request updated.'
      );
      loadData();
    } catch (err) {
      alert(`Failed to update status: ${err.message}`);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-5 py-3 rounded-2xl shadow-2xl text-xs font-bold text-white flex items-center space-x-2 transition-all ${
            notification.type === 'success' ? 'bg-emerald-600' : 'bg-red-600'
          }`}
        >
          <CheckCircle className="w-4 h-4" />
          <span>{notification.msg}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-900 via-green-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-emerald-800/40">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-emerald-800/80 text-emerald-200 text-xs font-semibold flex items-center space-x-1.5 shadow-xs">
              <ShoppingBag className="w-3.5 h-3.5 text-emerald-300" />
              <span>{t('marketplace.headerBadge')}</span>
            </span>
            <span className="text-xs text-emerald-300">
              {t('marketplace.headerSub')}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t('marketplace.title')}
          </h1>
          <p className="text-emerald-100 text-xs sm:text-sm max-w-2xl">
            {t('marketplace.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveTab('new_listing')}
            className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm shadow-md transition-all transform hover:scale-105"
          >
            <Plus className="w-4 h-4" />
            <span>{t('marketplace.postProduceBatch')}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 space-x-6 overflow-x-auto">
        <button
          onClick={() => setActiveTab('browse')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'browse'
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>{t('marketplace.browseHarvests')} ({listings.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('orders')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'orders'
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>{t('marketplace.purchaseRFQs')} ({requests.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('transactions')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'transactions'
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>{t('marketplace.fulfillmentLedger')} ({transactions.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('new_listing')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'new_listing'
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Plus className="w-4 h-4" />
          <span>{t('marketplace.publishNew')}</span>
        </button>
      </div>

      {/* Tab 1: Browse Available Harvests */}
      {activeTab === 'browse' && (
        <div className="space-y-6">
          {/* Search & Filter Bar */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
            <form onSubmit={handleSearch} className="flex-1 flex items-center gap-2 w-full">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder={t('marketplace.searchPlaceholder')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
              >
                {t('common.search')}
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
              <select
                value={selectedCrop}
                onChange={(e) => setSelectedCrop(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                <option value="All">{t('marketplace.allCrops')}</option>
                {CROPS_MASTER.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>

              <label className="flex items-center space-x-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={organicOnly}
                  onChange={(e) => setOrganicOnly(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span>🌿 {t('marketplace.organicOnly')}</span>
              </label>

              <button
                onClick={loadData}
                disabled={loading}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                title={t('common.refresh')}
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Listings Grid */}
          {listings.length === 0 ? (
            <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 text-slate-500">
              <ShoppingBag className="w-12 h-12 mx-auto text-slate-400 mb-2" />
              <div className="font-bold text-sm text-slate-700 dark:text-slate-300">No produce listings found</div>
              <p className="text-xs text-slate-400 mt-1">Try resetting filter options or create the first listing.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {listings.map((item) => (
                <div
                  key={item.id}
                  className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 flex flex-col justify-between hover:border-emerald-300 dark:hover:border-emerald-800 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800">
                        {item.crop}
                      </span>
                      {item.certified_organic && (
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center space-x-1">
                          <Sparkles className="w-3 h-3 text-emerald-500" />
                          <span>{t('marketplace.organicOnly')}</span>
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                        {item.fpo_name}
                      </h3>
                      <p className="text-xs text-slate-500 flex items-center space-x-1 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span>{item.district}, {item.state}</span>
                      </p>
                      {item.variety && (
                        <p className="text-[11px] text-slate-400 mt-1">{t('farmer.cultivar')}: {item.variety} • {item.quality_grade}</p>
                      )}
                    </div>

                    <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl space-y-2 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500">{t('marketplace.availableVolume')}:</span>
                        <span className="font-extrabold text-slate-900 dark:text-white font-mono">
                          {item.available_quantity_tonnes} {t('common.tonnes')}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500">{t('marketplace.minOrder')}:</span>
                        <span className="font-mono text-slate-600 dark:text-slate-300">{item.min_order_quantity_tonnes}t</span>
                      </div>
                      <div className="flex justify-between items-center pt-1 border-t border-slate-200 dark:border-slate-700">
                        <span className="text-slate-500">{t('marketplace.pricePerTonne')}:</span>
                        <span className="font-black text-emerald-600 dark:text-emerald-400 font-mono text-sm">
                          ₹{item.price_per_tonne_inr.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-[11px] text-slate-500">
                        <span>{t('marketplace.harvestWindow')}:</span>
                        <span className="font-medium text-slate-700 dark:text-slate-300">{item.harvest_window}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => handleOpenRFQModal(item)}
                    className="w-full py-2.5 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-xs"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{t('marketplace.submitRFQ')}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Purchase Inquiries / RFQs */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div>
              <div className="font-bold text-sm text-slate-900 dark:text-white">Active Buyer Inquiries</div>
              <p className="text-xs text-slate-500">Review pending RFQs. Accepting will automatically generate an agreed settlement contract.</p>
            </div>
            <button
              onClick={loadData}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {requests.length === 0 ? (
            <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 text-slate-500 text-xs">
              No purchase inquiries submitted yet.
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-mono text-xs text-slate-400">{req.id}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          req.status === 'accepted'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : req.status === 'rejected'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {req.crop} • {req.fpo_name}
                    </div>
                    <div className="text-xs text-slate-500">
                      Requested: <strong className="text-slate-900 dark:text-white">{req.requested_quantity_tonnes} tonnes</strong> at{' '}
                      <strong className="text-emerald-600">₹{req.offered_price_per_tonne_inr?.toLocaleString()}/t</strong>
                    </div>
                    {req.delivery_terms && (
                      <div className="text-[11px] text-slate-400">Terms: {req.delivery_terms}</div>
                    )}
                  </div>

                  <div className="flex items-center space-x-2">
                    {req.status === 'pending' ? (
                      <>
                        <button
                          onClick={() => handleUpdateStatus(req.id, 'accepted')}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center space-x-1.5 transition shadow-xs"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Accept & Execute Contract</span>
                        </button>
                        <button
                          onClick={() => handleUpdateStatus(req.id, 'rejected')}
                          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-600 text-xs font-bold flex items-center space-x-1.5 border border-slate-200 transition"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-semibold text-slate-500">
                        {req.status === 'accepted' ? 'Contract Executed' : 'Inquiry Closed'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Transactions & Fulfillment Ledger */}
      {activeTab === 'transactions' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <div className="font-bold text-sm text-slate-900 dark:text-white">Agreed Trade Transactions</div>
              <p className="text-xs text-slate-500">Immutable ledger of accepted contracts, agreed quantities, and settlement values.</p>
            </div>
            <button onClick={loadData} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {transactions.length === 0 ? (
            <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 text-slate-500 text-xs">
              No contracts executed yet. Accept an inquiry above to generate a transaction.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="p-4">Transaction ID</th>
                    <th className="p-4">Produce</th>
                    <th className="p-4">Volume (t)</th>
                    <th className="p-4">Agreed Price</th>
                    <th className="p-4">Total Contract Value</th>
                    <th className="p-4">Settlement Status</th>
                    <th className="p-4">Execution Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-300">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                      <td className="p-4 font-mono font-semibold text-slate-900 dark:text-white">{tx.id}</td>
                      <td className="p-4 font-bold">{tx.crop}</td>
                      <td className="p-4 font-mono">{tx.final_quantity_tonnes} tonnes</td>
                      <td className="p-4 font-mono text-emerald-600 dark:text-emerald-400">
                        ₹{tx.final_price_per_tonne_inr?.toLocaleString()}/t
                      </td>
                      <td className="p-4 font-mono font-black text-slate-900 dark:text-white">
                        ₹{tx.total_amount_inr?.toLocaleString()}
                      </td>
                      <td className="p-4">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                          {tx.status}
                        </span>
                      </td>
                      <td className="p-4 text-slate-400 font-mono text-[11px]">
                        {new Date(tx.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Post New Produce Batch */}
      {activeTab === 'new_listing' && (
        <div className="max-w-2xl mx-auto bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl space-y-6">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">
              Publish Produce Batch to Network
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Add your harvest volume to the centralized FPO marketplace to receive direct procurement bids from verified institutional buyers.
            </p>
          </div>

          <form onSubmit={handleCreateListing} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Crop Commodity</label>
                <select
                  value={listingForm.crop}
                  onChange={(e) => setListingForm({ ...listingForm, crop: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-medium"
                >
                  {CROPS_MASTER.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Cultivar / Variety</label>
                <input
                  type="text"
                  required
                  value={listingForm.variety}
                  onChange={(e) => setListingForm({ ...listingForm, variety: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                  placeholder="e.g. Ponni BPT 5204"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Available Volume (Tonnes)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  value={listingForm.available_quantity_tonnes}
                  onChange={(e) => setListingForm({ ...listingForm, available_quantity_tonnes: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                  placeholder="e.g. 25.0"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Minimum Order (Tonnes)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  value={listingForm.min_order_quantity_tonnes}
                  onChange={(e) => setListingForm({ ...listingForm, min_order_quantity_tonnes: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                  placeholder="e.g. 2.0"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Indicative Price (INR / Tonne)</label>
                <input
                  type="number"
                  step="100"
                  min="1000"
                  required
                  value={listingForm.price_per_tonne_inr}
                  onChange={(e) => setListingForm({ ...listingForm, price_per_tonne_inr: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                  placeholder="e.g. 28500"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Harvest / Delivery Window</label>
                <input
                  type="text"
                  required
                  value={listingForm.harvest_window}
                  onChange={(e) => setListingForm({ ...listingForm, harvest_window: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                  placeholder="e.g. Nov 2026 - Dec 2026"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">FPO Collective Name</label>
                <input
                  type="text"
                  required
                  value={listingForm.fpo_name}
                  onChange={(e) => setListingForm({ ...listingForm, fpo_name: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">District & State</label>
                <input
                  type="text"
                  required
                  value={`${listingForm.district}, ${listingForm.state}`}
                  onChange={(e) => {
                    const parts = e.target.value.split(',');
                    setListingForm({
                      ...listingForm,
                      district: parts[0]?.trim() || listingForm.district,
                      state: parts[1]?.trim() || listingForm.state,
                    });
                  }}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                />
              </div>
            </div>

            <div className="flex items-center space-x-3 pt-2">
              <input
                type="checkbox"
                id="organic_check"
                checked={listingForm.certified_organic}
                onChange={(e) => setListingForm({ ...listingForm, certified_organic: e.target.checked })}
                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
              />
              <label htmlFor="organic_check" className="font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                Certified Organic Produce (Third-party certified)
              </label>
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={submittingListing}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl shadow-lg transition-all flex items-center justify-center space-x-2"
              >
                {submittingListing ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span>{submittingListing ? 'Publishing...' : 'Publish Produce Listing'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RFQ Submission Modal */}
      {selectedListingForRFQ && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 max-w-md w-full rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {t('marketplace.submitRFQ')}
                </h3>
                <p className="text-xs text-slate-500">{selectedListingForRFQ.crop} • {selectedListingForRFQ.fpo_name}</p>
              </div>
              <button
                onClick={() => setSelectedListingForRFQ(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitRFQ} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  {t('marketplace.desiredVolume')} [Min: {selectedListingForRFQ.min_order_quantity_tonnes}t, Max: {selectedListingForRFQ.available_quantity_tonnes}t]
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={selectedListingForRFQ.min_order_quantity_tonnes}
                  max={selectedListingForRFQ.available_quantity_tonnes}
                  required
                  value={rfqQuantity}
                  onChange={(e) => setRfqQuantity(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  {t('marketplace.offeredPrice')} [Listing: ₹{selectedListingForRFQ.price_per_tonne_inr.toLocaleString()}]
                </label>
                <input
                  type="number"
                  step="100"
                  required
                  value={rfqPrice}
                  onChange={(e) => setRfqPrice(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  {t('marketplace.deliveryTerms')}
                </label>
                <textarea
                  rows="2"
                  value={rfqTerms}
                  onChange={(e) => setRfqTerms(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                />
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-1">
                <div className="flex justify-between text-slate-500">
                  <span>{t('marketplace.estimatedTotal')}:</span>
                  <span className="font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">
                    ₹{((parseFloat(rfqQuantity) || 0) * (parseFloat(rfqPrice) || 0)).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedListingForRFQ(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submittingRFQ}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center space-x-1.5 shadow-md"
                >
                  {submittingRFQ ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>{submittingRFQ ? 'Submitting...' : t('marketplace.sendRfqToFpo')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
