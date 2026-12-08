import { Link, useNavigate, useLocation } from 'react-router-dom';

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();

  const token = sessionStorage.getItem('token');
  const isAdmin = sessionStorage.getItem('isAdmin') === 'true';

  const handleLogout = () => {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('isAdmin');
    navigate('/login');
  };

  return (
    <nav className="bg-gray-800/95 backdrop-blur-md p-4 px-6 md:px-12 text-white flex justify-between items-center shadow-lg sticky top-0 z-50 border-b border-white/10">
      <div className="text-2xl font-bold text-red-500">
        <Link to="/">🎬 MovieTicket</Link>
      </div>

      <div className="space-x-6 font-semibold flex items-center">
        <Link to="/" className="hover:text-red-400 transition-colors text-sm">
          Home
        </Link>

        {/* ADMIN Hover Dropdown */}
        {isAdmin && (
          <div className="relative group py-1">
            <button
              type="button"
              onClick={() => navigate('/admin/add')}
              className={`flex items-center gap-1.5 uppercase tracking-widest text-xs font-bold transition-colors ${
                location.pathname.startsWith('/admin')
                  ? 'text-[#ff7a00]'
                  : 'text-white hover:text-[#ff7a00]'
              }`}
            >
              Admin
              <span className="text-[10px] transition-transform duration-200 group-hover:rotate-180">
                ▼
              </span>
            </button>

            {/* Dropdown Menu */}
            <div className="absolute right-0 top-full pt-2 w-48 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 z-50">
              <div className="bg-[#12121a] border border-white/15 rounded-xl shadow-2xl overflow-hidden py-1.5">
                <Link
                  to="/admin/add"
                  className={`block px-4 py-2.5 text-xs font-bold uppercase tracking-widest transition-colors ${
                    location.pathname === '/admin/add' || location.pathname === '/admin'
                      ? 'bg-[#ff3366]/20 text-[#ff3366]'
                      : 'text-slate-200 hover:bg-white/5 hover:text-[#ff3366]'
                  }`}
                >
                  + Add Movie
                </Link>
                <Link
                  to="/admin/edit"
                  className={`block px-4 py-2.5 text-xs font-bold uppercase tracking-widest transition-colors border-t border-white/5 ${
                    location.pathname === '/admin/edit'
                      ? 'bg-[#ff7a00]/20 text-[#ff7a00]'
                      : 'text-slate-200 hover:bg-white/5 hover:text-[#ff7a00]'
                  }`}
                >
                  ✎ Edit Movie
                </Link>
                <Link
                  to="/admin/tickets"
                  className={`block px-4 py-2.5 text-xs font-bold uppercase tracking-widest transition-colors border-t border-white/5 ${
                    location.pathname === '/admin/tickets'
                      ? 'bg-[#ff3366]/20 text-[#ff3366]'
                      : 'text-slate-200 hover:bg-white/5 hover:text-[#ff3366]'
                  }`}
                >
                  User Tickets
                </Link>
              </div>
            </div>
          </div>
        )}

        {token ? (
          <>
            <Link
              to="/my-tickets"
              className="hover:text-[#ff7a00] transition-colors uppercase tracking-widest text-xs font-bold"
            >
              My Tickets
            </Link>
            <button
              onClick={handleLogout}
              className="bg-transparent border border-[#ff3366] text-[#ff3366] px-4 py-2 rounded hover:bg-[#ff3366] hover:text-white transition-colors text-xs font-bold uppercase tracking-widest"
            >
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="hover:text-red-400 transition-colors">
              Login
            </Link>
            <Link
              to="/register"
              className="bg-red-600 px-4 py-2 rounded hover:bg-red-700 transition-colors"
            >
              Sign Up
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}