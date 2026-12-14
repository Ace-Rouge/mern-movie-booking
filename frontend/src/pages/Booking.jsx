import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import SeatViewPreview from '../components/SeatViewPreview';
import { API_BASE_URL } from '../utils/api';


export default function Booking() {
  const params = useParams();
  const movieId = params.movieId || params.id;

  const [searchParams] = useSearchParams();
  const showtime = searchParams.get('time') || '';
  const date = searchParams.get('date') || '';
  const screen = searchParams.get('screen') || 'Screen 1';

  const navigate = useNavigate();

  const [movie, setMovie] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [bookedSeats, setBookedSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [seatPreview, setSeatPreview] = useState(null);

  // 5-Minute Seat Lock Countdown Timer
  const [timeLeft, setTimeLeft] = useState(300);
  const [timerActive, setTimerActive] = useState(false);

  // Demo QR Payment Modal & Molten Slider Reset State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [slideResetCount, setSlideResetCount] = useState(0);

  // Tier Prices (scales automatically from movie.price; defaults to ₹150 / ₹250 / ₹400)
  const basePrice = Number(movie?.price) || 150;
  const silverPrice = basePrice;
  const goldPrice = basePrice + 100;
  const platinumPrice = basePrice + 250;

  // Tiered Auditorium Layout matching the reference arrangement
  const seatTiers = [
    {
      name: 'Silver Tier',
      price: silverPrice,
      rows: ['A', 'B', 'C'],
      blocks: [
        [1, 2, 3, 4, 5],
        [6, 7, 8, 9, 10],
      ],
    },
    {
      name: 'Gold Tier',
      price: goldPrice,
      rows: ['D', 'E', 'F', 'G'],
      blocks: [
        [1, 2, 3],
        [4, 5, 6, 7, 8, 9],
        [10, 11, 12],
      ],
    },
    {
      name: 'Platinum Tier',
      price: platinumPrice,
      rows: ['H', 'I'],
      blocks: [
        [1, 2],
        [3, 4, 5, 6],
        [7, 8],
      ],
    },
  ];

  // Calculate price for an individual seat based on its row tier
  const getSeatPrice = (seatId) => {
    const rowLetter = seatId.charAt(0);
    if (['H', 'I'].includes(rowLetter)) return platinumPrice;
    if (['D', 'E', 'F', 'G'].includes(rowLetter)) return goldPrice;
    return silverPrice;
  };

  const totalAmount = selectedSeats.reduce((sum, seatId) => sum + getSeatPrice(seatId), 0);

  // Fetch movie info and already booked seats from MongoDB
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [seatResponse, moviesResponse] = await Promise.all([
          axios.get(
            `${API_BASE_URL}/api/bookings/movie/${movieId}?time=${encodeURIComponent(showtime)}`
          ),
          axios.get(`${API_BASE_URL}/api/movies`),
        ]);

        setBookedSeats(Array.isArray(seatResponse.data) ? seatResponse.data : []);

        const allMovies = Array.isArray(moviesResponse.data) ? moviesResponse.data : [];
        const foundMovie = allMovies.find((m) => m._id === movieId) || null;
        setMovie(foundMovie);
      } catch (error) {
        console.error('Error loading auditorium data:', error);
        toast.error('Failed to load seat map.');
      } finally {
        setLoading(false);
      }
    };

    if (movieId) {
      fetchData();
    }
  }, [movieId, showtime]);

  // 5-Minute Seat Reservation Countdown
  useEffect(() => {
    let interval = null;
    if (timerActive && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && timerActive) {
      toast.error('Reservation timer expired. Your seats have been released.');
      setSelectedSeats([]);
      setTimerActive(false);
      setTimeLeft(300);
      setShowPaymentModal(false);
      setSlideResetCount((c) => c + 1);
    }
    return () => clearInterval(interval);
  }, [timerActive, timeLeft]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const showSeatPreview = (seatId, event) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - 24);
    const height = 248;
    const gap = 12;
    let left = bounds.right + gap;

    if (left + width > window.innerWidth - gap) {
      left = bounds.left - width - gap;
    }
    if (left < gap) {
      left = Math.max(gap, Math.min(bounds.left + (bounds.width - width) / 2, window.innerWidth - width - gap));
    }

    const top = Math.max(
      gap,
      Math.min(bounds.top + bounds.height / 2 - height / 2, window.innerHeight - height - gap)
    );
    setSeatPreview({ seatId, left, top, width });
  };

  // Optimistic Seat Click Handler (Instant UI toggle + background MongoDB lock)
  const handleSeatClick = async (seatId) => {
    if (bookedSeats.includes(seatId)) return;

    const token = sessionStorage.getItem('token') || localStorage.getItem('token');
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

      try {
        await axios.delete(`${API_BASE_URL}/api/bookings/lock`, {
          headers: { Authorization: `Bearer ${token}` },
          data: { movieId, showtime, seatId },
        });
      } catch (error) {
        console.error('Background unlock failed:', error);
      }
    } else {
      setSelectedSeats((prev) => [...prev, seatId]);
      if (!timerActive) setTimerActive(true);

      try {
        await axios.post(
          `${API_BASE_URL}/api/bookings/lock`,
          { movieId, showtime, seatId },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } catch (error) {
        setSelectedSeats((prev) => prev.filter((s) => s !== seatId));
        toast.error(error.response?.data?.error || 'Seat was just reserved by another user.');
      }
    }
  };

  // Triggered when MoltenSlideButton reaches 100%
  const handleCheckout = () => {
    if (selectedSeats.length === 0) {
      toast.error('Please select at least one seat.');
      setSlideResetCount((c) => c + 1);
      return;
    }

    const token = sessionStorage.getItem('token') || localStorage.getItem('token');
    if (!token) {
      toast.error('Please log in to book seats.');
      navigate('/login');
      return;
    }

    setShowPaymentModal(true);
  };

  // Finalize Demo QR Payment & Save Booking to MongoDB
  const handleConfirmPayment = async () => {
    const token = sessionStorage.getItem('token') || localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    setIsProcessingPayment(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 900));

      const bookingData = {
        movieId,
        showtime,
        ...(date ? { date } : {}),
        ...(screen ? { screen } : {}),
        seats: selectedSeats,
        totalPrice: totalAmount,
      };

      await axios.post(`${API_BASE_URL}/api/bookings`, bookingData, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setShowPaymentModal(false);
      toast.success(`Payment verified! Booked ${selectedSeats.join(', ')}`);
      navigate('/my-tickets');
    } catch (error) {
      console.error('Booking failed:', error);
      toast.error(error.response?.data?.error || 'Payment failed. Please try again.');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // Offline SVG QR Matrix for Demo Payment Modal
  const renderDemoQrMatrix = (seedText) => {
    const size = 21;
    let hash = 0;
    for (let i = 0; i < seedText.length; i++) {
      hash = (hash * 31 + seedText.charCodeAt(i)) >>> 0;
    }

    const isFinder = (r, c) =>
      (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

    const cells = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (isFinder(r, c)) continue;
        if (r >= 8 && r <= 12 && c >= 8 && c <= 12) continue;
        const val = ((r * 17 + c * 31 + hash) ^ (r * c + 7)) % 5;
        if (val === 0 || val === 2) {
          cells.push(<rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#0a0a0f" />);
        }
      }
    }

    const finderCorners = [
      [0, 0],
      [size - 7, 0],
      [0, size - 7],
    ];

    return (
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full">
        <rect width={size} height={size} fill="#ffffff" />
        {finderCorners.map(([x, y], idx) => (
          <g key={idx} transform={`translate(${x}, ${y})`}>
            <rect width="7" height="7" fill="#0a0a0f" />
            <rect x="1" y="1" width="5" height="5" fill="#ffffff" />
            <rect x="2" y="2" width="3" height="3" fill="#0a0a0f" />
          </g>
        ))}
        {cells}
      </svg>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <div className="text-[#ff3366] tracking-[0.3em] text-sm uppercase font-bold animate-pulse">
          Preparing Auditorium...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] pt-10 pb-36 px-3 text-slate-100 flex flex-col items-center sm:px-6 sm:pt-20">
      {/* Main CinePulse Auditorium Card */}
      <div className="w-full max-w-4xl bg-[#12121a] border border-white/10 rounded-3xl p-3 sm:p-8 md:p-10 shadow-2xl">
        {/* Top Auditorium Header + Inline Legend */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
          <div>
            <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
              <h1 className="text-lg sm:text-2xl font-black tracking-wide text-white">
                {screen}
              </h1>
              {movie?.title && (
                <span className="max-w-full truncate rounded border border-[#ff3366]/30 bg-[#ff3366]/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-[#ff3366] sm:px-2.5 sm:text-[11px] sm:tracking-widest">
                  {movie.title}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Select seats for {showtime ? `${showtime} screening` : "tonight's screening"}
              {date ? ` • ${date}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-5 flex-wrap">
            {/* Live Lock Timer Badge when seats are held */}
            {timerActive && (
              <div className="bg-[#ff3366]/15 border border-[#ff3366]/40 text-[#ff3366] px-3 py-1 rounded-lg font-mono text-xs font-black tracking-wider">
                ⏱ {formatTime(timeLeft)}
              </div>
            )}

            {/* Status Legend */}
            <div className="flex items-center gap-3 text-[10px] text-slate-300 sm:gap-4 sm:text-xs">
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded bg-[#1a1a26] border border-white/25 inline-block" />
                <span>Available</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded bg-[#ff3366] border border-[#ff3366] shadow-[0_0_8px_rgba(255,51,102,0.6)] inline-block" />
                <span>Selected</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded bg-white/[0.04] border border-white/10 inline-block" />
                <span className="text-slate-500">Occupied</span>
              </div>
            </div>
          </div>
        </div>

        {/* Curved Screen Arc ("SCREEN THIS WAY") */}
        <div className="w-full max-w-xl mx-auto mt-6 mb-7 flex flex-col items-center sm:mt-8 sm:mb-10">
          <div className="w-full h-5 border-t-2 border-[#ff7a00]/70 rounded-t-[100%] shadow-[0_-10px_28px_rgba(255,122,0,0.22)]" />
          <p className="text-[10px] font-bold text-slate-400 tracking-[0.35em] uppercase -mt-1">
            Screen This Way
          </p>
        </div>

        {/* Tiered Seating Arrangement */}
        <div className="w-full overflow-x-auto overscroll-x-contain pb-2">
          <div className="min-w-[460px] flex flex-col gap-6 sm:min-w-[540px] sm:gap-7">
            {seatTiers.map((tier) => (
              <div key={tier.name} className="flex flex-col gap-2.5">
                {/* Tier Header & Per-Ticket Price */}
                <div className="flex items-center justify-between border-b border-white/10 pb-2 px-1">
                  <span className="text-xs sm:text-sm font-bold tracking-wide text-slate-200">
                    {tier.name}
                  </span>
                  <span className="text-xs font-semibold text-[#ff7a00]">
                    ₹{tier.price} / ticket
                  </span>
                </div>

                {/* Rows inside this Tier */}
                <div className="flex flex-col gap-2.5 pt-1">
                  {tier.rows.map((row) => (
                    <div key={row} className="flex items-center justify-between gap-2 sm:gap-3">
                      {/* Left Row Label */}
                      <span className="w-5 text-left text-xs font-bold text-slate-500 select-none">
                        {row}
                      </span>

                      {/* Seat Blocks Separated by Aisles */}
                      <div className="flex items-center justify-center gap-3 sm:gap-8">
                        {tier.blocks.map((block, blockIdx) => (
                          <div key={blockIdx} className="flex items-center gap-1 sm:gap-2">
                            {block.map((col) => {
                              const seatId = `${row}${col}`;
                              const isBooked = bookedSeats.includes(seatId);
                              const isSelected = selectedSeats.includes(seatId);

                              let seatStyle =
                                'bg-[#1a1a26] text-slate-200 border border-white/15 hover:border-[#ff3366] hover:text-white cursor-pointer hover:-translate-y-0.5';
                              if (isBooked) {
                                seatStyle =
                                  'bg-white/[0.03] text-slate-600 border border-white/5 cursor-not-allowed';
                              } else if (isSelected) {
                                seatStyle =
                                  'bg-[#ff3366] text-white border border-[#ff3366] shadow-[0_0_16px_rgba(255,51,102,0.65)] scale-105 cursor-pointer';
                              }

                              return (
                                <button
                                  key={seatId}
                                  type="button"
                                  disabled={isBooked}
                                  onClick={() => handleSeatClick(seatId)}
                                  onMouseEnter={(event) => showSeatPreview(seatId, event)}
                                  onMouseLeave={() => setSeatPreview(null)}
                                  onFocus={(event) => showSeatPreview(seatId, event)}
                                  onBlur={() => setSeatPreview(null)}
                                  title={`${seatId} • ${tier.name} (₹${tier.price})`}
                                  className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center text-[10px] sm:text-xs font-bold transition-all duration-150 ${seatStyle}`}
                                >
                                  {col}
                                </button>
                              );
                            })}
                          </div>
                        ))}
                      </div>

                      {/* Right Row Label */}
                      <span className="w-5 text-right text-xs font-bold text-slate-500 select-none">
                        {row}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Fixed CinePulse Checkout Bar with Molten Slide Button */}
      <div className="fixed bottom-0 left-0 z-40 flex w-full flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#12121a]/95 px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-10px_40px_rgba(0,0,0,0.8)] backdrop-blur-xl sm:gap-4 sm:px-4 sm:py-4 md:px-16">
        <div className="min-w-0 max-w-[40%] sm:max-w-none">
          <p className="text-[10px] text-slate-400 uppercase tracking-widest">
            Selected Seats ({selectedSeats.length})
          </p>
          <p className="truncate text-sm font-black tracking-wide text-white sm:text-lg">
            {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'None'}
          </p>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-5 md:gap-8">
          <div className="text-right">
            <p className="text-[10px] text-slate-400 uppercase tracking-widest">Total Payable</p>
            <p className="text-lg font-black text-[#ff7a00] sm:text-2xl">₹{totalAmount}</p>
          </div>

          <button
            type="button"
            disabled={selectedSeats.length === 0}
            onClick={handleCheckout}
            className={`whitespace-nowrap rounded-xl px-3 py-3 text-[10px] font-black uppercase tracking-[0.08em] transition-all sm:px-7 sm:py-3.5 sm:text-sm sm:tracking-widest ${
              selectedSeats.length === 0
                ? 'bg-white/5 border border-white/10 text-slate-500 cursor-not-allowed'
                : 'bg-gradient-to-r from-[#ff3366] to-[#ff7a00] text-white shadow-[0_0_24px_rgba(255,51,102,0.4)] hover:opacity-95 hover:scale-[1.02] cursor-pointer'
            }`}
          >
            {selectedSeats.length > 0 ? `Proceed to Pay • ₹${totalAmount}` : 'Select Seats'}
          </button>
        </div>
      </div>

      {/* Demo QR Payment Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#12121a] border border-white/15 rounded-3xl max-w-md w-full p-6 md:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.9)] text-white relative">
            <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-5">
              <div>
                <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#ff7a00]">
                  Demo Checkout
                </span>
                <h2 className="text-xl font-black uppercase tracking-wider mt-0.5">
                  Scan QR to Pay
                </h2>
              </div>
              <button
                type="button"
                disabled={isProcessingPayment}
                onClick={() => {
                  setShowPaymentModal(false);
                  setSlideResetCount((c) => c + 1);
                }}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-[#0a0a0f] border border-white/10 rounded-2xl p-4 mb-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-black uppercase tracking-wide text-white truncate">
                  {movie?.title || 'Movie Ticket'}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {showtime} • Seats:{' '}
                  <span className="text-[#ff3366] font-bold">{selectedSeats.join(', ')}</span>
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[10px] text-slate-500 uppercase tracking-widest">Payable</p>
                <p className="text-2xl font-black text-[#ff7a00]">₹{totalAmount}</p>
              </div>
            </div>

            <div className="flex flex-col items-center mb-6">
              <div className="relative w-48 h-48 bg-white p-3.5 rounded-2xl shadow-[0_0_30px_rgba(255,51,102,0.25)]">
                {renderDemoQrMatrix(`${movieId}-${showtime}-${selectedSeats.join(',')}-${totalAmount}`)}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className="px-2 py-0.5 rounded bg-[#12121a] text-[#ff3366] text-[10px] font-black tracking-widest border border-white/20 shadow">
                    PAY
                  </span>
                </div>
              </div>
              <p className="text-xs font-mono text-slate-400 mt-3">
                UPI ID: <span className="text-white font-bold">cinepulse.demo@upi</span>
              </p>
              <p className="text-[10px] uppercase tracking-widest text-slate-500 mt-1">
                GPay • PhonePe • Paytm • BHIM (Demo Mode)
              </p>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                disabled={isProcessingPayment}
                onClick={() => {
                  setShowPaymentModal(false);
                  setSlideResetCount((c) => c + 1);
                }}
                className="flex-1 py-3 rounded-xl border border-white/15 text-xs font-bold uppercase tracking-widest text-slate-300 hover:bg-white/5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isProcessingPayment}
                onClick={handleConfirmPayment}
                className="flex-[2] py-3 rounded-xl bg-gradient-to-r from-[#ff3366] to-[#ff7a00] text-white text-xs font-black uppercase tracking-widest shadow-[0_0_20px_rgba(255,51,102,0.4)] hover:opacity-95 transition-opacity disabled:opacity-50 cursor-pointer"
              >
                {isProcessingPayment ? 'Verifying Payment...' : `I Have Paid ₹${totalAmount}`}
              </button>
            </div>
          </div>
        </div>
      )}
      <SeatViewPreview preview={seatPreview} />
    </div>
  );
}