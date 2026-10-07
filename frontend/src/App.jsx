import React, { useState, useEffect } from 'react';
import './i18n/config';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { AuthModal } from './components/AuthModal';

import { HomeView } from './views/HomeView';
import { FarmerView } from './views/FarmerView';
import { BuyerView } from './views/BuyerView';
import { AdminView } from './views/AdminView';
import { PredictionView } from './views/PredictionView';
import { MarketplaceView } from './views/MarketplaceView';
import { Sprout, Lock, ArrowRight, ShieldCheck } from 'lucide-react';

const PortalAuthGate = ({ portalRole, onOpenAuth }) => {
  const portalNames = {
    farmer: { title: 'Farmer Portal', desc: 'Manage your registered plots, analyze explainable AI yield forecasts, and sell crops directly to wholesale buyers.', icon: '🌾' },
    buyer: { title: 'Institutional Buyer Portal', desc: 'Procure bulk agricultural produce directly from verified farmer cooperatives with transparent real-time pricing.', icon: '🛒' },
    admin: { title: 'FPO Admin & Research Portal', desc: 'Inspect Ridge ML telemetry, feature ablation benchmarks, data provenance, and tamper-evident audit trails.', icon: '⚙️' },
  };

  const info = portalNames[portalRole] || portalNames.farmer;

  return (
    <div className="max-w-xl mx-auto my-12 p-8 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl text-center space-y-6">
      <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center text-3xl shadow-inner">
        {info.icon}
      </div>

      <div className="space-y-2">
        <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-xs font-bold border border-amber-300">
          <Lock className="w-3.5 h-3.5" />
          <span>Sign In Required</span>
        </div>
        <h2 className="text-2xl font-black text-slate-900 dark:text-white">
          Access {info.title}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {info.desc}
        </p>
      </div>

      <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
        <button
          onClick={() => onOpenAuth('register', portalRole)}
          className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center space-x-1.5"
        >
          <span>Sign Up (Create Account)</span>
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          onClick={() => onOpenAuth('login', portalRole)}
          className="px-5 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs border border-slate-300 dark:border-slate-700 transition-all"
        >
          Sign In (Existing Account / Demo)
        </button>
      </div>
    </div>
  );
};

const MainAppContent = () => {
  const [currentView, setCurrentView] = useState('home');
  const { role, isAuthenticated, setShowAuthModal, setAuthIntentPortal } = useAuth();
  const { highContrast, largeText } = useTheme();

  const handleOpenAuthGate = (tab, targetPortal) => {
    if (setAuthIntentPortal) setAuthIntentPortal(targetPortal);
    setShowAuthModal(true);
  };

  // When user authenticates, route them to their role portal
  useEffect(() => {
    if (isAuthenticated) {
      if (role === 'farmer' && currentView === 'home') setCurrentView('farmer');
      else if (role === 'buyer' && currentView === 'home') setCurrentView('buyer');
      else if (role === 'admin' && currentView === 'home') setCurrentView('admin');
    }
  }, [isAuthenticated, role]);

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-200 ${
        highContrast ? 'contrast-125 bg-amber-50/20' : 'bg-slate-50 dark:bg-slate-950'
      } ${largeText ? 'text-base' : 'text-sm'}`}
    >
      <Navbar currentView={currentView} setCurrentView={setCurrentView} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16">
        {currentView === 'home' && <HomeView setCurrentView={setCurrentView} />}
        
        {currentView === 'farmer' && (
          isAuthenticated ? (
            <FarmerView setCurrentView={setCurrentView} />
          ) : (
            <PortalAuthGate portalRole="farmer" onOpenAuth={handleOpenAuthGate} />
          )
        )}

        {currentView === 'buyer' && (
          isAuthenticated ? (
            <BuyerView />
          ) : (
            <PortalAuthGate portalRole="buyer" onOpenAuth={handleOpenAuthGate} />
          )
        )}

        {currentView === 'admin' && (
          isAuthenticated ? (
            <AdminView />
          ) : (
            <PortalAuthGate portalRole="admin" onOpenAuth={handleOpenAuthGate} />
          )
        )}

        {currentView === 'prediction' && <PredictionView />}
        {currentView === 'marketplace' && <MarketplaceView />}
      </main>

      <Footer />
      <AuthModal />
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <MainAppContent />
      </ThemeProvider>
    </AuthProvider>
  );
}
