import { useState, useEffect, type FormEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Dumbbell, CheckCircle } from 'lucide-react';
import { getInviteInfo, acceptInvite } from '../api/auth';
import { getMe } from '../api/auth';
import { useAuth } from '../context/AuthContext';
import Spinner from '../components/Spinner';

type InviteInfo = {
  client_name: string;
  trainer_name: string;
  existing_user: boolean;
};

export default function AcceptInvitePage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { setUser } = useAuth();

  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [infoError, setInfoError] = useState('');
  const [infoLoading, setInfoLoading] = useState(true);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) return;
    getInviteInfo(token)
      .then(setInfo)
      .catch(err => {
        if (err?.response?.status === 410) {
          setInfoError('This invite link has already been used.');
        } else {
          setInfoError('Invalid or expired invite link.');
        }
      })
      .finally(() => setInfoLoading(false));
  }, [token]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!info?.existing_user && password !== confirm) {
      setError('Passwords do not match');
      return;
    }

    setSubmitting(true);
    try {
      await acceptInvite(token!, password);
      const user = await getMe();
      setUser(user);
      setDone(true);
      setTimeout(() => navigate('/client-dashboard'), 1500);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = "w-full px-3 py-3 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-sky-500";

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <div className="bg-sky-500 p-3 rounded-2xl mb-3">
            <Dumbbell className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">PTFlow</h1>
        </div>

        {infoLoading ? (
          <div className="flex justify-center py-12"><Spinner size="lg" /></div>
        ) : infoError ? (
          <div className="bg-white rounded-2xl border border-red-200 p-6 text-center">
            <p className="text-red-600 font-medium">{infoError}</p>
            <p className="text-sm text-gray-500 mt-2">Ask your trainer to send a new invite.</p>
          </div>
        ) : done ? (
          <div className="bg-white rounded-2xl border border-green-200 p-8 text-center">
            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-3" />
            <p className="font-bold text-gray-900 text-lg">
              {info?.existing_user ? 'Account linked!' : 'Account created!'}
            </p>
            <p className="text-sm text-gray-500 mt-1">Redirecting to your dashboard…</p>
          </div>
        ) : (
          <>
            <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 mb-4 text-center">
              <p className="text-sm text-sky-700">
                <span className="font-semibold">{info?.trainer_name}</span> has invited you to join PTFlow
              </p>
              <p className="text-base font-bold text-sky-900 mt-1">Welcome, {info?.client_name}!</p>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
              {info?.existing_user ? (
                <>
                  <p className="text-sm text-gray-600 mb-1">You already have a PTFlow account.</p>
                  <p className="text-sm text-gray-500 mb-4">
                    Enter your password to link your account with{' '}
                    <span className="font-medium text-gray-700">{info.trainer_name}</span>.
                  </p>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Your password</label>
                      <input
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        required
                        autoFocus
                        className={inputClass}
                        placeholder="••••••••"
                      />
                    </div>
                    {error && <p className="text-sm text-red-600 text-center">{error}</p>}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 bg-sky-500 hover:bg-sky-600 disabled:bg-sky-300 text-white font-semibold rounded-xl transition-colors text-base flex items-center justify-center gap-2"
                    >
                      {submitting ? <Spinner size="sm" /> : 'Link Account'}
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <p className="text-sm text-gray-600 mb-4">Set a password to activate your account.</p>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Password *</label>
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        required
                        minLength={8}
                        className={inputClass}
                        placeholder="Min. 8 characters"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Confirm password *</label>
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={confirm}
                        onChange={e => setConfirm(e.target.value)}
                        required
                        className={inputClass}
                        placeholder="••••••••"
                      />
                    </div>
                    {error && <p className="text-sm text-red-600 text-center">{error}</p>}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 bg-sky-500 hover:bg-sky-600 disabled:bg-sky-300 text-white font-semibold rounded-xl transition-colors text-base flex items-center justify-center gap-2"
                    >
                      {submitting ? <Spinner size="sm" /> : 'Activate Account'}
                    </button>
                  </form>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
