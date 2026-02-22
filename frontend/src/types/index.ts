export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  name: string;
  role: 'trainer' | 'client';
  trainer_id: number | null;
  phone: string;
  avatar: string | null;
}

export interface ClientInvite {
  id: number;
  client_name: string;
  client_email: string;
  token: string;
  used: boolean;
  created_at: string;
}

export interface Client {
  id: number;
  username: string;
  email: string;
  name: string;
  total_sessions: number;
  last_session: string | null;
}

export interface SetData {
  id?: number;
  weight: number;
  reps: number;
  tempo?: string;
  set_order: number;
}

export interface SessionExercise {
  id: number;
  exercise_name: string;
  order: number;
  sets: SetData[];
  last_session_sets: SetData[];
}

export interface Session {
  id: number;
  client: number;
  client_name: string;
  trainer: number;
  start_time: string;
  end_time: string | null;
  confirmed: boolean;
  notes: string;
  exercises: SessionExercise[];
  volume: number;
  duration_minutes: number | null;
}

export interface SessionListItem {
  id: number;
  client: number;
  client_name: string;
  start_time: string;
  end_time: string | null;
  confirmed: boolean;
  volume: number;
  exercise_count: number;
  duration_minutes: number | null;
}

export interface PR {
  exercise: string;
  weight: number;
}

export interface VolumePoint {
  date: string;
  session_id: number;
  volume: number;
}

export interface Analytics {
  total_sessions: number;
  prs: PR[];
  volume_per_session: VolumePoint[];
  max_weight_over_time: Record<string, { date: string; weight: number; exercise: string }[]>;
  last_session: { date: string; volume: number } | null;
}

export interface AuthTokens {
  access: string;
  refresh: string;
  role: 'trainer' | 'client';
  name: string;
  id: number;
}
