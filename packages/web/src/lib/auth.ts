import type { LoginBody, ResetBody, ResetConfirmBody, SignupBody } from '@platewise/shared';
import { apiClient } from './api';

export const login = (body: LoginBody) =>
  apiClient<void>('/auth/login', { method: 'POST', body: JSON.stringify(body) });

export const signup = (body: SignupBody) =>
  apiClient<void>('/auth/signup', { method: 'POST', body: JSON.stringify(body) });

export const logout = () => apiClient<void>('/auth/logout', { method: 'POST' });

export const resetRequest = (body: ResetBody) =>
  apiClient<void>('/auth/reset', { method: 'POST', body: JSON.stringify(body) });

export const resetConfirm = (body: ResetConfirmBody) =>
  apiClient<void>('/auth/reset/confirm', { method: 'POST', body: JSON.stringify(body) });
