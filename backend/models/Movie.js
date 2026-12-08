const mongoose = require('mongoose');

const scheduleSchema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    screen: { type: String, required: true },
    showtimes: { type: [String], default: [] },
  },
  { _id: false }
);

const movieSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  duration: { type: Number, required: true },
  releaseDate: { type: String, default: '' },
  posterUrl: { type: String, required: true },
  showtimes: { type: [String], default: [] },
  screens: { type: [String], default: [] },
  schedules: { type: [scheduleSchema], default: [] },
  price: { type: Number, required: true, default: 150 },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Movie', movieSchema);