import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

export default function AddMovie() {
  const navigate = useNavigate();
  const token = sessionStorage.getItem('token');

  const [formData, setFormData] = useState({
    title: '',
    duration: '',
    price: '',
    description: '',
  });

  const [schedules, setSchedules] = useState([
    { date: '', screen: 'Screen 1', showtimes: '' },
  ]);

  const [imageFile, setImageFile] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!imageFile) return toast.error('Please select a movie poster image.');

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

    setIsSubmitting(true);
    try {
      const imageForm = new FormData();
      imageForm.append('image', imageFile);

      const uploadResponse = await axios.post('http://localhost:5000/api/upload', imageForm, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data',
        },
      });

      const movieData = {
        ...formData,
        posterUrl: uploadResponse.data.imageUrl,
        schedules: formattedSchedules,
      };

      await axios.post('http://localhost:5000/api/movies', movieData, {
        headers: { Authorization: `Bearer ${token}` },
      });

      toast.success('Movie published to catalog!');
      navigate('/');
    } catch (error) {
      console.error('Error adding movie:', error);
      toast.error(error.response?.data?.error || 'Failed to add movie.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] pt-16 pb-20 px-4 md:px-16 text-white flex justify-center">
      <div className="max-w-4xl w-full">
        <h1 className="text-4xl font-black tracking-widest uppercase mb-2 border-l-4 border-[#ff3366] pl-4">
          Command Center
        </h1>
        <p className="text-slate-400 tracking-widest text-sm mb-10 uppercase pl-5">
          Upload New Cinema
        </p>

        <form
          onSubmit={handleSubmit}
          className="bg-[#12121a] border border-white/10 p-8 md:p-12 rounded-xl shadow-2xl flex flex-col gap-6 border-t-4 border-t-[#ff7a00]"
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
              Upload Poster Image
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files[0])}
              required
              className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#ff3366] file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-[#ff3366] file:text-white hover:file:bg-[#ff7a00] cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
              Synopsis
            </label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              required
              rows="4"
              className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#ff3366] resize-none"
            ></textarea>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-gradient-to-r from-[#ff3366] to-[#ff7a00] hover:opacity-90 transition-opacity w-full py-4 mt-2 rounded-lg uppercase tracking-widest font-bold text-sm disabled:opacity-50"
          >
            {isSubmitting ? 'Publishing...' : 'Publish to Catalog'}
          </button>
        </form>
      </div>
    </div>
  );
}