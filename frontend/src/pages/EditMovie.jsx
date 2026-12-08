import { useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';

export default function EditMovie() {
  const token = sessionStorage.getItem('token');
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingMovie, setEditingMovie] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    duration: '',
    price: '',
    description: '',
    posterUrl: '',
  });

  const [schedules, setSchedules] = useState([
    { date: '', screen: 'Screen 1', showtimes: '' },
  ]);

  const fetchMovies = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/movies?includeInactive=true');
      setMovies(response.data);
    } catch (error) {
      console.error('Error fetching movies:', error);
      toast.error('Failed to load catalog.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMovies();
  }, []);

  const handleSelectMovie = (movie) => {
    setEditingMovie(movie);
    setImageFile(null);
    setFormData({
      title: movie.title || '',
      duration: movie.duration || '',
      price: movie.price || '',
      description: movie.description || '',
      posterUrl: movie.posterUrl || '',
    });

    if (Array.isArray(movie.schedules) && movie.schedules.length > 0) {
      setSchedules(
        movie.schedules.map((s) => ({
          date: s.date || '',
          screen: s.screen || 'Screen 1',
          showtimes: Array.isArray(s.showtimes) ? s.showtimes.join(', ') : s.showtimes || '',
        }))
      );
    } else {
      // Pre-fill legacy movie into 1 editable slot
      setSchedules([
        {
          date: movie.releaseDate && movie.releaseDate.length === 10 ? movie.releaseDate : '',
          screen: Array.isArray(movie.screens) && movie.screens[0] ? movie.screens[0] : 'Screen 1',
          showtimes: Array.isArray(movie.showtimes) ? movie.showtimes.join(', ') : '',
        },
      ]);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleScheduleChange = (index, field, value) => {
    const updated = [...schedules];
    updated[index][field] = value;
    setSchedules(updated);
  };

  const addScheduleSlot = () => {
    const lastDate = schedules[schedules.length - 1]?.date || '';
    setSchedules([...schedules, { date: lastDate, screen: '', showtimes: '' }]);
  };

  const removeScheduleSlot = (index) => {
    if (schedules.length === 1) return;
    setSchedules(schedules.filter((_, i) => i !== index));
  };

  const handleUpdate = async (e) => {
    e.preventDefault();

    const formattedSchedules = schedules
      .map((slot) => ({
        date: slot.date.trim(),
        screen: slot.screen.trim(),
        showtimes: slot.showtimes
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      }))
      .filter((slot) => slot.date && slot.screen && slot.showtimes.length > 0);

    if (formattedSchedules.length === 0) {
      return toast.error('Please add at least one valid Date, Screen, and Showtime.');
    }

    setIsSaving(true);
    try {
      let finalPosterUrl = formData.posterUrl;

      if (imageFile) {
        const imageForm = new FormData();
        imageForm.append('image', imageFile);
        const uploadRes = await axios.post('http://localhost:5000/api/upload', imageForm, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data',
          },
        });
        finalPosterUrl = uploadRes.data.imageUrl;
      }

      const updatedPayload = {
        ...formData,
        posterUrl: finalPosterUrl,
        schedules: formattedSchedules,
      };

      await axios.put(`http://localhost:5000/api/movies/${editingMovie._id}`, updatedPayload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      toast.success(`Updated "${formData.title}"!`);
      setEditingMovie(null);
      setImageFile(null);
      fetchMovies();
    } catch (error) {
      console.error('Update error:', error);
      toast.error(error.response?.data?.error || 'Failed to update movie.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (movie) => {
    const isCurrentlyActive = movie.isActive !== false;
    try {
      await axios.patch(
        `http://localhost:5000/api/movies/${movie._id}/status`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(
        isCurrentlyActive
          ? `"${movie.title}" deactivated and hidden from catalog.`
          : `"${movie.title}" activated and live in catalog!`
      );
      fetchMovies();
    } catch (error) {
      console.error('Status toggle error:', error);
      toast.error(error.response?.data?.error || 'Failed to update movie status.');
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] pt-16 pb-20 px-4 md:px-16 text-white flex justify-center">
      <div className="max-w-4xl w-full">
        <h1 className="text-4xl font-black tracking-widest uppercase mb-2 border-l-4 border-[#ff7a00] pl-4">
          Manage Catalog
        </h1>
        <p className="text-slate-400 tracking-widest text-sm mb-10 uppercase pl-5">
          {editingMovie ? `Editing: ${editingMovie.title}` : 'Select a movie below to edit or toggle visibility'}
        </p>

        {/* Edit Form */}
        {editingMovie && (
          <form
            onSubmit={handleUpdate}
            className="bg-[#12121a] border border-white/10 p-8 md:p-10 rounded-xl shadow-2xl flex flex-col gap-6 border-t-4 border-t-[#ff3366] mb-12"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
                  Movie Title
                </label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  required
                  className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#ff3366]"
                />
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
                  Duration (Minutes)
                </label>
                <input
                  type="number"
                  name="duration"
                  value={formData.duration}
                  onChange={handleChange}
                  required
                  className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#ff3366]"
                />
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
                  Ticket Price (₹)
                </label>
                <input
                  type="number"
                  name="price"
                  value={formData.price}
                  onChange={handleChange}
                  required
                  className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#ff3366]"
                />
              </div>
            </div>

            {/* Dynamic Date + Screen + Showtime Slots */}
            <div className="bg-[#0a0a0f]/80 border border-white/10 rounded-xl p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#ff7a00] uppercase tracking-widest">
                  Show Dates, Screens & Showtimes
                </label>
                <button
                  type="button"
                  onClick={addScheduleSlot}
                  className="text-xs font-bold uppercase tracking-widest bg-[#ff3366]/15 text-[#ff3366] border border-[#ff3366]/40 hover:bg-[#ff3366] hover:text-white px-3.5 py-1.5 rounded-lg transition-colors"
                >
                  + Add Date / Screen Slot
                </button>
              </div>

              {schedules.map((slot, index) => (
                <div
                  key={index}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-[#12121a] p-4 rounded-lg border border-white/5"
                >
                  <div className="md:col-span-3">
                    <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-1.5">
                      Date
                    </label>
                    <input
                      type="date"
                      min="2024-01-01"
                      max="2035-12-31"
                      value={slot.date}
                      onChange={(e) => handleScheduleChange(index, 'date', e.target.value)}
                      required
                      className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#ff3366]"
                    />
                  </div>

                  <div className="md:col-span-4">
                    <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-1.5">
                      Screen Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Screen 1 (IMAX)"
                      value={slot.screen}
                      onChange={(e) => handleScheduleChange(index, 'screen', e.target.value)}
                      required
                      className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#ff3366]"
                    />
                  </div>

                  <div className={schedules.length > 1 ? 'md:col-span-4' : 'md:col-span-5'}>
                    <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-1.5">
                      Showtimes (Comma Separated)
                    </label>
                    <input
                      type="text"
                      placeholder="10:00 AM, 2:30 PM, 7:00 PM"
                      value={slot.showtimes}
                      onChange={(e) => handleScheduleChange(index, 'showtimes', e.target.value)}
                      required
                      className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#ff3366]"
                    />
                  </div>

                  {schedules.length > 1 && (
                    <div className="md:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeScheduleSlot(index)}
                        title="Remove slot"
                        className="w-full md:w-10 h-10 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500 hover:text-white font-bold text-sm transition-colors"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

          <div>
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
                Replace Poster Image (Optional)
              </label>

              {(imageFile || formData.posterUrl) && (
                <div className="flex items-center gap-4 bg-[#0a0a0f] border border-white/10 rounded-lg p-3 mb-3">
                  <img
                    src={imageFile ? URL.createObjectURL(imageFile) : formData.posterUrl}
                    alt={formData.title || 'Movie Poster'}
                    className="w-12 h-16 object-cover rounded border border-white/10"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="inline-block text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      {imageFile ? 'New Poster Selected' : 'Current Poster Saved'}
                    </span>
                    <p className="text-xs text-slate-400 truncate mt-1">
                      {imageFile ? imageFile.name : formData.posterUrl.split('/').pop()}
                    </p>
                  </div>
                </div>
              )}

              <input
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files[0])}
                className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#ff3366] file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-[#ff3366] file:text-white cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
                DISCRIPTION
              </label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                required
                rows="3"
                className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#ff3366] resize-none"
              ></textarea>
            </div>

            <div className="flex gap-4">
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 bg-gradient-to-r from-[#ff3366] to-[#ff7a00] py-3.5 rounded-lg uppercase tracking-widest font-bold text-sm hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {isSaving ? 'Saving Changes...' : 'Save Changes'}
              </button>
              <button
                type="button"
                onClick={() => setEditingMovie(null)}
                className="bg-white/10 hover:bg-white/20 px-6 rounded-lg uppercase tracking-widest font-bold text-xs transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Catalog List */}
        <h2 className="text-xl font-bold tracking-widest uppercase mb-6 border-l-4 border-[#6366f1] pl-4">
          Movie Catalog ({movies.length})
        </h2>

        {loading ? (
          <p className="text-slate-400">Loading movies...</p>
        ) : (
          <div className="flex flex-col gap-4">
            {movies.map((movie) => {
              const isInactive = movie.isActive === false;
              const dateCount = Array.isArray(movie.schedules)
                ? new Set(movie.schedules.map((s) => s.date)).size
                : 0;
              return (
                <div
                  key={movie._id}
                  className={`bg-[#12121a] border p-4 rounded-xl flex items-center justify-between transition-all ${
                    editingMovie?._id === movie._id
                      ? 'border-[#ff7a00]'
                      : isInactive
                      ? 'border-white/5 opacity-60'
                      : 'border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <img
                      src={movie.posterUrl}
                      alt={movie.title}
                      className={`w-14 h-20 object-cover rounded-lg ${isInactive ? 'grayscale' : ''}`}
                    />
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="font-bold uppercase tracking-wide text-lg">{movie.title}</h3>
                        {isInactive ? (
                          <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-red-500/15 text-red-400 border border-red-500/30">
                            Deactivated
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        Duration: {movie.duration} min • Price: ₹{movie.price || 150} • Scheduled Dates:{' '}
                        {dateCount}
                      </p>
                      <p className="text-xs text-[#ff7a00] mt-0.5">
                        Screens:{' '}
                        {Array.isArray(movie.screens) && movie.screens.length > 0
                          ? movie.screens.join(', ')
                          : 'Not scheduled'}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={() => handleSelectMovie(movie)}
                      className="text-xs font-bold text-[#ff7a00] hover:text-white border border-[#ff7a00]/40 hover:bg-[#ff7a00] px-4 py-2 rounded-lg uppercase tracking-widest transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleToggleStatus(movie)}
                      className={`text-xs font-bold border px-4 py-2 rounded-lg uppercase tracking-widest transition-colors ${
                        isInactive
                          ? 'text-emerald-400 hover:text-white border-emerald-500/40 hover:bg-emerald-600'
                          : 'text-[#ff3366] hover:text-white border-[#ff3366]/40 hover:bg-[#ff3366]'
                      }`}
                    >
                      {isInactive ? 'Activate' : 'Deactivate'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}