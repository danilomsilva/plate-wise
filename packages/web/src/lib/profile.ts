import type { MeResponse, UpdateProfileBody } from '@platewise/shared';
import { apiClient } from './api';

export const getMe = () => apiClient<MeResponse>('/me');

export const updateProfile = (body: UpdateProfileBody) =>
  apiClient<MeResponse>('/me', { method: 'PATCH', body: JSON.stringify(body) });

export const deleteAccount = () => apiClient<void>('/me', { method: 'DELETE' });
