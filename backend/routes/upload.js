const express = require('express');
const multer = require('multer');
const router = express.Router();

// Store image in memory so it saves directly inside MongoDB Atlas
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }, // 8MB max per poster
});

// POST /api/upload - Return a portable Data URL stored in MongoDB
router.post('/', upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const base64 = req.file.buffer.toString('base64');
  const imageUrl = `data:${req.file.mimetype};base64,${base64}`;
  res.status(200).json({ imageUrl });
});

module.exports = router;