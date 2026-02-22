import api from './client';
import type { AuthTokens, User } from '../types';

export const login = async (username: string, password: string): Promise<AuthTokens> => {
  const { data } = await api.post<AuthTokens>('/auth/login/', { username, password });
  localStorage.setItem('access_token', data.access);
  localStorage.setItem('refresh_token', data.refresh);
  localStorage.setItem('user_role', data.role);
  localStorage.setItem('user_name', data.name);
  localStorage.setItem('user_id', String(data.id));
  return data;
};

export const logout = () => {
  localStorage.clear();
  window.location.href = '/login';
};

export const getMe = async (): Promise<User> => {
  const { data } = await api.get<User>('/auth/me/');
  return data;
};

const storeTokens = (tokens: AuthTokens) => {
  localStorage.setItem('access_token', tokens.access);
  localStorage.setItem('refresh_token', tokens.refresh);
  localStorage.setItem('user_role', tokens.role);
  localStorage.setItem('user_name', tokens.name);
  localStorage.setItem('user_id', String(tokens.id));
};

export const registerTrainer = async (payload: {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  password: string;
}): Promise<AuthTokens> => {
  const { data } = await api.post<AuthTokens>('/auth/register/', payload);
  storeTokens(data);
  return data;
};

export const getInviteInfo = async (token: string): Promise<{ client_name: string; trainer_name: string; existing_user: boolean }> => {
  const { data } = await api.get(`/auth/invite/${token}/`);
  return data;
};

export const acceptInvite = async (token: string, password: string): Promise<AuthTokens> => {
  const { data } = await api.post<AuthTokens>('/auth/accept-invite/', { token, password });
  storeTokens(data);
  return data;
};

export const uploadAvatar = async (file: File): Promise<User> => {
  const form = new FormData();
  form.append('avatar', file);
  const { data } = await api.post<User>('/auth/avatar/', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

export const updateProfile = async (payload: {
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  current_password?: string;
  new_password?: string;
}): Promise<User> => {
  const { data } = await api.patch<User>('/auth/profile/', payload);
  return data;
};

export const forgotPassword = async (email: string): Promise<void> => {
  await api.post('/auth/forgot-password/', { email });
};

export const resetPassword = async (email: string, otp: string, new_password: string): Promise<void> => {
  await api.post('/auth/reset-password/', { email, otp, new_password });
};
