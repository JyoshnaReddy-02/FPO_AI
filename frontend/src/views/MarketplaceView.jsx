import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { CROPS_MASTER } from '../data/agriMaster';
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
} from 'lucide-react';

export const MarketplaceView = () => {
  const { t } = useTranslation();
  const { user, role } = useAuth();

  const [activeTab, setActiveTab] = useState('browse'); // 'browse' | 'new_listing' | 'orders'
  const [selectedCrop, setSelectedCrop] = useState('All');
  const [newListing, setNewListing] = useState({
    crop: 'Paddy (Rice)',
    variety: '',
    quantity: '',
    pricePerTonne: '',
    harvestWindow: '',
  });

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-900 via-green-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-1 rounded-md bg-emerald-800/80 text-emerald-200 text-xs font-semibold">
              🌾 Agricultural Marketplace
            </span>
            <span className="text-xs text-emerald-300">Direct FPO-to-Buyer Trading</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            FPO Produce Directory & Order Fulfillment
          </h1>
          <p className="text-emerald-100 text-xs sm:text-sm">
            Empowering collective bargaining and disintermediation for farm producer collectives.
          </p>
        </div>

        {role === 'farmer' && (
          <button
            onClick={() => setActiveTab('new_listing')}
            className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm shadow-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Create Produce Listing</span>
          </button>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 space-x-4">
        <button
          onClick={() => setActiveTab('browse')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center space-x-1.5 ${
            activeTab === 'browse'
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Browse Available Harvests</span>
        </button>

        {role === 'farmer' && (
          <button
            onClick={() => setActiveTab('new_listing')}
            className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center space-x-1.5 ${
              activeTab === 'new_listing'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>Post New Produce Batch</span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('orders')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center space-x-1.5 ${
            activeTab === 'orders'
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <CheckCircle className="w-4 h-4" />
          <span>Inquiries & Transactions</span>
        </button>
      </div>

      {/* Content Rendering */}
      {activeTab === 'browse' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              id: 'mkt_1',
              crop: 'Paddy (Rice)',
              fpo: 'Thanjavur Delta Organic Collective',
              qty: '45 Tonnes',
              price: '₹28,500 / Tonne',
              district: 'Thanjavur, Tamil Nadu',
              harvest: 'Oct - Nov 2026',
            },
            {
              id: 'mkt_2',
              crop: 'Maize (Corn)',
              fpo: 'Salem Agro Producers Federation',
              qty: '80 Tonnes',
              price: '₹21,000 / Tonne',
              district: 'Salem, Tamil Nadu',
              harvest: 'Nov 2026',
            },
            {
              id: 'mkt_3',
              crop: 'Groundnut (Peanut)',
              fpo: 'Rayalaseema Oilseed Growers Co.',
              qty: '30 Tonnes',
              price: '₹72,000 / Tonne',
              district: 'Anantapur, Andhra Pradesh',
              harvest: 'Dec 2026',
            },
          ].map((item) => (
            <div
              key={item.id}
              className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <span className="text-xs font-bold text-emerald-600">{item.crop}</span>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{item.fpo}</h3>
                <p className="text-xs text-slate-500">📍 {item.district}</p>
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Available:</span>
                    <span className="font-bold">{item.qty}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Price:</span>
                    <span className="font-bold text-emerald-600">{item.price}</span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => alert(`Inquiry initiated for ${item.fpo}`)}
                className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
              >
                Request Procurement Quote
              </button>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'new_listing' && (
        <div className="max-w-xl mx-auto bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
          <h3 className="font-bold text-base text-slate-900 dark:text-white">
            List Your FPO Produce
          </h3>
          <p className="text-xs text-slate-500">
            Publish your harvested volume to verified buyers in the network.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              alert('Listing published successfully!');
              setActiveTab('browse');
            }}
            className="space-y-4 text-xs"
          >
            <div>
              <label className="block font-semibold mb-1">Crop</label>
              <select
                value={newListing.crop}
                onChange={(e) => setNewListing({ ...newListing, crop: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
              >
                {CROPS_MASTER.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold mb-1">Estimated Available Volume (Tonnes)</label>
              <input
                type="number"
                step="0.5"
                required
                placeholder="e.g. 25"
                value={newListing.quantity}
                onChange={(e) => setNewListing({ ...newListing, quantity: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Indicative Price per Tonne (INR)</label>
              <input
                type="number"
                step="100"
                required
                placeholder="e.g. 28000"
                value={newListing.pricePerTonne}
                onChange={(e) => setNewListing({ ...newListing, pricePerTonne: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-colors"
            >
              Publish Listing to Marketplace
            </button>
          </form>
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="p-8 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          <Truck className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="font-semibold text-slate-700 dark:text-slate-300">All Inquiries & Contract Statuses</p>
          <p className="mt-1">Currently 1 inquiry pending confirmation from Southern Grain Consortium.</p>
        </div>
      )}
    </div>
  );
};
