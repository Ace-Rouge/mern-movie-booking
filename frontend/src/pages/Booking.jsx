import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';

export default function Booking() {
  const params = useParams();
  const movieId = params.movieId || params.id;

  const [searchParams] = useSearchParams();
  const showtime = searchParams.get('time') || '';
  const date = searchParams.get('date') || new Date().toISOString().split('T')[0];
  const screen = searchParams.get('screen') || 'Screen 1';

  const navigate = useNavigate();

  const [selectedSeats, setSelectedSeats] = useState([]);
  const [previewSeat, setPreviewSeat] = useState(null);
  const [bookedSeats, setBookedSeats] = useState([]);

  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  // 5-minute countdown timer
  const [timeLeft, setTimeLeft] = useState(300);
  const [timerActive, setTimerActive] = useState(false);

  // Fetch booked seats and movie info in parallel
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [seatRes, movieRes] = await Promise.all([
          axios.get(
            `http://localhost:5000/api/bookings/movie/${movieId}?time=${encodeURIComponent(
              showtime
            )}&date=${encodeURIComponent(date)}&screen=${encodeURIComponent(screen)}`
          ),
          axios.get(`http://localhost:5000/api/movies/${movieId}`),
        ]);
        setBookedSeats(Array.isArray(seatRes.data) ? seatRes.data : []);
        setMovie(movieRes.data);
      } catch (error) {
        console.error('Error loading auditorium:', error);
        toast.error('Failed to load seat map.');
      } finally {
        setLoading(false);
      }
    };

    if (movieId) fetchData();
  }, [movieId, showtime, date, screen]);

  // Countdown timer
  useEffect(() => {
    if (!timerActive) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setSelectedSeats([]);
          setPreviewSeat(null);
          setTimerActive(false);
          toast.error('Session expired. Your reserved seats were released.');
          return 300;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timerActive]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const rows = ['A', 'B', 'C', 'D', 'E'];
  const cols = [1, 2, 3, 4, 5, 6, 7, 8];

  const getSeatPerspective = (seatId) => {
    if (!seatId) return null;
    const rowLetter = seatId.charAt(0);
    const colNum = parseInt(seatId.slice(1), 10) || 4;

    const rowIndex = Math.max(0, rows.indexOf(rowLetter)); // 0 = Front (A), 4 = Back (E)
    const centerCol = (cols.length + 1) / 2; // 4.5
    const colOffset = colNum - centerCol; // -3.5 (far left) to +3.5 (far right)

    // Closer rows make the screen larger and tilted upward; back rows show more auditorium depth
    const scale = 1.18 - rowIndex * 0.105;
    const rotateX = 18 - rowIndex * 4;
    const rotateY = -colOffset * 4.5;
    const translateX = -colOffset * 10;

    const distanceLabel =
      rowIndex === 0
        ? 'Front Row • Close-Up'
        : rowIndex === 1
        ? 'Near Front • Wide View'
        : rowIndex === 2
        ? 'Center Row • Optimal Eye-Level'
        : rowIndex === 3
        ? 'Mid-Rear • Balanced View'
        : 'Back Row • Full Hall Overview';

    const angleLabel =
      Math.abs(colOffset) <= 1
        ? 'Dead Center'
        : colOffset < 0
        ? 'Left Angle'
        : 'Right Angle';

    return { scale, rotateX, rotateY, translateX, distanceLabel, angleLabel, rowIndex };
  };

  // Instant optimistic seat toggle (updates UI before network finishes)
  const handleSeatClick = async (seatId) => {
    if (bookedSeats.includes(seatId)) return;

    const token = sessionStorage.getItem('token');
    if (!token) {
      toast.error('Please log in to select seats.');
      navigate('/login');
      return;
    }

    const isAlreadySelected = selectedSeats.includes(seatId);

    if (isAlreadySelected) {
      setSelectedSeats((prev) => {
        const updated = prev.filter((s) => s !== seatId);
        if (updated.length === 0) {
          setTimerActive(false);
          setTimeLeft(300);
        }
        return updated;
      });

      setPreviewSeat((prev) => {
        if (prev !== seatId) return prev;
        const remaining = selectedSeats.filter((s) => s !== seatId);
        return remaining.length > 0 ? remaining[remaining.length - 1] : null;
      });

      axios
        .delete('http://localhost:5000/api/bookings/lock', {
          headers: { Authorization: `Bearer ${token}` },
          data: { movieId, date, screen, showtime, seatId },
        })
        .catch((err) => console.error('Background unlock failed:', err));
    } else {
      setSelectedSeats((prev) => [...prev, seatId]);
      setPreviewSeat(seatId);
      if (!timerActive) setTimerActive(true);

      axios
        .post(
          'http://localhost:5000/api/bookings/lock',
          { movieId, date, screen, showtime, seatId },
          { headers: { Authorization: `Bearer ${token}` } }
        )
        .catch((error) => {
          // Revert only if another user locked it first
          setSelectedSeats((prev) => prev.filter((s) => s !== seatId));
          setPreviewSeat((prev) => (prev === seatId ? null : prev));
          toast.error(error.response?.data?.error || 'Seat is unavailable.');
        });
    }
  };

  const handleCheckout = async () => {
    if (selectedSeats.length === 0 || isCheckingOut) return;

    const token = sessionStorage.getItem('token');
    if (!token) {
      toast.error('Please log in to book tickets.');
      navigate('/login');
      return;
    }

    setIsCheckingOut(true);
    try {
      const bookingData = {
        movieId,
        date,
        screen,
        showtime,
        seats: selectedSeats,
        totalPrice: selectedSeats.length * (movie?.price || 150),
      };

      await axios.post('http://localhost:5000/api/bookings', bookingData, {
        headers: { Authorization: `Bearer ${token}` },
      });

      toast.success(`Booked ${selectedSeats.join(', ')}!`);
      navigate('/my-tickets');
    } catch (error) {
      console.error('Booking failed:', error);
      toast.error(error.response?.data?.error || 'Failed to process booking.');
      setIsCheckingOut(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center text-[#ff3366] text-sm font-bold uppercase tracking-[0.3em]">
        Loading Auditorium...
      </div>
    );
  }

  const ticketPrice = movie?.price || 150;

  return (
    <div className="min-h-screen bg-[#0a0a0f] pt-16 pb-32 px-4 text-white flex flex-col items-center">
      {/* Header */}
      <div className="max-w-4xl w-full flex flex-col md:flex-row justify-between items-center mb-8 border-b border-white/10 pb-5 gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black uppercase tracking-wider">
            {movie?.title || 'Select Your Seats'}
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            <span className="text-white font-semibold">{date}</span> •{' '}
            <span className="text-[#ff3366] font-semibold">{screen}</span> •{' '}
            <span className="text-[#ff7a00] font-semibold">{showtime}</span>
          </p>
        </div>

        {timerActive && (
          <div className="bg-[#ff3366]/15 border border-[#ff3366] text-[#ff3366] px-4 py-2 rounded-lg font-mono text-lg font-bold">
            Time Left: {formatTime(timeLeft)}
          </div>
        )}
      </div>

      {/* Screen + Seat Grid Container */}
      <div className="bg-[#12121a] p-6 md:p-10 rounded-3xl border border-white/10 max-w-4xl w-full flex flex-col items-center shadow-2xl">
        {/* Curved Screen Graphic */}
        <div className="w-full max-w-xl mb-12 flex flex-col items-center">
          <div className="w-[85%] h-3 border-t-4 border-[#ff7a00] rounded-t-[50%] opacity-70 shadow-[0_-8px_24px_rgba(255,122,0,0.35)]"></div>
          <p className="text-[10px] text-slate-500 tracking-[0.4em] uppercase mt-3">Screen</p>
        </div>

        {/* Seats */}
        <div className="flex flex-col items-center gap-3 md:gap-4">
          {rows.map((row) => (
            <div key={row} className="flex items-center gap-3 md:gap-5">
              {/* Row Alphabet Label */}
              <span className="w-6 text-center text-xs md:text-sm font-black text-[#ff7a00] uppercase select-none">
                {row}
              </span>

              <div className="flex gap-2.5 md:gap-4">
                {cols.map((col) => {
                  const seatId = `${row}${col}`;
                  const isBooked = bookedSeats.includes(seatId);
                  const isSelected = selectedSeats.includes(seatId);

                  let seatClass =
                    'bg-[#1a1a26] text-slate-400 border border-white/10 hover:border-[#ff3366] hover:text-white cursor-pointer';
                  if (isBooked) {
                    seatClass =
                      'bg-[#0a0a0f] text-slate-700 border border-white/5 cursor-not-allowed opacity-40';
                  } else if (isSelected) {
                    seatClass =
                      'bg-[#ff3366] text-white border border-[#ff3366] shadow-[0_0_15px_rgba(255,51,102,0.5)]';
                  }

                  return (
                    <button
                      key={seatId}
                      type="button"
                      disabled={isBooked}
                      onClick={() => handleSeatClick(seatId)}
                      className={`w-9 h-9 md:w-11 md:h-11 rounded-t-xl rounded-b-md flex items-center justify-center text-xs font-black transition-colors duration-100 select-none ${seatClass}`}
                    >
                      {seatId}
                    </button>
                  );
                })}
              </div>

              {/* Balancing spacer so the seat grid stays centered under the screen */}
              <span className="w-6" aria-hidden="true"></span>
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="flex gap-6 mt-10 pt-6 border-t border-white/10 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-t bg-[#1a1a26] border border-white/15 inline-block"></span>
            Available
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-t bg-[#ff3366] inline-block"></span>
            Selected
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-t bg-[#0a0a0f] border border-white/5 opacity-40 inline-block"></span>
            Booked
          </div>
        </div>
      </div>

      {/* Floating Mini Popup: Screen View From Selected Seat */}
      {previewSeat && (() => {
        const view = getSeatPerspective(previewSeat);
        if (!view) return null;

        return (
          <div className="fixed bottom-24 right-4 md:right-8 z-50 w-72 md:w-80 bg-[#12121a]/95 backdrop-blur-xl border border-white/15 rounded-2xl p-4 shadow-[0_12px_40px_rgba(0,0,0,0.85)]">
            {/* Popup Header */}
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-[#ff3366] text-white text-xs font-black tracking-wider">
                  {previewSeat}
                </span>
                <span className="text-[11px] font-bold uppercase tracking-widest text-slate-300">
                  Seat View
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSeat(null)}
                className="text-slate-400 hover:text-white text-xs font-bold px-1.5 py-0.5 rounded hover:bg-white/10 transition-colors"
                title="Close preview"
              >
                ✕
              </button>
            </div>

            {/* Simulated Auditorium Viewport */}
            <div
              className="relative h-36 w-full rounded-xl bg-gradient-to-b from-[#07070b] via-[#0e0e16] to-[#161622] border border-white/10 overflow-hidden flex flex-col items-center justify-center"
              style={{ perspective: '420px' }}
            >
              {/* Ambient Screen Glow */}
              <div className="absolute inset-x-6 top-3 h-20 bg-[#ff7a00]/15 blur-xl rounded-full pointer-events-none"></div>

              {/* Curved Cinema Screen From Seat Perspective */}
              <div
                className="w-44 h-24 rounded-md border-t-2 border-[#ff7a00] bg-[#1a1a26] shadow-[0_0_25px_rgba(255,122,0,0.35)] overflow-hidden relative transition-transform duration-300"
                style={{
                  transform: `translateX(${view.translateX}px) rotateX(${view.rotateX}deg) rotateY(${view.rotateY}deg) scale(${view.scale})`,
                }}
              >
                {movie?.posterUrl ? (
                  <img
                    src={movie.posterUrl}
                    alt={movie.title}
                    className="w-full h-full object-cover opacity-85"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                    {movie?.title || 'SCREEN'}
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-white/10"></div>
              </div>

              {/* Foreground Seat-Back Silhouettes (More rows visible when sitting further back) */}
              <div className="absolute bottom-0 inset-x-0 flex justify-center gap-1.5 px-3 pb-1 opacity-70 pointer-events-none">
                {Array.from({ length: 7 }).map((_, i) => (
                  <div
                    key={i}
                    style={{ height: `${10 + view.rowIndex * 3}px` }}
                    className="flex-1 bg-[#09090e] border-t border-white/10 rounded-t-md"
                  ></div>
                ))}
              </div>
            </div>

            {/* Viewing Angle & Distance Info */}
            <div className="mt-2.5 flex items-center justify-between text-[11px]">
              <span className="text-[#ff7a00] font-bold">{view.distanceLabel}</span>
              <span className="text-slate-400 font-semibold">{view.angleLabel}</span>
            </div>

            {/* Quick Switcher if Multiple Seats Are Selected */}
            {selectedSeats.length > 1 && (
              <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider mr-1">
                  Compare:
                </span>
                {selectedSeats.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setPreviewSeat(s)}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded transition-colors ${
                      previewSeat === s
                        ? 'bg-[#ff3366] text-white'
                        : 'bg-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* Fixed Checkout Footer */}
      <div className="fixed bottom-0 left-0 w-full bg-[#12121a]/95 border-t border-white/10 py-4 px-6 md:px-16 flex justify-between items-center z-40">
        <div>
          <p className="text-[10px] text-slate-400 uppercase tracking-widest">Selected Seats</p>
          <p className="text-base md:text-lg font-bold text-white">
            {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'None'}
          </p>
        </div>

        <div className="flex items-center gap-6">
          <div className="text-right">
            <p className="text-[10px] text-slate-400 uppercase tracking-widest">Total</p>
            <p className="text-xl md:text-2xl font-black text-[#ff7a00]">
              ₹{selectedSeats.length * ticketPrice}
            </p>
          </div>
          <button
            type="button"
            disabled={selectedSeats.length === 0 || isCheckingOut}
            onClick={handleCheckout}
            className="bg-gradient-to-r from-[#ff3366] to-[#ff7a00] px-6 md:px-8 py-3 rounded-lg text-xs md:text-sm uppercase tracking-widest font-bold hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isCheckingOut ? 'Booking...' : 'Proceed to Checkout'}
          </button>
        </div>
      </div>
    </div>
  );
}