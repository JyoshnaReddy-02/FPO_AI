import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { STATES_MASTER, CROPS_MASTER } from '../data/agriMaster';
import { X, Shield, Sprout, ShoppingBag, BarChart3, CheckCircle2, AlertCircle, ArrowRight, KeyRound } from 'lucide-react';

export const AuthModal = () => {
  const { t } = useTranslation();
  const {
    showAuthModal,
    setShowAuthModal,
    authIntentPortal,
    register,
    login,
    loginAsDemo,
    role: currentRole,
  } = useAuth();

  const [tab, setTab] = useState('register'); // 'register' | 'login'
  const [selectedRole, setSelectedRole] = useState(authIntentPortal || currentRole || 'farmer');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    identifier: '',
    phone: '',
    email: '',
    password: '',
    fpoName: '',
    companyName: '',
    state: 'Tamil Nadu',
    district: 'Thanjavur',
    cultivatedArea: '2.5',
    primaryCrop: 'Paddy (Rice)',
    season: 'Kuruvai',
  });

  if (!showAuthModal) return null;

  const handleRoleSelect = (r) => {
    setSelectedRole(r);
    setErrorMessage('');
  };

  const handleRegisterSubmit = (e) => {
    e.preventDefault();
    setErrorMessage('');
    try {
      const payload = {
        role: selectedRole,
        name: formData.name,
        identifier: formData.identifier || formData.email || formData.phone,
        email: formData.email || formData.identifier,
        phone: formData.phone,
        password: formData.password,
        fpoName: selectedRole === 'farmer' ? formData.fpoName || `${formData.name} Farmer Collective` : undefined,
        companyName: selectedRole === 'buyer' ? formData.companyName || formData.name : undefined,
        state: formData.state,
        district: formData.district,
        cultivatedArea: selectedRole === 'farmer' ? (parseFloat(formData.cultivatedArea) || 2.5) : undefined,
        primaryCrop: selectedRole === 'farmer' ? (formData.primaryCrop || 'Paddy (Rice)') : undefined,
        season: selectedRole === 'farmer' ? (formData.season || 'Kuruvai') : undefined,
      };

      register(payload);
      setSuccessMessage(`Account created successfully! Welcome to the ${selectedRole.toUpperCase()} Portal.`);
      setTimeout(() => {
        setShowAuthModal(false);
        setSuccessMessage('');
      }, 1000);
    } catch (err) {
      setErrorMessage(err.message || 'Registration failed');
    }
  };

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    setErrorMessage('');
    try {
      login({
        identifier: formData.identifier,
        password: formData.password,
        roleHint: selectedRole,
      });
      setSuccessMessage(`Signed in successfully! Loading ${selectedRole.toUpperCase()} Portal...`);
      setTimeout(() => {
        setShowAuthModal(false);
        setSuccessMessage('');
      }, 800);
    } catch (err) {
      setErrorMessage(err.message || 'Login failed');
    }
  };

  const handleDemoClick = (roleType) => {
    loginAsDemo(roleType);
    setSuccessMessage(`Signed in as Demo ${roleType.toUpperCase()}!`);
    setTimeout(() => {
      setShowAuthModal(false);
      setSuccessMessage('');
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-200">
        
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
          <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gradient-to-br from-emerald-600 to-green-700 flex items-center justify-center text-white shadow-md shadow-emerald-600/20">
            <Sprout className="w-7 h-7" />
          </div>
          <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {tab === 'register' ? 'Create Your FPO AI Account' : 'Sign In to Your Portal'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {tab === 'register'
              ? 'Join certified agricultural federations, buyers, and agronomists'
              : 'Enter your verified credentials or select 1-click demo access'}
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl mb-5">
          <button
            id="auth-tab-register"
            type="button"
            onClick={() => { setTab('register'); setErrorMessage(''); }}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
              tab === 'register'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            1. Sign Up (Register)
          </button>
          <button
            id="auth-tab-login"
            type="button"
            onClick={() => { setTab('login'); setErrorMessage(''); }}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
              tab === 'login'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            2. Sign In (Log In)
          </button>
        </div>

        {/* Role Selector */}
        <div className="mb-5">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
            Select Account Role:
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'farmer', label: 'Farmer / FPO', icon: Sprout, color: 'emerald' },
              { id: 'buyer', label: 'Produce Buyer', icon: ShoppingBag, color: 'blue' },
              { id: 'admin', label: 'FPO Admin', icon: BarChart3, color: 'purple' },
            ].map((item) => {
              const Icon = item.icon;
              const isSelected = selectedRole === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  id={`select-role-${item.id}`}
                  onClick={() => handleRoleSelect(item.id)}
                  className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-500/30 font-bold'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-600 dark:text-slate-400 font-medium'
                  }`}
                >
                  <Icon className="w-5 h-5 mb-1 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Alerts */}
        {errorMessage && (
          <div className="mb-4 flex items-center space-x-2 text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 p-3 rounded-xl border border-rose-200 dark:border-rose-800">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="mb-4 flex items-center space-x-2 text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 p-3 rounded-xl border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Register Form */}
        {tab === 'register' ? (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {selectedRole === 'farmer'
                  ? 'Farmer / Member Full Name *'
                  : selectedRole === 'buyer'
                  ? 'Buyer / Procurement Manager Name *'
                  : 'Official Admin Name *'}
              </label>
              <input
                id="reg-input-name"
                type="text"
                required
                placeholder={selectedRole === 'farmer' ? 'e.g. Muthukumar S.' : 'e.g. Rajesh Sharma'}
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-medium text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Mobile / Phone Number *
                </label>
                <input
                  id="reg-input-phone"
                  type="text"
                  required
                  placeholder="e.g. 9840123456"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-medium text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Email Address
                </label>
                <input
                  id="reg-input-email"
                  type="email"
                  placeholder="e.g. muthu@delta-agri.in"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-medium text-xs"
                />
              </div>
            </div>

            {selectedRole === 'farmer' && (
              <>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    FPO / Cooperative Collective Name
                  </label>
                  <input
                    id="reg-input-fpo"
                    type="text"
                    placeholder="e.g. Thanjavur Delta Organic Producer Co."
                    value={formData.fpoName}
                    onChange={(e) => setFormData({ ...formData, fpoName: e.target.value })}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-medium text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-emerald-50/50 dark:bg-emerald-950/30 rounded-xl border border-emerald-200/60 dark:border-emerald-800/50">
                  <div>
                    <label className="block font-semibold text-emerald-800 dark:text-emerald-300 mb-1">
                      Cultivated Area (ha) *
                    </label>
                    <input
                      id="reg-input-area"
                      type="number"
                      step="0.1"
                      min="0.1"
                      required
                      placeholder="e.g. 2.5"
                      value={formData.cultivatedArea}
                      onChange={(e) => setFormData({ ...formData, cultivatedArea: e.target.value })}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 border border-emerald-300 dark:border-emerald-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-bold text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-emerald-800 dark:text-emerald-300 mb-1">
                      Primary Crop *
                    </label>
                    <select
                      id="reg-input-crop"
                      value={formData.primaryCrop}
                      onChange={(e) => setFormData({ ...formData, primaryCrop: e.target.value })}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-emerald-300 dark:border-emerald-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-medium text-xs"
                    >
                      {CROPS_MASTER.map((c) => (
                        <option key={c.id} value={c.name} className="text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800">{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-emerald-800 dark:text-emerald-300 mb-1">
                      Season *
                    </label>
                    <select
                      id="reg-input-season"
                      value={formData.season}
                      onChange={(e) => setFormData({ ...formData, season: e.target.value })}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-emerald-300 dark:border-emerald-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-medium text-xs"
                    >
                      <option value="Kuruvai" className="text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800">Kuruvai / Kharif</option>
                      <option value="Rabi" className="text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800">Rabi</option>
                      <option value="Summer" className="text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800">Summer / Zaid</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            {selectedRole === 'buyer' && (
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Company / Organization Name
                </label>
                <input
                  id="reg-input-company"
                  type="text"
                  placeholder="e.g. Agritech Commodities India Ltd"
                  value={formData.companyName}
                  onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-medium text-xs"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  State
                </label>
                <select
                  id="reg-input-state"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-medium text-xs"
                >
                  {STATES_MASTER.map((s) => (
                    <option key={s.id} value={s.name} className="text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800">{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  District
                </label>
                <input
                  id="reg-input-district"
                  type="text"
                  value={formData.district}
                  onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-medium text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Account Password *
              </label>
              <input
                id="reg-input-password"
                type="password"
                required
                placeholder="Choose a secure password (min 6 chars)"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-medium text-xs"
              />
            </div>

            <button
              type="submit"
              id="auth-btn-register-submit"
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center space-x-2 mt-2"
            >
              <span>Complete Sign Up & Enter {selectedRole.toUpperCase()} Portal</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          /* Sign In Form */
          <form onSubmit={handleLoginSubmit} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Registered Mobile or Email *
              </label>
              <input
                id="login-input-identifier"
                type="text"
                required
                placeholder="e.g. 9840123456 or muthu.farmer@fpo-ai.org"
                value={formData.identifier}
                onChange={(e) => setFormData({ ...formData, identifier: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-medium text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Password *
              </label>
              <input
                id="login-input-password"
                type="password"
                required
                placeholder="••••••••"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-medium text-xs"
              />
            </div>

            <button
              type="submit"
              id="auth-btn-login-submit"
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center space-x-2"
            >
              <span>Sign In to {selectedRole.toUpperCase()} Portal</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* 1-Click Fast Demo Logins */}
        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2 text-center">
            ⚡ Quick 1-Click Demo Access for Evaluation:
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              id="demo-login-farmer"
              onClick={() => handleDemoClick('farmer')}
              className="px-2 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold text-center"
            >
              🌾 Demo Farmer
            </button>
            <button
              type="button"
              id="demo-login-buyer"
              onClick={() => handleDemoClick('buyer')}
              className="px-2 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 text-[11px] font-bold text-center"
            >
              🛒 Demo Buyer
            </button>
            <button
              type="button"
              id="demo-login-admin"
              onClick={() => handleDemoClick('admin')}
              className="px-2 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/60 dark:hover:bg-purple-900 border border-purple-200 dark:border-purple-800 text-purple-800 dark:text-purple-300 text-[11px] font-bold text-center"
            >
              ⚙️ Demo Admin
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
