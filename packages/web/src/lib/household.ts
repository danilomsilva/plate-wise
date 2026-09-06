import type { HouseholdInvitesResponse, HouseholdResponse } from '@platewise/shared';
import { apiClient } from './api';

export const getHousehold = (): Promise<HouseholdResponse | null> =>
  apiClient<HouseholdResponse | null>('/household');

export const createHousehold = (name: string): Promise<HouseholdResponse> =>
  apiClient<HouseholdResponse>('/household', { method: 'POST', body: JSON.stringify({ name }) });

export const renameHousehold = (name: string): Promise<HouseholdResponse> =>
  apiClient<HouseholdResponse>('/household', { method: 'PATCH', body: JSON.stringify({ name }) });

export const getInvites = (): Promise<HouseholdInvitesResponse> =>
  apiClient<HouseholdInvitesResponse>('/household/invites');

export const sendInvite = (email: string): Promise<void> =>
  apiClient<void>('/household/invites', { method: 'POST', body: JSON.stringify({ email }) });

export const revokeInvite = (id: string): Promise<void> =>
  apiClient<void>(`/household/invites/${id}`, { method: 'DELETE' });

export const acceptInvite = (id: string, leaveCurrent = false): Promise<HouseholdResponse> =>
  apiClient<HouseholdResponse>(`/household/invites/${id}/accept`, {
    method: 'POST',
    body: JSON.stringify({ leave_current: leaveCurrent }),
  });

export const declineInvite = (id: string): Promise<void> =>
  apiClient<void>(`/household/invites/${id}/decline`, { method: 'POST' });

export const leaveHousehold = (): Promise<void> =>
  apiClient<void>('/household/leave', { method: 'POST' });

export const removeMember = (userId: string): Promise<void> =>
  apiClient<void>(`/household/members/${userId}`, { method: 'DELETE' });
