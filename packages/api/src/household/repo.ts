import { and, asc, eq } from 'drizzle-orm';
import type { HouseholdResponse, HouseholdSummary } from '@platewise/shared';
import { db } from '../db/index.js';
import { householdMembers, households, users } from '../db/schema.js';

export async function householdIdOf(userId: string): Promise<string | null> {
  const [m] = await db
    .select({ id: householdMembers.householdId })
    .from(householdMembers)
    .where(eq(householdMembers.userId, userId))
    .limit(1);
  return m?.id ?? null;
}

export async function summaryFor(userId: string): Promise<HouseholdSummary | null> {
  const [row] = await db
    .select({ id: households.id, name: households.name, owner: households.ownerUserId })
    .from(householdMembers)
    .innerJoin(households, eq(households.id, householdMembers.householdId))
    .where(eq(householdMembers.userId, userId))
    .limit(1);
  if (!row) return null;
  return { id: row.id, name: row.name, role: row.owner === userId ? 'owner' : 'member' };
}

export async function responseFor(householdId: string, userId: string): Promise<HouseholdResponse> {
  const [h] = await db.select().from(households).where(eq(households.id, householdId)).limit(1);
  const members = await db
    .select({
      userId: householdMembers.userId,
      displayName: users.displayName,
      joinedAt: householdMembers.joinedAt,
    })
    .from(householdMembers)
    .innerJoin(users, eq(users.id, householdMembers.userId))
    .where(eq(householdMembers.householdId, householdId))
    .orderBy(asc(householdMembers.joinedAt));

  return {
    household: { id: h!.id, name: h!.name, owner_user_id: h!.ownerUserId },
    members: members.map((m) => ({
      user_id: m.userId,
      display_name: m.displayName ?? 'Member',
      joined_at: m.joinedAt.toISOString(),
    })),
    role: h!.ownerUserId === userId ? 'owner' : 'member',
  };
}

export async function memberIds(householdId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: householdMembers.userId })
    .from(householdMembers)
    .where(eq(householdMembers.householdId, householdId));
  return rows.map((r) => r.userId);
}

export async function displayNameOf(userId: string): Promise<string> {
  const [u] = await db
    .select({ name: users.displayName })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return u?.name ?? 'Member';
}

export async function isMember(householdId: string, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: householdMembers.id })
    .from(householdMembers)
    .where(and(eq(householdMembers.householdId, householdId), eq(householdMembers.userId, userId)))
    .limit(1);
  return Boolean(row);
}

/**
 * Remove a member. Ownership passes to the member with the oldest `joined_at`;
 * if that was the last member the household (and its invites) are deleted.
 */
export async function detachMember(householdId: string, userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .delete(householdMembers)
      .where(
        and(eq(householdMembers.householdId, householdId), eq(householdMembers.userId, userId)),
      );

    const remaining = await tx
      .select({ userId: householdMembers.userId })
      .from(householdMembers)
      .where(eq(householdMembers.householdId, householdId))
      .orderBy(asc(householdMembers.joinedAt));

    if (remaining.length === 0) {
      await tx.delete(households).where(eq(households.id, householdId)); // invites cascade
      return;
    }

    const [h] = await tx
      .select({ owner: households.ownerUserId })
      .from(households)
      .where(eq(households.id, householdId))
      .limit(1);
    if (h?.owner === userId) {
      await tx
        .update(households)
        .set({ ownerUserId: remaining[0]!.userId })
        .where(eq(households.id, householdId));
    }
  });
}
