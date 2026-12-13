import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import RadialShareButton from '../components/RadialShareButton';
import { API_BASE_URL, resolveMediaUrl } from '../utils/api';

export default function MyTickets() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchTickets = async () => {
      const token = sessionStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      try {
        const response = await axios.get(`${API_BASE_URL}/api/bookings/my-tickets`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setTickets(Array.isArray(response.data) ? response.data : []);
      } catch (error) {
        console.error('Error fetching tickets:', error);
        toast.error(error.response?.data?.error || 'Failed to load your tickets.');
      } finally {
        setLoading(false);
      }
    };

    fetchTickets();
  }, [navigate]);

  const handleCancel = async (bookingId) => {
    if (!window.confirm('Cancel this ticket? Your seats will be released immediately.')) return;

    try {
      const token = sessionStorage.getItem('token');
      await axios.delete(`${API_BASE_URL}/api/bookings/${bookingId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success('Ticket cancelled and seats released.');
      setTickets((prev) => prev.filter((t) => t._id !== bookingId));
    } catch (error) {
      console.error('Cancel error:', error);
      toast.error(error.response?.data?.error || 'Failed to cancel ticket.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f]">
        <div className="text-[#ff3366] tracking-[0.3em] text-sm uppercase font-bold animate-pulse">
          Loading Wallet...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] pt-20 pb-20 px-4 md:px-16 text-white">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-4xl font-black tracking-widest uppercase mb-2 border-l-4 border-[#ff3366] pl-4">
          My Tickets
        </h1>
        <p className="text-slate-400 tracking-widest text-sm mb-12 uppercase pl-5">
          Your cinematic journey
        </p>

        {tickets.length === 0 ? (
          <div className="text-center bg-[#12121a] border border-white/10 p-16 rounded-2xl">
            <p className="text-2xl font-bold tracking-widest mb-6">No tickets found</p>
            <Link
              to="/"
              className="bg-gradient-to-r from-[#ff3366] to-[#ff7a00] px-8 py-3 rounded-lg font-bold uppercase tracking-widest text-sm inline-block"
            >
              Browse Movies
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {tickets.map((ticket) => (
              <div
                key={ticket._id}
                className="bg-[#12121a] border border-white/10 flex flex-col md:flex-row rounded-xl overflow-visible shadow-2xl border-l-4 border-l-[#ff7a00]"
              >
                <div className="w-full md:w-1/3 h-52 md:h-auto bg-[#1a1a26] overflow-hidden rounded-t-xl md:rounded-l-lg md:rounded-tr-none">
                  {ticket.movie?.posterUrl && (
                    <img
                      src={resolveMediaUrl(ticket.movie.posterUrl)}
                      alt={ticket.movie?.title || 'Movie Poster'}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                <div className="p-6 md:p-8 flex-1 flex flex-col justify-between">
                  <div>
                    <h2 className="text-2xl font-black uppercase tracking-widest text-[#ff3366] mb-1">
                      {ticket.movie?.title || 'Movie Ticket'}
                    </h2>
                    <p className="text-xs text-[#ff7a00] tracking-[0.2em] uppercase font-bold mb-6">
                      {ticket.screen || 'Screen 1'}
                      {ticket.date ? ` • ${ticket.date}` : ''}
                    </p>

                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-widest">Showtime</p>
                        <p className="font-bold text-lg">{ticket.showtime}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-widest">Seats</p>
                        <p className="font-bold text-[#ff7a00] text-lg">
                          {Array.isArray(ticket.seats) ? ticket.seats.join(', ') : ''}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-auto border-t border-dashed border-white/20 pt-4 flex justify-between items-end gap-3">
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase tracking-widest">
                        Booked: {new Date(ticket.bookingDate).toLocaleDateString()}
                      </p>
                      <p className="text-xs text-slate-500 uppercase tracking-widest">Total Paid</p>
                      <p className="text-xl font-bold text-green-400">₹{ticket.totalPrice}</p>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <p className="text-[10px] text-slate-500 tracking-wider font-mono">
                        ID: {ticket._id.slice(-8).toUpperCase()}
                      </p>
                      <div className="flex items-center gap-2">
                        <RadialShareButton ticket={ticket} />
                        <button
                          onClick={() => handleCancel(ticket._id)}
                          className="text-[10px] bg-transparent border border-red-500/50 text-red-400 hover:bg-red-500 hover:text-white transition-colors px-3 py-1 rounded tracking-widest uppercase font-bold"
                        >
                          Cancel Ticket
                        </button>
                      </div>
                    </div>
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