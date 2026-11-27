import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { AppError } from '../lib/AppError.js';

function encryptionKey(config) {
  const key = Buffer.from(config.TICKET_TOKEN_ENCRYPTION_KEY || '', 'base64');
  if (key.length !== 32) throw new AppError(503, 'TICKET_KEY_UNAVAILABLE', 'Ticket display is not configured on this server.');
  return key;
}

export function createTicketToken() { return randomBytes(32).toString('base64url'); }
export function hashTicketToken(token) { return createHash('sha256').update(token).digest('hex'); }
export function encryptTicketToken(token, config) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(config), iv);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString('base64url')).join('.');
}
export function decryptTicketToken(value, config) {
  try {
    const [iv, tag, encrypted] = value.split('.').map((part) => Buffer.from(part, 'base64url'));
    const decipher = createDecipheriv('aes-256-gcm', encryptionKey(config), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  } catch {
    throw new AppError(503, 'TICKET_UNAVAILABLE', 'Ticket details could not be loaded.');
  }
}

