import type {
  DayEntries,
  Entry,
  FoodGroup,
  NovaGroup,
  ParseRequest,
  ParseResponse,
  SaveEntryBody,
  Slot,
  Suggestion,
  UpdateEntryBody,
} from '@platewise/shared';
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

export const saveEntry = (body: SaveEntryBody): Promise<Entry> =>
  apiClient<Entry>('/entries', { method: 'POST', body: JSON.stringify(body) });

export const updateEntry = (id: string, body: UpdateEntryBody): Promise<Entry> =>
  apiClient<Entry>(`/entries/${id}`, { method: 'PATCH', body: JSON.stringify(body) });

export const deleteEntry = (id: string): Promise<void> =>
  apiClient<void>(`/entries/${id}`, { method: 'DELETE' });

export const getDayEntries = (date: string): Promise<DayEntries> =>
  apiClient<DayEntries>(`/entries?date=${date}`);

export const getSuggestions = (slot: Slot): Promise<Suggestion[]> =>
  apiClient<Suggestion[]>(`/entries/suggestions?slot=${slot}`);

/** YYYY-MM-DD for a Date, in local time. */
export const toDateKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Shift a YYYY-MM-DD key by whole days. */
export const shiftDateKey = (key: string, days: number): string => {
  const d = new Date(`${key}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
};

export const entryLabel = (items: { name: string }[]): string =>
  items.map((i) => i.name).join(', ');

export interface FoodOption {
  name: string;
  quantity: number;
  unit: 'g' | 'ml';
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  nova_group: NovaGroup;
  food_group: FoodGroup;
}

// A short mock list of swap targets, loosely grouped by food group. Values are
// for the reference quantity shown.
const ALTERNATIVES: FoodOption[] = [
  {
    name: 'Grilled chicken breast',
    quantity: 150,
    unit: 'g',
    kcal: 248,
    protein_g: 47,
    carbs_g: 0,
    fat_g: 5,
    nova_group: 1,
    food_group: 'meat',
  },
  {
    name: 'Roast chicken thigh',
    quantity: 150,
    unit: 'g',
    kcal: 318,
    protein_g: 38,
    carbs_g: 0,
    fat_g: 18,
    nova_group: 1,
    food_group: 'meat',
  },
  {
    name: 'Beef mince, cooked',
    quantity: 150,
    unit: 'g',
    kcal: 384,
    protein_g: 39,
    carbs_g: 0,
    fat_g: 24,
    nova_group: 1,
    food_group: 'meat',
  },
  {
    name: 'White rice, cooked',
    quantity: 180,
    unit: 'g',
    kcal: 234,
    protein_g: 5,
    carbs_g: 50,
    fat_g: 1,
    nova_group: 1,
    food_group: 'grains',
  },
  {
    name: 'Brown rice, cooked',
    quantity: 180,
    unit: 'g',
    kcal: 216,
    protein_g: 5,
    carbs_g: 45,
    fat_g: 2,
    nova_group: 1,
    food_group: 'grains',
  },
  {
    name: 'Pasta, cooked',
    quantity: 200,
    unit: 'g',
    kcal: 316,
    protein_g: 12,
    carbs_g: 62,
    fat_g: 2,
    nova_group: 1,
    food_group: 'grains',
  },
  {
    name: 'Potatoes, boiled',
    quantity: 180,
    unit: 'g',
    kcal: 157,
    protein_g: 3,
    carbs_g: 36,
    fat_g: 0,
    nova_group: 1,
    food_group: 'vegetables',
  },
  {
    name: 'Mixed leaf salad',
    quantity: 80,
    unit: 'g',
    kcal: 14,
    protein_g: 1,
    carbs_g: 2,
    fat_g: 0,
    nova_group: 1,
    food_group: 'vegetables',
  },
  {
    name: 'Broccoli',
    quantity: 90,
    unit: 'g',
    kcal: 31,
    protein_g: 3,
    carbs_g: 6,
    fat_g: 0,
    nova_group: 1,
    food_group: 'vegetables',
  },
  {
    name: 'Black beans, cooked',
    quantity: 200,
    unit: 'g',
    kcal: 264,
    protein_g: 18,
    carbs_g: 48,
    fat_g: 1,
    nova_group: 1,
    food_group: 'legumes',
  },
  {
    name: 'Salmon, cooked',
    quantity: 130,
    unit: 'g',
    kcal: 270,
    protein_g: 26,
    carbs_g: 0,
    fat_g: 17,
    nova_group: 1,
    food_group: 'fish',
  },
  {
    name: 'Apple',
    quantity: 150,
    unit: 'g',
    kcal: 78,
    protein_g: 0,
    carbs_g: 21,
    fat_g: 0,
    nova_group: 1,
    food_group: 'fruit',
  },
  {
    name: 'Banana',
    quantity: 118,
    unit: 'g',
    kcal: 105,
    protein_g: 1,
    carbs_g: 27,
    fat_g: 0,
    nova_group: 1,
    food_group: 'fruit',
  },
];

/** Up to four swap candidates for an item, preferring the same food group. */
export function alternativesFor(item: { name: string; food_group: FoodGroup }): FoodOption[] {
  const sameGroup = ALTERNATIVES.filter(
    (a) => a.food_group === item.food_group && a.name.toLowerCase() !== item.name.toLowerCase(),
  );
  return (sameGroup.length ? sameGroup : ALTERNATIVES).slice(0, 4);
}
