import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Users, ChevronRight, Clock, Zap, Link as LinkIcon, Copy, Check, X, Mail, Search } from 'lucide-react';
import Layout from '../components/Layout';
import Spinner from '../components/Spinner';
import { getClients, getInvites, createInvite, deleteInvite } from '../api/clients';
import { getSessions, createSession } from '../api/sessions';
import type { Client, SessionListItem, ClientInvite } from '../types';

function formatDate(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const diff = Math.floor((today.getTime() - d.getTime()) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return `${diff}d ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ── Invite modal with 2-step flow ────────────────────────────────────────────
interface InviteModalProps {
  onClose: () => void;
  onCreated: (invite: ClientInvite) => void;
}

function InviteModal({ onClose, onCreated }: InviteModalProps) {
  const [step, setStep] = useState<'form' | 'link'>('form');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCreate = async () => {
    if (!clientName.trim() || !clientEmail.trim()) return;
    setError('');
    setCreating(true);
    try {
      const invite = await createInvite(clientName.trim(), clientEmail.trim());
      const url = `${window.location.origin}/invite/${invite.token}`;
      setInviteUrl(url);
      setStep('link');
      onCreated(invite);
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.response?.data?.client_email?.[0] || 'Failed to create invite.');
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm p-6 space-y-4">
        {step === 'form' ? (
          <>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-gray-900 text-lg">Invite Client</h3>
              <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-gray-500">
              Enter your client's details. They'll receive an invite link to set their own password.
            </p>
            <input
              autoFocus
              placeholder="Full name *"
              value={clientName}
              onChange={e => setClientName(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <input
              placeholder="Email address *"
              type="email"
              value={clientEmail}
              onChange={e => setClientEmail(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCreate()}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex gap-3 pt-1">
              <button
                onClick={onClose}
                className="flex-1 py-2.5 border border-gray-300 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={creating || !clientName.trim() || !clientEmail.trim()}
                className="flex-1 py-2.5 bg-sky-500 text-white rounded-xl text-sm font-semibold hover:bg-sky-600 disabled:bg-sky-300 flex items-center justify-center gap-1"
              >
                {creating ? <Spinner size="sm" /> : <><LinkIcon className="h-3.5 w-3.5" /> Create Link</>}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-gray-900 text-lg">Invite Link Ready</h3>
              <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="bg-sky-50 border border-sky-200 rounded-xl p-3">
              <p className="text-xs text-sky-600 font-medium mb-1">
                Share this link with {clientName}
              </p>
              <p className="text-xs text-sky-800 break-all font-mono">{inviteUrl}</p>
            </div>
            <p className="text-xs text-gray-500 flex items-start gap-1.5">
              <Mail className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
              Send via WhatsApp, SMS, or email. The link expires once used.
            </p>
            <button
              onClick={handleCopy}
              className="w-full py-3 bg-sky-500 hover:bg-sky-600 text-white font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors"
            >
              {copied
                ? <><Check className="h-4 w-4" /> Copied!</>
                : <><Copy className="h-4 w-4" /> Copy Link</>
              }
            </button>
            <button
              onClick={onClose}
              className="w-full py-2 text-sm text-gray-500 hover:text-gray-700"
            >
              Done
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ── Main Dashboard ────────────────────────────────────────────────────────────
export default function TrainerDashboard() {
  const navigate = useNavigate();
  const [clients, setClients] = useState<Client[]>([]);
  const [clientSearch, setClientSearch] = useState('');
  const [recentSessions, setRecentSessions] = useState<SessionListItem[]>([]);
  const [pendingInvites, setPendingInvites] = useState<ClientInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [startingSession, setStartingSession] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([getClients(), getSessions(), getInvites()])
      .then(([c, s, inv]) => { setClients(c); setRecentSessions(s); setPendingInvites(inv); })
      .finally(() => setLoading(false));
  }, []);

  const handleStartSession = async (clientId: number) => {
    setStartingSession(clientId);
    try {
      const session = await createSession(clientId);
      navigate(`/session/${session.id}`);
    } finally {
      setStartingSession(null);
    }
  };

  const handleCancelInvite = async (id: number) => {
    await deleteInvite(id);
    setPendingInvites(prev => prev.filter(inv => inv.id !== id));
  };

  if (loading) {
    return (
      <Layout title="Dashboard">
        <div className="flex justify-center py-16"><Spinner size="lg" /></div>
      </Layout>
    );
  }

  return (
    <Layout title="Dashboard">
      {/* Clients Section */}
      <section className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="flex items-center gap-2 font-semibold text-gray-900">
            <Users className="h-4 w-4 text-sky-500" /> Clients ({clients.length})
          </h2>
          <button
            onClick={() => setShowInviteModal(true)}
            className="flex items-center gap-1 text-sm text-sky-600 font-medium hover:text-sky-700"
          >
            <Plus className="h-4 w-4" /> Invite
          </button>
        </div>

        {clients.length > 5 && (
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search clients…"
              value={clientSearch}
              onChange={e => setClientSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        )}

        {clients.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-8 text-center">
            <p className="text-gray-500 text-sm mb-2">No clients yet.</p>
            <button
              onClick={() => setShowInviteModal(true)}
              className="text-sm text-sky-600 font-medium hover:text-sky-700"
            >
              Send your first invite →
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {clients.filter(c => c.name.toLowerCase().includes(clientSearch.toLowerCase())).map((client) => (
              <div key={client.id} className="bg-white rounded-2xl border border-gray-200 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 truncate">{client.name}</p>
                    <p className="text-sm text-gray-500">
                      {client.total_sessions} sessions
                      {client.last_session && ` · Last: ${formatDate(client.last_session)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 ml-3">
                    <button
                      onClick={() => navigate(`/client/${client.id}`)}
                      className="p-2 text-gray-400 hover:text-gray-600 rounded-lg"
                      aria-label="View progress"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleStartSession(client.id)}
                      disabled={startingSession === client.id}
                      className="px-4 py-2 bg-sky-500 hover:bg-sky-600 disabled:bg-sky-300 text-white text-sm font-semibold rounded-xl transition-colors min-w-[80px] flex items-center justify-center gap-1"
                    >
                      {startingSession === client.id
                        ? <Spinner size="sm" />
                        : <><Zap className="h-3.5 w-3.5" /> Start</>
                      }
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Pending Invites */}
      {pendingInvites.length > 0 && (
        <section className="mb-6">
          <h2 className="flex items-center gap-2 font-semibold text-gray-900 mb-3">
            <Mail className="h-4 w-4 text-amber-500" /> Pending Invites ({pendingInvites.length})
          </h2>
          <div className="space-y-2">
            {pendingInvites.map(inv => (
              <div key={inv.id} className="bg-amber-50 border border-amber-200 rounded-2xl p-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900 text-sm">{inv.client_name}</p>
                  <p className="text-xs text-gray-500">{inv.client_email} · Sent {formatDate(inv.created_at)}</p>
                </div>
                <button
                  onClick={() => handleCancelInvite(inv.id)}
                  className="p-1.5 text-gray-400 hover:text-red-400 transition-colors ml-2"
                  aria-label="Cancel invite"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent Sessions */}
      <section>
        <h2 className="flex items-center gap-2 font-semibold text-gray-900 mb-3">
          <Clock className="h-4 w-4 text-sky-500" /> Recent Sessions
        </h2>
        {recentSessions.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-6">No sessions yet.</p>
        ) : (
          <div className="space-y-2">
            {recentSessions.slice(0, 10).map((s) => (
              <button
                key={s.id}
                onClick={() => navigate(`/session/${s.id}`)}
                className="w-full bg-white rounded-2xl border border-gray-200 p-4 text-left hover:border-sky-300 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{s.client_name}</p>
                    <p className="text-sm text-gray-500">
                      {formatDate(s.start_time)}
                      {s.exercise_count > 0 && ` · ${s.exercise_count} exercises`}
                      {s.volume > 0 && ` · ${s.volume.toLocaleString()}kg vol`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!s.end_time && (
                      <span className="text-xs bg-green-100 text-green-700 font-medium px-2 py-0.5 rounded-full">
                        Live
                      </span>
                    )}
                    {s.duration_minutes && (
                      <span className="text-sm text-gray-400">{s.duration_minutes}m</span>
                    )}
                    <ChevronRight className="h-4 w-4 text-gray-400" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Invite Modal */}
      {showInviteModal && (
        <InviteModal
          onClose={() => setShowInviteModal(false)}
          onCreated={(invite) => setPendingInvites(prev => [invite, ...prev])}
        />
      )}
    </Layout>
  );
}
