import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { STATES_MASTER } from '../data/agriMaster';
import { X, Shield, Sprout, ShoppingBag, BarChart3, CheckCircle2 } from 'lucide-react';

export const AuthModal = () => {
  const { t } = useTranslation();
  const { showAuthModal, setShowAuthModal, user, role, switchRole, login, logout, isAuthenticated } = useAuth();
  const [tab, setTab] = useState('login'); // 'login' | 'register'
  const [selectedRole, setSelectedRole] = useState(role);
  const [formData, setFormData] = useState({
    name: '',
    identifier: '',
    password: '',
    state: 'Tamil Nadu',
    district: 'Thanjavur',
  });
  const [statusMsg, setStatusMsg] = useState('');

  if (!showAuthModal) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    switchRole(selectedRole);
    login({ ...formData, role: selectedRole });
    setStatusMsg(`Successfully authenticated as ${selectedRole}!`);
    setTimeout(() => {
      setShowAuthModal(false);
      setStatusMsg('');
    }, 600);
  };

  const handleRoleQuickSelect = (r) => {
    setSelectedRole(r);
    switchRole(r);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Close Button */}
        <button
          id="auth-modal-close"
          onClick={() => setShowAuthModal(false)}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Sprout className="w-7 h-7" />
          </div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            {t('auth.title')}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t('auth.subtitle')}
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl mb-6">
          <button
            id="auth-tab-login"
            onClick={() => setTab('login')}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
              tab === 'login'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {t('auth.tabLogin')}
          </button>
          <button
            id="auth-tab-register"
            onClick={() => setTab('register')}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
              tab === 'register'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {t('auth.tabRegister')}
          </button>
        </div>

        {/* Role Selector Cards */}
        <div className="mb-5">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            {t('auth.selectRole')}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'farmer', label: 'Farmer', icon: Sprout },
              { id: 'buyer', label: 'Buyer', icon: ShoppingBag },
              { id: 'admin', label: 'Admin', icon: BarChart3 },
            ].map((item) => {
              const Icon = item.icon;
              const isSelected = selectedRole === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  id={`select-role-${item.id}`}
                  onClick={() => handleRoleQuickSelect(item.id)}
                  className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 ring-1 ring-emerald-600'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5 mb-1" />
                  <span className="text-xs font-semibold">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Auth Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {tab === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t('auth.fullName')}
              </label>
              <input
                id="auth-input-name"
                type="text"
                required
                placeholder="e.g. Muthukumar S."
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {t('auth.emailOrPhone')}
            </label>
            <input
              id="auth-input-identifier"
              type="text"
              required
              placeholder="e.g. 9840123456 or farmer@delta-fpo.org"
              value={formData.identifier}
              onChange={(e) => setFormData({ ...formData, identifier: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {t('auth.password')}
            </label>
            <input
              id="auth-input-password"
              type="password"
              required
              placeholder="••••••••"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
            />
          </div>

          {statusMsg && (
            <div className="flex items-center space-x-2 text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950 p-2 rounded-lg">
              <CheckCircle2 className="w-4 h-4" />
              <span>{statusMsg}</span>
            </div>
          )}

          <button
            type="submit"
            id="auth-submit-button"
            className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-sm shadow-md shadow-emerald-600/20 transition-colors"
          >
            {tab === 'login' ? t('auth.submitLogin') : t('auth.submitRegister')}
          </button>
        </form>

        {/* Demo Fast Sign-in Hint */}
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-center">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {t('auth.demoTip')}
          </p>
        </div>
      </div>
    </div>
  );
};
