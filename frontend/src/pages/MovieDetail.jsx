import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';

// Parse YYYY-MM-DD in local time so dates never shift by timezone
function formatDateParts(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return { dayName: '', dayNum: isoDate, fullLabel: isoDate };
  const dateObj = new Date(y, m - 1, d);
  return {
    dayName: dateObj.toLocaleDateString('en-US', { weekday: 'short' }),
    dayNum: dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    fullLabel: dateObj.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
  };
}

export default function MovieDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState('');

  useEffect(() => {
    const fetchMovie = async () => {
      try {
        const response = await axios.get(`http://localhost:5000/api/movies/${id}`);
        const data = response.data;
        setMovie(data);

        const schedules = Array.isArray(data.schedules) ? data.schedules : [];
        const dates = [...new Set(schedules.map((s) => s.date).filter(Boolean))].sort();
        if (dates.length > 0) {
          setSelectedDate(dates[0]);
        }
      } catch (error) {
        console.error('Error fetching movie data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchMovie();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center text-white">
        Loading...
      </div>
    );
  }

  if (!movie) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center text-white">
        Movie not found.
      </div>
    );
  }

  const schedules = Array.isArray(movie.schedules) ? movie.schedules : [];
  const availableDates = [...new Set(schedules.map((s) => s.date).filter(Boolean))].sort();

  // Filter slots for the currently selected date and group by screen
  const slotsForSelectedDate = schedules.filter((s) => s.date === selectedDate);
  const screensMap = new Map();
  slotsForSelectedDate.forEach((slot) => {
    const existing = screensMap.get(slot.screen) || [];
    const merged = [...new Set([...existing, ...(slot.showtimes || [])])];
    screensMap.set(slot.screen, merged);
  });
  const screensForSelectedDate = Array.from(screensMap.entries());

  return (
    <div className="min-h-screen bg-[#0a0a0f] pt-24 pb-20 flex justify-center text-white px-4">
      <div className="bg-[#12121a] border border-white/10 max-w-5xl w-full p-6 md:p-10 rounded-2xl shadow-2xl flex flex-col md:flex-row gap-10">
        <img
          src={movie.posterUrl}
          alt={movie.title}
          className="w-full md:w-[320px] h-auto rounded-xl object-cover shadow-xl"
        />

        <div className="flex-1 flex flex-col justify-center">
          <h1 className="text-4xl md:text-5xl font-black mb-3">{movie.title}</h1>

          {/* Duration + Selected Date + Screen Count Row */}
          <div className="flex flex-wrap items-center gap-3 text-sm font-bold mb-6">
            <span className="text-[#ff3366]">{movie.duration} mins</span>
            {selectedDate && (
              <>
                <span className="text-slate-600">•</span>
                <span className="text-[#ff7a00]">
                  Date: {formatDateParts(selectedDate).fullLabel}
                </span>
              </>
            )}
            <span className="text-slate-600">•</span>
            <span className="bg-white/5 border border-white/10 px-2.5 py-0.5 rounded text-slate-300 text-xs">
              {screensForSelectedDate.length}{' '}
              {screensForSelectedDate.length === 1 ? 'Screen' : 'Screens'} Available
            </span>
          </div>

          <p className="text-slate-300 text-base md:text-lg mb-8 leading-relaxed">
            {movie.description}
          </p>

          {/* Admin-Defined Date Selector */}
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-3">
            Select Date
          </h2>
          {availableDates.length > 0 ? (
            <div className="flex flex-wrap gap-3 mb-8">
              {availableDates.map((iso) => {
                const { dayName, dayNum } = formatDateParts(iso);
                const active = selectedDate === iso;
                return (
                  <button
                    key={iso}
                    onClick={() => setSelectedDate(iso)}
                    className={`px-4 py-2.5 rounded-xl border text-center transition-colors ${
                      active
                        ? 'bg-[#ff3366] border-[#ff3366] text-white shadow-[0_0_20px_rgba(255,51,102,0.4)]'
                        : 'bg-[#1a1a26] border-white/10 text-slate-400 hover:border-[#ff3366]/50 hover:text-white'
                    }`}
                  >
                    <div className="text-[10px] uppercase tracking-wider font-bold">{dayName}</div>
                    <div className="text-sm font-black">{dayNum}</div>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-slate-400 italic text-sm mb-8">
              No show dates scheduled yet. Edit this movie in Admin to add dates.
            </p>
          )}

          {/* Screens & Showtimes for the Selected Date */}
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4 border-b border-white/10 pb-2">
            Select Screen & Showtime
          </h2>

          {screensForSelectedDate.length > 0 ? (
            <div className="flex flex-col gap-5">
              {screensForSelectedDate.map(([screenName, times], sIdx) => (
                <div key={sIdx} className="bg-[#1a1a26]/70 border border-white/10 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#ff7a00]"></span>
                      {screenName}
                    </span>
                    <span className="text-xs text-slate-400">₹{movie.price || 150} / seat</span>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {times.map((time, tIdx) => (
                      <button
                        key={tIdx}
                        onClick={() =>
                          navigate(
                            `/book/${movie._id}?date=${encodeURIComponent(
                              selectedDate
                            )}&screen=${encodeURIComponent(screenName)}&time=${encodeURIComponent(
                              time
                            )}`
                          )
                        }
                        className="bg-[#12121a] border border-white/10 hover:border-[#ff3366] hover:text-[#ff3366] text-white font-bold px-4 py-2 rounded-lg text-sm transition-colors"
                      >
                        {time}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-400 italic text-sm">
              No screens or showtimes available for this date.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}