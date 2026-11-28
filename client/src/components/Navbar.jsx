import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, balance, isAuthenticated, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
    setIsOpen(false);
  };

  const closeMenu = () => setIsOpen(false);

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <Link to={isAuthenticated ? '/dashboard' : '/'} className="navbar-brand" onClick={closeMenu}>
          <span className="brand-icon">⏳</span> Skillswap
        </Link>

        <button
          className="navbar-toggle"
          onClick={() => setIsOpen(!isOpen)}
          aria-label="Toggle navigation menu"
        >
          ☰
        </button>

        <div className={`navbar-links ${isOpen ? 'active' : ''}`}>
          {isAuthenticated ? (
            <>
              <div className="navbar-balance" title="Your current time-bank balance">
                <span className="balance-label">Time Bank:</span>
                <span className="balance-badge">{balance} {balance === 1 ? 'hr' : 'hrs'}</span>
              </div>
              <NavLink to="/dashboard" className="nav-link" onClick={closeMenu}>
                Dashboard
              </NavLink>
              <NavLink to="/offers" className="nav-link" onClick={closeMenu}>
                Browse Offers
              </NavLink>
              <NavLink to="/my-offers" className="nav-link" onClick={closeMenu}>
                My Offers
              </NavLink>
              <NavLink to="/requests" className="nav-link" onClick={closeMenu}>
                Requests
              </NavLink>
              <NavLink to="/history" className="nav-link" onClick={closeMenu}>
                History
              </NavLink>
              <div className="navbar-user">
                <span className="user-greeting">Hi, {user?.name}</span>
                <button className="btn btn-outline-danger btn-sm" onClick={handleLogout}>
                  Logout
                </button>
              </div>
            </>
          ) : (
            <>
              <NavLink to="/" className="nav-link" onClick={closeMenu} end>
                Home
              </NavLink>
              <NavLink to="/login" className="nav-link" onClick={closeMenu}>
                Login
              </NavLink>
              <NavLink to="/register" className="btn btn-primary btn-sm" onClick={closeMenu}>
                Get Started
              </NavLink>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
