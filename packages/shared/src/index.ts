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
