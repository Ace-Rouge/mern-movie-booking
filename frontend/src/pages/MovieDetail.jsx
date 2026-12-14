import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { API_BASE_URL, resolveMediaUrl } from '../utils/api';

export default function MovieDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const showtimesRef = useRef(null);

  const [movie, setMovie] = useState(null);
  const [relatedMovies, setRelatedMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDateIdx, setSelectedDateIdx] = useState(0);
  const [isInterested, setIsInterested] = useState(false);

 useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setSelectedDateIdx(0);

    const fetchMovieData = async () => {
      setLoading(true);
      try {
        const token = sessionStorage.getItem('token');

        // Fetch movies and (if logged in) the user's saved wishlist in parallel
        const [moviesRes, wishlistRes] = await Promise.all([
          axios.get(`${API_BASE_URL}/api/movies`),
          token
            ? axios
                .get(`${API_BASE_URL}/api/auth/wishlist`, {
                  headers: { Authorization: `Bearer ${token}` },
                })
                .catch(() => ({ data: [] }))
            : Promise.resolve({ data: [] }),
        ]);

        const allMovies = Array.isArray(moviesRes.data) ? moviesRes.data : [];
        const current = allMovies.find((m) => m._id === id) || null;
        setMovie(current);

        const savedMovies = Array.isArray(wishlistRes.data) ? wishlistRes.data : [];
        setIsInterested(savedMovies.some((m) => m._id === id));

        const others = allMovies
          .filter((m) => m._id !== id && m.isActive !== false)
          .slice(0, 6);
        setRelatedMovies(others);
      } catch (error) {
        console.error('Error fetching movie details:', error);
        toast.error('Failed to load movie details.');
      } finally {
        setLoading(false);
      }
    };

    fetchMovieData();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <div className="text-[#ff3366] tracking-[0.3em] text-sm uppercase font-bold animate-pulse">
          Loading Cinema Dossier...
        </div>
      </div>
    );
  }

  if (!movie) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex flex-col items-center justify-center text-white gap-4">
        <p className="text-xl font-bold uppercase tracking-widest text-slate-300">
          Movie Not Found
        </p>
        <Link
          to="/"
          className="px-6 py-2.5 rounded-full bg-[#ff3366] text-xs font-black uppercase tracking-widest"
        >
          Back to Catalog
        </Link>
      </div>
    );
  }

  // Format duration (e.g., 155 -> "2h 35m")
  const hours = Math.floor((movie.duration || 0) / 60);
  const mins = (movie.duration || 0) % 60;
  const formattedRuntime = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

  const formats =
    Array.isArray(movie.formats) && movie.formats.length > 0
      ? movie.formats
      : ['2D', 'IMAX', 'Dolby Atmos'];

  const languages =
    Array.isArray(movie.languages) && movie.languages.length > 0
      ? movie.languages
      : ['English', 'Hindi'];

  const castList = Array.isArray(movie.cast) ? movie.cast : [];
  const crewList = Array.isArray(movie.crew) ? movie.crew : [];

  // Normalize schedule slots vs legacy flat showtimes
  const scheduleSlots =
    Array.isArray(movie.schedule) && movie.schedule.length > 0
      ? movie.schedule
      : null;
  const scheduleDates = scheduleSlots
    ? [...new Set(scheduleSlots.map((slot) => slot.date || ''))]
    : [];

  const legacyShowtimes = Array.isArray(movie.showtimes)
    ? movie.showtimes
    : typeof movie.showtimes === 'string'
    ? movie.showtimes
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    : [];

  const activeDate = scheduleSlots
    ? scheduleDates[Math.min(selectedDateIdx, scheduleDates.length - 1)]
    : null;
  const activeSlots = scheduleSlots
    ? scheduleSlots.filter((slot) => (slot.date || '') === activeDate)
    : [];

  const scrollToShowtimes = () => {
    showtimesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const getInitials = (name = '') =>
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || '?';
const handleInterestToggle = async () => {
    const token = sessionStorage.getItem('token');
    if (!token) {
      toast.error('Please log in to save movies to your wishlist.');
      navigate('/login');
      return;
    }

    // Optimistic UI update: flip the button state immediately with zero lag
    const previousState = isInterested;
    const optimisticNext = !previousState;
    setIsInterested(optimisticNext);

    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/auth/wishlist/${movie._id}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const confirmedState = Boolean(response.data?.isInterested);
      setIsInterested(confirmedState);
      toast.success(
        confirmedState
          ? `Saved "${movie.title}" to your Wishlist!`
          : `Removed "${movie.title}" from your Wishlist`
      );
    } catch (error) {
      // Revert button state if the API call fails
      setIsInterested(previousState);
      console.error('Wishlist toggle failed:', error);
      toast.error('Could not update wishlist. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-slate-100 pb-24">
      {/* 1. ATMOSPHERIC BLURRED BACKDROP HERO */}
      <div className="relative w-full overflow-hidden border-b border-white/10">
        {/* Full-bleed blurred poster aura */}
        <div
          className="absolute inset-0 bg-cover bg-center scale-110 blur-2xl opacity-35 pointer-events-none"
          style={{ backgroundImage: `url(${resolveMediaUrl(movie.posterUrl)})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0f] via-[#0a0a0f]/85 to-[#0a0a0f]/60 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0f] via-transparent to-[#0a0a0f]/70 pointer-events-none" />

        <div className="relative z-10 max-w-6xl mx-auto px-4 md:px-10 pt-12 pb-8 flex flex-col md:flex-row items-center md:items-end gap-6 sm:gap-8 md:gap-12 sm:pt-24 sm:pb-12">
          {/* Framed Movie Poster */}
          <div className="relative w-44 sm:w-56 md:w-64 shrink-0 group">
            <div className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-[#ff3366] to-[#ff7a00] opacity-40 blur-md group-hover:opacity-70 transition-opacity" />
            <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-[#12121a] shadow-2xl">
              <img
                src={resolveMediaUrl(movie.posterUrl)}
                alt={movie.title}
                className="w-full aspect-[2/3] object-cover"
              />
              <div className="bg-[#12121a]/95 border-t border-white/10 py-2 text-center">
                <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#ff7a00]">
                  In Cinemas Now
                </span>
              </div>
            </div>
          </div>

          {/* Hero Metadata & Primary Actions */}
          <div className="flex-1 text-center md:text-left">
            {/* Certificate & Genre Meta Line */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 mb-3">
              <span className="px-2.5 py-0.5 rounded bg-[#ff3366]/15 border border-[#ff3366]/40 text-[#ff3366] text-[11px] font-black tracking-wider uppercase">
                {movie.certificate || 'UA 13+'}
              </span>
              <span className="text-xs font-bold text-slate-300 tracking-wide">
                {formattedRuntime}
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-xs font-semibold text-slate-300">
                {movie.genre || 'Action • Sci-Fi • Thriller'}
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl md:text-6xl font-black uppercase tracking-tight text-white mb-4 sm:mb-5 drop-shadow">
              {movie.title}
            </h1>

            {/* Formats & Languages Glass Pills */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mb-6">
              {formats.map((fmt) => (
                <span
                  key={fmt}
                  className="px-3 py-1 rounded-md bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-bold uppercase tracking-wider text-white"
                >
                  {fmt}
                </span>
              ))}
              <span className="mx-1 text-slate-600">|</span>
              {languages.map((lang) => (
                <span
                  key={lang}
                  className="px-3 py-1 rounded-md bg-[#12121a]/90 border border-[#ff7a00]/30 text-[11px] font-semibold uppercase tracking-wider text-[#ff7a00]"
                >
                  {lang}
                </span>
              ))}
            </div>

            {/* Watchlist Pulse Bar + Book Tickets CTA */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4">
              <button
                type="button"
                onClick={scrollToShowtimes}
                className="px-4 py-3 rounded-xl bg-gradient-to-r from-[#ff3366] to-[#ff7a00] text-[10px] sm:text-xs font-black uppercase tracking-[0.15em] sm:tracking-[0.2em] shadow-[0_0_25px_rgba(255,51,102,0.45)] hover:scale-[1.03] transition-transform cursor-pointer sm:px-8 sm:py-3.5"
              >
                Book Tickets • ₹{movie.price || 150}
              </button>

              <button
                type="button"
                onClick={handleInterestToggle}
                className={`px-4 py-3 rounded-xl border text-[10px] sm:text-xs font-bold uppercase tracking-widest flex items-center gap-2 transition-all cursor-pointer sm:px-5 sm:py-3.5 ${
                  isInterested
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                    : 'bg-[#12121a]/80 border-white/15 text-slate-200 hover:border-white/30'
                }`}
              >
                <span>{isInterested ? '★' : '☆'}</span>
                <span>{isInterested ? 'Interested' : "I'm Interested"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT CONTAINER */}
      <div className="max-w-6xl mx-auto px-4 md:px-10 mt-8 sm:mt-10 flex flex-col gap-8 sm:gap-12">
        {/* 2. ABOUT THE MOVIE */}
        <section className="bg-[#12121a] border border-white/10 rounded-2xl p-4 sm:p-6 md:p-8 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-[#ff3366] to-[#ff7a00]" />
          <h2 className="text-lg font-black uppercase tracking-[0.2em] text-white mb-3">
            About the Movie
          </h2>
          <p className="text-slate-300 text-sm md:text-base leading-relaxed">
            {movie.description}
          </p>
        </section>

        {/* 3. SHOWTIMES & SCREEN SELECTION */}
        <section
          ref={showtimesRef}
          className="bg-[#12121a] border border-white/10 rounded-2xl p-4 sm:p-6 md:p-8 shadow-xl"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5 mb-6">
            <div>
              <h2 className="text-lg font-black uppercase tracking-[0.2em] text-white">
                Select Showtime
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Base Ticket Price:{' '}
                <span className="text-[#ff7a00] font-bold">₹{movie.price || 150}</span>
              </p>
            </div>

            {/* Date Pills (when schedule slots exist) */}
            {scheduleSlots && (
              <div className="flex flex-wrap gap-2">
                {scheduleDates.map((date, idx) => (
                  <button
                    key={date || `day-${idx}`}
                    type="button"
                    onClick={() => setSelectedDateIdx(idx)}
                    className={`px-3 py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider border transition-all cursor-pointer sm:px-4 ${
                      selectedDateIdx === idx
                        ? 'bg-[#ff3366] border-[#ff3366] text-white shadow-[0_0_15px_rgba(255,51,102,0.4)]'
                        : 'bg-[#0a0a0f] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {date || `Day ${idx + 1}`}
                  </button>
                ))}
              </div>
            )}
          </div>

          {activeSlots.length > 0 ? (
            <div className="flex flex-col gap-6">
              {activeSlots.map((slot, slotIndex) => (
                <div key={`${slot.screen}-${slotIndex}`}>
                  <div className="flex items-center gap-2 mb-4">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs font-bold uppercase tracking-widest text-[#ff7a00]">
                      {slot.screen || 'Screen 1'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {(slot.showtimes || []).map((time, i) => (
                      <button
                        key={`${time}-${i}`}
                        type="button"
                        onClick={() =>
                          navigate(
                            `/book/${movie._id}?time=${encodeURIComponent(
                              time
                            )}&date=${encodeURIComponent(
                              slot.date || ''
                            )}&screen=${encodeURIComponent(slot.screen || 'Screen 1')}`
                          )
                        }
                        className="group px-4 py-3 rounded-xl bg-[#0a0a0f] border border-emerald-500/40 hover:border-[#ff3366] hover:bg-[#ff3366]/10 transition-all text-left cursor-pointer sm:px-6"
                      >
                        <p className="text-sm font-black text-emerald-400 group-hover:text-white tracking-wider">
                          {time}
                        </p>
                        <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-0.5">
                          ₹{movie.price || 150} • Dolby
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : legacyShowtimes.length > 0 ? (
            <div className="flex flex-wrap gap-3">
              {legacyShowtimes.map((time, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() =>
                    navigate(`/book/${movie._id}?time=${encodeURIComponent(time)}`)
                  }
                  className="group px-6 py-3 rounded-xl bg-[#0a0a0f] border border-emerald-500/40 hover:border-[#ff3366] hover:bg-[#ff3366]/10 transition-all text-left cursor-pointer"
                >
                  <p className="text-sm font-black text-emerald-400 group-hover:text-white tracking-wider">
                    {time}
                  </p>
                  <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-0.5">
                    ₹{movie.price || 150} • Standard
                  </p>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-slate-400 text-sm italic">
              No showtimes scheduled yet. Check back soon.
            </p>
          )}
        </section>

        {/* 4. CAST SPOTLIGHT */}
        {castList.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-black uppercase tracking-[0.2em] text-white border-l-4 border-[#ff3366] pl-3">
                Cast
              </h2>
              <span className="text-[11px] uppercase tracking-widest text-slate-500">
                {castList.length} Featured
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-4">
              {castList.map((person, idx) => (
                <div
                  key={idx}
                  className="group bg-[#12121a] border border-white/10 hover:border-[#ff3366]/50 rounded-2xl p-4 flex flex-col items-center text-center transition-all hover:-translate-y-1 shadow-lg"
                >
                  <div className="w-20 h-20 rounded-full p-0.5 bg-gradient-to-tr from-[#ff3366] to-[#ff7a00] mb-3 shadow-md">
                    {person.imageUrl ? (
                      <img
                        src={resolveMediaUrl(person.imageUrl)}
                        alt={person.name}
                        className="w-full h-full rounded-full object-cover bg-[#1a1a26]"
                      />
                    ) : (
                      <div className="w-full h-full rounded-full bg-[#1a1a26] flex items-center justify-center text-lg font-black text-white">
                        {getInitials(person.name)}
                      </div>
                    )}
                  </div>
                  <p className="text-sm font-bold text-white leading-snug line-clamp-1">
                    {person.name}
                  </p>
                  {person.role && (
                    <p className="text-xs text-slate-400 mt-1 line-clamp-1">
                      as {person.role}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 5. CREW SPOTLIGHT */}
        {crewList.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-black uppercase tracking-[0.2em] text-white border-l-4 border-[#ff7a00] pl-3">
                Crew
              </h2>
              <span className="text-[11px] uppercase tracking-widest text-slate-500">
                Production Team
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-4">
              {crewList.map((member, idx) => (
                <div
                  key={idx}
                  className="group bg-[#12121a] border border-white/10 hover:border-[#ff7a00]/50 rounded-2xl p-4 flex flex-col items-center text-center transition-all hover:-translate-y-1 shadow-lg"
                >
                  <div className="w-20 h-20 rounded-full p-0.5 bg-gradient-to-tr from-[#6366f1] to-[#ff7a00] mb-3 shadow-md">
                    {member.imageUrl ? (
                      <img
                        src={resolveMediaUrl(member.imageUrl)}
                        alt={member.name}
                        className="w-full h-full rounded-full object-cover bg-[#1a1a26]"
                      />
                    ) : (
                      <div className="w-full h-full rounded-full bg-[#1a1a26] flex items-center justify-center text-lg font-black text-white">
                        {getInitials(member.name)}
                      </div>
                    )}
                  </div>
                  <p className="text-sm font-bold text-white leading-snug line-clamp-1">
                    {member.name}
                  </p>
                  {member.role && (
                    <p className="text-xs text-[#ff7a00] font-semibold mt-1 line-clamp-1">
                      {member.role}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 6. YOU MIGHT ALSO LIKE */}
        {relatedMovies.length > 0 && (
          <section className="pt-4 border-t border-white/10">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-black uppercase tracking-[0.2em] text-white">
                You Might Also Like
              </h2>
              <Link
                to="/"
                className="text-xs font-bold uppercase tracking-widest text-[#ff3366] hover:text-[#ff7a00] transition-colors"
              >
                View All →
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
              {relatedMovies.map((rec) => (
                <Link
                  key={rec._id}
                  to={`/movie/${rec._id}`}
                  className="group bg-[#12121a] border border-white/10 hover:border-[#ff3366]/50 rounded-xl overflow-hidden transition-all hover:-translate-y-1.5 shadow-lg"
                >
                  <div className="aspect-[2/3] overflow-hidden bg-[#1a1a26] relative">
                    <img
                      src={resolveMediaUrl(rec.posterUrl)}
                      alt={rec.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-2.5 flex items-center justify-between text-[10px] font-bold">
                      <span className="text-[#ff7a00]">₹{rec.price || 150}</span>
                      <span className="text-slate-300">{rec.duration}m</span>
                    </div>
                  </div>
                  <div className="p-3">
                    <p className="text-xs font-bold text-white truncate group-hover:text-[#ff3366] transition-colors">
                      {rec.title}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate mt-0.5">
                      {rec.genre || 'Now Showing'}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}