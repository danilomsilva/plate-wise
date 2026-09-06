import type { Entry, HouseholdSummary, Profile, ResolvedItem, Slot } from '@platewise/shared';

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
  readonly entries = new Map<string, Entry>();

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

  const userId = user.profile.id;
  const today = isoDate(new Date());
  const yesterday = isoDate(new Date(Date.now() - 86_400_000));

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
