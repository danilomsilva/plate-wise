import type {
  DailyScore,
  Entry,
  HouseholdInvite,
  HouseholdSummary,
  Profile,
  ResolvedItem,
  Slot,
} from '@platewise/shared';

export interface MockHousehold {
  id: string;
  name: string;
  owner_user_id: string;
  members: { user_id: string; joined_at: string }[];
}

export interface MockUser {
  password: string;
  profile: Profile;
  household: HouseholdSummary | null;
}

/** A seeded historical score row; carries the ultra-processed share the live
 *  scorer derives from items but seeded rows store directly. */
export interface MockDailyScore extends DailyScore {
  upf_share: number;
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
  readonly entries = new Map<string, Entry>();
  readonly dailyScores = new Map<string, MockDailyScore>(); // keyed by YYYY-MM-DD
  readonly households = new Map<string, MockHousehold>();
  readonly invites = new Map<string, HouseholdInvite>();

  scoreFor(date: string): MockDailyScore | undefined {
    return this.dailyScores.get(date);
  }

  householdOf(userId: string): MockHousehold | undefined {
    for (const h of this.households.values()) {
      if (h.members.some((m) => m.user_id === userId)) return h;
    }
    return undefined;
  }

  userById(userId: string): MockUser | undefined {
    for (const u of this.users.values()) if (u.profile.id === userId) return u;
    return undefined;
  }

  findUser(email: string): MockUser | undefined {
    return this.users.get(email.toLowerCase());
  }

  entriesFor(userId: string, date: string): Entry[] {
    return [...this.entries.values()]
      .filter((e) => e.user_id === userId && e.date === date)
      .sort((a, b) => a.logged_at.localeCompare(b.logged_at));
  }

  userEntries(userId: string): Entry[] {
    return [...this.entries.values()]
      .filter((e) => e.user_id === userId)
      .sort((a, b) => b.logged_at.localeCompare(a.logged_at));
  }

  createEntry(entry: Entry): Entry {
    this.entries.set(entry.id, entry);
    return entry;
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

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** ~6 weeks of historical daily scores with gentle variation and a few
 *  deliberately incomplete days (excluded from every average). */
function seedScores(): void {
  const base = new Date();
  for (let i = 1; i <= 44; i += 1) {
    const d = new Date(base.getTime() - i * 86_400_000);
    const date = isoDate(d);
    const complete = i % 9 !== 0;
    const calorie = clamp(Math.round(34 + 12 * Math.sin(i / 3) + (i % 5) - 2), 8, 50);
    const quality = clamp(Math.round(30 + 12 * Math.sin(i / 4 + 1)), 6, 50);
    const index = clamp(calorie + quality, 0, 100);
    db.dailyScores.set(date, {
      date,
      index,
      calorie_component: calorie,
      quality_component: quality,
      nova_subscore: clamp(quality * 2, 0, 100),
      variety_subscore: null,
      total_kcal: 2100 + ((i % 7) - 3) * 130,
      maintenance_kcal_at_time: 2100,
      complete,
      nova_confidence: i % 11 === 0 ? 0.45 : Math.min(0.95, 0.7 + (i % 3) * 0.1),
      upf_share: clamp(0.14 + 0.34 * Math.abs(Math.sin(i / 4)), 0, 0.7),
    });
  }
}

type SeedItem = Pick<ResolvedItem, 'name' | 'quantity' | 'unit' | 'kcal'> & Partial<ResolvedItem>;

function seedEntry(
  userId: string,
  date: string,
  slot: Slot,
  hour: number,
  items: SeedItem[],
): void {
  const loggedAt = new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`).toISOString();
  db.createEntry({
    id: id(),
    user_id: userId,
    date,
    slot,
    logged_at: loggedAt,
    source: 'typed',
    items: items.map((it) => ({
      id: id(),
      name: it.name,
      quantity: it.quantity,
      unit: it.unit,
      kcal: it.kcal,
      protein_g: it.protein_g ?? 0,
      carbs_g: it.carbs_g ?? 0,
      fat_g: it.fat_g ?? 0,
      nova_group: it.nova_group ?? 1,
      nova_source: it.nova_source ?? 'database',
      food_group: it.food_group ?? 'other',
      assumed_quantity: it.assumed_quantity ?? false,
      estimated: it.estimated ?? false,
      confidence: it.confidence ?? 0.85,
    })),
    created_at: loggedAt,
    updated_at: loggedAt,
  });
}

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

  // A second household member, for household-suggestion testing.
  const partner = db.createUser('partner@platewise.test', 'partner1234');
  partner.profile = {
    ...partner.profile,
    display_name: 'Sam',
    date_of_birth: '1988-06-15',
    sex_at_birth: 'male',
    height_cm: 178,
    weight_kg: 78,
    activity_level: 'active',
    maintenance_kcal: 2600,
    onboarding_complete: true,
  };

  const userId = user.profile.id;
  const today = isoDate(new Date());
  const yesterday = isoDate(new Date(Date.now() - 86_400_000));

  seedEntry(partner.profile.id, yesterday, 'dinner', 20, [
    { name: 'Roast chicken', quantity: 180, unit: 'g', kcal: 380, food_group: 'meat' },
    { name: 'Potatoes, boiled', quantity: 200, unit: 'g', kcal: 174, food_group: 'vegetables' },
    { name: 'Broccoli', quantity: 100, unit: 'g', kcal: 34, food_group: 'vegetables' },
  ]);
  seedEntry(partner.profile.id, today, 'dinner', 19, [
    { name: 'Pasta with tomato sauce', quantity: 320, unit: 'g', kcal: 470, food_group: 'grains' },
  ]);

  seedEntry(userId, today, 'breakfast', 8, [
    { name: 'Porridge with milk', quantity: 250, unit: 'g', kcal: 225, food_group: 'grains' },
    { name: 'Banana', quantity: 118, unit: 'g', kcal: 105, food_group: 'fruit' },
  ]);
  seedEntry(userId, today, 'lunch', 13, [
    { name: 'Chicken salad sandwich', quantity: 220, unit: 'g', kcal: 380, food_group: 'grains' },
    { name: 'Apple', quantity: 150, unit: 'g', kcal: 78, food_group: 'fruit' },
  ]);

  seedEntry(userId, yesterday, 'dinner', 19, [
    { name: 'Grilled chicken breast', quantity: 150, unit: 'g', kcal: 248, food_group: 'meat' },
    { name: 'White rice, cooked', quantity: 180, unit: 'g', kcal: 234, food_group: 'grains' },
    { name: 'Broccoli', quantity: 90, unit: 'g', kcal: 31, food_group: 'vegetables' },
  ]);
}

seedDb();
seedScores();
