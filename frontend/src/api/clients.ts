import api from './client';
import type { Client, Analytics, ClientInvite } from '../types';

export const getClients = async (): Promise<Client[]> => {
  const { data } = await api.get<Client[]>('/clients/');
  return data;
};

export const createClient = async (payload: {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
}): Promise<Client> => {
  const { data } = await api.post<Client>('/clients/create/', payload);
  return data;
};

export const getAnalytics = async (clientId: number): Promise<Analytics> => {
  const { data } = await api.get<Analytics>(`/analytics/client/${clientId}/`);
  return data;
};

export const getInvites = async (): Promise<ClientInvite[]> => {
  const { data } = await api.get<ClientInvite[]>('/invites/');
  return data;
};

export const createInvite = async (client_name: string, client_email: string): Promise<ClientInvite> => {
  const { data } = await api.post<ClientInvite>('/invites/', { client_name, client_email });
  return data;
};

export const deleteInvite = async (id: number): Promise<void> => {
  await api.delete(`/invites/${id}/`);
};
