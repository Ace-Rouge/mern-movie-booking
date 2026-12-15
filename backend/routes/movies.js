const express = require('express');
const Movie = require('../models/Movie'); // Import the movie blueprint
const auth = require('../middleware/auth');

const router = express.Router();


// Helper: Normalize multi-slot schedule array & sync flat showtimes
function normalizeMoviePayload(body) {
  const data = { ...body };
  delete data._id;

  if (Array.isArray(data.schedule)) {
    data.schedule = data.schedule
      .map((slot) => ({
        date: (slot.date || '').trim(),
        screen: (slot.screen || 'Screen 1').trim(),
        showtimes: Array.isArray(slot.showtimes)
          ? slot.showtimes.map((t) => String(t).trim()).filter(Boolean)
          : typeof slot.showtimes === 'string'
          ? slot.showtimes.split(',').map((t) => t.trim()).filter(Boolean)
          : [],
      }))
      .filter((slot) => slot.date || slot.screen || slot.showtimes.length > 0);

    // Keep legacy top-level showtimes synced across all slots
    const allTimes = data.schedule.flatMap((s) => s.showtimes);
    if (allTimes.length > 0) {
      data.showtimes = [...new Set(allTimes)];
    }
  } else if (typeof data.showtimes === 'string') {
    data.showtimes = data.showtimes
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
  }

  return data;
}

