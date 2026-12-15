import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../utils/api';
import { validateEmail } from '../utils/validators';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSendOtp = async (e) => {
    e.preventDefault();

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      toast.error(emailCheck.error);
      return;
    }

    setLoading(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/auth/forgot-password`,
        { email: emailCheck.value },
        { timeout: 60000 }
      );
      toast.success(res.data?.message || 'OTP sent to your email!');
      setStep(2);
    } catch (error) {
      const errMsg =
        error.code === 'ECONNABORTED'
          ? 'Server took too long to wake up. Please try again.'
          : error.response?.data?.message ||
            error.response?.data?.error ||
            'Failed to send OTP. Please try again.';
      toast.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();

    if (!/^\d{6}$/.test(otp.trim())) {
      toast.error('Please enter a valid 6-digit OTP.');
      return;
    }

    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/auth/reset-password`,
        {
          email: email.trim(),
          otp: otp.trim(),
          newPassword,
        },
        { timeout: 60000 }
      );
      toast.success(res.data?.message || 'Password reset successful!');
      navigate('/login');
    } catch (error) {
      const errMsg =
        error.code === 'ECONNABORTED'
          ? 'Server took too long to respond. Please try again.'
          : error.response?.data?.message ||
            error.response?.data?.error ||
            'Invalid or expired OTP.';
      toast.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center px-4 text-white">
      <div className="bg-[#12121a] border border-white/10 p-8 md:p-10 rounded-2xl shadow-2xl w-full max-w-md border-t-4 border-t-[#ff3366]">
        <h1 className="text-3xl font-black uppercase tracking-widest mb-2">
          {step === 1 ? 'Reset Password' : 'Verify OTP'}
        </h1>
        <p className="text-slate-400 text-xs uppercase tracking-widest mb-8">
          {step === 1
            ? 'Enter your registered email to receive a 6-digit code'
            : `Enter the OTP sent to ${email}`}
        </p>

        {step === 1 ? (
          <form onSubmit={handleSendOtp} noValidate className="flex flex-col gap-5">
            <div>
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#ff3366]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="bg-gradient-to-r from-[#ff3366] to-[#ff7a00] py-3.5 rounded-lg uppercase tracking-widest font-bold text-sm hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {loading ? 'Sending OTP...' : 'Send OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} noValidate autoComplete="off" className="flex flex-col gap-5">
            <div>
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
                6-Digit OTP
              </label>
              <input
                type="text"
                name="otpCode"
                inputMode="numeric"
                maxLength="6"
                autoComplete="one-time-code"
                readOnly
                onFocus={(e) => e.target.removeAttribute('readOnly')}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                required
                placeholder="148239"
                className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-4 py-3 text-white tracking-[0.3em] font-mono focus:outline-none focus:border-[#ff3366]"
              />
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">
                New Password
              </label>
              <input
                type="password"
                name="newPasswordField"
                autoComplete="new-password"
                readOnly
                onFocus={(e) => e.target.removeAttribute('readOnly')}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full bg-[#0a0a0f] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#ff3366]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="bg-gradient-to-r from-[#ff3366] to-[#ff7a00] py-3.5 rounded-lg uppercase tracking-widest font-bold text-sm hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {loading ? 'Updating...' : 'Reset Password'}
            </button>
          </form>
        )}

        <div className="mt-6 text-center">
          <Link to="/login" className="text-xs text-slate-400 hover:text-[#ff7a00] uppercase tracking-widest">
            ← Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}