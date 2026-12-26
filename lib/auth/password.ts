// lib/auth/password.ts — Argon2id password hashing with backwards-compatible bcrypt verification

import { hash as argon2Hash, verify as argon2Verify } from '@node-rs/argon2';
import bcrypt from 'bcryptjs';

// OWASP-recommended baseline for interactive logins (algorithm: 2 === Argon2id)
const ARGON2_OPTIONS = {
  algorithm: 2,
  memoryCost: 19_456, // 19 MiB
  timeCost: 2,
  parallelism: 1,
};

/**
 * Hashes a plaintext password using Argon2id
 */
export async function hashPassword(password: string): Promise<string> {
  return argon2Hash(password, ARGON2_OPTIONS);
}

/**
 * Returns true if the stored hash uses a legacy algorithm (bcrypt) and should be upgraded on login
 */
export function needsPasswordRehash(hash: string): boolean {
  return !hash.startsWith('$argon2id$');
}

/**
 * Compares plaintext password against an Argon2id or legacy bcrypt hash
 */
export async function comparePassword(password: string, hash: string): Promise<boolean> {
  if (!password || !hash) return false;
  if (hash.startsWith('$argon2')) {
    try {
      return await argon2Verify(hash, password);
    } catch {
      return false;
    }
  }
  return bcrypt.compare(password, hash);
}

/**
 * Validates password strength policy
 * Rules: At least 8 characters, contains at least one letter and one number
 */
export function validatePasswordStrength(password: string): { valid: boolean; message?: string } {
  if (!password || password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters in length.' };
  }
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);

  if (!hasLetter || !hasNumber) {
    return { valid: false, message: 'Password must contain both letters and numbers.' };
  }

  return { valid: true };
}
