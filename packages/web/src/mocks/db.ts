import type { HouseholdSummary, Profile } from '@platewise/shared';

export interface MockUser {
  password: string;
  profile: Profile;
  household: HouseholdSummary | null;
}

function id(): string {
  return crypto.randomUUID();
}

function emptyProfile(userId: string, email: string): Profile {
  return {
    id: userId,
    email,
    display_name: '',
    date_of_birth: '',
    sex_at_birth: 'female',
    height_cm: 0,
    weight_kg: 0,
    activity_level: 'moderate',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    maintenance_kcal: 0,
    onboarding_complete: false,
  };
}

class MockDb {
  readonly users = new Map<string, MockUser>();
  readonly sessions = new Map<string, string>();

  findUser(email: string): MockUser | undefined {
    return this.users.get(email.toLowerCase());
  }

  createUser(email: string, password: string): MockUser {
    const key = email.toLowerCase();
    const user: MockUser = { password, profile: emptyProfile(id(), key), household: null };
    this.users.set(key, user);
    return user;
  }

  createSession(userId: string): string {
    const sid = id();
    this.sessions.set(sid, userId);
    return sid;
  }

  getSessionUser(sid: string): MockUser | undefined {
    const userId = this.sessions.get(sid);
    if (!userId) return undefined;
    for (const user of this.users.values()) {
      if (user.profile.id === userId) return user;
    }
    return undefined;
  }

  deleteSession(sid: string): void {
    this.sessions.delete(sid);
  }
}

export const db = new MockDb();

function seedDb(): void {
  const user = db.createUser('demo@platewise.test', 'demo1234');
  user.profile = {
    ...user.profile,
    display_name: 'Demo',
    date_of_birth: '1990-01-01',
    sex_at_birth: 'female',
    height_cm: 170,
    weight_kg: 65,
    activity_level: 'moderate',
    maintenance_kcal: 2100,
    onboarding_complete: true,
  };
}

seedDb();
