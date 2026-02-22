import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar,
} from 'recharts';
import { Trophy, BarChart2, Calendar, Zap, ChevronRight } from 'lucide-react';
import Layout from '../components/Layout';
import Spinner from '../components/Spinner';
import { getClients, getAnalytics } from '../api/clients';
import { getSessions, createSession } from '../api/sessions';
import type { Client, Analytics, SessionListItem } from '../types';

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

interface StatCardProps { label: string; value: string | number; icon: React.ReactNode }
function StatCard({ label, value, icon }: StatCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-4">
      <div className="flex items-center gap-2 text-gray-500 text-xs mb-1">
        {icon}{label}
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
    </div>
  );
}

export default function ClientProgressPage() {
  const { clientId } = useParams<{ clientId: string }>();
  const navigate = useNavigate();
  const id = parseInt(clientId!);

  const [client, setClient] = useState<Client | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [sessions, setSessions] = useState<SessionListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedExercise, setSelectedExercise] = useState<string>('');
  const [startingSession, setStartingSession] = useState(false);

  useEffect(() => {
    Promise.all([
      getClients(),
      getAnalytics(id),
      getSessions(id),
    ]).then(([clients, anal, sess]) => {
      const c = clients.find(cl => cl.id === id);
      setClient(c || null);
      setAnalytics(anal);
      setSessions(sess);
      // Default to first exercise with max weight data
      const first = Object.keys(anal.max_weight_over_time)[0];
      if (first) setSelectedExercise(first);
    }).finally(() => setLoading(false));
  }, [id]);

  const handleStartSession = async () => {
    setStartingSession(true);
    try {
      const session = await createSession(id);
      navigate(`/session/${session.id}`);
    } finally {
      setStartingSession(false);
    }
  };

  if (loading) {
    return (
      <Layout title="Client Progress" back="/dashboard">
        <div className="flex justify-center py-16"><Spinner size="lg" /></div>
      </Layout>
    );
  }

  if (!client || !analytics) {
    return (
      <Layout title="Client Progress" back="/dashboard">
        <p className="text-center text-gray-500 py-8">Client not found.</p>
      </Layout>
    );
  }

  const exerciseOptions = Object.keys(analytics.max_weight_over_time);
  const chartData = selectedExercise ? analytics.max_weight_over_time[selectedExercise] ?? [] : [];

  return (
    <Layout title={client.name} back="/dashboard">
      {/* Quick start */}
      <button
        onClick={handleStartSession}
        disabled={startingSession}
        className="w-full mb-4 py-3 bg-sky-500 hover:bg-sky-600 disabled:bg-sky-300 text-white font-semibold rounded-2xl flex items-center justify-center gap-2 transition-colors"
      >
        {startingSession ? <Spinner size="sm" /> : <><Zap className="h-4 w-4" /> Start Session</>}
      </button>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <StatCard
          label="Total Sessions"
          value={analytics.total_sessions}
          icon={<Calendar className="h-3.5 w-3.5" />}
        />
        <StatCard
          label="PRs"
          value={analytics.prs.length}
          icon={<Trophy className="h-3.5 w-3.5" />}
        />
        {analytics.last_session && (
          <>
            <StatCard
              label="Last Session"
              value={formatDate(analytics.last_session.date)}
              icon={<Calendar className="h-3.5 w-3.5" />}
            />
            <StatCard
              label="Last Volume"
              value={`${Math.round(analytics.last_session.volume).toLocaleString()}kg`}
              icon={<BarChart2 className="h-3.5 w-3.5" />}
            />
          </>
        )}
      </div>

      {/* Volume chart */}
      {analytics.volume_per_session.length > 1 && (
        <section className="bg-white rounded-2xl border border-gray-200 p-4 mb-4">
          <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <BarChart2 className="h-4 w-4 text-sky-500" /> Volume per Session
          </h3>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={analytics.volume_per_session} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={formatDate} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip
                formatter={(v: number) => [`${Math.round(v).toLocaleString()}kg`, 'Volume']}
                labelFormatter={formatDate}
              />
              <Bar dataKey="volume" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>
      )}

      {/* Max weight over time */}
      {exerciseOptions.length > 0 && (
        <section className="bg-white rounded-2xl border border-gray-200 p-4 mb-4">
          <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <Trophy className="h-4 w-4 text-sky-500" /> Max Weight Progress
          </h3>
          <select
            value={selectedExercise}
            onChange={e => setSelectedExercise(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            {exerciseOptions.map(ex => (
              <option key={ex} value={ex}>{analytics.max_weight_over_time[ex]?.[0]?.exercise ?? ex}</option>
            ))}
          </select>
          {chartData.length > 1 ? (
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={formatDate} />
                <YAxis tick={{ fontSize: 10 }} unit="kg" />
                <Tooltip
                  formatter={(v: number) => [`${v}kg`, 'Max Weight']}
                  labelFormatter={formatDate}
                />
                <Line type="monotone" dataKey="weight" stroke="#0ea5e9" strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-gray-400 text-center py-4">Not enough data for chart yet</p>
          )}
        </section>
      )}

      {/* PRs */}
      {analytics.prs.length > 0 && (
        <section className="bg-white rounded-2xl border border-gray-200 p-4 mb-4">
          <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <Trophy className="h-4 w-4 text-yellow-500" /> Personal Records
          </h3>
          <div className="space-y-2">
            {analytics.prs.slice(0, 8).map((pr, i) => (
              <div key={i} className="flex items-center justify-between py-1.5 border-b border-gray-100 last:border-0">
                <span className="text-sm text-gray-700">{pr.exercise}</span>
                <span className="text-sm font-semibold text-gray-900">{pr.weight}kg</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Session history */}
      <section>
        <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
          <Calendar className="h-4 w-4 text-sky-500" /> Session History
        </h3>
        {sessions.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-4">No sessions yet.</p>
        ) : (
          <div className="space-y-2 pb-8">
            {sessions.map(s => (
              <button
                key={s.id}
                onClick={() => navigate(`/session/${s.id}`)}
                className="w-full bg-white rounded-2xl border border-gray-200 p-4 text-left hover:border-sky-300 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{formatDate(s.start_time)}</p>
                    <p className="text-sm text-gray-500">
                      {s.exercise_count} exercises
                      {s.volume > 0 && ` · ${Math.round(s.volume).toLocaleString()}kg`}
                      {s.duration_minutes && ` · ${s.duration_minutes}m`}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-gray-400" />
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </Layout>
  );
}
