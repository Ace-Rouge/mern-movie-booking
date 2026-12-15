import { useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { API_BASE_URL, resolveMediaUrl } from '../utils/api';

function getStoredToken() {
  return sessionStorage.getItem('token') || localStorage.getItem('token');
}

export default function FeaturePremiere() {
  const [movies, setMovies] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const fetchMovies = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/api/movies`);
        const catalog = Array.isArray(response.data) ? response.data : [];
        setMovies(catalog);
        setSelectedIds(
          catalog
            .filter((movie) => movie.isFeaturedPremiere)
            .sort((a, b) => a.premiereOrder - b.premiereOrder)
            .map((movie) => movie._id)
        );
      } catch (error) {
        console.error('Failed to load premiere movies:', error);
        toast.error('Could not load the movie catalog.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchMovies();
  }, []);

  const toggleMovie = (movieId) => {
    setSelectedIds((currentIds) =>
      currentIds.includes(movieId)
        ? currentIds.filter((id) => id !== movieId)
        : [...currentIds, movieId]
    );
  };

  const saveSelection = async () => {
    setIsSaving(true);
    try {
      await axios.put(
        `${API_BASE_URL}/api/movies/featured`,
        { movieIds: selectedIds },
        { headers: { Authorization: `Bearer ${getStoredToken()}` } }
      );
      toast.success('Featured premiere carousel updated.');
    } catch (error) {
      console.error('Failed to update premiere movies:', error);
      toast.error(error.response?.data?.error || 'Could not save featured premieres.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#0a0a0f] px-4 pb-20 pt-10 text-white sm:px-6 sm:pt-16 md:px-10">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 border-l-4 border-[#ff3366] pl-4 sm:mb-10">
          <p className="mb-2 text-[10px] font-black uppercase tracking-[0.25em] text-[#ff7a00]">
            Admin Controls
          </p>
          <h1 className="text-2xl font-black uppercase tracking-wide sm:text-4xl">
            Feature Premiere
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
            Choose the movies that rotate in the homepage Featured Premiere carousel. Their
            selection order determines the rotation order.
          </p>
        </div>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-300">
            Selected: {selectedIds.length}
          </p>
          <button
            type="button"
            onClick={saveSelection}
            disabled={isLoading || isSaving}
            className="rounded-lg bg-gradient-to-r from-[#ff3366] to-[#ff7a00] px-5 py-3 text-xs font-black uppercase tracking-widest text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Save Selection'}
          </button>
        </div>

        {isLoading ? (
          <p className="py-12 text-center text-sm text-slate-400">Loading movies...</p>
        ) : movies.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-[#12121a] p-6 text-sm text-slate-400">
            There are no active movies to feature yet.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {movies.map((movie) => {
              const selectedIndex = selectedIds.indexOf(movie._id);
              const isSelected = selectedIndex !== -1;

              return (
                <label
                  key={movie._id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors ${
                    isSelected
                      ? 'border-[#ff3366]/60 bg-[#ff3366]/10'
                      : 'border-white/10 bg-[#12121a] hover:border-white/25'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleMovie(movie._id)}
                    className="h-4 w-4 shrink-0 accent-[#ff3366]"
                  />
                  <img
                    src={resolveMediaUrl(movie.posterUrl)}
                    alt=""
                    className="h-16 w-11 shrink-0 rounded object-cover"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-white">
                      {movie.title}
                    </span>
                    <span className="mt-1 block text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      {isSelected ? `Carousel position ${selectedIndex + 1}` : 'Not featured'}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        )}

        {!isLoading && selectedIds.length === 0 && (
          <p className="mt-5 text-xs text-slate-500">
            With no movies selected, the homepage will keep rotating through its first three
            movies.
          </p>
        )}
      </div>
    </main>
  );
}
