import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';

import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';

// Placeholders for remaining pages (will be implemented in next slices)
const BrowseOffers = () => <div className="page-header"><h2>Browse Offers (Coming in slice B)</h2></div>;
const OfferDetail = () => <div className="page-header"><h2>Offer Details (Coming in slice B)</h2></div>;
const MyOffers = () => <div className="page-header"><h2>My Offers (Coming in slice B)</h2></div>;
const Requests = () => <div className="page-header"><h2>Requests (Coming in slice C)</h2></div>;
const History = () => <div className="page-header"><h2>Ledger History (Coming in slice D)</h2></div>;
const Dashboard = () => <div className="page-header"><h2>Dashboard (Coming in slice E)</h2></div>;

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="app-layout">
          <Navbar />
          <main className="main-content">
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              {/* Protected routes */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/offers"
                element={
                  <ProtectedRoute>
                    <BrowseOffers />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/offers/:id"
                element={
                  <ProtectedRoute>
                    <OfferDetail />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/my-offers"
                element={
                  <ProtectedRoute>
                    <MyOffers />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/requests"
                element={
                  <ProtectedRoute>
                    <Requests />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/history"
                element={
                  <ProtectedRoute>
                    <History />
                  </ProtectedRoute>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
