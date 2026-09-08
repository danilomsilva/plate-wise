import { and, eq } from 'drizzle-orm';
import fp from 'fastify-plugin';
import type {
  AcceptInviteBody,
  CreateHouseholdBody,
  HouseholdInvite,
  HouseholdInvitesResponse,
  HouseholdResponse,
  InviteBody,
  InviteStatus,
  RenameHouseholdBody,
} from '@platewise/shared';
import { config } from '../config/index.js';
import { db } from '../db/index.js';
import { householdInvites, householdMembers, households, users } from '../db/schema.js';
import { detachMember, householdIdOf, isMember, responseFor } from '../household/repo.js';
import { requireAuth } from '../plugins/session.js';

const hErr = (statusCode: number, code: string, message: string) =>
  Object.assign(new Error(message), { statusCode, code });

const nameSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['name'],
  properties: { name: { type: 'string', minLength: 1, maxLength: 60 } },
} as const;

type InviteRow = typeof householdInvites.$inferSelect;

const toInvite = (row: InviteRow, householdName: string): HouseholdInvite => ({
  id: row.id,
  email: row.email,
  household_id: row.householdId,
  household_name: householdName,
  status: row.status as InviteStatus,
  created_at: row.createdAt.toISOString(),
});

async function emailOf(userId: string): Promise<string> {
  const [u] = await db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return u?.email ?? '';
}

