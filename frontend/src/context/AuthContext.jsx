import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

const DEMO_USERS = {
  farmer: {
    id: 'usr_farmer_001',
    name: 'Muthukumar S.',
    email: 'muthu.farmer@fpo-ai.org',
    phone: '+91 98401 23456',
    role: 'farmer',
    fpoName: 'Thanjavur Delta Agri Producer Co.',
    state: 'Tamil Nadu',
    district: 'Thanjavur',
  },
  buyer: {
    id: 'usr_buyer_001',
    name: 'Agritech Commodities India Ltd',
    email: 'procurement@agritraders.in',
    phone: '+91 99620 98765',
    role: 'buyer',
    fpoName: 'Southern Grain Consortium',
    state: 'Tamil Nadu',
    district: 'Coimbatore',
  },
  admin: {
    id: 'usr_admin_001',
    name: 'Dr. A. Swaminathan (Lead Agronomist)',
    email: 'admin@fpo-ai.org',
    phone: '+91 94440 11223',
    role: 'admin',
    fpoName: 'FPO Apex Federated Network',
    state: 'Tamil Nadu',
    district: 'Chennai',
  },
};

export const AuthProvider = ({ children }) => {
  const [role, setRole] = useState(() => {
    return localStorage.getItem('fpo_role') || 'farmer';
  });

  const [user, setUser] = useState(() => {
    const savedRole = localStorage.getItem('fpo_role') || 'farmer';
    return DEMO_USERS[savedRole] || DEMO_USERS.farmer;
  });

  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);

  useEffect(() => {
    localStorage.setItem('fpo_role', role);
    setUser(DEMO_USERS[role] || { ...DEMO_USERS.farmer, role });
  }, [role]);

  const switchRole = (newRole) => {
    if (DEMO_USERS[newRole]) {
      setRole(newRole);
      setUser(DEMO_USERS[newRole]);
    }
  };

  const login = (credentials) => {
    // Scaffolded for Phase 4 Supabase Auth connection
    setIsAuthenticated(true);
    setShowAuthModal(false);
  };

  const logout = () => {
    setIsAuthenticated(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isAuthenticated,
        showAuthModal,
        setShowAuthModal,
        switchRole,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
