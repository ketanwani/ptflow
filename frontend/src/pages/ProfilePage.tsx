import { useState, useRef, type FormEvent } from 'react';
import { User, Phone, Mail, Lock, CheckCircle, Camera } from 'lucide-react';
import Layout from '../components/Layout';
import Spinner from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import { updateProfile, uploadAvatar } from '../api/auth';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Avatar
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState('');

  // Profile info
  const [firstName, setFirstName] = useState(user?.first_name ?? '');
  const [lastName, setLastName] = useState(user?.last_name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [savingInfo, setSavingInfo] = useState(false);
  const [infoError, setInfoError] = useState('');
  const [infoSaved, setInfoSaved] = useState(false);

  // Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSaved, setPwSaved] = useState(false);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError('');

    // Show preview immediately
    const reader = new FileReader();
    reader.onload = (ev) => setAvatarPreview(ev.target?.result as string);
    reader.readAsDataURL(file);

    // Upload
    setUploadingAvatar(true);
    try {
      const updated = await uploadAvatar(file);
      setUser(updated);
      setAvatarPreview(null); // use the server URL from user object
    } catch (err: any) {
      setAvatarError(err?.response?.data?.error || 'Upload failed.');
      setAvatarPreview(null);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleInfoSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInfoError('');
    setInfoSaved(false);
    setSavingInfo(true);
    try {
      const updated = await updateProfile({ first_name: firstName, last_name: lastName, email, phone });
      setUser(updated);
      setInfoSaved(true);
      setTimeout(() => setInfoSaved(false), 3000);
    } catch (err: any) {
      setInfoError(err?.response?.data?.error || 'Failed to save changes.');
    } finally {
      setSavingInfo(false);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSaved(false);
    if (newPassword !== confirmPassword) { setPwError('Passwords do not match.'); return; }
    if (newPassword.length < 8) { setPwError('New password must be at least 8 characters.'); return; }
    setSavingPw(true);
    try {
      await updateProfile({ current_password: currentPassword, new_password: newPassword });
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
      setPwSaved(true);
      setTimeout(() => setPwSaved(false), 3000);
    } catch (err: any) {
      setPwError(err?.response?.data?.error || 'Failed to update password.');
    } finally {
      setSavingPw(false);
    }
  };

  const avatarSrc = avatarPreview ?? user?.avatar ?? null;
  const initials = `${user?.first_name?.[0] ?? ''}${user?.last_name?.[0] ?? ''}`.toUpperCase() || user?.username?.[0]?.toUpperCase() || '?';
  const inputClass = "w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-sky-500";

  return (
    <Layout title="Profile" back={user?.role === 'trainer' ? '/dashboard' : '/client-dashboard'}>
      <div className="space-y-5 max-w-lg mx-auto py-2">

        {/* Avatar */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 flex flex-col items-center gap-3">
          <div className="relative">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt="Profile"
                className="w-24 h-24 rounded-full object-cover border-2 border-gray-200"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-sky-100 flex items-center justify-center border-2 border-gray-200">
                <span className="text-2xl font-bold text-sky-600">{initials}</span>
              </div>
            )}
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              className="absolute bottom-0 right-0 bg-sky-500 hover:bg-sky-600 disabled:bg-sky-300 text-white rounded-full p-1.5 shadow-md transition-colors"
              aria-label="Change photo"
            >
              {uploadingAvatar ? <Spinner size="sm" /> : <Camera className="h-4 w-4" />}
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarChange}
          />
          <div className="text-center">
            <p className="font-semibold text-gray-900">{user?.name}</p>
            <p className="text-xs text-gray-400 capitalize">{user?.role}</p>
          </div>
          {avatarError && <p className="text-sm text-red-600">{avatarError}</p>}
        </div>

        {/* Profile info */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <User className="h-4 w-4 text-sky-500" /> Personal Info
          </h2>
          <form onSubmit={handleInfoSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">First name</label>
                <input value={firstName} onChange={e => setFirstName(e.target.value)} required className={inputClass} placeholder="First" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Last name</label>
                <input value={lastName} onChange={e => setLastName(e.target.value)} className={inputClass} placeholder="Last" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1 flex items-center gap-1">
                <Mail className="h-3 w-3" /> Email
              </label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" className={inputClass} placeholder="you@example.com" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1 flex items-center gap-1">
                <Phone className="h-3 w-3" /> Phone
              </label>
              <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} className={inputClass} placeholder="+1 555 000 0000" />
            </div>
            <div className="text-xs text-gray-400">
              Username: <span className="font-mono text-gray-600">{user?.username}</span>
            </div>
            {infoError && <p className="text-sm text-red-600">{infoError}</p>}
            <button
              type="submit"
              disabled={savingInfo}
              className="w-full py-2.5 bg-sky-500 hover:bg-sky-600 disabled:bg-sky-300 text-white font-semibold rounded-xl text-sm transition-colors flex items-center justify-center gap-2"
            >
              {savingInfo ? <Spinner size="sm" /> : infoSaved ? <><CheckCircle className="h-4 w-4" /> Saved!</> : 'Save Changes'}
            </button>
          </form>
        </div>

        {/* Change password */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Lock className="h-4 w-4 text-sky-500" /> Change Password
          </h2>
          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Current password</label>
              <input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required autoComplete="current-password" className={inputClass} placeholder="••••••••" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">New password</label>
              <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required autoComplete="new-password" minLength={8} className={inputClass} placeholder="Min. 8 characters" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Confirm new password</label>
              <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required autoComplete="new-password" className={inputClass} placeholder="••••••••" />
            </div>
            {pwError && <p className="text-sm text-red-600">{pwError}</p>}
            <button
              type="submit"
              disabled={savingPw}
              className="w-full py-2.5 bg-gray-900 hover:bg-gray-800 disabled:bg-gray-300 text-white font-semibold rounded-xl text-sm transition-colors flex items-center justify-center gap-2"
            >
              {savingPw ? <Spinner size="sm" /> : pwSaved ? <><CheckCircle className="h-4 w-4" /> Updated!</> : 'Update Password'}
            </button>
          </form>
        </div>

      </div>
    </Layout>
  );
}
