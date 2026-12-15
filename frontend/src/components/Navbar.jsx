import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../utils/api';

function getStoredToken() {
  return sessionStorage.getItem('token') || localStorage.getItem('token') || null;
}

function getInitialAdminState() {
  try {
    if (
      sessionStorage.getItem('isAdmin') === 'true' ||
      localStorage.getItem('isAdmin') === 'true'
    ) {
      return true;
    }
    const token = getStoredToken();
    if (!token) return false;
    const payload = JSON.parse(atob(token.split('.')[1]));
    return Boolean(
      payload?.isAdmin === true ||
      payload?.role === 'admin' ||
      payload?.isadmin === true
    );
  } catch {
    return false;
  }
}

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const dropdownRef = useRef(null);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(getInitialAdminState);

  const token = getStoredToken();

  // Close dropdown and re-sync admin status whenever the route or token changes
  useEffect(() => {
    setDropdownOpen(false);
    setIsAdmin(getInitialAdminState());

    if (!token) {
      setIsAdmin(false);
      return;
    }

    let isMounted = true;
    axios
      .get(`${API_BASE_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        if (!isMounted) return;
        const liveAdmin = Boolean(res.data?.isAdmin);
        setIsAdmin(liveAdmin);
        sessionStorage.setItem('isAdmin', liveAdmin ? 'true' : 'false');
      })
      .catch(() => {
        // Keep token-decoded state if network request fails
      });

    return () => {
      isMounted = false;
    };
  }, [location.pathname, token]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('isAdmin');
    localStorage.removeItem('token');
    localStorage.removeItem('isAdmin');
    setIsAdmin(false);
    setDropdownOpen(false);
    navigate('/login');
  };

  return (
    <nav className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-white/10 bg-[#0d111a]/95 px-3 py-3 text-white shadow-lg backdrop-blur-md sm:px-6 sm:py-4 md:px-12">
      {/* Brand Logo */}
      <Link
        to="/"
        className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-base font-black tracking-wide text-[#ff3366] sm:gap-2.5 sm:text-xl md:text-2xl"
      >
        <span>🎟️</span>
        <span>CinePulse</span>
      </Link>

      {/* Navigation Links */}
      <div className="flex items-center gap-2 whitespace-nowrap sm:gap-5 md:gap-8">
        <Link
          to="/"
          className="text-[9px] font-bold uppercase tracking-[0.08em] transition-colors hover:text-[#ff3366] sm:text-xs sm:tracking-widest"
        >
          Home
        </Link>

        {/* ADMIN DROPDOWN (Visible ONLY to Admins) */}
        {token && isAdmin && (
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setDropdownOpen((prev) => !prev)}
              className="flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.08em] text-[#ff7a00] transition-colors hover:text-white sm:gap-1.5 sm:text-xs sm:tracking-widest"
            >
              <span>Admin</span>
              <span className="text-[10px]">{dropdownOpen ? '▴' : '▾'}</span>
            </button>

            {dropdownOpen && (
              <div className="absolute right-0 mt-3 w-48 bg-[#12121a] border border-white/15 rounded-xl shadow-2xl py-2 z-50 overflow-hidden">
                <Link
                  to="/admin/add"
                  onClick={() => setDropdownOpen(false)}
                  className="block px-4 py-2.5 text-xs font-bold uppercase tracking-widest text-slate-300 hover:bg-[#ff3366]/15 hover:text-white transition-colors"
                >
                  + Add Movie
                </Link>
                <Link
                  to="/admin/edit"
                  onClick={() => setDropdownOpen(false)}
                  className="block px-4 py-2.5 text-xs font-bold uppercase tracking-widest text-slate-300 hover:bg-[#ff3366]/15 hover:text-white transition-colors"
                >
                  ✎ Edit Movies
                </Link>
                <Link
                  to="/admin/featured-premiere"
                  onClick={() => setDropdownOpen(false)}
                  className="block px-4 py-2.5 text-xs font-bold uppercase tracking-widest text-slate-300 hover:bg-[#ff3366]/15 hover:text-white transition-colors"
                >
                  ★ Feature Premiere
                </Link>
                <Link
                  to="/admin/movie-status"
                  onClick={() => setDropdownOpen(false)}
                  className="block px-4 py-2.5 text-xs font-bold uppercase tracking-widest text-slate-300 hover:bg-[#ff3366]/15 hover:text-white transition-colors"
                >
                  Movie Status
                </Link>
                <div className="my-1 border-t border-white/10" />
                <Link
                  to="/admin/tickets"
                  onClick={() => setDropdownOpen(false)}
                  className="block px-4 py-2.5 text-xs font-bold uppercase tracking-widest text-[#ff7a00] hover:bg-[#ff7a00]/15 hover:text-white transition-colors"
                >
                  🎫 User Tickets
                </Link>
              </div>
            )}
          </div>
        )}

        {token ? (
          <>
            {!isAdmin && (
              <>
                <Link
                  to="/wishlist"
                  className="text-[9px] font-bold uppercase tracking-[0.08em] transition-colors hover:text-[#ff3366] sm:text-xs sm:tracking-widest"
                >
                  Wishlist
                </Link>
                <Link
                  to="/my-tickets"
                  className="text-[9px] font-bold uppercase tracking-[0.08em] transition-colors hover:text-[#ff7a00] sm:text-xs sm:tracking-widest"
                >
                  My Tickets
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="cursor-pointer whitespace-nowrap rounded border border-[#ff3366] bg-transparent px-2 py-1.5 text-[9px] font-bold uppercase tracking-[0.08em] text-[#ff3366] transition-colors hover:bg-[#ff3366] hover:text-white sm:px-4 sm:py-2 sm:text-xs sm:tracking-widest"
            >
              Logout
            </button>
          </>
        ) : (
          <>
            <Link
              to="/login"
              className="text-[9px] font-bold uppercase tracking-[0.08em] transition-colors hover:text-[#ff3366] sm:text-xs sm:tracking-widest"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="whitespace-nowrap rounded bg-gradient-to-r from-[#ff3366] to-[#ff7a00] px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-[0.08em] transition-opacity hover:opacity-90 sm:px-4 sm:py-2 sm:text-xs sm:tracking-widest"
            >
              Sign Up
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}