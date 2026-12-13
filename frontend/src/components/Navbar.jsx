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
    <nav className="sticky top-0 z-40 bg-[#0d111a]/95 backdrop-blur-md border-b border-white/10 px-6 md:px-12 py-4 text-white flex justify-between items-center shadow-lg">
      {/* Brand Logo */}
      <Link
        to="/"
        className="flex items-center gap-2.5 text-xl md:text-2xl font-black tracking-wide text-[#ff3366]"
      >
        <span>🎟️</span>
        <span>CinePulse</span>
      </Link>

      {/* Navigation Links */}
      <div className="flex items-center gap-6 md:gap-8">
        <Link
          to="/"
          className="hover:text-[#ff3366] transition-colors uppercase tracking-widest text-xs font-bold"
        >
          Home
        </Link>

        {/* ADMIN DROPDOWN (Visible ONLY to Admins) */}
        {token && isAdmin && (
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setDropdownOpen((prev) => !prev)}
              className="flex items-center gap-1.5 text-[#ff7a00] hover:text-white transition-colors uppercase tracking-widest text-xs font-black cursor-pointer"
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
            <Link
              to="/wishlist"
              className="hover:text-[#ff3366] transition-colors uppercase tracking-widest text-xs font-bold"
            >
              Wishlist
            </Link>
            <Link
              to="/my-tickets"
              className="hover:text-[#ff7a00] transition-colors uppercase tracking-widest text-xs font-bold"
            >
              My Tickets
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="bg-transparent border border-[#ff3366] text-[#ff3366] px-4 py-2 rounded hover:bg-[#ff3366] hover:text-white transition-colors text-xs font-bold uppercase tracking-widest cursor-pointer"
            >
              Logout
            </button>
          </>
        ) : (
          <>
            <Link
              to="/login"
              className="hover:text-[#ff3366] transition-colors uppercase tracking-widest text-xs font-bold"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="bg-gradient-to-r from-[#ff3366] to-[#ff7a00] px-4 py-2 rounded hover:opacity-90 transition-opacity text-xs font-bold uppercase tracking-widest"
            >
              Sign Up
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}