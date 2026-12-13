import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { API_BASE_URL, resolveMediaUrl } from '../utils/api';

export default function Wishlist() {
  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchWishlist = async () => {
      const token = sessionStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      try {
        const response = await axios.get(`${API_BASE_URL}/api/auth/wishlist`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setWishlist(Array.isArray(response.data) ? response.data : []);
      } catch (error) {
        console.error('Error loading wishlist:', error);
        toast.error('Failed to load your wishlist.');
      } finally {
        setLoading(false);
      }
    };

    fetchWishlist();
  }, [navigate]);

  const handleRemove = async (movieId, title) => {
    const token = sessionStorage.getItem('token');
    if (!token) return;

    // Optimistically remove card immediately
    const previousList = wishlist;
    setWishlist((prev) => prev.filter((m) => m._id !== movieId));

    try {
      await axios.post(
        `${API_BASE_URL}/api/auth/wishlist/${movieId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(`Removed "${title}" from Wishlist`);
    } catch (error) {
      setWishlist(previousList);
      console.error('Error removing from wishlist:', error);
      toast.error('Failed to remove movie.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <div className="text-[#ff3366] tracking-[0.3em] text-sm uppercase font-bold animate-pulse">
          Loading Your Wishlist...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] pt-24 pb-20 px-4 md:px-16 text-white">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-4xl font-black tracking-widest uppercase mb-2 border-l-4 border-[#ff3366] pl-4">
          My Wishlist
        </h1>
        <p className="text-slate-400 tracking-widest text-sm mb-10 uppercase pl-5">
          Saved Watchlist • {wishlist.length} {wishlist.length === 1 ? 'Movie' : 'Movies'}
        </p>

        {wishlist.length === 0 ? (
          <div className="bg-[#12121a] border border-white/10 rounded-2xl p-14 text-center shadow-xl">
            <p className="text-xl font-bold uppercase tracking-widest text-slate-300 mb-2">
              Your Wishlist is Empty
            </p>
            <p className="text-sm text-slate-400 mb-8">
              Open any movie page and click &ldquo;I&apos;m Interested&rdquo; to save it here.
            </p>
            <Link
              to="/"
              className="inline-block px-8 py-3.5 rounded-full bg-gradient-to-r from-[#ff3366] to-[#ff7a00] text-xs font-black uppercase tracking-widest text-white shadow-[0_0_20px_rgba(255,51,102,0.4)] hover:opacity-95 transition-opacity"
            >
              Browse Movies
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {wishlist.map((movie) => (
              <div
                key={movie._id}
                className="group bg-[#12121a] border border-white/10 hover:border-[#ff3366]/50 rounded-2xl overflow-hidden shadow-xl flex flex-col transition-all hover:-translate-y-1.5"
              >
                <Link
                  to={`/movie/${movie._id}`}
                  className="relative aspect-[2/3] overflow-hidden bg-[#1a1a26] block"
                >
                  <img
                    src={resolveMediaUrl(movie.posterUrl)}
                    alt={movie.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute top-3 left-3 px-2.5 py-0.5 rounded bg-black/75 backdrop-blur-md border border-white/15 text-[10px] font-black uppercase tracking-wider text-[#ff7a00]">
                    {movie.certificate || 'UA 13+'}
                  </div>
                  <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent p-3 flex items-center justify-between text-xs font-bold">
                    <span className="text-[#ff7a00]">₹{movie.price || 150}</span>
                    <span className="text-slate-300">{movie.duration} mins</span>
                  </div>
                </Link>

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <Link
                      to={`/movie/${movie._id}`}
                      className="text-base font-black uppercase tracking-wide text-white hover:text-[#ff3366] transition-colors line-clamp-1"
                    >
                      {movie.title}
                    </Link>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-1">
                      {movie.genre || 'Now Showing'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                    <Link
                      to={`/movie/${movie._id}`}
                      className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#ff3366] to-[#ff7a00] text-center text-[11px] font-black uppercase tracking-widest text-white hover:opacity-95 transition-opacity"
                    >
                      Book Tickets
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleRemove(movie._id, movie.title)}
                      title="Remove from Wishlist"
                      className="px-3 py-2.5 rounded-xl border border-red-500/40 text-red-400 hover:bg-red-500 hover:text-white text-[11px] font-bold uppercase transition-colors cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}