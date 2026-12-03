import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';

export default function ForgotPassword() {
  const [step, setStep] = useState(1); // 1 = Enter Email, 2 = Enter OTP & New Password
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  // Step 1: Request OTP
  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const res = await axios.post('http://localhost:5000/api/auth/forgot-password', { email });
      setMessage(res.data.message || 'OTP sent to your email!');
      setStep(2); // Move to OTP verification screen
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send OTP. Check your email.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Validate OTP & Reset Password
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const res = await axios.post('http://localhost:5000/api/auth/reset-password', {
        email,
        otp,
        newPassword,
      });
      setMessage(res.data.message || 'Account secured! Redirecting to login...');
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid or expired OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex justify-center items-center min-h-[80vh] px-4">
      <div className="bg-gray-800 p-8 rounded-xl shadow-2xl w-full max-w-md border border-white/10">
        <h2 className="text-3xl font-bold text-white mb-2 text-center">
          {step === 1 ? 'Account Recovery' : 'Verify OTP'}
        </h2>
        <p className="text-gray-400 text-sm text-center mb-6">
          {step === 1
            ? 'Enter your email address to receive a 6-digit security code.'
            : `Enter the 6-digit code sent to ${email} and choose a new password.`}
        </p>

        {message && <p className="text-green-400 bg-green-900/30 p-3 rounded mb-4 text-center text-sm">{message}</p>}
        {error && <p className="text-red-400 bg-red-900/30 p-3 rounded mb-4 text-center text-sm">{error}</p>}

        {step === 1 ? (
          <form onSubmit={handleSendOtp} className="flex flex-col space-y-4">
            <input
              type="email"
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="p-3 rounded bg-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-red-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-red-600 text-white p-3 rounded font-bold hover:bg-red-700 transition disabled:opacity-50"
            >
              {loading ? 'Sending OTP...' : 'Send OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="flex flex-col space-y-4">
            <input
              type="text"
              maxLength="6"
              placeholder="6-Digit OTP Code"
              autoComplete="off"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              required
              className="p-3 rounded bg-gray-700 text-white tracking-widest text-center text-lg font-bold focus:outline-none focus:ring-2 focus:ring-red-500"
            />
            <input
              type="password"
              autoComplete="new-password"
              placeholder="New Password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              className="p-3 rounded bg-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-red-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-red-600 text-white p-3 rounded font-bold hover:bg-red-700 transition disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Verify & Reset Password'}
            </button>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-sm text-gray-400 hover:text-white transition"
            >
              Change Email
            </button>
          </form>
        )}

        <p className="text-gray-400 mt-6 text-center text-sm">
          Remembered your password?{' '}
          <Link to="/login" className="text-red-500 hover:underline">
            Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
}