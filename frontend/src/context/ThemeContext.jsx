import React, { createContext, useContext, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

const ThemeContext = createContext(null);

export const ThemeProvider = ({ children }) => {
  const { i18n } = useTranslation();
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('fpo_dark_mode') === 'true';
  });

  const [highContrast, setHighContrast] = useState(() => {
    return localStorage.getItem('fpo_high_contrast') === 'true';
  });

  const [largeText, setLargeText] = useState(() => {
    return localStorage.getItem('fpo_large_text') === 'true';
  });

  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('fpo_dark_mode', darkMode);
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem('fpo_high_contrast', highContrast);
  }, [highContrast]);

  useEffect(() => {
    localStorage.setItem('fpo_large_text', largeText);
  }, [largeText]);

  // Farmer Accessibility: Text-To-Speech (TTS) engine
  const speakText = (text) => {
    if (!('speechSynthesis' in window)) {
      alert('Speech synthesis is not supported in this browser.');
      return;
    }

    window.speechSynthesis.cancel();
    if (isSpeaking) {
      setIsSpeaking(false);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    const langMap = {
      en: 'en-IN',
      ta: 'ta-IN',
      hi: 'hi-IN',
    };
    utterance.lang = langMap[i18n.language] || 'en-IN';
    utterance.rate = 0.9; // Slightly slower for clarity in rural and regional contexts

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        darkMode,
        setDarkMode,
        highContrast,
        setHighContrast,
        largeText,
        setLargeText,
        speakText,
        stopSpeaking,
        isSpeaking,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
