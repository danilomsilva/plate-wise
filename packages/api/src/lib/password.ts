import { hash, verify } from '@node-rs/argon2';
import { config } from '../config/index.js';

// `@node-rs/argon2` defaults to the argon2id variant; only the cost params vary.
const hashOpts = {
  memoryCost: config.auth.ARGON2.memoryCost,
  timeCost: config.auth.ARGON2.timeCost,
  parallelism: config.auth.ARGON2.parallelism,
};

/** argon2id hash of a plaintext password, safe to store. */
export function hashPassword(plain: string): Promise<string> {
  return hash(plain, hashOpts);
}

/** True when `plain` matches `hashed`. Never throws — a malformed hash is `false`. */
export async function verifyPassword(hashed: string, plain: string): Promise<boolean> {
  try {
    return await verify(hashed, plain);
  } catch {
    return false;
  }
}
