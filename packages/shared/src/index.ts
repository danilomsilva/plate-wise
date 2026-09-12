/**
 * Every calorie figure shown to a user is rounded to a multiple of this. Defined
 * here so the web app and `packages/api` config share one source; documented in
 * docs/06-config.md.
 */
export const KCAL_ROUNDING = 50;

export interface Health {
  status: 'ok';
}

export interface ApiError {
  error: { code: string; message: string; details?: unknown };
}

export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export interface SignupBody {
  email: string;
  password: string;
}
export interface LoginBody {
  email: string;
  password: string;
}
export interface ResetBody {
  email: string;
}
export interface ResetConfirmBody {
  token: string;
  password: string;
}

export interface Profile {
  id: string;
  email: string;
  display_name: string;
  date_of_birth: string; // YYYY-MM-DD
  sex_at_birth: Sex;
  height_cm: number;
  weight_kg: number;
  activity_level: ActivityLevel;
  timezone: string; // IANA name
  maintenance_kcal: number;
  onboarding_complete: boolean;
}

export interface HouseholdSummary {
  id: string;
  name: string;
  role: 'owner' | 'member';
}

export interface MeResponse {
  profile: Profile;
  household: HouseholdSummary | null;
}

export type UpdateProfileBody = Partial<
  Pick<
    Profile,
    | 'display_name'
    | 'date_of_birth'
    | 'sex_at_birth'
    | 'height_cm'
    | 'weight_kg'
    | 'activity_level'
    | 'timezone'
  >
>;

export type Slot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type NovaGroup = 1 | 2 | 3 | 4;
export type NovaSource = 'database' | 'llm';
export type FoodGroup =
  | 'vegetables'
  | 'fruit'
  | 'grains'
  | 'legumes'
  | 'dairy'
  | 'meat'
  | 'fish'
  | 'nuts_seeds'
  | 'fats'
  | 'other';

export interface ParseRequest {
  slot: Slot;
  text: string;
}

export interface ResolvedItem {
  name: string;
  quantity: number;
  unit: 'g' | 'ml';
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  nova_group: NovaGroup;
  nova_source: NovaSource;
  food_group: FoodGroup;
  assumed_quantity: boolean;
  estimated: boolean;
  confidence: number;
}

export interface ParseResponse {
  items: ResolvedItem[];
}

export type EntrySource = 'typed' | 'repeat' | 'household';

export interface EntryItem extends ResolvedItem {
  id: string;
  food_id?: string;
}

export interface Entry {
  id: string;
  user_id: string;
  date: string; // YYYY-MM-DD
  slot: Slot;
  logged_at: string; // ISO 8601
  source: EntrySource;
  copied_from_entry_id?: string;
  items: EntryItem[];
  created_at: string;
  updated_at: string;
}

export interface SaveEntryBody {
  slot: Slot;
  date: string; // YYYY-MM-DD
  logged_at: string; // ISO 8601
  source: EntrySource;
  copied_from_entry_id?: string;
  /** The text the user typed, when newly parsed items are being saved. */
  raw_text?: string;
  items: ResolvedItem[];
}

export type UpdateEntryBody = Partial<{
  slot: Slot;
  date: string;
  logged_at: string;
  items: ResolvedItem[];
}>;

export interface DayEntries {
  date: string;
  entries: Entry[];
  total_kcal: number;
}

export interface Suggestion {
  source_entry_id: string;
  slot: Slot;
  label: string;
  items: ResolvedItem[];
  total_kcal: number;
  count: number;
  logged_by?: string;
  logged_at?: string;
}

export interface DailyScore {
  date: string; // YYYY-MM-DD
  index: number; // 0–100
  calorie_component: number; // 0–50
  quality_component: number; // 0–50
  nova_subscore: number; // 0–100
  variety_subscore: number | null; // 0–100; null during the first 14 days
  total_kcal: number;
  maintenance_kcal_at_time: number;
  complete: boolean;
  nova_confidence: number; // 0–1
}

export interface NovaContribution {
  name: string;
  kcal: number;
  nova_group: NovaGroup;
  effect: 'up' | 'down' | 'neutral';
}

export interface ScoreBreakdown {
  nova_items: NovaContribution[];
  variety: {
    distinct_foods: number;
    distinct_groups: number;
    window_days: number;
  } | null;
}

export interface DayScoreResponse {
  score: DailyScore;
  breakdown: ScoreBreakdown;
}

export interface DayIndex {
  date: string; // YYYY-MM-DD
  index: number;
  complete: boolean;
}

/** Populated only when two full comparable periods exist in the history. */
export interface Comparison {
  previous_average: number;
  delta: number; // current period average − previous
}

export interface WeekScores {
  start: string; // YYYY-MM-DD, first day of the 7
  days: DayIndex[];
  average: number | null; // mean index over complete days
  best: DayIndex | null;
  worst: DayIndex | null;
  comparison?: Comparison;
}

export interface MonthPoint extends DayIndex {
  calorie_component: number;
  quality_component: number;
  upf_share: number; // 0–1
}

export interface MonthScores {
  month: string; // YYYY-MM
  days: MonthPoint[];
  calorie_component_avg: number | null;
  quality_component_avg: number | null;
  upf_share_avg: number | null;
  comparison?: Comparison;
}

export interface Household {
  id: string;
  name: string;
  owner_user_id: string;
}

export interface HouseholdMember {
  user_id: string;
  display_name: string;
  joined_at: string;
}

export type InviteStatus = 'pending' | 'accepted' | 'declined' | 'revoked';

export interface HouseholdInvite {
  id: string;
  email: string;
  household_id: string;
  household_name: string;
  status: InviteStatus;
  created_at: string;
}

export interface HouseholdResponse {
  household: Household;
  members: HouseholdMember[];
  role: 'owner' | 'member';
}

export interface HouseholdInvitesResponse {
  outgoing: HouseholdInvite[]; // for the owner: their household's pending invites
  incoming: HouseholdInvite[]; // pending invites addressed to the caller's email
}

export interface CreateHouseholdBody {
  name: string;
}
export interface RenameHouseholdBody {
  name: string;
}
export interface InviteBody {
  email: string;
}
export interface AcceptInviteBody {
  leave_current?: boolean;
}
