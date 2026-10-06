import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  Sprout,
  Globe,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Eye,
  User,
  Shield,
  ShoppingBag,
  TrendingUp,
  BarChart3,
  Menu,
  X,
  Layers,
} from 'lucide-react';

export const Navbar = ({ currentView, setCurrentView }) => {
  const { t, i18n } = useTranslation();
  const { user, role, switchRole, isAuthenticated, setShowAuthModal, logout } = useAuth();
  const { darkMode, setDarkMode, highContrast, setHighContrast, largeText, setLargeText, speakText, isSpeaking } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
    localStorage.setItem('fpo_language', lng);
  };

  const navItems = [
    { id: 'home', label: t('nav.home'), icon: Sprout },
    { id: 'prediction', label: t('nav.yieldPrediction'), icon: TrendingUp },
    { id: 'marketplace', label: t('nav.marketplace'), icon: ShoppingBag },
    { id: 'farmer', label: t('nav.farmerDashboard'), icon: Sprout, show: role === 'farmer' || role === 'admin' },
    { id: 'buyer', label: t('nav.buyerDashboard'), icon: ShoppingBag, show: role === 'buyer' || role === 'admin' },
    { id: 'admin', label: t('nav.adminDashboard'), icon: BarChart3, show: role === 'admin' },
  ];

  const handleVoiceHelp = () => {
    const announcement = `${t('brand.name')}. ${t('brand.tagline')}. Current role is ${t(`roles.${role}`)}. Current view is ${currentView}.`;
    speakText(announcement);
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-emerald-900/10 dark:border-slate-800 shadow-sm transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-18 py-3">
          
          {/* Brand & Identity */}
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setCurrentView('home')}>
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-600 to-green-700 flex items-center justify-center text-white shadow-md shadow-emerald-600/20 ring-2 ring-emerald-500/20">
              <Sprout className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-extrabold text-xl tracking-tight text-slate-900 dark:text-white">
                  FPO <span className="text-emerald-600 dark:text-emerald-400">AI</span>
                </span>
                <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 rounded-full border border-emerald-300 dark:border-emerald-700">
                  XAI v1.0
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium hidden sm:block">
                {t('brand.tagline')}
              </p>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-1">
            {navItems.filter(item => item.show !== false).map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  id={`nav-link-${item.id}`}
                  onClick={() => setCurrentView(item.id)}
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition-all duration-150 ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 ring-1 ring-emerald-600/20'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Controls: Role Switcher, Language, Theme, TTS */}
          <div className="flex items-center space-x-2 sm:space-x-3">
            
            {/* Quick Demo Role Switcher */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-2 hidden md:inline">
                {t('common.switchRole')}:
              </span>
              {(['farmer', 'buyer', 'admin']).map((r) => (
                <button
                  key={r}
                  id={`role-btn-${r}`}
                  onClick={() => switchRole(r)}
                  className={`px-2 py-1 text-xs font-semibold rounded-md capitalize transition-colors ${
                    role === r
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  title={`Switch active role to ${r}`}
                >
                  {r === 'farmer' ? '🌾 Farmer' : r === 'buyer' ? '🛒 Buyer' : '⚙️ Admin'}
                </button>
              ))}
            </div>

            {/* Language Switcher */}
            <div className="relative flex items-center">
              <select
                id="language-selector"
                value={i18n.language}
                onChange={(e) => changeLanguage(e.target.value)}
                className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-emerald-500 cursor-pointer shadow-xs"
              >
                <option value="en">🇬🇧 English</option>
                <option value="ta">🇮🇳 தமிழ் (Tamil)</option>
                <option value="hi">🇮🇳 हिन्दी (Hindi)</option>
              </select>
            </div>

            {/* Farmer Accessibility Voice / TTS Button */}
            <button
              id="tts-audio-button"
              onClick={handleVoiceHelp}
              className={`p-2 rounded-lg border transition-all ${
                isSpeaking
                  ? 'bg-amber-100 border-amber-400 text-amber-700 animate-bounce'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400'
              }`}
              title={t('common.ttsListen')}
            >
              {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {/* High Contrast Toggle */}
            <button
              id="high-contrast-toggle"
              onClick={() => setHighContrast(!highContrast)}
              className={`p-2 rounded-lg border hidden sm:flex items-center transition-all ${
                highContrast
                  ? 'bg-amber-500 text-white border-amber-600'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-amber-600'
              }`}
              title={t('common.highContrast')}
            >
              <Eye className="w-4 h-4" />
            </button>

            {/* Dark Mode Toggle */}
            <button
              id="dark-mode-toggle"
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-lg border bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
              title="Toggle Dark Mode"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>

            {/* Auth / Profile Button */}
            {isAuthenticated ? (
              <div className="flex items-center space-x-1 pl-1">
                <button
                  id="user-profile-button"
                  onClick={() => setShowAuthModal(true)}
                  className="flex items-center space-x-2 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-lg text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100"
                >
                  <User className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">{user?.name?.split(' ')[0]}</span>
                </button>
              </div>
            ) : (
              <button
                id="login-button"
                onClick={() => setShowAuthModal(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg shadow-xs transition-colors"
              >
                {t('nav.login')}
              </button>
            )}

            {/* Mobile Menu Toggle */}
            <button
              id="mobile-menu-toggle"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden py-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
            {navItems.filter(item => item.show !== false).map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setCurrentView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-5 h-5 text-emerald-600" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
};
