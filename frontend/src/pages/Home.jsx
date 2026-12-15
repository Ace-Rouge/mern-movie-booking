import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL, resolveMediaUrl } from "../utils/api";

export default function Home() {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const fetchMovies = async () => {
      try {
        const response = await axios.get(
          `${API_BASE_URL}/api/movies`,
        );
        setMovies(response.data);
        setLoading(false);
      } catch (error) {
        console.error("Error fetching movies:", error);
        setLoading(false);
      }
    };
    fetchMovies();
  }, []);

  const premiereMovies = movies
    .filter((movie) => movie.isFeaturedPremiere)
    .sort((a, b) => a.premiereOrder - b.premiereOrder);
  const carouselMovies = premiereMovies.length > 0 ? premiereMovies : movies.slice(0, 3);
  const carouselIndex =
    carouselMovies.length > 0 ? currentIndex % carouselMovies.length : 0;

  // Automatically cycle through featured movies every 5 seconds
  useEffect(() => {
    if (carouselMovies.length === 0) return;
    const interval = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % carouselMovies.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [carouselMovies.length]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f]">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-[#ff3366] border-solid"></div>
      </div>
    );
  }

  const featuredMovie = carouselMovies[carouselIndex] || null;

  return (
    <div className="bg-[#0a0a0f] min-h-screen text-white pb-16">
      {featuredMovie && (
        <section className="relative isolate min-h-[460px] overflow-hidden border-b border-white/10 bg-[#0a0a0f] sm:min-h-[560px] md:min-h-[620px]">
          <div
            key={featuredMovie._id}
            className="absolute inset-0 -z-20 scale-105 bg-cover bg-center opacity-35 blur-[2px] animate-fade-in"
            style={{ backgroundImage: `url(${resolveMediaUrl(featuredMovie.posterUrl)})` }}
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0a0a0f] via-[#0a0a0f]/85 to-[#0a0a0f]/45" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0a0a0f] via-transparent to-[#0a0a0f]/25" />

          <div className="mx-auto grid min-h-[460px] max-w-7xl grid-cols-1 items-center gap-6 px-4 pb-14 pt-8 sm:min-h-[560px] sm:gap-8 sm:px-6 sm:pt-12 md:min-h-[620px] md:grid-cols-[minmax(0,1fr)_280px] md:gap-16 md:px-10 md:pb-20">
            <div className="relative z-10 text-center md:text-left">
              <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#ff3366]/40 bg-[#ff3366]/15 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.16em] text-[#ff7a91] shadow-lg shadow-[#ff3366]/10 sm:mb-5 sm:px-3.5 sm:text-[10px] sm:tracking-[0.2em]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#ff3366]" />
                Featured Premiere
              </span>
              <h1 className="mb-4 text-3xl font-black leading-[1.05] tracking-tight text-white drop-shadow-xl sm:mb-5 sm:text-5xl md:text-6xl lg:text-7xl">
                {featuredMovie.title}
              </h1>
              <p className="mx-auto mb-6 max-w-2xl text-xs leading-5 text-slate-300 drop-shadow-md line-clamp-3 sm:mb-8 sm:text-base sm:leading-6 md:mx-0 md:text-lg md:leading-7">
                {featuredMovie.description}
              </p>
              <Link
                to={`/movie/${featuredMovie._id}`}
                className="inline-flex items-center justify-center rounded-full bg-gradient-to-r from-[#ff3366] to-[#ff7a00] px-6 py-3 text-xs font-black tracking-wide text-white shadow-lg shadow-[#ff3366]/25 transition hover:-translate-y-0.5 hover:shadow-[#ff3366]/40 sm:px-8 sm:py-3.5 sm:text-sm"
              >
                Book Tickets Now
                <span className="ml-2" aria-hidden="true">
                  →
                </span>
              </Link>
            </div>

            <div className="relative z-10 mx-auto w-36 sm:w-48 md:w-full">
              <div className="absolute -inset-2 rounded-[1.4rem] bg-gradient-to-br from-[#ff3366] to-[#ff7a00] opacity-40 blur-xl" />
              <div className="relative overflow-hidden rounded-2xl border border-white/20 bg-[#12121a] p-1.5 shadow-2xl shadow-black/50">
                <img
                  key={featuredMovie._id}
                  src={resolveMediaUrl(featuredMovie.posterUrl)}
                  alt={`${featuredMovie.title} poster`}
                  className="aspect-[2/3] w-full rounded-xl object-cover animate-fade-in"
                />
              </div>
            </div>
          </div>

          <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-white/10 bg-[#12121a]/80 px-3 py-2 backdrop-blur-md sm:bottom-5">
            {carouselMovies.map((movie, index) => (
              <button
                key={movie._id}
                type="button"
                onClick={() => setCurrentIndex(index)}
                aria-label={`Show featured movie ${index + 1}: ${movie.title}`}
                aria-pressed={index === currentIndex}
                className={`h-2.5 rounded-full transition-all duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff7a00] ${
                  index === currentIndex
                    ? 'w-8 bg-gradient-to-r from-[#ff3366] to-[#ff7a00]'
                    : 'w-2.5 bg-slate-500 hover:bg-slate-200'
                }`}
              />
            ))}
          </div>
        </section>
      )}

      <div className="mx-auto mt-8 max-w-7xl px-4 sm:mt-12 sm:px-6 md:mt-16 md:px-10">
        <div className="flex items-center justify-between mb-8">
          <div className="border-l-4 border-[#ff3366] pl-4">
            <p className="mb-1 text-[10px] font-black uppercase tracking-[0.25em] text-[#ff7a00]">
              Find your next movie
            </p>
            <h2 className="text-xl font-black tracking-wide text-white sm:text-3xl">
              Now Showing
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-8 lg:grid-cols-3 xl:grid-cols-4">
          {movies.map((movie) => (
            <div
              key={movie._id}
              className="group relative cursor-pointer overflow-hidden rounded-2xl border border-white/10 bg-[#12121a] shadow-xl transition-all duration-300 hover:-translate-y-1.5 hover:border-[#ff3366]/40 hover:shadow-[#ff3366]/10"
            >
              <Link
                to={`/movie/${movie._id}`}
                aria-label={`View ${movie.title}`}
                className="relative block aspect-[2/3] touch-manipulation select-none overflow-hidden bg-[#0a0a0f]"
              >
                <img
                  src={resolveMediaUrl(movie.posterUrl)}
                  alt={movie.title}
                  draggable="false"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                />

                <div className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#0a0a0f] via-[#0a0a0f]/80 to-transparent p-2.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100 sm:p-5">
                  <p className="mb-3 text-xs text-slate-300 line-clamp-4 sm:mb-4 sm:text-sm">
                    {movie.description}
                  </p>
                  <span className="w-full rounded-lg bg-gradient-to-r from-[#ff3366] to-[#ff7a00] py-2.5 text-center text-xs font-black tracking-wide text-white shadow-lg sm:py-3 sm:text-sm">
                    Get Tickets
                  </span>
                </div>
              </Link>

              <div className="p-3 sm:p-5">
                <h3 className="mb-1 truncate text-sm font-black tracking-wide text-white sm:text-lg">
                  {movie.title}
                </h3>
                <div className="mt-2 flex items-center justify-between gap-1 text-[10px] text-slate-400 sm:mt-3 sm:gap-2 sm:text-xs">
                  <span className="flex items-center font-medium">
                    ⏱ {movie.duration} min
                  </span>
                  <span className="rounded-md border border-[#ff3366]/25 bg-[#ff3366]/10 px-1.5 py-1 text-[9px] font-bold tracking-wide text-[#ff7a91] sm:px-2 sm:text-[10px]">
                    2D / IMAX
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <footer className="mt-20 border-t border-white/10 bg-[#0a0a0f]">
        <div className="mx-auto max-w-7xl px-6 py-10 md:px-10 md:py-12">
          <div className="flex items-center gap-4">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-white/15" />
            <Link
              to="/"
              className="flex shrink-0 items-center gap-2 text-lg font-black tracking-wide text-[#ff3366]"
            >
              <span aria-hidden="true">🎟️</span>
              <span>CinePulse</span>
            </Link>
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-white/15" />
          </div>

          <div
            role="group"
            aria-label="Social media"
            className="mt-7 flex justify-center gap-3"
          >
            <span title="Facebook" aria-label="Facebook" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-xl font-black text-slate-400 transition hover:bg-[#ff3366]/20 hover:text-[#ff7a00]">
              f
            </span>
            <span title="X" aria-label="X" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-lg font-medium text-slate-400 transition hover:bg-[#ff3366]/20 hover:text-[#ff7a00]">
              𝕏
            </span>
            <span title="Instagram" aria-label="Instagram" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-slate-400 transition hover:bg-[#ff3366]/20 hover:text-[#ff7a00]">
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.8" r="1" className="fill-current stroke-none" />
              </svg>
            </span>
            <span title="YouTube" aria-label="YouTube" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-slate-400 transition hover:bg-[#ff3366]/20 hover:text-[#ff7a00]">
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
                <path d="M22 8.2a3 3 0 0 0-2.1-2.1C18 5.6 12 5.6 12 5.6s-6 0-7.9.5A3 3 0 0 0 2 8.2a31 31 0 0 0-.5 3.8 31 31 0 0 0 .5 3.8 3 3 0 0 0 2.1 2.1c1.9.5 7.9.5 7.9.5s6 0 7.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-3.8 31 31 0 0 0-.5-3.8ZM10 15.2V8.8l5.5 3.2-5.5 3.2Z" />
              </svg>
            </span>
            <span title="Pinterest" aria-label="Pinterest" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-xl font-black text-slate-400 transition hover:bg-[#ff3366]/20 hover:text-[#ff7a00]">
              P
            </span>
            <span title="LinkedIn" aria-label="LinkedIn" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-base font-black tracking-tight text-slate-400 transition hover:bg-[#ff3366]/20 hover:text-[#ff7a00]">
              in
            </span>
          </div>

          <div className="mx-auto mt-7 max-w-4xl text-center">
            <p className="text-xs text-slate-400">
              © {new Date().getFullYear()} CinePulse. All rights reserved.
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              Movie titles, posters, and related artwork are the property of their respective
              owners. They are displayed for movie discovery and booking information.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
