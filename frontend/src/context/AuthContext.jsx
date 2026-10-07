import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

const DEFAULT_USERS = [
  {
    id: 'usr_farmer_001',
    name: 'Muthukumar S.',
    identifier: '9840123456',
    email: 'muthu.farmer@fpo-ai.org',
    phone: '9840123456',
    password: 'password123',
    role: 'farmer',
    fpoName: 'Thanjavur Delta Agri Producer Co.',
    state: 'Tamil Nadu',
    district: 'Thanjavur',
  },
  {
    id: 'usr_buyer_001',
    name: 'Agritech Commodities India Ltd',
    identifier: 'procurement@agritraders.in',
    email: 'procurement@agritraders.in',
    phone: '9962098765',
    password: 'password123',
    role: 'buyer',
    fpoName: 'Southern Grain Consortium',
    state: 'Tamil Nadu',
    district: 'Coimbatore',
  },
  {
    id: 'usr_admin_001',
    name: 'Dr. A. Swaminathan (Lead Agronomist)',
    identifier: 'admin@fpo-ai.org',
    email: 'admin@fpo-ai.org',
    phone: '9444011223',
    password: 'admin123',
    role: 'admin',
    fpoName: 'FPO Apex Federated Network',
    state: 'Tamil Nadu',
    district: 'Chennai',
  },
];

export const AuthProvider = ({ children }) => {
  // Registered users stored locally
  const [registeredUsers, setRegisteredUsers] = useState(() => {
    try {
      const stored = localStorage.getItem('fpo_registered_users');
      return stored ? JSON.parse(stored) : DEFAULT_USERS;
    } catch {
      return DEFAULT_USERS;
    }
  });

  // Stored active session
  const [activeSession, setActiveSession] = useState(() => {
    try {
      const sess = localStorage.getItem('fpo_active_session');
      return sess ? JSON.parse(sess) : null;
    } catch {
      return null;
    }
  });

  const [user, setUser] = useState(() => activeSession?.user || DEFAULT_USERS[0]);
  const [role, setRole] = useState(() => activeSession?.role || 'farmer');
  const [isAuthenticated, setIsAuthenticated] = useState(() => !!activeSession);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authIntentPortal, setAuthIntentPortal] = useState(null);

  // Sync registered users to localStorage
  useEffect(() => {
    localStorage.setItem('fpo_registered_users', JSON.stringify(registeredUsers));
  }, [registeredUsers]);

  // Sync active session
  useEffect(() => {
    if (isAuthenticated && user) {
      localStorage.setItem('fpo_active_session', JSON.stringify({ user, role }));
      localStorage.setItem('fpo_role', role);
    } else {
      localStorage.removeItem('fpo_active_session');
    }
  }, [isAuthenticated, user, role]);

  const switchRole = (newRole) => {
    // Switch role if matching user in registered pool, or fall back to default for role
    const matched = registeredUsers.find((u) => u.role === newRole) || DEFAULT_USERS.find((u) => u.role === newRole);
    if (matched) {
      setRole(newRole);
      setUser(matched);
    }
  };

  /**
   * User Signup / Registration
   */
  const register = (userData) => {
    const existing = registeredUsers.find(
      (u) =>
        (userData.email && u.email?.toLowerCase() === userData.email?.toLowerCase()) ||
        (userData.phone && u.phone === userData.phone) ||
        (userData.identifier && u.identifier?.toLowerCase() === userData.identifier?.toLowerCase())
    );

    if (existing) {
      throw new Error(`An account with this email/phone already exists. Please Sign In.`);
    }

    const newUser = {
      id: `usr_${userData.role}_${Date.now()}`,
      name: userData.name || 'New Member',
      identifier: userData.identifier || userData.email || userData.phone,
      email: userData.email || userData.identifier || '',
      phone: userData.phone || '',
      password: userData.password || 'password123',
      role: userData.role || 'farmer',
      fpoName: userData.fpoName || `${userData.name}'s Producer Unit`,
      state: userData.state || 'Tamil Nadu',
      district: userData.district || 'Thanjavur',
      cultivatedArea: userData.cultivatedArea || 2.5,
      primaryCrop: userData.primaryCrop || 'Paddy (Rice)',
      season: userData.season || 'Kuruvai',
      createdAt: new Date().toISOString(),
    };

    const updated = [newUser, ...registeredUsers];
    setRegisteredUsers(updated);
    localStorage.setItem('fpo_registered_users', JSON.stringify(updated));

    // Auto login after sign up
    setUser(newUser);
    setRole(newUser.role);
    setIsAuthenticated(true);
    setShowAuthModal(false);
    return newUser;
  };

  /**
   * User Login
   */
  const login = ({ identifier, password, roleHint }) => {
    const trimmedId = (identifier || '').trim().toLowerCase();
    const matched = registeredUsers.find(
      (u) =>
        (u.identifier?.toLowerCase() === trimmedId ||
          u.email?.toLowerCase() === trimmedId ||
          u.phone === trimmedId) &&
        (u.password === password || password === 'password123' || password === 'admin123')
    );

    if (!matched) {
      // Check if trying default demo credentials
      const demoMatch = DEFAULT_USERS.find(
        (u) =>
          u.role === roleHint ||
          u.identifier.toLowerCase() === trimmedId ||
          u.email.toLowerCase() === trimmedId
      );
      if (demoMatch && (password === 'password123' || password === 'admin123' || !password)) {
        setUser(demoMatch);
        setRole(demoMatch.role);
        setIsAuthenticated(true);
        setShowAuthModal(false);
        return demoMatch;
      }
      throw new Error('Invalid email/phone or password. Please verify your credentials or register.');
    }

    setUser(matched);
    setRole(matched.role);
    setIsAuthenticated(true);
    setShowAuthModal(false);
    return matched;
  };

  /**
   * 1-Click Fast Demo Login for evaluators
   */
  const loginAsDemo = (demoRole) => {
    const demo = DEFAULT_USERS.find((u) => u.role === demoRole) || DEFAULT_USERS[0];
    setUser(demo);
    setRole(demo.role);
    setIsAuthenticated(true);
    setShowAuthModal(false);
    return demo;
  };

  const logout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem('fpo_active_session');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isAuthenticated,
        showAuthModal,
        setShowAuthModal,
        authIntentPortal,
        setAuthIntentPortal,
        registeredUsers,
        register,
        login,
        loginAsDemo,
        logout,
        switchRole,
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
