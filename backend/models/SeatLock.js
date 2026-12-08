const mongoose = require('mongoose');

const seatLockSchema = new mongoose.Schema({
  seatId: { type: String, required: true },
  movieId: { type: mongoose.Schema.Types.ObjectId, ref: 'Movie', required: true },
  date: { type: String, required: true },
  screen: { type: String, required: true, default: 'Screen 1' },
  showtime: { type: String, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdAt: { type: Date, default: Date.now, expires: 300 }
});

module.exports = mongoose.model('SeatLock', seatLockSchema);