// Helper to clean schedules and keep summary fields synced
function normalizeMoviePayload(rawData) {
  const data = { ...rawData };
  delete data._id;
  delete data.isFeaturedPremiere;
  delete data.premiereOrder;

  const schedules = Array.isArray(data.schedules) ? data.schedules : data.schedule;
  if (Array.isArray(schedules)) {
    const cleanSchedules = schedules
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

    data.schedule = cleanSchedules;
    delete data.schedules;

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

// GET /api/movies/autofill?title=... - Fetch synopsis, poster, cast & crew automatically
router.get('/autofill', async (req, res) => {
  try {
    const title = (req.query.title || '').trim();
    if (!title) {
      return res.status(400).json({ error: 'Please enter a movie title first.' });
    }

    const apiKey = process.env.TMDB_API_KEY;

    // Fallback to Wikipedia film summary if TMDB_API_KEY isn't configured yet
    if (!apiKey || apiKey === 'paste_your_v3_api_key_here') {
      const candidates = [`${title} (film)`, title];
      let wikiData = null;

      for (const candidate of candidates) {
        const wikiRes = await fetch(
          `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(candidate)}`,
          { headers: { 'User-Agent': 'CinePulseApp/1.0' } }
        );
        if (wikiRes.ok) {
          const parsed = await wikiRes.json();
          if (parsed.type !== 'disambiguation' && (parsed.originalimage || parsed.thumbnail)) {
            wikiData = parsed;
            break;
          }
        }
      }

      if (!wikiData) {
        return res.status(404).json({
          error: 'Poster not found. Add TMDB_API_KEY in backend/.env for full movie & cast auto-fill.',
        });
      }

      return res.status(200).json({
        title: wikiData.title.replace(/\s*\(film\)$/i, '') || title,
        description: wikiData.extract || '',
        posterUrl: wikiData.originalimage?.source || wikiData.thumbnail?.source || '',
        partial: true,
      });
    }

    // 1. Search TMDB for the movie
    const searchRes = await fetch(
      `https://api.themoviedb.org/3/search/movie?api_key=${apiKey}&query=${encodeURIComponent(title)}`
    );
    const searchData = await searchRes.json();
    const match = searchData.results?.[0];

    if (!match) {
      return res.status(404).json({ error: `No movie found matching "${title}".` });
    }

    // 2. Fetch full details + credits + certification in one call
    const detailRes = await fetch(
      `https://api.themoviedb.org/3/movie/${match.id}?api_key=${apiKey}&append_to_response=credits,release_dates`
    );
    const details = await detailRes.json();

    // Extract India (IN) or US certification
    const releaseCountries = details.release_dates?.results || [];
    const inRelease = releaseCountries.find((r) => r.iso_3166_1 === 'IN');
    const usRelease = releaseCountries.find((r) => r.iso_3166_1 === 'US');
    const certRaw =
      inRelease?.release_dates?.find((d) => d.certification)?.certification ||
      usRelease?.release_dates?.find((d) => d.certification)?.certification ||
      'UA 13+';

    // Top 10 Cast members with headshots & character roles
    const cast = (details.credits?.cast || []).slice(0, 10).map((person) => ({
      name: person.name,
      role: person.character || '',
      imageUrl: person.profile_path
        ? `https://image.tmdb.org/t/p/w185${person.profile_path}`
        : '',
    }));

    // Key Crew members (Director, Writer, Screenplay, Producer, Music)
    const priorityJobs = ['Director', 'Writer', 'Screenplay', 'Producer', 'Original Music Composer'];
    const seenCrew = new Set();
    const crew = (details.credits?.crew || [])
      .filter((member) => priorityJobs.includes(member.job))
      .filter((member) => {
        const key = `${member.name}-${member.job}`;
        if (seenCrew.has(key)) return false;
        seenCrew.add(key);
        return true;
      })
      .slice(0, 6)
      .map((member) => ({
        name: member.name,
        role: member.job,
        imageUrl: member.profile_path
          ? `https://image.tmdb.org/t/p/w185${member.profile_path}`
          : '',
      }));

    res.status(200).json({
      title: details.title || title,
      description: details.overview || '',
      duration: details.runtime || 120,
      posterUrl: details.poster_path
        ? `https://image.tmdb.org/t/p/w500${details.poster_path}`
        : '',
      certificate: certRaw,
      genre: (details.genres || []).map((g) => g.name).join(' • ') || 'Action • Drama',
      languages:
        (details.spoken_languages || []).map((l) => l.english_name).filter(Boolean) || [
          'English',
        ],
      formats: ['2D', 'IMAX 3D', 'Dolby Atmos'],
      cast,
      crew,
    });
  } catch (error) {
    console.error('Auto-fill error:', error);
    res.status(500).json({ error: 'Failed to auto-fill movie details.' });
  }
});

// PUT /api/movies/featured - Set the ordered list of featured premiere movies
router.put('/featured', auth, async (req, res) => {
  try {
    if (!req.user.isAdmin) {
      return res.status(403).json({ error: 'Access denied. Admins only.' });
    }

    const { movieIds } = req.body;
    if (
      !Array.isArray(movieIds) ||
      movieIds.some((id) => typeof id !== 'string' || !Movie.base.Types.ObjectId.isValid(id))
    ) {
      return res.status(400).json({ error: 'A valid list of movie IDs is required.' });
    }

    const uniqueIds = [...new Set(movieIds)];
    if (uniqueIds.length !== movieIds.length) {
      return res.status(400).json({ error: 'Movie IDs must not contain duplicates.' });
    }

    const activeMovies = await Movie.find({
      _id: { $in: uniqueIds },
      isActive: { $ne: false },
    }).select('_id');
    if (activeMovies.length !== uniqueIds.length) {
      return res.status(400).json({ error: 'Every selected movie must be active and exist.' });
    }

    const operations = [
      {
        updateMany: {
          filter: {
            $or: [{ isFeaturedPremiere: true }, { premiereOrder: { $ne: null } }],
          },
          update: {
            $set: { isFeaturedPremiere: false, premiereOrder: null },
          },
        },
      },
      ...uniqueIds.map((id, index) => ({
        updateOne: {
          filter: { _id: id },
          update: {
            $set: { isFeaturedPremiere: true, premiereOrder: index },
          },
        },
      })),
    ];

    await Movie.bulkWrite(operations);
    res.status(200).json({ movieIds: uniqueIds });
  } catch (error) {
    console.error('Featured premiere update error:', error);
    res.status(500).json({ error: 'Failed to update featured premieres.' });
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
// POST /api/movies - Create a new movie with unlimited schedule slots
router.post('/', async (req, res) => {
  try {
    const movieData = normalizeMoviePayload(req.body);
    const newMovie = new Movie(movieData);
    await newMovie.save();
    res.status(201).json(newMovie);
  } catch (error) {
    console.error('Create Movie Error:', error);
    res.status(500).json({ error: 'Failed to add movie' });
  }
});

// PUT /api/movies/:id - Update an existing movie & all schedule slots
router.put('/:id', async (req, res) => {
  try {
    const updateData = normalizeMoviePayload(req.body);
    const updatedMovie = await Movie.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true, runValidators: true }
    );
    if (!updatedMovie) {
      return res.status(404).json({ error: 'Movie not found' });
    }
    res.status(200).json(updatedMovie);
  } catch (error) {
    console.error('Update Movie Error:', error);
    res.status(500).json({ error: 'Failed to update movie' });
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