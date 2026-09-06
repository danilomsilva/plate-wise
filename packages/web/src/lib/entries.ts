import type { ParseRequest, ParseResponse, Slot } from '@platewise/shared';
import { apiClient } from './api';

export const SLOTS: { value: Slot; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snack' },
];

/** The slot most likely being logged at this hour of the day. */
export function slotForHour(hour: number): Slot {
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snack';
}

export const slotLabel = (slot: Slot): string => SLOTS.find((s) => s.value === slot)?.label ?? slot;

export const parseEntry = (body: ParseRequest): Promise<ParseResponse> =>
  apiClient<ParseResponse>('/entries/parse', {
    method: 'POST',
    body: JSON.stringify(body),
  });