/** `/household/*` — membership, invites, and the read model. Owner-gated writes. */
export const householdRoutes = fp(
  (app, _opts, done) => {
    app.get(
      '/household',
      { preHandler: requireAuth },
      async (request): Promise<HouseholdResponse | null> => {
        const id = await householdIdOf(request.user!.id);
        return id ? responseFor(id, request.user!.id) : null;
      },
    );

    app.post(
      '/household',
      { preHandler: requireAuth, schema: { body: nameSchema } },
      async (request, reply): Promise<HouseholdResponse> => {
        const userId = request.user!.id;
        if (await householdIdOf(userId)) {
          throw hErr(409, 'already_in_household', 'You are already in a household.');
        }
        const { name } = request.body as CreateHouseholdBody;
        const household = await db.transaction(async (tx) => {
          const [h] = await tx
            .insert(households)
            .values({ name: name.trim() || 'Household', ownerUserId: userId })
            .returning();
          await tx.insert(householdMembers).values({ householdId: h!.id, userId });
          return h!;
        });
        return reply.code(201).send(await responseFor(household.id, userId));
      },
    );

    app.patch(
      '/household',
      { preHandler: requireAuth, schema: { body: nameSchema } },
      async (request): Promise<HouseholdResponse> => {
        const userId = request.user!.id;
        const id = await householdIdOf(userId);
        if (!id) throw hErr(404, 'no_household', 'You are not in a household.');
        const [h] = await db.select().from(households).where(eq(households.id, id)).limit(1);
        if (h!.ownerUserId !== userId) {
          throw hErr(403, 'not_owner', 'Only the owner can rename the household.');
        }
        const { name } = request.body as RenameHouseholdBody;
        await db
          .update(households)
          .set({ name: name.trim() || h!.name })
          .where(eq(households.id, id));
        return responseFor(id, userId);
      },
    );

    app.post(
      '/household/invites',
      {
        preHandler: requireAuth,
        schema: {
          body: {
            type: 'object',
            additionalProperties: false,
            required: ['email'],
            properties: { email: { type: 'string', pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$' } },
          },
        },
      },
      async (request, reply): Promise<HouseholdInvite> => {
        const userId = request.user!.id;
        const id = await householdIdOf(userId);
        if (!id) throw hErr(404, 'no_household', 'You are not in a household.');
        const [h] = await db.select().from(households).where(eq(households.id, id)).limit(1);
        if (h!.ownerUserId !== userId) {
          throw hErr(403, 'not_owner', 'Only the owner can invite people.');
        }
        const members = await db
          .select({ id: householdMembers.id })
          .from(householdMembers)
          .where(eq(householdMembers.householdId, id));
        const pending = await db
          .select({ id: householdInvites.id })
          .from(householdInvites)
          .where(and(eq(householdInvites.householdId, id), eq(householdInvites.status, 'pending')));
        if (members.length + pending.length >= config.households.HOUSEHOLD_MAX_MEMBERS) {
          throw hErr(409, 'household_full', 'This household is full.');
        }

        const email = (request.body as InviteBody).email.trim().toLowerCase();
        try {
          const [row] = await db
            .insert(householdInvites)
            .values({ householdId: id, email, invitedBy: userId })
            .returning();
          return reply.code(201).send(toInvite(row!, h!.name));
        } catch (err) {
          if ((err as { code?: string })?.code === '23505') {
            throw hErr(409, 'invite_exists', 'That email already has a pending invite.');
          }
          throw err;
        }
      },
    );

    app.get(
      '/household/invites',
      { preHandler: requireAuth },
      async (request): Promise<HouseholdInvitesResponse> => {
        const userId = request.user!.id;
        const email = await emailOf(userId);
        const id = await householdIdOf(userId);

        const rows = await db
          .select({
            invite: householdInvites,
            householdName: households.name,
            owner: households.ownerUserId,
          })
          .from(householdInvites)
          .innerJoin(households, eq(households.id, householdInvites.householdId))
          .where(eq(householdInvites.status, 'pending'));

        return {
          outgoing: rows
            .filter((r) => r.invite.householdId === id && r.owner === userId)
            .map((r) => toInvite(r.invite, r.householdName)),
          incoming: rows
            .filter((r) => r.invite.email === email)
            .map((r) => toInvite(r.invite, r.householdName)),
        };
      },
    );

    app.delete('/household/invites/:id', { preHandler: requireAuth }, async (request, reply) => {
      const userId = request.user!.id;
      const { id } = request.params as { id: string };
      const [invite] = await db
        .select()
        .from(householdInvites)
        .where(eq(householdInvites.id, id))
        .limit(1)
        .catch(() => []);
      if (!invite) throw hErr(404, 'not_found', 'Invite not found.');
      const [h] = await db
        .select()
        .from(households)
        .where(eq(households.id, invite.householdId))
        .limit(1);
      if (!h || h.ownerUserId !== userId) {
        throw hErr(403, 'not_owner', 'Only the owner can revoke invites.');
      }
      await db
        .update(householdInvites)
        .set({ status: 'revoked', resolvedAt: new Date() })
        .where(eq(householdInvites.id, id));
      return reply.code(204).send();
    });

    app.post(
      '/household/invites/:id/accept',
      { preHandler: requireAuth },
      async (request): Promise<HouseholdResponse> => {
        const userId = request.user!.id;
        const { id } = request.params as { id: string };
        const email = await emailOf(userId);

        const [invite] = await db
          .select()
          .from(householdInvites)
          .where(eq(householdInvites.id, id))
          .limit(1)
          .catch(() => []);
        if (!invite || invite.status !== 'pending') {
          throw hErr(404, 'not_found', 'Invite not found.');
        }
        if (invite.email !== email) {
          throw hErr(403, 'not_your_invite', 'This invite is for someone else.');
        }
        const [target] = await db
          .select()
          .from(households)
          .where(eq(households.id, invite.householdId))
          .limit(1);
        if (!target) throw hErr(404, 'not_found', 'That household no longer exists.');

        const body = (request.body ?? {}) as AcceptInviteBody;
        const current = await householdIdOf(userId);
        if (current && current !== target.id) {
          if (!body.leave_current) {
            throw hErr(409, 'already_in_household', 'Leave your current household first.');
          }
          await detachMember(current, userId);
        }
        if (!(await isMember(target.id, userId))) {
          await db.insert(householdMembers).values({ householdId: target.id, userId });
        }
        await db
          .update(householdInvites)
          .set({ status: 'accepted', resolvedAt: new Date() })
          .where(eq(householdInvites.id, id));
        return responseFor(target.id, userId);
      },
    );

    app.post(
      '/household/invites/:id/decline',
      { preHandler: requireAuth },
      async (request, reply) => {
        const userId = request.user!.id;
        const { id } = request.params as { id: string };
        const email = await emailOf(userId);
        const [invite] = await db
          .select()
          .from(householdInvites)
          .where(eq(householdInvites.id, id))
          .limit(1)
          .catch(() => []);
        if (!invite) throw hErr(404, 'not_found', 'Invite not found.');
        if (invite.email !== email) {
          throw hErr(403, 'not_your_invite', 'This invite is for someone else.');
        }
        await db
          .update(householdInvites)
          .set({ status: 'declined', resolvedAt: new Date() })
          .where(eq(householdInvites.id, id));
        return reply.code(204).send();
      },
    );

    app.post('/household/leave', { preHandler: requireAuth }, async (request, reply) => {
      const userId = request.user!.id;
      const id = await householdIdOf(userId);
      if (!id) throw hErr(404, 'no_household', 'You are not in a household.');
      await detachMember(id, userId);
      return reply.code(204).send();
    });

    app.delete(
      '/household/members/:userId',
      { preHandler: requireAuth },
      async (request, reply) => {
        const callerId = request.user!.id;
        const target = (request.params as { userId: string }).userId;
        const id = await householdIdOf(callerId);
        if (!id) throw hErr(404, 'no_household', 'You are not in a household.');
        const [h] = await db.select().from(households).where(eq(households.id, id)).limit(1);
        if (h!.ownerUserId !== callerId) {
          throw hErr(403, 'not_owner', 'Only the owner can remove members.');
        }
        if (target === callerId) {
          throw hErr(400, 'use_leave', 'Use “leave household” to remove yourself.');
        }
        if (!(await isMember(id, target)))
          throw hErr(404, 'not_found', 'That person is not a member.');
        await detachMember(id, target);
        return reply.code(204).send();
      },
    );

    done();
  },
  { name: 'household-routes' },
);
