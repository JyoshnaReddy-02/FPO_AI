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

  const playGoogleAudioChunks = (chunks, langCode) => {
    if (!chunks || chunks.length === 0) {
      setIsSpeaking(false);
      return;
    }

    let currentIndex = 0;
    const playNext = () => {
      if (currentIndex >= chunks.length) {
        setIsSpeaking(false);
        activeAudioRef.current = null;
        return;
      }
      const chunkText = chunks[currentIndex].trim();
      currentIndex += 1;
      if (!chunkText) {
        playNext();
        return;
      }

      const encoded = encodeURIComponent(chunkText.slice(0, 180));
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${langCode}&q=${encoded}`;
      const audio = new Audio(url);
      activeAudioRef.current = audio;

      audio.onended = () => {
        playNext();
      };
      audio.onerror = () => {
        console.warn('Audio streaming error, advancing chunk');
        playNext();
      };

      audio.play().catch((err) => {
        console.warn('Audio play blocked or interrupted', err);
        setIsSpeaking(false);
      });
    };

    setIsSpeaking(true);
    playNext();
  };

  const speakText = (text) => {
    if (!text || typeof text !== 'string') return;

    if (isSpeaking) {
      stopSpeaking();
      return;
    }

    const currentLang = i18n.language || 'en';
    const cleanText = text.replace(/[\*\#\_\[\]]/g, '').trim();

    // Chunk sentences for smooth playback without browser truncation
    const chunks = cleanText
      .split(/(?<=[.!?।\n])\s+/)
      .filter((s) => s.trim().length > 0);

    const available = voices.length > 0 ? voices : (window.speechSynthesis?.getVoices() || []);
    
    // Look for a regional voice matching the current language
    let matchedVoice = null;
    if (currentLang === 'ta') {
      matchedVoice = available.find(
        (v) => v.lang.toLowerCase().includes('ta') || v.name.toLowerCase().includes('tamil')
      );
    } else if (currentLang === 'hi') {
      matchedVoice = available.find(
        (v) => v.lang.toLowerCase().includes('hi') || v.name.toLowerCase().includes('hindi')
      );
    } else if (currentLang === 'te') {
      matchedVoice = available.find(
        (v) => v.lang.toLowerCase().includes('te') || v.name.toLowerCase().includes('telugu')
      );
    } else {
      matchedVoice = available.find(
        (v) => v.lang.toLowerCase().includes('en-in') || v.lang.toLowerCase().startsWith('en')
      );
    }

    // If Tamil, Hindi, or Telugu and no native browser voice is installed, use Google TTS stream for crystal-clear Indic audio
    if ((currentLang === 'ta' || currentLang === 'hi' || currentLang === 'te') && !matchedVoice) {
      playGoogleAudioChunks(chunks, currentLang);
      return;
    }

    if (!('speechSynthesis' in window)) {
      playGoogleAudioChunks(chunks, currentLang);
      return;
    }

    window.speechSynthesis.cancel();
    setIsSpeaking(true);

    let chunkIdx = 0;
    const speakNextChunk = () => {
      if (chunkIdx >= chunks.length) {
        setIsSpeaking(false);
        return;
      }
      const segment = chunks[chunkIdx];
      chunkIdx += 1;

      const utterance = new SpeechSynthesisUtterance(segment);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
        utterance.lang = matchedVoice.lang;
      } else {
        utterance.lang = currentLang === 'ta' ? 'ta-IN' : currentLang === 'hi' ? 'hi-IN' : currentLang === 'te' ? 'te-IN' : 'en-IN';
      }
      utterance.rate = 0.92;

      utterance.onend = () => {
        speakNextChunk();
      };
      utterance.onerror = (e) => {
        console.warn('Utterance error, falling back to audio stream for remaining text', e);
        window.speechSynthesis.cancel();
        // Fallback to audio stream if speech synthesis fails mid-way
        playGoogleAudioChunks(chunks.slice(chunkIdx - 1), currentLang);
      };

      window.speechSynthesis.speak(utterance);
    };

    speakNextChunk();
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
