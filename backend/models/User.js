const mongoose = require('mongoose');
const { STRICT_EMAIL_REGEX, SAFE_USERNAME_REGEX } = require('../utils/validators');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Username is required'],
      trim: true,
      minlength: [2, 'Username must be at least 2 characters'],
      maxlength: [40, 'Username cannot exceed 40 characters'],
      match: [
        SAFE_USERNAME_REGEX,
        'Username contains disallowed characters or symbols',
      ],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: [
        STRICT_EMAIL_REGEX,
        'Please provide a valid email address with a real domain',
      ],
    },
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      default: 'customer',
      enum: ['customer', 'admin'],
    },
    isAdmin: {
      type: Boolean,
      default: false,
    },
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Movie' }],
    resetPasswordOtp: { type: String },
    resetPasswordExpires: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);