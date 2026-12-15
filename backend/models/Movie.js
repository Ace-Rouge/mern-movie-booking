const mongoose = require('mongoose');

const personSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    role: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
  },
  { _id: false }
);

const scheduleSlotSchema = new mongoose.Schema(
  {
    date: { type: String, default: '' },
    screen: { type: String, default: 'Screen 1' },
    showtimes: { type: [String], default: [] },
  },
  { _id: false }
);

const movieSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  duration: { type: Number, required: true },
  posterUrl: { type: String, required: true },
  price: { type: Number, required: true, default: 150 },
  showtimes: { type: [String], default: [] },
  schedule: { type: [scheduleSlotSchema], default: [] },
  isActive: { type: Boolean, default: true },
  isFeaturedPremiere: { type: Boolean, default: false },
  premiereOrder: { type: Number, default: null },
  certificate: { type: String, default: 'UA 13+' },
  genre: { type: String, default: 'Action • Sci-Fi • Thriller' },
  languages: { type: [String], default: ['English', 'Hindi'] },
  formats: { type: [String], default: ['2D', 'IMAX 3D', 'Dolby Atmos'] },
  cast: { type: [personSchema], default: [] },
  crew: { type: [personSchema], default: [] },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Movie', movieSchema);