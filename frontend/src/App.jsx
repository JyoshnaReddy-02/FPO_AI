import React, { useState } from 'react';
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

const MainAppContent = () => {
  const [currentView, setCurrentView] = useState('home');
  const { role } = useAuth();
  const { highContrast, largeText } = useTheme();

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-200 ${
        highContrast ? 'contrast-125 bg-amber-50/20' : 'bg-slate-50 dark:bg-slate-950'
      } ${largeText ? 'text-base' : 'text-sm'}`}
    >
      <Navbar currentView={currentView} setCurrentView={setCurrentView} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16">
        {currentView === 'home' && <HomeView setCurrentView={setCurrentView} />}
        {currentView === 'farmer' && <FarmerView setCurrentView={setCurrentView} />}
        {currentView === 'buyer' && <BuyerView />}
        {currentView === 'admin' && <AdminView />}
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
