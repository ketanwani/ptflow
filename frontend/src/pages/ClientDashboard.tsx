import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar,
} from 'recharts';
import { Trophy, BarChart2, Calendar, ChevronRight } from 'lucide-react';
import Layout from '../components/Layout';
import Spinner from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import { getAnalytics } from '../api/clients';
import { getSessions } from '../api/sessions';
import type { Analytics, SessionListItem } from '../types';

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function ClientDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [sessions, setSessions] = useState<SessionListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedExercise, setSelectedExercise] = useState('');

  useEffect(() => {
    if (!user) return;
    Promise.all([getAnalytics(user.id), getSessions()])
      .then(([anal, sess]) => {
        setAnalytics(anal);
        setSessions(sess);
        const first = Object.keys(anal.max_weight_over_time)[0];
        if (first) setSelectedExercise(first);
      })
      .finally(() => setLoading(false));
  }, [user]);

  if (loading || !user) {
    return (
      <Layout title="My Progress">
        <div className="flex justify-center py-16"><Spinner size="lg" /></div>
      </Layout>
    );
  }

  if (!analytics) {
    return (
      <Layout title="My Progress">
        <p className="text-center text-gray-500 py-8">No data yet.</p>
      </Layout>
    );
  }

  const exerciseOptions = Object.keys(analytics.max_weight_over_time);
  const chartData = selectedExercise ? analytics.max_weight_over_time[selectedExercise] ?? [] : [];

  return (
    <Layout title="My Progress">
      {/* Welcome */}
      <div className="mb-5">
        <h2 className="text-xl font-bold text-gray-900">Hey, {user.first_name || user.name} 👋</h2>
        <p className="text-sm text-gray-500 mt-0.5">Here's your training overview</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="bg-white rounded-2xl border border-gray-200 p-4">
          <div className="flex items-center gap-1.5 text-gray-500 text-xs mb-1">
            <Calendar className="h-3.5 w-3.5" /> Total Sessions
          </div>
          <p className="text-3xl font-bold text-gray-900">{analytics.total_sessions}</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-4">
          <div className="flex items-center gap-1.5 text-gray-500 text-xs mb-1">
            <Trophy className="h-3.5 w-3.5" /> Personal Records
          </div>
          <p className="text-3xl font-bold text-gray-900">{analytics.prs.length}</p>
        </div>
        {analytics.last_session && (
          <div className="col-span-2 bg-sky-50 rounded-2xl border border-sky-200 p-4">
            <div className="flex items-center gap-1.5 text-sky-600 text-xs mb-1">
              <Calendar className="h-3.5 w-3.5" /> Last Session
            </div>
            <p className="font-bold text-sky-900">
              {formatDate(analytics.last_session.date)}
              {' '}· {Math.round(analytics.last_session.volume).toLocaleString()}kg volume
            </p>
          </div>
        )}
      </div>

      {/* Volume chart */}
      {analytics.volume_per_session.length > 1 && (
        <section className="bg-white rounded-2xl border border-gray-200 p-4 mb-4">
          <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <BarChart2 className="h-4 w-4 text-sky-500" /> Volume per Session
          </h3>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={analytics.volume_per_session} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={formatDate} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip formatter={(v: number) => [`${Math.round(v).toLocaleString()}kg`, 'Volume']} labelFormatter={formatDate} />
              <Bar dataKey="volume" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>
      )}

      {/* Max weight progress */}
      {exerciseOptions.length > 0 && (
        <section className="bg-white rounded-2xl border border-gray-200 p-4 mb-4">
          <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <Trophy className="h-4 w-4 text-sky-500" /> Strength Progress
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
                <Tooltip formatter={(v: number) => [`${v}kg`, 'Max Weight']} labelFormatter={formatDate} />
                <Line type="monotone" dataKey="weight" stroke="#0ea5e9" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-gray-400 text-center py-3">Need more sessions for a trend</p>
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
            {analytics.prs.slice(0, 6).map((pr, i) => (
              <div key={i} className="flex items-center justify-between py-1.5 border-b border-gray-100 last:border-0">
                <span className="text-sm text-gray-700">{pr.exercise}</span>
                <span className="text-sm font-bold text-sky-600">{pr.weight}kg</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Session history */}
      <section className="pb-8">
        <h3 className="font-semibold text-gray-900 mb-3">Session History</h3>
        <div className="space-y-2">
          {sessions.slice(0, 10).map(s => (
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
      </section>
    </Layout>
  );
}
