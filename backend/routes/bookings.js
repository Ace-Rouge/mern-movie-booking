const express = require('express');
const nodemailer = require('nodemailer');
const Booking = require('../models/Booking');
const User = require('../models/User');
const Movie = require('../models/Movie');
const SeatLock = require('../models/SeatLock');
const auth = require('../middleware/auth');

const router = express.Router();

// POST /api/bookings - Create a new booking
router.post('/', auth, async (req, res) => {
  try {
    const { movieId, date, screen, showtime, seats, totalPrice } = req.body;
    const userId = req.user.id || req.user._id;

    const newBooking = new Booking({
      user: userId,
      movie: movieId,
      date,
      screen: screen || 'Screen 1',
      showtime,
      seats,
      totalPrice,
    });

    await newBooking.save();

    // Clean up any active seat locks held by this user for these seats
    await SeatLock.deleteMany({
      movieId,
      date,
      screen: screen || 'Screen 1',
      showtime,
      seatId: { $in: seats },
      user: userId,
    });

    res.status(201).json({ message: 'Booking successful!', booking: newBooking });

    // Background confirmation email
    (async () => {
      try {
        const [user, movie] = await Promise.all([
          User.findById(userId),
          Movie.findById(movieId),
        ]);

        if (user?.email) {
          const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
          });

          await transporter.sendMail({
            from: `"CinePulse" <${process.env.EMAIL_USER}>`,
            to: user.email,
            subject: `CinePulse Ticket Confirmed: ${movie?.title || 'Your Movie'}`,
            html: `
              <div style="font-family: sans-serif; background: #0a0a0f; color: #f8fafc; padding: 24px; border-radius: 12px; max-width: 500px;">
                <h2 style="color: #ff3366; margin-top: 0;">🎬 Booking Confirmed!</h2>
                <p>Hi ${user.name || 'there'}, your seats are locked in.</p>
                <hr style="border-color: #334155;" />
                <p><strong>Movie:</strong> ${movie?.title || 'Movie'}</p>
                <p><strong>Date:</strong> ${date}</p>
                <p><strong>Screen:</strong> ${screen || 'Screen 1'}</p>
                <p><strong>Showtime:</strong> ${showtime}</p>
                <p><strong>Seats:</strong> ${seats.join(', ')}</p>
                <p><strong>Total Paid:</strong> ₹${totalPrice}</p>
              </div>
            `,
          });
        }
      } catch (mailError) {
        console.error('Background email failed:', mailError.message);
      }
    })();
  } catch (error) {
    console.error(error);
    if (!res.headersSent) res.status(500).json({ error: 'Failed to process booking' });
  }
});

// GET /api/bookings/my-tickets (and /mine) - Fetch tickets for the logged-in user
router.get(['/my-tickets', '/mine'], auth, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;

    const tickets = await Booking.find({ user: userId })
      .populate('movie')
      .sort({ bookingDate: -1 });

    res.status(200).json(tickets);
  } catch (error) {
    console.error('Error fetching tickets:', error);
    res.status(500).json({ error: 'Failed to fetch tickets' });
  }
});

// GET /api/bookings/movie/:movieId - Fetch booked seats for a show
router.get('/movie/:movieId', async (req, res) => {
  try {
    const { time, date, screen } = req.query;
    const query = { movie: req.params.movieId };
    if (time) query.showtime = time;
    if (date) query.date = date;
    if (screen) query.screen = screen;

    const bookings = await Booking.find(query);
    const bookedSeats = bookings.flatMap((booking) => booking.seats);
    res.status(200).json(bookedSeats);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch booked seats' });
  }
});

// POST /api/bookings/lock - Temporarily lock a seat during checkout
router.post('/lock', auth, async (req, res) => {
  try {
    const { movieId, date, screen, showtime, seatId } = req.body;
    const userId = req.user.id || req.user._id;

    const isBooked = await Booking.findOne({ movie: movieId, date, screen, showtime, seats: seatId });
    if (isBooked) return res.status(400).json({ error: 'Seat is already booked.' });

    const isLocked = await SeatLock.findOne({ movieId, date, screen, showtime, seatId });
    if (isLocked && isLocked.user.toString() !== userId.toString()) {
      return res.status(400).json({ error: 'Seat is currently locked by another user.' });
    }

    const newLock = new SeatLock({ seatId, movieId, date, screen, showtime, user: userId });
    await newLock.save();
    res.status(200).json({ message: 'Seat locked successfully.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to lock seat' });
  }
});

// DELETE /api/bookings/lock - Release a temporary seat lock
router.delete('/lock', auth, async (req, res) => {
  try {
    const { movieId, date, screen, showtime, seatId } = req.body;
    const userId = req.user.id || req.user._id;
    await SeatLock.findOneAndDelete({ movieId, date, screen, showtime, seatId, user: userId });
    res.status(200).json({ message: 'Seat unlocked.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to unlock seat' });
  }
});

// DELETE /api/bookings/:id - Cancel a booked ticket and release its seats
router.delete('/:id', auth, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ error: 'Ticket not found.' });
    }

    if (booking.user.toString() !== userId.toString()) {
      return res.status(403).json({ error: 'Not authorized to cancel this ticket.' });
    }

    await Booking.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: 'Ticket cancelled and seats released.' });
  } catch (error) {
    console.error('Cancel Ticket Error:', error);
    res.status(500).json({ error: 'Failed to cancel ticket.' });
  }
});

// GET /api/bookings/all - Fetch every user's booking with full user & movie info (Admins Only)
router.get('/all', auth, async (req, res) => {
  try {
    if (!req.user.isAdmin) {
      return res.status(403).json({ error: 'Access denied. Admins only.' });
    }

    const allBookings = await Booking.find({})
      .populate('user', 'name email')
      .populate('movie', 'title posterUrl duration price')
      .sort({ bookingDate: -1 });

    res.status(200).json(allBookings);
  } catch (error) {
    console.error('Error fetching all bookings:', error);
    res.status(500).json({ error: 'Failed to fetch all user tickets.' });
  }
});

module.exports = router;