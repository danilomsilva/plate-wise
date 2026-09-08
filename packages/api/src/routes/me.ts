import { eq } from 'drizzle-orm';
import fp from 'fastify-plugin';
import type { ActivityLevel, MeResponse, Profile, Sex, UpdateProfileBody } from '@platewise/shared';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { detachMember, householdIdOf, summaryFor } from '../household/repo.js';
import { ageInYears, maintenanceKcal } from '../lib/maintenance.js';
import { clearSessionCookie, requireAuth } from '../plugins/session.js';

type UserRow = typeof users.$inferSelect;

const unauthenticated = () =>
  Object.assign(new Error('Sign in to continue.'), { statusCode: 401, code: 'unauthenticated' });

/** DB row → the non-null `Profile` shape the client expects; `onboarding_complete` is derived. */
function toProfile(row: UserRow): Profile {
  const displayName = row.displayName ?? '';
  const dateOfBirth = row.dateOfBirth ?? '';
  const heightCm = row.heightCm ?? 0;
  const weightKg = row.weightKg ?? 0;
  return {
    id: row.id,
    email: row.email,
    display_name: displayName,
    date_of_birth: dateOfBirth,
    sex_at_birth: (row.sexAtBirth as Sex | null) ?? 'female',
    height_cm: heightCm,
    weight_kg: weightKg,
    activity_level: (row.activityLevel as ActivityLevel | null) ?? 'moderate',
    timezone: row.timezone ?? '',
    maintenance_kcal: row.maintenanceKcal ?? 0,
    onboarding_complete:
      Boolean(displayName) && Boolean(dateOfBirth) && heightCm > 0 && weightKg > 0,
  };
}

const ACTIVITY_LEVELS = ['sedentary', 'light', 'moderate', 'active', 'very_active'];
const ENERGY_KEYS = [
  'date_of_birth',
  'sex_at_birth',
  'height_cm',
  'weight_kg',
  'activity_level',
] as const;

// Ranges mirror the onboarding client (packages/web/src/routes/Onboarding.tsx).
const patchSchema = {
  type: 'object',
  additionalProperties: false,
  minProperties: 1,
  properties: {
    display_name: { type: 'string', minLength: 1, maxLength: 80 },
    date_of_birth: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
    sex_at_birth: { type: 'string', enum: ['male', 'female'] },
    height_cm: { type: 'number', minimum: 80, maximum: 250 },
    weight_kg: { type: 'number', minimum: 25, maximum: 400 },
    activity_level: { type: 'string', enum: ACTIVITY_LEVELS },
    timezone: { type: 'string', minLength: 1, maxLength: 64 },
  },
} as const;

/** `GET`/`PATCH /me`. Mirrors packages/web/src/mocks/handlers/profile.ts. */
export const meRoutes = fp(
  (app, _opts, done) => {
    app.get('/me', { preHandler: requireAuth }, async (request): Promise<MeResponse> => {
      const [row] = await db.select().from(users).where(eq(users.id, request.user!.id)).limit(1);
      if (!row) throw unauthenticated();
      return { profile: toProfile(row), household: await summaryFor(request.user!.id) };
    });

    app.patch(
      '/me',
      { schema: { body: patchSchema }, preHandler: requireAuth },
      async (request): Promise<MeResponse> => {
        const body = request.body as UpdateProfileBody;

        const [current] = await db
          .select()
          .from(users)
          .where(eq(users.id, request.user!.id))
          .limit(1);
        if (!current) throw unauthenticated();

        if (body.date_of_birth !== undefined) {
          const age = ageInYears(body.date_of_birth, new Date());
          if (age < 13 || age > 120) {
            throw Object.assign(new Error('Date of birth must be for an age between 13 and 120.'), {
              statusCode: 400,
              code: 'bad_request',
            });
          }
        }

        const patch: Partial<typeof users.$inferInsert> = {};
        if (body.display_name !== undefined) patch.displayName = body.display_name.trim();
        if (body.date_of_birth !== undefined) patch.dateOfBirth = body.date_of_birth;
        if (body.sex_at_birth !== undefined) patch.sexAtBirth = body.sex_at_birth;
        if (body.height_cm !== undefined) patch.heightCm = body.height_cm;
        if (body.weight_kg !== undefined) patch.weightKg = body.weight_kg;
        if (body.activity_level !== undefined) patch.activityLevel = body.activity_level;
        if (body.timezone !== undefined) patch.timezone = body.timezone;

        const merged = { ...current, ...patch };
        const touchedEnergy = ENERGY_KEYS.some((k) => body[k] !== undefined);
        const haveAllEnergy =
          !!merged.dateOfBirth &&
          !!merged.sexAtBirth &&
          merged.heightCm != null &&
          merged.weightKg != null &&
          !!merged.activityLevel;

        if (touchedEnergy && haveAllEnergy) {
          patch.maintenanceKcal = maintenanceKcal({
            sexAtBirth: merged.sexAtBirth as Sex,
            heightCm: merged.heightCm as number,
            weightKg: merged.weightKg as number,
            ageYears: ageInYears(merged.dateOfBirth as string, new Date()),
            activityLevel: merged.activityLevel as ActivityLevel,
          });
        }
        const [updated] = await db
          .update(users)
          .set(patch)
          .where(eq(users.id, current.id))
          .returning();

        if (patch.maintenanceKcal !== undefined) {
          await app.recomputer.recomputeAll(current.id);
        }
        return { profile: toProfile(updated!), household: await summaryFor(current.id) };
      },
    );

    app.delete('/me', { preHandler: requireAuth }, async (request, reply) => {
      const userId = request.user!.id;
      // Leave the household first so the ownership-transfer rule runs; the FK
      // cascade on `households.owner_user_id` would otherwise delete the group.
      const householdId = await householdIdOf(userId);
      if (householdId) await detachMember(householdId, userId);
      // Deleting the user cascades sessions, entries + items, daily_scores,
      // reset_tokens, and invites they sent. Copied entries carry no FK, so
      // other members' copies are untouched.
      await db.delete(users).where(eq(users.id, userId));
      clearSessionCookie(reply);
      return reply.code(204).send();
    });

    done();
  },
  { name: 'me-routes', dependencies: ['scoring'] },
);
