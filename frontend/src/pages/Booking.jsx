import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';

export default function Booking() {
  const params = useParams();
  const movieId = params.movieId || params.id;

  const [searchParams] = useSearchParams();
  const showtime = searchParams.get('time') || params.showtime;

  const navigate = useNavigate();

  const [selectedSeats, setSelectedSeats] = useState([]);
  const [bookedSeats, setBookedSeats] = useState([]);
  const [movie, setMovie] = useState(null);
  const [timeLeft, setTimeLeft] = useState(300);
  const [timerActive, setTimerActive] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [seatResponse, movieResponse] = await Promise.all([
          axios.get(`http://localhost:5000/api/bookings/movie/${movieId}?time=${encodeURIComponent(showtime)}`),
          axios.get(`http://localhost:5000/api/movies/${movieId}`)
        ]);
        setBookedSeats(seatResponse.data);
        setMovie(movieResponse.data);
      } catch (error) {
        console.error("Error fetching booking data:", error);
      }
    };
    if (movieId && showtime) {
      fetchData();
    }
  }, [movieId, showtime]);

  useEffect(() => {
    let interval = null;
    if (timerActive && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && timerActive) {
      toast.error("Session expired. Your seats have been released.");
      setSelectedSeats([]);
      setTimerActive(false);
      setTimeLeft(300);
    }
    return () => clearInterval(interval);
  }, [timerActive, timeLeft]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const rows = ['A', 'B', 'C', 'D'];
  const cols = [1, 2, 3, 4, 5, 6, 7, 8];
  const ticketPrice = movie?.price || 150;

  const handleSeatClick = async (seatId) => {
    if (bookedSeats.includes(seatId)) return;

    const token = localStorage.getItem('token');
    if (!token) {
      toast.error("Please log in to select seats.");
      navigate('/login');
      return;
    }

    const isAlreadySelected = selectedSeats.includes(seatId);

    if (isAlreadySelected) {
      setSelectedSeats((prev) => {
        const updated = prev.filter((seat) => seat !== seatId);
        if (updated.length === 0) {
          setTimerActive(false);
          setTimeLeft(300);
        }
        return updated;
      });

      try {
        await axios.delete('http://localhost:5000/api/bookings/lock', {
          headers: { Authorization: `Bearer ${token}` },
          data: { movieId, showtime, seatId }
        });
      } catch (error) {
        console.error("Background unlock failed:", error);
      }
    } else {
      setSelectedSeats((prev) => [...prev, seatId]);
      if (!timerActive) setTimerActive(true);

      try {
        await axios.post(
          'http://localhost:5000/api/bookings/lock',
          { movieId, showtime, seatId },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } catch (error) {
        setSelectedSeats((prev) => prev.filter((seat) => seat !== seatId));
        toast.error(error.response?.data?.error || "Seat was just taken by another user.");
      }
    }
  };

  const handleCheckout = async () => {
    if (selectedSeats.length === 0) return toast.error("Please select at least one seat.");

    const token = localStorage.getItem('token');
    if (!token) {
      toast.error("Please log in to book seats.");
      return navigate('/login');
    }

    setIsSubmitting(true);
    try {
      const bookingData = {
        movieId,
        showtime,
        seats: selectedSeats,
        totalPrice: selectedSeats.length * ticketPrice
      };

      await axios.post('http://localhost:5000/api/bookings', bookingData, {
        headers: { Authorization: `Bearer ${token}` }
      });

      toast.success(`Booked seats: ${selectedSeats.join(', ')}!`);
      navigate('/my-tickets');
    } catch (error) {
      console.error("Booking failed:", error);
      toast.error(error.response?.data?.error || "Booking failed. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 md:p-8 mt-10 text-white">
      <div className="flex justify-between items-center mb-8 border-b border-white/10 pb-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold">Select Your Seats</h1>
          {movie && (
            <p className="text-slate-400 text-sm mt-1">
              {movie.title} • <span className="text-[#ff7a00] font-semibold">{showtime}</span>
            </p>
          )}
        </div>

        {timerActive && (
          <div className="bg-red-600/20 border border-red-500 text-red-400 px-4 py-2 rounded font-mono text-lg font-bold">
            Time Left: {formatTime(timeLeft)}
          </div>
        )}
      </div>

      {/* Seat Grid Container */}
      <div className="bg-[#12121a] border border-white/10 rounded-2xl p-6 md:p-10 mb-8 flex flex-col items-center shadow-2xl">
        {/* Screen */}
        <div className="w-3/4 mb-10 flex flex-col items-center">
          <div className="w-full h-3 border-t-4 border-[#ff7a00] rounded-t-[50%] opacity-70 shadow-[0_-8px_25px_rgba(255,122,0,0.4)]"></div>
          <p className="text-[10px] text-slate-500 tracking-[0.4em] uppercase mt-3">Screen</p>
        </div>

        {/* Seats with Row Labels & Center Aisle */}
        <div className="flex flex-col items-center gap-4">
          {rows.map((row) => (
            <div key={row} className="flex items-center gap-3 md:gap-4">
              <span className="w-5 text-xs font-bold text-slate-500 text-right">{row}</span>

              {cols.map((col) => {
                const seatId = `${row}${col}`;
                const isBooked = bookedSeats.includes(seatId);
                const isSelected = selectedSeats.includes(seatId);

                let seatClass = "bg-[#1a1a26] text-slate-400 border border-white/10 hover:border-[#ff3366]/50 hover:text-white cursor-pointer";
                if (isBooked) {
                  seatClass = "bg-[#0a0a0f] text-slate-700 border border-white/5 cursor-not-allowed opacity-40";
                } else if (isSelected) {
                  seatClass = "bg-[#ff3366] text-white shadow-[0_0_20px_rgba(255,51,102,0.6)] border border-[#ff3366]";
                }

                return (
                  <button
                    key={seatId}
                    disabled={isBooked}
                    onClick={() => handleSeatClick(seatId)}
                    className={`w-10 h-10 md:w-12 md:h-12 rounded-t-xl rounded-b-md flex items-center justify-center text-xs font-black transition-colors duration-100 ${seatClass} ${col === 4 ? 'mr-6 md:mr-10' : ''}`}
                  >
                    {seatId}
                  </button>
                );
              })}

              <span className="w-5 text-xs font-bold text-slate-500 text-left">{row}</span>
            </div>
          ))}
        </div>

        {/* Seat Status Legend */}
        <div className="flex flex-wrap justify-center gap-8 mt-8 pt-6 border-t border-white/10 w-full text-xs text-slate-400 tracking-wider uppercase">
          <div className="flex items-center gap-2.5">
            <span className="w-5 h-5 rounded-t-md rounded-b-sm bg-[#1a1a26] border border-white/10 inline-block"></span>
            Available
          </div>
          <div className="flex items-center gap-2.5">
            <span className="w-5 h-5 rounded-t-md rounded-b-sm bg-[#ff3366] shadow-[0_0_12px_rgba(255,51,102,0.6)] inline-block"></span>
            Selected
          </div>
          <div className="flex items-center gap-2.5">
            <span className="w-5 h-5 rounded-t-md rounded-b-sm bg-[#0a0a0f] border border-white/5 opacity-40 inline-block"></span>
            Booked
          </div>
        </div>
      </div>

      {/* Checkout Bar */}
      <div className="bg-[#12121a] border border-white/10 p-6 rounded-xl flex flex-col sm:flex-row justify-between items-center gap-4">
        <div>
          <p className="text-gray-400 text-sm">
            Selected Seats: <span className="text-white font-bold">{selectedSeats.join(', ') || 'None'}</span>
          </p>
          <p className="text-2xl font-bold text-green-400 mt-1">
            Total: ₹{selectedSeats.length * ticketPrice}
          </p>
        </div>
        <button
          onClick={handleCheckout}
          disabled={isSubmitting || selectedSeats.length === 0}
          className="bg-red-600 px-8 py-3 rounded text-lg font-bold hover:bg-red-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? 'Booking...' : 'Proceed to Checkout'}
        </button>
      </div>
    </div>
  );
}