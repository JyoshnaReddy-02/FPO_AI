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
  LogOut,
  Lock,
} from 'lucide-react';

export const Navbar = ({ currentView, setCurrentView }) => {
  const { t, i18n } = useTranslation();
  const { user, role, switchRole, isAuthenticated, setShowAuthModal, logout, setAuthIntentPortal } = useAuth();
  const { darkMode, setDarkMode, highContrast, setHighContrast, largeText, setLargeText, speakText, isSpeaking } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
    localStorage.setItem('fpo_language', lng);
  };

  const handlePortalSwitch = (newRole) => {
    if (!isAuthenticated) {
      if (setAuthIntentPortal) setAuthIntentPortal(newRole);
      setShowAuthModal(true);
      return;
    }
    switchRole(newRole);
    if (newRole === 'farmer') setCurrentView('farmer');
    else if (newRole === 'buyer') setCurrentView('buyer');
    else if (newRole === 'admin') setCurrentView('admin');
  };

  const navItems = role === 'farmer' ? [
    { id: 'farmer', label: t('nav.farmerDashboard'), icon: Sprout },
    { id: 'prediction', label: t('nav.yieldPrediction'), icon: TrendingUp },
    { id: 'marketplace', label: t('nav.marketplace'), icon: ShoppingBag },
  ] : role === 'buyer' ? [
    { id: 'buyer', label: t('nav.buyerDashboard'), icon: ShoppingBag },
    { id: 'marketplace', label: t('nav.marketplace'), icon: ShoppingBag },
    { id: 'prediction', label: t('nav.yieldPrediction'), icon: TrendingUp },
  ] : [
    { id: 'admin', label: t('nav.adminDashboard'), icon: BarChart3 },
    { id: 'marketplace', label: t('nav.marketplace'), icon: ShoppingBag },
    { id: 'prediction', label: t('nav.yieldPrediction'), icon: TrendingUp },
  ];

  const handleVoiceHelp = () => {
    const lang = i18n.language || 'en';
    const narrations = {
      farmer: {
        en: `Farmer Portal. Welcome ${user?.name || 'Farmer'}. You have registered plots in ${user?.district || 'Thanjavur'}. Paddy forecast shows 4.52 tonnes per hectare, total production 11.3 tonnes against estimated demand of 9.63 tonnes. Status is potential surplus risk. Blackgram forecast is 1.06 tonnes and balanced. You can register new crop forecasts, inspect SHAP yield drivers, or publish produce directly to the B2B marketplace.`,
        ta: `உழவர் போர்டல். வணக்கம் ${user?.name || 'உழவரே'}. தஞ்சாவூர் மாவட்டத்தில் உங்கள் பண்ணை நிலங்கள் பதிவு செய்யப்பட்டுள்ளன. 2.5 ஹெக்டேர் நெல் பயிருக்கு கணிக்கப்பட்ட விளைச்சல் 4.52 டன்கள், மொத்த உற்பத்தி 11.3 டன்கள், தேவை 9.63 டன்கள். சாத்தியமான உபரி ஆபத்து உள்ளது. உளுந்து பயிர் உற்பத்தி 1.06 டன்கள் சமநிலையில் உள்ளது. புதிய பயிரை பதிவு செய்ய அல்லது விளைபொருட்களை சந்தையில் விற்க பொத்தான்களைப் பயன்படுத்தவும்.`,
        hi: `किसान पोर्टल. नमस्ते ${user?.name || 'किसान भाई'}. तंजावुर में आपके पंजीकृत खेत उपलब्ध हैं. 2.5 हेक्टेयर धान की फसल के लिए अनुमानित उपज 4.52 टन/हेक्टेयर, कुल उत्पादन 11.3 टन तथा मांग 9.63 टन है. संभावित अधिशेष जोखिम है. उड़द फसल की उपज 1.06 टन संतुलित है. नई फसल जोड़ने या उत्पाद को सीधे मंडी में बेचने के लिए विकल्पों का प्रयोग करें.`,
        te: `రైతు పోర్టల్. నమస్కారం ${user?.name || 'రైతు సోదరా'}. తంజావూరు జిల్లాలో మీ పంట పొలాలు నమోదయ్యాయి. 2.5 హెక్టార్ల వరి పంటకు అంచనా దిగుబడి 4.52 టన్నులు, మొత్తం ఉత్పత్తి 11.3 టన్నులు, డిమాండ్ 9.63 టన్నులు. సంభావ్య మిగులు ప్రమాదం ఉంది. మినుము పంట దిగుబడి 1.06 టన్నులు సమతుల్యంగా ఉంది. కొత్త పంటను నమోదు చేయడానికి లేదా నేరుగా మార్కెట్‌లో విక్రయించడానికి క్రింది ఎంపికలను ఉపయోగించండి.`,
      },
      buyer: {
        en: `Buyer Procurement Portal. Browse verified farmer collective produce listings including Paddy Rice at 28,500 rupees per tonne and Cotton at 64,000 rupees per tonne. Select your required quantity in tonnes on each produce card to see the dynamic total calculated live, and click Submit Purchase Inquiry to initiate procurement.`,
        ta: `வாங்குபவர் கொள்முதல் போர்டல். சான்றளிக்கப்பட்ட உழவர் உற்பத்தியாளர் அமைப்புகளிடமிருந்து நெல் டன் ₹28,500 மற்றும் பருத்தி டன் ₹64,000 என மொத்த விற்பனை விளைபொருட்கள் உள்ளன. ஒவ்வொரு விளைபொருளின் டன்களை உள்ளிடவும், மொத்த தொகை நேரலையாக கணக்கிடப்படும், பின்னர் கொள்முதல் கோரிக்கையை அனுப்பவும்.`,
        hi: `खरीदार पोर्टल. सत्यापित किसान संगठनों से थोक कृषि उत्पाद देखें जैसे जैविक धान ₹28,500 प्रति टन और कपास ₹64,000 प्रति टन. प्रत्येक कार्ड पर अपनी आवश्यक टन मात्रा चुनें, कुल लागत तुरंत गणना की जाएगी, और खरीद अनुरोध सबमिट करें.`,
        te: `కొనుగోలుదారుల పోర్టల్. ధృవీకరించబడిన రైతు ఉత్పత్తిదారుల సంఘాల నుండి ధాన్యం టన్ను ₹28,500 మరియు పత్తి టన్ను ₹64,000 వంటి హోల్‌సేల్ ఉత్పత్తులను చూడండి. మీ అవసరమైన టన్నుల పరిమాణాన్ని ఎంచుకోండి, మొత్తం ధర ప్రత్యక్షంగా లెక్కించబడుతుంది, మరియు కొనుగోలు విచారణను సమర్పించండి.`,
      },
      admin: {
        en: `FPO Admin Portal. Operational intelligence for producer collectives. Monitor Ridge regression accuracy at 0.479 RMSE, feature ablation benchmarks, government OGD data provenance, and tamper-evident audit logs.`,
        ta: `உழவர் கூட்டமைப்பு நிர்வாகி போர்டல். மாடல் செயல்திறன், அம்ச நீக்குதல் சோதனைகள், அரசு தரவு மூலங்கள் மற்றும் தணிக்கை பதிவுகளை இங்கே ஆய்வு செய்யலாம்.`,
        hi: `प्रशासक पोर्टल. किसान महासंघों के लिए परिचालन बुद्धिमत्ता. मॉडल सटीकता, फीचर प्रभाव विश्लेषण, आधिकारिक डेटा स्रोत और ऑडिट लॉग की निगरानी करें.`,
        te: `నిర్వాహక పోర్టల్. రైతు మహాసంఘాల కోసం కార్యాచరణ సమాచారం. మోడల్ ఖచ్చితత్వం, ఫీచర్ అబ్లేషన్ బెంచ్‌మార్క్‌లు, ప్రభుత్వ డేటా వనరులు మరియు ఆడిట్ లాగ్‌లను ఇక్కడ సమీక్షించండి.`,
      },
      marketplace: {
        en: `B2B Agricultural Marketplace. Direct wholesale trading between farmer cooperatives and verified institutional buyers with transparent volume and pricing.`,
        ta: `விவசாய சந்தை. உழவர் குழுக்களுக்கும் நிறுவன வாங்குபவர்களுக்கும் இடையிலான நேரடி மொத்த வர்த்தக தளம்.`,
        hi: `कृषि बाज़ार. किसान उत्पादक समूहों और संस्थागत खरीदारों के बीच पारदर्शी थोक व्यापार मंच.`,
        te: `వ్యవసాయ మార్కెట్. రైతు సంఘాలు మరియు సంస్థాగత కొనుగోలుదారుల మధ్య ప్రత్యక్ష హోల్‌సేల్ వాణిజ్య వేదిక.`,
      },
      prediction: {
        en: `AI Yield and Risk Prediction Engine. Predict agricultural productivity using Ridge regression with game-theoretic SHAP explainability and local consumption demand.`,
        ta: `விளைச்சல் மற்றும் இடர் கணிப்பு தளம். SHAP விளக்கங்கள் மற்றும் நுகர்வு தேவைகளுடன் பயிர் உற்பத்தி முன்னறிவிப்பு.`,
        hi: `एआई उपज और जोखिम पूर्वानुमान इंजन. SHAP व्याख्या और मांग विश्लेषण के साथ फसल उत्पादकता का सटीक अनुमान.`,
        te: `దిగుబడి మరియు ప్రమాద అంచనా ఇంజిన్. SHAP వివరణలు మరియు స్థానిక డిమాండ్ విశ్లేషణతో పంట ఉత్పాదకత అంచనా.`,
      },
      home: {
        en: `FPO AI. Explainable AI agricultural decision support system empowering rural farmers and institutional buyers across India.`,
        ta: `FPO AI முகப்புப்பக்கம். இந்திய விவசாயிகளுக்கான விளக்கக்கூடிய செயற்கை நுண்ணறிவு மற்றும் நேரடி கொள்முதல் தளம்.`,
        hi: `FPO AI मुख्य पृष्ठ. भारतीय किसानों और खरीदारों के लिए पारदर्शी एआई और सीधे व्यापार का एकीकृत मंच.`,
        te: `FPO AI హోమ్‌పేజీ. భారతదేశంలోని గ్రామీణ రైతులు మరియు సంస్థాగత కొనుగోలుదారుల కోసం వివరణాత్మక AI వ్యవసాయ నిర్ణయ మద్దతు వ్యవస్థ.`,
      },
    };

    const activeViewKey = narrations[currentView] ? currentView : 'home';
    const textToSpeak = narrations[activeViewKey][lang] || narrations[activeViewKey].en;
    speakText(textToSpeak);
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-emerald-900/10 dark:border-slate-800 shadow-sm transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-18 py-3">
          
          {/* Brand & Identity */}
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => handlePortalSwitch('farmer')}>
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

          {/* Dedicated Portal Switcher Tabs */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800/90 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
            <button
              id="role-btn-farmer"
              onClick={() => handlePortalSwitch('farmer')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center space-x-1.5 ${
                role === 'farmer' && currentView === 'farmer'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 hover:bg-slate-200/60 dark:hover:bg-slate-700'
              }`}
            >
              <span>🌾</span>
              <span>{t('portals.farmerPortal')}</span>
            </button>
            <button
              id="role-btn-buyer"
              onClick={() => handlePortalSwitch('buyer')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center space-x-1.5 ${
                role === 'buyer' && currentView === 'buyer'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 hover:bg-slate-200/60 dark:hover:bg-slate-700'
              }`}
            >
              <span>🛒</span>
              <span>{t('portals.buyerPortal')}</span>
            </button>
            <button
              id="role-btn-admin"
              onClick={() => handlePortalSwitch('admin')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center space-x-1.5 ${
                role === 'admin' && currentView === 'admin'
                  ? 'bg-purple-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 hover:bg-slate-200/60 dark:hover:bg-slate-700'
              }`}
            >
              <span>⚙️</span>
              <span>{t('portals.adminPortal')}</span>
            </button>
          </div>

          {/* Desktop Sub-Navigation Links for current portal */}
          <nav className="hidden lg:flex items-center space-x-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  id={`nav-link-${item.id}`}
                  onClick={() => setCurrentView(item.id)}
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 ring-1 ring-emerald-600/20'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Controls: Language, Theme, TTS */}
          <div className="flex items-center space-x-2 sm:space-x-3">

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
                <option value="te">🇮🇳 తెలుగు (Telugu)</option>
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
              <div className="flex items-center space-x-1.5 pl-1">
                <button
                  id="user-profile-button"
                  onClick={() => setShowAuthModal(true)}
                  className="flex items-center space-x-1.5 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900 transition-colors"
                  title="View Account Details"
                >
                  <User className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="hidden xl:inline">{user?.name?.split(' ')[0]}</span>
                  <span className="text-[10px] uppercase px-1.5 py-0.2 rounded-md bg-emerald-200/60 dark:bg-emerald-800/60 text-emerald-900 dark:text-emerald-200 font-bold">
                    {role}
                  </span>
                </button>
                <button
                  id="logout-button"
                  onClick={logout}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950 text-xs font-semibold flex items-center space-x-1 transition-colors"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-500" />
                  <span className="hidden sm:inline text-rose-600 dark:text-rose-400 font-bold">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                id="login-button"
                onClick={() => setShowAuthModal(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-xs transition-colors flex items-center space-x-1.5"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Sign In / Register</span>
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
