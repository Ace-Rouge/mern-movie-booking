import { useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { API_BASE_URL, resolveMediaUrl } from '../utils/api';

function getStoredToken() {
  return sessionStorage.getItem('token') || localStorage.getItem('token');
}

export default function MovieStatus() {
  const [movies, setMovies] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingMovieId, setUpdatingMovieId] = useState(null);

  useEffect(() => {
    const fetchMovies = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/api/movies?includeInactive=true`);
        setMovies(Array.isArray(response.data) ? response.data : []);
      } catch (error) {
        console.error('Failed to load movie statuses:', error);
        toast.error('Could not load the movie catalog.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchMovies();
  }, []);

  const toggleMovieStatus = async (movie) => {
    setUpdatingMovieId(movie._id);
    try {
      const response = await axios.patch(
        `${API_BASE_URL}/api/movies/${movie._id}/status`,
        {},
        { headers: { Authorization: `Bearer ${getStoredToken()}` } }
      );
      setMovies((currentMovies) =>
        currentMovies.map((currentMovie) =>
          currentMovie._id === movie._id ? response.data.movie : currentMovie
        )
      );
      toast.success(response.data.message);
    } catch (error) {
      console.error(`Failed to update status for ${movie.title}:`, error);
      toast.error(error.response?.data?.error || 'Could not update movie status.');
    } finally {
      setUpdatingMovieId(null);
    }
  };

  const activeCount = movies.filter((movie) => movie.isActive !== false).length;

  return (
    <main className="min-h-screen bg-[#0a0a0f] px-4 pb-20 pt-10 text-white sm:px-6 sm:pt-16 md:px-10">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 border-l-4 border-[#ff3366] pl-4 sm:mb-10">
          <p className="mb-2 text-[10px] font-black uppercase tracking-[0.25em] text-[#ff7a00]">
            Admin Controls
          </p>
          <h1 className="text-2xl font-black uppercase tracking-wide sm:text-4xl">
            Movie Status
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
            Deactivated movies are hidden from users but remain available here for you to
            reactivate.
          </p>
        </div>

        <div className="mb-5 flex flex-wrap items-center gap-3 text-xs font-bold uppercase tracking-widest">
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-emerald-400">
            Active: {activeCount}
          </span>
          <span className="rounded-full border border-slate-500/30 bg-slate-500/10 px-3 py-1.5 text-slate-400">
            Deactivated: {movies.length - activeCount}
          </span>
        </div>

        {isLoading ? (
          <p className="py-12 text-center text-sm text-slate-400">Loading movies...</p>
        ) : movies.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-[#12121a] p-6 text-sm text-slate-400">
            No movies are in the catalog yet.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {movies.map((movie) => {
              const isActive = movie.isActive !== false;
              const isUpdating = updatingMovieId === movie._id;

              return (
                <article
                  key={movie._id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-[#12121a] p-3 sm:flex-nowrap sm:gap-4 sm:p-4"
                >
                  <img
                    src={resolveMediaUrl(movie.posterUrl)}
                    alt=""
                    className="h-20 w-14 shrink-0 rounded object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-sm font-bold text-white sm:text-base">
                      {movie.title}
                    </h2>
                    <span
                      className={`mt-2 inline-flex rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-widest ${
                        isActive
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                          : 'border-slate-500/30 bg-slate-500/10 text-slate-400'
                      }`}
                    >
                      {isActive ? 'Active' : 'Deactivated'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleMovieStatus(movie)}
                    disabled={isUpdating || updatingMovieId !== null}
                    className={`w-full rounded-lg px-4 py-2.5 text-xs font-black uppercase tracking-widest transition-opacity disabled:cursor-wait disabled:opacity-50 sm:w-auto ${
                      isActive
                        ? 'border border-[#ff3366]/50 text-[#ff7a91] hover:bg-[#ff3366]/10'
                        : 'bg-gradient-to-r from-[#ff3366] to-[#ff7a00] text-white hover:opacity-90'
                    }`}
                  >
                    {isUpdating ? 'Updating...' : isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
