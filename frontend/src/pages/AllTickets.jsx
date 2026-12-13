import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { API_BASE_URL, resolveMediaUrl } from '../utils/api';

export default function AllTickets() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchAllTickets = async () => {
      const token = sessionStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      try {
        const response = await axios.get(`${API_BASE_URL}/api/bookings/all`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setTickets(Array.isArray(response.data) ? response.data : []);
      } catch (error) {
        console.error('Error fetching all user tickets:', error);
        toast.error(error.response?.data?.error || 'Failed to load user tickets.');
        if (error.response?.status === 403) {
          navigate('/');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchAllTickets();
  }, [navigate]);

  const filteredTickets = tickets.filter((t) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;

    const userName = (t.user?.name || '').toLowerCase();
    const userEmail = (t.user?.email || '').toLowerCase();
    const movieTitle = (t.movie?.title || '').toLowerCase();
    const screen = (t.screen || '').toLowerCase();
    const date = (t.date || '').toLowerCase();
    const ticketId = (t._id || '').toLowerCase();
    const seats = Array.isArray(t.seats) ? t.seats.join(' ').toLowerCase() : '';

    return (
      userName.includes(q) ||
      userEmail.includes(q) ||
      movieTitle.includes(q) ||
      screen.includes(q) ||
      date.includes(q) ||
      ticketId.includes(q) ||
      seats.includes(q)
    );
  });

  const totalRevenue = tickets.reduce((sum, t) => sum + (Number(t.totalPrice) || 0), 0);
  const totalSeats = tickets.reduce(
    (sum, t) => sum + (Array.isArray(t.seats) ? t.seats.length : 0),
    0
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f]">
        <div className="text-[#ff3366] tracking-[0.3em] text-sm uppercase font-bold animate-pulse">
          Loading All Bookings...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] pt-16 pb-20 px-4 md:px-16 text-white">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <h1 className="text-4xl font-black tracking-widest uppercase mb-2 border-l-4 border-[#ff3366] pl-4">
          All User Tickets
        </h1>
        <p className="text-slate-400 tracking-widest text-sm mb-8 uppercase pl-5">
          Master Booking Ledger
        </p>

        {/* Summary Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="bg-[#12121a] border border-white/10 rounded-xl p-5">
            <p className="text-[10px] text-slate-400 uppercase tracking-widest mb-1">
              Total Bookings
            </p>
            <p className="text-3xl font-black text-white">{tickets.length}</p>
          </div>
          <div className="bg-[#12121a] border border-white/10 rounded-xl p-5">
            <p className="text-[10px] text-slate-400 uppercase tracking-widest mb-1">
              Total Seats Sold
            </p>
            <p className="text-3xl font-black text-[#ff7a00]">{totalSeats}</p>
          </div>
          <div className="bg-[#12121a] border border-white/10 rounded-xl p-5">
            <p className="text-[10px] text-slate-400 uppercase tracking-widest mb-1">
              Total Revenue
            </p>
            <p className="text-3xl font-black text-emerald-400">₹{totalRevenue}</p>
          </div>
        </div>

        {/* Search Filter */}
        <div className="mb-8">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by user name, email, movie, screen, date, seat, or ticket ID..."
            className="w-full bg-[#12121a] border border-white/10 rounded-xl px-5 py-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#ff3366]"
          />
        </div>

        {/* Tickets List */}
        {filteredTickets.length === 0 ? (
          <div className="text-center bg-[#12121a] border border-white/10 p-14 rounded-2xl">
            <p className="text-xl font-bold tracking-widest uppercase text-slate-300">
              No matching tickets found
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {filteredTickets.map((ticket) => (
              <div
                key={ticket._id}
                className="bg-[#12121a] border border-white/10 rounded-2xl overflow-hidden shadow-xl flex flex-col md:flex-row border-l-4 border-l-[#ff7a00]"
              >
                {/* Movie Poster */}
                <div className="w-full md:w-32 h-44 md:h-auto bg-[#1a1a26] shrink-0">
                  {ticket.movie?.posterUrl ? (
                    <img
                      src={resolveMediaUrl(ticket.movie.posterUrl)}
                      alt={ticket.movie.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-500 uppercase">
                      No Poster
                    </div>
                  )}
                </div>

                {/* Full Booking Info */}
                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-white/10 pb-4">
                    {/* Movie & Schedule Info */}
                    <div>
                      <div className="flex items-center gap-3 flex-wrap">
                        <h2 className="text-xl font-black uppercase tracking-wider text-[#ff3366]">
                          {ticket.movie?.title || 'Removed Movie'}
                        </h2>
                        <span className="text-[11px] font-mono bg-white/5 border border-white/10 px-2.5 py-0.5 rounded text-slate-300">
                          ID: #{ticket._id.slice(-8).toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs font-bold uppercase tracking-widest text-[#ff7a00] mt-1">
                        {ticket.screen || 'Screen 1'}
                        {ticket.date ? ` • ${ticket.date}` : ''} • {ticket.showtime}
                      </p>
                    </div>

                    {/* Customer Info */}
                    <div className="bg-[#0a0a0f] border border-white/10 rounded-xl px-4 py-2.5">
                      <p className="text-[10px] text-slate-500 uppercase tracking-widest">
                        Booked By
                      </p>
                      <p className="text-sm font-bold text-white">
                        {ticket.user?.name || 'Unknown User'}
                      </p>
                      <p className="text-xs text-slate-400">
                        {ticket.user?.email || 'No email available'}
                      </p>
                    </div>
                  </div>

                  {/* Seats, Timestamp & Amount */}
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-1.5">
                        Reserved Seats ({Array.isArray(ticket.seats) ? ticket.seats.length : 0})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {Array.isArray(ticket.seats) &&
                          ticket.seats.map((seat) => (
                            <span
                              key={seat}
                              className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-[#ff3366]/15 text-[#ff3366] border border-[#ff3366]/30"
                            >
                              {seat}
                            </span>
                          ))}
                      </div>
                    </div>

                    <div className="text-right ml-auto">
                      <p className="text-[10px] text-slate-500 uppercase tracking-widest">
                        Booked On:{' '}
                        {new Date(ticket.bookingDate).toLocaleString([], {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </p>
                      <p className="text-2xl font-black text-emerald-400 mt-0.5">
                        ₹{ticket.totalPrice}
                      </p>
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