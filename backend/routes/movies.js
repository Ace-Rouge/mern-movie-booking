const express = require('express');
const Movie = require('../models/Movie'); // Import the movie blueprint
const auth = require('../middleware/auth');

const router = express.Router();

// Helper to clean schedules and keep summary fields synced
function normalizeMoviePayload(rawData) {
  const data = { ...rawData };
  delete data._id;

  if (Array.isArray(data.schedules)) {
    const cleanSchedules = data.schedules
      .map((slot) => ({
        date: (slot.date || '').trim(),
        screen: (slot.screen || '').trim(),
        showtimes: Array.isArray(slot.showtimes)
          ? slot.showtimes.map((t) => t.trim()).filter(Boolean)
          : typeof slot.showtimes === 'string'
          ? slot.showtimes.split(',').map((t) => t.trim()).filter(Boolean)
          : [],
      }))
      .filter((slot) => slot.date && slot.screen && slot.showtimes.length > 0);

    data.schedules = cleanSchedules;

    const sortedDates = [...new Set(cleanSchedules.map((s) => s.date))].sort();
    data.releaseDate = sortedDates[0] || '';
    data.screens = [...new Set(cleanSchedules.map((s) => s.screen))];
    data.showtimes = [...new Set(cleanSchedules.flatMap((s) => s.showtimes))];
  } else {
    // Fallback normalization if showtimes or screens are passed directly as strings
    if (typeof data.showtimes === 'string') {
      data.showtimes = data.showtimes.split(',').map((t) => t.trim()).filter(Boolean);
    }
    if (typeof data.screens === 'string') {
      const parsedScreens = data.screens.split(',').map((s) => s.trim()).filter(Boolean);
      data.screens = parsedScreens.length > 0 ? parsedScreens : ['Screen 1'];
    }
  }

  return data;
}

// GET /api/movies - Public catalog (active only) or all movies for admin
router.get('/', async (req, res) => {
  try {
    const filter = req.query.includeInactive === 'true'
      ? {}
      : { isActive: { $ne: false } };
    const movies = await Movie.find(filter);
    res.status(200).json(movies);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch movies' });
  }
});

// GET /api/movies/:id - Fetches a single movie by its database ID
router.get('/:id', async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.status(404).json({ message: 'Movie not found' });
    res.status(200).json(movie);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch movie details' });
  }
});

// POST /api/movies - Add a new movie to the database
router.post('/', async (req, res) => {
  try {
    const movieData = normalizeMoviePayload(req.body);
    const newMovie = new Movie(movieData);
    await newMovie.save();
    res.status(201).json({ message: 'Movie added successfully!', movie: newMovie });
  } catch (error) {
    console.error('CREATE ERROR:', error.message);
    res.status(500).json({ error: 'Failed to add movie' });
  }
});

// PUT /api/movies/:id - Edit an existing movie
router.put('/:id', async (req, res) => {
  try {
    const updateData = normalizeMoviePayload(req.body);
    const updatedMovie = await Movie.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!updatedMovie) return res.status(404).json({ error: 'Movie not found' });
    res.status(200).json(updatedMovie);
  } catch (error) {
    console.error('EDIT ERROR:', error.message);
    res.status(500).json({ error: 'Failed to update movie' });
  }
});

// DELETE /api/movies/:id - Delete a movie
router.delete('/:id', async (req, res) => {
  try {
    const deletedMovie = await Movie.findByIdAndDelete(req.params.id);
    if (!deletedMovie) return res.status(404).json({ error: 'Movie not found' });
    res.status(200).json({ message: 'Movie successfully deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete movie' });
  }
});

// PATCH /api/movies/:id/status - Activate or Deactivate a movie
router.patch('/:id/status', auth, async (req, res) => {
  try {
    if (!req.user.isAdmin) {
      return res.status(403).json({ error: 'Access denied. Admins only.' });
    }

    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.status(404).json({ error: 'Movie not found' });

    const isCurrentlyActive = movie.isActive !== false;
    movie.isActive = !isCurrentlyActive;
    await movie.save();

    res.status(200).json({
      message: `Movie ${movie.isActive ? 'activated' : 'deactivated'} successfully.`,
      movie,
    });
  } catch (error) {
    console.error('Status toggle error:', error);
    res.status(500).json({ error: 'Failed to update movie status' });
  }
});

module.exports = router;