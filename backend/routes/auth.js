const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const User = require('../models/User');
const auth = require('../middleware/auth');
const {
  validateAndSanitizeUsername,
  validateAndSanitizeEmail,
} = require('../utils/validators');

const router = express.Router();

// 1. REGISTER ROUTE (Sanitizes username & enforces valid email)
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const nameCheck = validateAndSanitizeUsername(name);
    if (!nameCheck.valid) {
      return res.status(400).json({ message: nameCheck.error });
    }

    const emailCheck = validateAndSanitizeEmail(email);
    if (!emailCheck.valid) {
      return res.status(400).json({ message: emailCheck.error });
    }

    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const existingUser = await User.findOne({ email: emailCheck.value });
    if (existingUser) {
      return res.status(400).json({ message: 'Email is already registered.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new User({
      name: nameCheck.value,
      email: emailCheck.value,
      password: hashedPassword,
    });

    await newUser.save();
    res.status(201).json({ message: 'Account created successfully! Please log in.' });
  } catch (error) {
    console.error('Register Error:', error);
    if (error.name === 'ValidationError') {
      const firstMsg = Object.values(error.errors)[0]?.message || 'Invalid registration data.';
      return res.status(400).json({ message: firstMsg });
    }
    res.status(500).json({ message: 'Registration failed. Please try again.' });
  }
});

// 2. LOGIN ROUTE (Blocks NoSQL object payloads & invalid email syntax)
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const emailCheck = validateAndSanitizeEmail(email);
    if (!emailCheck.valid) {
      return res.status(400).json({ message: emailCheck.error });
    }

    if (typeof password !== 'string' || !password) {
      return res.status(400).json({ message: 'Password is required.' });
    }

    const user = await User.findOne({ email: emailCheck.value });
    if (!user) {
      return res.status(404).json({ message: 'No account found with that email.' });
    }

    const isPasswordCorrect = await bcrypt.compare(password, user.password);
    if (!isPasswordCorrect) {
      return res.status(400).json({ message: 'Invalid email or password.' });
    }

    const adminStatus = Boolean(user.isAdmin === true || user.role === 'admin');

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
        email: user.email,
        role: adminStatus ? 'admin' : 'customer',
        isAdmin: adminStatus,
      },
    });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({ message: 'Login failed. Please try again.' });
  }
});

// 3. LIVE SESSION CHECK (Used by Navbar to verify live Admin role)
router.get('/me', auth, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const user = await User.findById(userId).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    const adminStatus = Boolean(user.isAdmin === true || user.role === 'admin');
    res.status(200).json({
      id: user._id,
      name: user.name,
      email: user.email,
      isAdmin: adminStatus,
      role: adminStatus ? 'admin' : 'customer',
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to verify session.' });
  }
});

// 4. FORGOT PASSWORD (SEND OTP)
router.post('/forgot-password', async (req, res) => {
  try {
    const emailCheck = validateAndSanitizeEmail(req.body.email);
    if (!emailCheck.valid) {
      return res.status(400).json({ message: emailCheck.error });
    }

    const user = await User.findOne({ email: emailCheck.value });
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
        message: 'Email service not configured on the server.',
      });
    }

    res.status(200).json({ message: 'OTP sent to your email!' });
  } catch (error) {
    console.error('Forgot Password Error:', error);
    res.status(500).json({ message: error.message || 'Failed to send OTP email.' });
  }
});

// 5. RESET PASSWORD (VERIFY OTP)
router.post('/reset-password', async (req, res) => {
  try {
    const emailCheck = validateAndSanitizeEmail(req.body.email);
    if (!emailCheck.valid) {
      return res.status(400).json({ message: emailCheck.error });
    }

    const { otp, newPassword } = req.body;
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const cleanOtp = typeof otp === 'string' ? otp.trim() : '';
    if (!/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({ message: 'OTP must be a 6-digit number.' });
    }

    const user = await User.findOne({
      email: emailCheck.value,
      resetPasswordOtp: cleanOtp,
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

module.exports = router;