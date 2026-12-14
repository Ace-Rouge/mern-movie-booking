const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// 1. REGISTER
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'Email already in use' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({ name, email, password: hashedPassword });
    await newUser.save();

    res.status(201).json({ message: 'User registered successfully!' });
  } catch (error) {
    console.error('Register Error:', error);
    res.status(500).json({ message: 'Registration failed' });
  }
});

// 2. LOGIN
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // .lean() reads raw Atlas fields directly so manual DB edits are never missed
    const user = await User.findOne({ email }).lean();
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const isPasswordCorrect = await bcrypt.compare(password, user.password);
    if (!isPasswordCorrect) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // True if EITHER isAdmin is true OR role is "admin" in MongoDB
    const adminStatus = Boolean(
      user.isAdmin === true || user.role === 'admin' || user.isadmin === true
    );

    const token = jwt.sign(
      { id: user._id, isAdmin: adminStatus },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.status(200).json({
      token,
      isAdmin: adminStatus,
      message: 'Logged in successfully',
      user: {
        id: user._id,
        name: user.name,
        role: adminStatus ? 'admin' : 'customer',
      },
    });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({ message: 'Login failed' });
  }
});

// 3. FORGOT PASSWORD (SEND OTP)
router.post('/forgot-password', async (req, res) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ message: 'Please enter your email address.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'No account found with that email.' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.resetPasswordOtp = otp;
    user.resetPasswordExpires = Date.now() + 10 * 60 * 1000;
    await user.save();

    const htmlContent = `
      <div style="font-family: sans-serif; background: #0a0a0f; color: #f8fafc; padding: 24px; border-radius: 12px; max-width: 450px;">
        <h2 style="color: #ff3366; margin-top: 0;">Password Reset Request</h2>
        <p>Use the 6-digit OTP below to reset your CinePulse password:</p>
        <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #ff7a00; margin: 20px 0;">
          ${otp}
        </div>
        <p style="font-size: 12px; color: #94a3b8;">This code expires in 10 minutes.</p>
      </div>
    `;

    // Use Brevo HTTPS API (Port 443) when deployed on Render
    if (process.env.BREVO_API_KEY) {
      const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': process.env.BREVO_API_KEY.trim(),
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          sender: {
            name: 'CinePulse',
            email: process.env.EMAIL_USER || 'aswinas206@gmail.com',
          },
          to: [{ email: user.email, name: user.name || 'CinePulse User' }],
          subject: 'CinePulse Password Reset OTP',
          htmlContent,
          textContent: `Your CinePulse password reset OTP is ${otp}. It expires in 10 minutes.`,
        }),
      });

      if (!brevoRes.ok) {
        const errData = await brevoRes.json().catch(() => ({}));
        throw new Error(errData.message || `Brevo API error (${brevoRes.status})`);
      }
    } else if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      // Localhost SMTP fallback
      const transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS.replace(/\s+/g, ''),
        },
      });

      await transporter.sendMail({
        from: `"CinePulse" <${process.env.EMAIL_USER}>`,
        to: user.email,
        subject: 'CinePulse Password Reset OTP',
        html: htmlContent,
      });
    } else {
      return res.status(500).json({
        message: 'Email service not configured. Add BREVO_API_KEY and EMAIL_USER in Render.',
      });
    }

    res.status(200).json({ message: 'OTP sent to your email!' });
  } catch (error) {
    console.error('Forgot Password Error:', error);
    res.status(500).json({ message: error.message || 'Failed to send OTP email.' });
  }
});
// 4. RESET PASSWORD (VERIFY OTP)
router.post('/reset-password', async (req, res) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const otp = (req.body.otp || '').trim();
    const { newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({ message: 'Email, OTP, and new password are required.' });
    }

    const user = await User.findOne({
      email,
      resetPasswordOtp: otp,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired OTP.' });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetPasswordOtp = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.status(200).json({ message: 'Password reset successful! You can now log in.' });
  } catch (error) {
    console.error('Reset Password Error:', error);
    res.status(500).json({ message: 'Failed to reset password.' });
  }
});

// 5. GET /api/auth/me - Return live user role & admin status for Navbar sync
router.get('/me', auth, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const user = await User.findById(userId)
      .select('name email role isAdmin isadmin')
      .lean();

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const adminStatus = Boolean(
      user.isAdmin === true || user.role === 'admin' || user.isadmin === true
    );

    res.status(200).json({
      id: user._id,
      name: user.name,
      email: user.email,
      isAdmin: adminStatus,
    });
  } catch (error) {
    console.error('Error verifying user session:', error);
    res.status(500).json({ error: 'Failed to verify user session.' });
  }
});

// 6. GET /api/auth/wishlist - Fetch all saved movies for the logged-in user
router.get('/wishlist', auth, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const user = await User.findById(userId).populate('wishlist');

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    // Filter out null entries in case an Admin deleted a saved movie
    const validWishlist = (user.wishlist || []).filter(Boolean);
    res.status(200).json(validWishlist);
  } catch (error) {
    console.error('Error fetching wishlist:', error);
    res.status(500).json({ error: 'Failed to load wishlist.' });
  }
});

// 7. POST /api/auth/wishlist/:movieId - Atomically add or remove a movie from wishlist
router.post('/wishlist/:movieId', auth, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const { movieId } = req.params;

    const user = await User.findById(userId).select('wishlist');
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const alreadySaved = (user.wishlist || []).some(
      (savedId) => savedId.toString() === movieId.toString()
    );

    if (alreadySaved) {
      await User.findByIdAndUpdate(userId, { $pull: { wishlist: movieId } });
      return res.status(200).json({ isInterested: false });
    } else {
      await User.findByIdAndUpdate(userId, { $addToSet: { wishlist: movieId } });
      return res.status(200).json({ isInterested: true });
    }
  } catch (error) {
    console.error('Error toggling wishlist:', error);
    res.status(500).json({ error: 'Failed to update wishlist.' });
  }
});

module.exports = router;