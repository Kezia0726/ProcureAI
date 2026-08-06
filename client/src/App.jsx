import React, { createContext, useContext, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import './index.css';

// Default guest profile — no login required
const DEFAULT_USER = {
  id: 'guest',
  email: 'guest@procureguard.ai',
  role: 'procurement_officer',
  department: 'Enterprise',
};

const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}

export default function App() {
  const [user] = useState(DEFAULT_USER);

  return (
    <AuthContext.Provider value={{ user, token: null, isAuthenticated: true, logout: () => {} }}>
      <BrowserRouter>
        <Routes>
          <Route path="/*" element={<Dashboard />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthContext.Provider>
  );
}
