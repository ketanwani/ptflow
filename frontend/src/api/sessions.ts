import api from './client';
import type { Session, SessionListItem, SessionExercise, SetData } from '../types';

// Sessions
export const getSessions = async (clientId?: number): Promise<SessionListItem[]> => {
  const params = clientId ? { client_id: clientId } : {};
  const { data } = await api.get<SessionListItem[]>('/sessions/', { params });
  return data;
};

export const getSession = async (id: number): Promise<Session> => {
  const { data } = await api.get<Session>(`/sessions/${id}/`);
  return data;
};

export const createSession = async (clientId: number): Promise<Session> => {
  const { data } = await api.post<Session>('/sessions/', { client: clientId });
  return data;
};

export const endSession = async (id: number): Promise<void> => {
  await api.post(`/sessions/${id}/end/`);
};

export const updateSession = async (id: number, payload: Partial<Session>): Promise<Session> => {
  const { data } = await api.patch<Session>(`/sessions/${id}/`, payload);
  return data;
};

export const saveSignature = async (id: number, signature: string): Promise<void> => {
  await api.patch(`/sessions/${id}/`, { signature });
};

// Exercises
export const addExercise = async (sessionId: number, exerciseName: string): Promise<SessionExercise> => {
  const { data } = await api.post<SessionExercise>(`/sessions/${sessionId}/exercises/`, {
    exercise_name: exerciseName,
  });
  return data;
};

export const deleteExercise = async (exerciseId: number): Promise<void> => {
  await api.delete(`/exercises/${exerciseId}/`);
};

// Sets
export const addSet = async (exerciseId: number, setData: Omit<SetData, 'id' | 'set_order'>): Promise<SetData> => {
  const { data } = await api.post<SetData>(`/exercises/${exerciseId}/sets/`, setData);
  return data;
};

export const updateSet = async (setId: number, setData: Partial<SetData>): Promise<SetData> => {
  const { data } = await api.patch<SetData>(`/sets/${setId}/`, setData);
  return data;
};

export const deleteSet = async (setId: number): Promise<void> => {
  await api.delete(`/sets/${setId}/`);
};

// Exercise suggestions
export const getExerciseSuggestions = async (q: string): Promise<string[]> => {
  const { data } = await api.get<string[]>('/exercises/suggestions/', { params: { q } });
  return data;
};
