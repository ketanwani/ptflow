import { useState, type FormEvent, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Dumbbell, CheckCircle, ArrowLeft } from 'lucide-react';
import { forgotPassword, resetPassword } from '../api/auth';
import Spinner from '../components/Spinner';

type Step = 'email' | 'otp' | 'done';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('email');

  // Step 1
  const [email, setEmail] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [sendError, setSendError] = useState('');

  // Step 2
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState('');
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (step === 'otp') {
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    }
  }, [step]);

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault();
    setSendError('');
    setSendingOtp(true);
    try {
      await forgotPassword(email.trim().toLowerCase());
      setStep('otp');
    } catch {
      setSendError('Something went wrong. Please try again.');
    } finally {
      setSendingOtp(false);
    }
  };

  // OTP digit input handling
  const handleOtpChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6).split('');
    const next = ['', '', '', '', '', ''];
    digits.forEach((d, i) => { next[i] = d; });
    setOtp(next);
    otpRefs.current[Math.min(digits.length, 5)]?.focus();
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setResetError('');
    if (newPassword !== confirmPassword) {
      setResetError('Passwords do not match');
      return;
    }
    if (newPassword.length < 8) {
      setResetError('Password must be at least 8 characters');
      return;
    }
    const otpString = otp.join('');
    if (otpString.length < 6) {
      setResetError('Please enter the full 6-digit code');
      return;
    }
    setResetting(true);
    try {
      await resetPassword(email, otpString, newPassword);
      setStep('done');
    } catch (err: any) {
      setResetError(err?.response?.data?.error || 'Invalid or expired code. Please try again.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="bg-sky-500 p-3 rounded-2xl mb-3">
            <Dumbbell className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">PTFlow</h1>
        </div>

        {/* ── Step 1: Email ── */}
        {step === 'email' && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
            <h2 className="font-bold text-gray-900 text-lg mb-1">Forgot password?</h2>
            <p className="text-sm text-gray-500 mb-5">
              Enter your email address and we'll send you a 6-digit reset code.
            </p>
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email address</label>
                <input
                  type="email"
                  autoFocus
                  autoComplete="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  className="w-full px-3 py-3 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-sky-500"
                  placeholder="you@example.com"
                />
              </div>
              {sendError && <p className="text-sm text-red-600">{sendError}</p>}
              <button
                type="submit"
                disabled={sendingOtp}
                className="w-full py-3 bg-sky-500 hover:bg-sky-600 disabled:bg-sky-300 text-white font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {sendingOtp ? <Spinner size="sm" /> : 'Send Reset Code'}
              </button>
            </form>
          </div>
        )}

        {/* ── Step 2: OTP + new password ── */}
        {step === 'otp' && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
            <button
              onClick={() => { setStep('email'); setOtp(['','','','','','']); setResetError(''); }}
              className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-4"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
            <h2 className="font-bold text-gray-900 text-lg mb-1">Enter reset code</h2>
            <p className="text-sm text-gray-500 mb-5">
              We sent a 6-digit code to <span className="font-medium text-gray-700">{email}</span>.
              {' '}Check your inbox (and spam folder).
            </p>
            <form onSubmit={handleReset} className="space-y-5">
              {/* OTP boxes */}
              <div className="flex gap-2 justify-between" onPaste={handleOtpPaste}>
                {otp.map((digit, i) => (
                  <input
                    key={i}
                    ref={el => { otpRefs.current[i] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={e => handleOtpChange(i, e.target.value)}
                    onKeyDown={e => handleOtpKeyDown(i, e)}
                    className="w-11 h-12 text-center text-xl font-bold border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                  />
                ))}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">New password</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  className="w-full px-3 py-3 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-sky-500"
                  placeholder="Min. 8 characters"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Confirm password</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  required
                  className="w-full px-3 py-3 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-sky-500"
                  placeholder="••••••••"
                />
              </div>

              {resetError && <p className="text-sm text-red-600">{resetError}</p>}

              <button
                type="submit"
                disabled={resetting}
                className="w-full py-3 bg-sky-500 hover:bg-sky-600 disabled:bg-sky-300 text-white font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {resetting ? <Spinner size="sm" /> : 'Reset Password'}
              </button>

              <button
                type="button"
                onClick={() => { setSendingOtp(false); handleSendOtp({ preventDefault: () => {} } as FormEvent); }}
                className="w-full text-sm text-sky-600 hover:text-sky-700 py-1"
              >
                Resend code
              </button>
            </form>
          </div>
        )}

        {/* ── Step 3: Done ── */}
        {step === 'done' && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 text-center">
            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-3" />
            <h2 className="font-bold text-gray-900 text-lg mb-1">Password reset!</h2>
            <p className="text-sm text-gray-500 mb-6">
              Your password has been updated. You can now sign in with your new password.
            </p>
            <button
              onClick={() => navigate('/login')}
              className="w-full py-3 bg-sky-500 hover:bg-sky-600 text-white font-semibold rounded-xl transition-colors"
            >
              Go to Sign In
            </button>
          </div>
        )}

        {step !== 'done' && (
          <p className="text-center text-sm text-gray-500 mt-4">
            <Link to="/login" className="text-sky-600 font-medium hover:text-sky-700">
              ← Back to Sign In
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
