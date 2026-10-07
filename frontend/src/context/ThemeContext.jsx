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

  // Farmer Accessibility: Text-To-Speech (TTS) engine with robust Indic fallback
  const [voices, setVoices] = useState([]);
  const activeAudioRef = React.useRef(null);

  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const updateVoices = () => {
      const v = window.speechSynthesis.getVoices();
      if (v && v.length > 0) setVoices(v);
    };
    updateVoices();
    window.speechSynthesis.onvoiceschanged = updateVoices;
  }, []);

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.src = '';
      activeAudioRef.current = null;
    }
    setIsSpeaking(false);
  };

  const playBackendAudio = (textToPlay, langCode) => {
    if (!textToPlay || !textToPlay.trim()) {
      setIsSpeaking(false);
      return;
    }

    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.src = '';
      activeAudioRef.current = null;
    }

    setIsSpeaking(true);
    const encoded = encodeURIComponent(textToPlay.trim().slice(0, 500));
    const url = `http://localhost:8000/api/v1/tts/synthesize?text=${encoded}&lang=${langCode}`;
    const audio = new Audio(url);
    activeAudioRef.current = audio;

    audio.onended = () => {
      setIsSpeaking(false);
      activeAudioRef.current = null;
    };

    audio.onerror = (e) => {
      console.warn('Backend TTS error, falling back to browser speech synthesis', e);
      setIsSpeaking(false);
      activeAudioRef.current = null;
      // Fallback to browser synthesis if backend unreachable
      fallbackBrowserSpeech(textToPlay, langCode);
    };

    audio.play().catch((err) => {
      console.warn('Audio play was interrupted or blocked by browser autoplay policy', err);
      setIsSpeaking(false);
      activeAudioRef.current = null;
    });
  };

  const fallbackBrowserSpeech = (textToPlay, langCode) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(true);

    const utterance = new SpeechSynthesisUtterance(textToPlay);
    utterance.lang = langCode === 'ta' ? 'ta-IN' : langCode === 'te' ? 'te-IN' : langCode === 'hi' ? 'hi-IN' : 'en-IN';
    utterance.rate = 0.9;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const speakText = (text) => {
    if (!text || typeof text !== 'string') return;

    if (isSpeaking) {
      stopSpeaking();
      return;
    }

    const currentLang = i18n.language || 'en';
    const cleanText = text.replace(/[\*\#\_\[\]]/g, '').trim();

    // Use our local backend neural TTS engine (Microsoft Natural Neural + gTTS) for crystal-clear Indic audio
    playBackendAudio(cleanText, currentLang);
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
