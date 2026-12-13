import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { API_BASE_URL, resolveMediaUrl } from '../utils/api';

export default function AddMovie() {
  const navigate = useNavigate();
  const token = sessionStorage.getItem('token');

  const [formData, setFormData] = useState({
    title: '',
    duration: '',
    price: 150,
    description: '',
    posterUrl: '',
    certificate: 'UA 13+',
    genre: 'Action • Sci-Fi • Thriller',
    languages: 'English, Hindi',
    formats: '2D, IMAX 3D, Dolby Atmos',
    schedule: [{ date: '', screen: 'Screen 1', showtimes: '' }],
    cast: [],
    crew: [],
  });

  const [schedules, setSchedules] = useState([
    { date: '', screen: 'Screen 1', showtimes: '' },
  ]);
  const [isAutoFilling, setIsAutoFilling] = useState(false);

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

  const handleAutoFill = async () => {
    if (!formData.title?.trim()) {
      toast.error('Type a movie title first.');
      return;
    }

    setIsAutoFilling(true);
    try {
      const res = await axios.get(
        `${API_BASE_URL}/api/movies/autofill?title=${encodeURIComponent(formData.title)}`
      );
      const data = res.data;

      setImageFile(null);
      setFormData((prev) => ({
        ...prev,
        title: data.title || prev.title,
        description: data.description || prev.description,
        duration: data.duration || prev.duration,
        posterUrl: data.posterUrl || prev.posterUrl,
        certificate: data.certificate || prev.certificate,
        genre: data.genre || prev.genre,
        languages: Array.isArray(data.languages) ? data.languages.join(', ') : prev.languages,
        formats: Array.isArray(data.formats) ? data.formats.join(', ') : prev.formats,
        cast: Array.isArray(data.cast) && data.cast.length > 0 ? data.cast : prev.cast,
        crew: Array.isArray(data.crew) && data.crew.length > 0 ? data.crew : prev.crew,
      }));

      if (data.partial) {
        toast.success('Filled summary! Add TMDB_API_KEY in backend/.env for cast & crew.');
      } else {
        toast.success(
          `Auto-filled ${data.title} (${data.cast?.length || 0} cast, ${data.crew?.length || 0} crew)!`
        );
      }
    } catch (error) {
      console.error('Auto-fill failed:', error);
      toast.error(error.response?.data?.error || 'Could not auto-fill movie details.');
    } finally {
      setIsAutoFilling(false);
    }
  };

  const handleAddSlot = () => {
    setFormData((prev) => ({
      ...prev,
      schedule: [
        ...prev.schedule,
        {
          date: prev.schedule[prev.schedule.length - 1]?.date || '',
          screen: `Screen ${
            prev.schedule.filter(
              (slot) => slot.date === prev.schedule[prev.schedule.length - 1]?.date
            ).length + 1
          }`,
          showtimes: '',
        },
      ],
    }));
  };

  const handleSlotChange = (index, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.schedule];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, schedule: updated };
    });
  };

  const handleRemoveSlot = (index) => {
    setFormData((prev) => ({
      ...prev,
      schedule: prev.schedule.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!imageFile && !formData.posterUrl) {
      toast.error('Please auto-fill or upload a movie poster.');
      return;
    }

    const formattedSchedule = (formData.schedule || [])
      .map((slot) => ({
        date: (slot.date || '').trim(),
        screen: (slot.screen || 'Screen 1').trim(),
        showtimes:
          typeof slot.showtimes === 'string'
            ? slot.showtimes.split(',').map((t) => t.trim()).filter(Boolean)
            : Array.isArray(slot.showtimes)
            ? slot.showtimes
            : [],
      }))
      .filter((slot) => slot.date || slot.screen || slot.showtimes.length > 0);

    if (formattedSchedule.length === 0) {
      return toast.error('Please add at least one valid Date, Screen, and Showtime.');
    }

    setIsSubmitting(true);
    try {
      let finalPosterUrl = formData.posterUrl;

      if (imageFile) {
        const imageForm = new FormData();
        imageForm.append('image', imageFile);

        const uploadResponse = await axios.post(`${API_BASE_URL}/api/upload`, imageForm, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data',
          },
        });
        finalPosterUrl = uploadResponse.data.imageUrl;
      }

      const payload = {
        ...formData,
        posterUrl: finalPosterUrl,
        schedule: formattedSchedule,
        schedules: formattedSchedule,
        showtimes: [...new Set(formattedSchedule.flatMap((s) => s.showtimes))],
        languages:
          typeof formData.languages === 'string'
            ? formData.languages.split(',').map((s) => s.trim()).filter(Boolean)
            : formData.languages,
        formats:
          typeof formData.formats === 'string'
            ? formData.formats.split(',').map((s) => s.trim()).filter(Boolean)
            : formData.formats,
        cast: (formData.cast || []).filter((c) => c.name?.trim()),
        crew: (formData.crew || []).filter((c) => c.name?.trim()),
      };

      await axios.post(`${API_BASE_URL}/api/movies`, payload, {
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
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-end">
            <div className="md:col-span-6">
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
                Movie Title
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  required
                  placeholder="e.g., Avengers: Doomsday"
                  className="flex-1 min-w-0 bg-[#0a0a0f] border border-white/10 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ff3366] transition-colors"
                />
                <button
                  type="button"
                  disabled={isAutoFilling}
                  onClick={handleAutoFill}
                  className="shrink-0 px-4 py-3 rounded-lg bg-gradient-to-r from-[#ff3366] to-[#ff7a00] text-white text-[11px] font-black uppercase tracking-wider shadow-[0_0_15px_rgba(255,51,102,0.3)] hover:opacity-95 transition-opacity disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  {isAutoFilling ? 'Fetching...' : '✨ Auto-Fill'}
                </button>
              </div>
            </div>

            <div className="md:col-span-3">
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
                Duration (Minutes)
              </label>
              <input
                type="number"
                name="duration"
                value={formData.duration}
                onChange={handleChange}
                required
                className="w-full min-w-0 bg-[#0a0a0f] border border-white/10 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ff3366] transition-colors"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
                Ticket Price (₹)
              </label>
              <input
                type="number"
                name="price"
                value={formData.price}
                onChange={handleChange}
                required
                className="w-full min-w-0 bg-[#0a0a0f] border border-white/10 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ff3366] transition-colors"
              />
            </div>
          </div>

          {/* Multi-Slot Date, Screen & Showtimes Builder */}
          <div className="bg-[#0a0a0f] border border-white/10 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-[#ff7a00]">
                  Show Dates, Screens & Showtimes
                </span>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Add as many date &amp; screen combinations as needed. New slots use the previous
                  date by default ({formData.schedule.length}{' '}
                  {formData.schedule.length === 1 ? 'slot' : 'slots'})
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddSlot}
                className="px-4 py-2 rounded-lg bg-[#ff3366]/15 border border-[#ff3366]/40 text-[#ff3366] hover:bg-[#ff3366] hover:text-white text-[11px] font-black uppercase tracking-widest transition-colors cursor-pointer"
              >
                + Add Screen Slot
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {formData.schedule.map((slot, index) => (
                <div
                  key={index}
                  className="bg-[#12121a] border border-white/10 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-3">
                    <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-1.5">
                      Date
                    </label>
                    <input
                      type="date"
                      value={slot.date}
                      onChange={(e) => handleSlotChange(index, 'date', e.target.value)}
                      className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#ff3366]"
                    />
                  </div>

                  <div className="md:col-span-4">
                    <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-1.5">
                      Screen Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., Screen 1 or Auditorium 04"
                      value={slot.screen}
                      onChange={(e) => handleSlotChange(index, 'screen', e.target.value)}
                      className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#ff3366]"
                    />
                  </div>

                  <div className={formData.schedule.length > 1 ? 'md:col-span-4' : 'md:col-span-5'}>
                    <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-1.5">
                      Showtimes (Comma Separated)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., 10:00 AM, 1:30 PM, 6:00 PM"
                      value={slot.showtimes}
                      onChange={(e) => handleSlotChange(index, 'showtimes', e.target.value)}
                      className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#ff3366]"
                    />
                  </div>

                  {formData.schedule.length > 1 && (
                    <div className="md:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRemoveSlot(index)}
                        title="Remove slot"
                        className="w-9 h-9 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500 hover:text-white text-xs font-bold flex items-center justify-center transition-colors cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
              Movie Poster (Auto-Filled or Upload File)
            </label>

            {(imageFile || formData.posterUrl) && (
              <div className="flex items-center gap-4 bg-[#0a0a0f] border border-white/10 rounded-lg p-3 mb-3">
                <img
                  src={
                    imageFile
                      ? URL.createObjectURL(imageFile)
                      : resolveMediaUrl(formData.posterUrl)
                  }
                  alt={formData.title || 'Movie Poster'}
                  className="w-14 h-20 object-cover rounded border border-white/10"
                />
                <div className="min-w-0 flex-1">
                  <span className="inline-block text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    {imageFile ? 'Custom File Selected' : 'Auto-Filled Poster Ready'}
                  </span>
                  <p className="text-xs text-slate-400 truncate mt-1">
                    {imageFile ? imageFile.name : formData.posterUrl}
                  </p>
                </div>
                {!imageFile && formData.posterUrl && (
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, posterUrl: '' }))}
                    className="text-xs text-slate-400 hover:text-red-400 px-2 py-1"
                    title="Clear poster"
                  >
                    ✕
                  </button>
                )}
              </div>
            )}

            <input
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files[0])}
              className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#ff3366] file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-[#ff3366] file:text-white cursor-pointer"
            />
          </div>

          {/* Metadata: Certificate, Genre, Languages & Formats */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#0a0a0f] border border-white/10 rounded-xl p-4">
            <div>
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
                Certificate Rating
              </label>
              <input
                type="text"
                value={formData.certificate || ''}
                onChange={(e) => setFormData({ ...formData, certificate: e.target.value })}
                placeholder="e.g., UA 16+"
                className="w-full bg-[#12121a] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#ff3366]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
                Genre
              </label>
              <input
                type="text"
                value={formData.genre || ''}
                onChange={(e) => setFormData({ ...formData, genre: e.target.value })}
                placeholder="e.g., Action, Adventure, Sci-Fi"
                className="w-full bg-[#12121a] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#ff3366]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
                Languages (Comma Separated)
              </label>
              <input
                type="text"
                value={formData.languages || ''}
                onChange={(e) => setFormData({ ...formData, languages: e.target.value })}
                placeholder="e.g., English, Hindi, Malayalam"
                className="w-full bg-[#12121a] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#ff3366]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
                Formats (Comma Separated)
              </label>
              <input
                type="text"
                value={formData.formats || ''}
                onChange={(e) => setFormData({ ...formData, formats: e.target.value })}
                placeholder="e.g., 2D, IMAX 3D, Dolby Atmos"
                className="w-full bg-[#12121a] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#ff3366]"
              />
            </div>
          </div>

          {/* Cast Builder */}
          <div className="bg-[#0a0a0f] border border-white/10 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-black uppercase tracking-widest text-[#ff3366]">
                Cast Members
              </span>
              <button
                type="button"
                onClick={() =>
                  setFormData({
                    ...formData,
                    cast: [...(formData.cast || []), { name: '', role: '', imageUrl: '' }],
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-[#ff3366]/15 border border-[#ff3366]/40 text-[#ff3366] text-[10px] font-black uppercase tracking-widest hover:bg-[#ff3366] hover:text-white transition-colors"
              >
                + Add Cast
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {(formData.cast || []).map((actor, index) => (
                <div key={index} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Actor Name (e.g., Robert Downey Jr.)"
                    value={actor.name}
                    onChange={(e) => {
                      const updated = [...formData.cast];
                      updated[index] = { ...updated[index], name: e.target.value };
                      setFormData({ ...formData, cast: updated });
                    }}
                    className="md:col-span-4 bg-[#12121a] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#ff3366]"
                  />
                  <input
                    type="text"
                    placeholder="Character (e.g., Doctor Doom)"
                    value={actor.role}
                    onChange={(e) => {
                      const updated = [...formData.cast];
                      updated[index] = { ...updated[index], role: e.target.value };
                      setFormData({ ...formData, cast: updated });
                    }}
                    className="md:col-span-3 bg-[#12121a] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#ff3366]"
                  />
                  <input
                    type="url"
                    placeholder="Photo URL (Optional)"
                    value={actor.imageUrl}
                    onChange={(e) => {
                      const updated = [...formData.cast];
                      updated[index] = { ...updated[index], imageUrl: e.target.value };
                      setFormData({ ...formData, cast: updated });
                    }}
                    className="md:col-span-4 bg-[#12121a] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#ff3366]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setFormData({
                        ...formData,
                        cast: formData.cast.filter((_, i) => i !== index),
                      })
                    }
                    className="md:col-span-1 text-xs text-red-400 hover:text-red-300 font-bold py-2"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Crew Builder */}
          <div className="bg-[#0a0a0f] border border-white/10 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-black uppercase tracking-widest text-[#ff7a00]">
                Crew Members
              </span>
              <button
                type="button"
                onClick={() =>
                  setFormData({
                    ...formData,
                    crew: [...(formData.crew || []), { name: '', role: '', imageUrl: '' }],
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-[#ff7a00]/15 border border-[#ff7a00]/40 text-[#ff7a00] text-[10px] font-black uppercase tracking-widest hover:bg-[#ff7a00] hover:text-white transition-colors"
              >
                + Add Crew
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {(formData.crew || []).map((member, index) => (
                <div key={index} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Crew Name (e.g., Christopher Nolan)"
                    value={member.name}
                    onChange={(e) => {
                      const updated = [...formData.crew];
                      updated[index] = { ...updated[index], name: e.target.value };
                      setFormData({ ...formData, crew: updated });
                    }}
                    className="md:col-span-4 bg-[#12121a] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#ff7a00]"
                  />
                  <input
                    type="text"
                    placeholder="Role (e.g., Director, Writer)"
                    value={member.role}
                    onChange={(e) => {
                      const updated = [...formData.crew];
                      updated[index] = { ...updated[index], role: e.target.value };
                      setFormData({ ...formData, crew: updated });
                    }}
                    className="md:col-span-3 bg-[#12121a] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#ff7a00]"
                  />
                  <input
                    type="url"
                    placeholder="Photo URL (Optional)"
                    value={member.imageUrl}
                    onChange={(e) => {
                      const updated = [...formData.crew];
                      updated[index] = { ...updated[index], imageUrl: e.target.value };
                      setFormData({ ...formData, crew: updated });
                    }}
                    className="md:col-span-4 bg-[#12121a] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#ff7a00]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setFormData({
                        ...formData,
                        crew: formData.crew.filter((_, i) => i !== index),
                      })
                    }
                    className="md:col-span-1 text-xs text-red-400 hover:text-red-300 font-bold py-2"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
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