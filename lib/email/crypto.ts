// lib/email/crypto.ts — AES-256-GCM Secret Encryption for App Passwords
import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const ENCRYPTED_PREFIX = 'enc:v1:';

/**
 * Derives a 32-byte AES-256 key from configured environment secrets.
 * Fails closed when no encryption secret is configured.
 */
function getEncryptionKey(): Buffer {
  const secret =
    process.env.APP_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    process.env.ADMIN_SECRET_KEY;
  if (!secret || !secret.trim()) {
    throw new Error(
      'Missing encryption secret: APP_ENCRYPTION_KEY (or fallback JWT_SECRET / ADMIN_SECRET_KEY) must be set.'
    );
  }
  return crypto.createHash('sha256').update(secret).digest();
}

/**
 * Encrypts a plaintext secret using AES-256-GCM.
 */
export function encryptSecret(plainText: string): string {
  const trimmed = plainText.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith(ENCRYPTED_PREFIX)) return trimmed;

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([cipher.update(trimmed, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${ENCRYPTED_PREFIX}${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts an AES-256-GCM encrypted secret. Falls back gracefully if already plaintext.
 */
export function decryptSecret(cipherText: string): string {
  if (!cipherText) return '';
  if (!cipherText.startsWith(ENCRYPTED_PREFIX)) {
    return cipherText;
  }

  const raw = cipherText.slice(ENCRYPTED_PREFIX.length);
  const parts = raw.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted secret format.');
  }

  const [ivHex, authTagHex, encryptedHex] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const encrypted = Buffer.from(encryptedHex, 'hex');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString('utf8');
}
