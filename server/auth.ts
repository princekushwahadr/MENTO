import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import QRCode from 'qrcode';
import crypto from 'crypto';
import { db } from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'studypilot-super-secure-production-jwt-secret-key-2026';
const TOKEN_EXPIRY = '7d';

// --- Base32 / RFC 6238 TOTP Helper ---
const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function generateBase32Secret(length = 20): string {
  const randomBytes = crypto.randomBytes(length);
  let secret = '';
  for (let i = 0; i < randomBytes.length; i++) {
    secret += BASE32_CHARS[randomBytes[i] % 32];
  }
  return secret;
}

function base32Decode(base32: string): Buffer {
  const clean = base32.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = '';
  for (let i = 0; i < clean.length; i++) {
    const val = BASE32_CHARS.indexOf(clean[i]);
    if (val === -1) continue;
    bits += val.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.substring(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

function computeTotpCode(secret: string, timeStep: number): string {
  const key = base32Decode(secret);
  const buffer = Buffer.alloc(8);
  buffer.writeBigInt64BE(BigInt(timeStep));
  const hmac = crypto.createHmac('sha1', key).update(buffer).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return (code % 1000000).toString().padStart(6, '0');
}

// In-memory rate limiting map: key -> { attempts: number, lockUntil?: number }
const loginAttempts = new Map<string, { attempts: number; lockUntil?: number }>();

export class AuthService {
  static checkRateLimit(identifier: string): { allowed: boolean; remainingSeconds?: number } {
    const record = loginAttempts.get(identifier);
    if (!record) return { allowed: true };
    const now = Date.now();
    if (record.lockUntil && record.lockUntil > now) {
      const remainingSeconds = Math.ceil((record.lockUntil - now) / 1000);
      return { allowed: false, remainingSeconds };
    }
    if (record.lockUntil && record.lockUntil <= now) {
      loginAttempts.delete(identifier);
      return { allowed: true };
    }
    return { allowed: true };
  }

  static recordFailedAttempt(identifier: string): { locked: boolean; attempts: number } {
    const record = loginAttempts.get(identifier) || { attempts: 0 };
    record.attempts += 1;
    if (record.attempts >= 5) {
      record.lockUntil = Date.now() + 15 * 60 * 1000; // 15 minute lock
      loginAttempts.set(identifier, record);
      return { locked: true, attempts: record.attempts };
    }
    loginAttempts.set(identifier, record);
    return { locked: false, attempts: record.attempts };
  }

  static clearRateLimit(identifier: string): void {
    loginAttempts.delete(identifier);
  }

  static async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 10);
  }

  static async comparePassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  static generateToken(payload: { userId: string; email: string; sessionId?: string }): string {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
  }

  static verifyToken(token: string): { userId: string; email: string; sessionId?: string } | null {
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as { userId: string; email: string; sessionId?: string };
      return decoded;
    } catch {
      return null;
    }
  }

  // --- TOTP Two-Factor Authentication ---

  static generateTotpSecret(email: string): { secret: string; otpauthUrl: string } {
    const secret = generateBase32Secret(20);
    const otpauthUrl = `otpauth://totp/StudyPilot:${encodeURIComponent(email)}?secret=${secret}&issuer=StudyPilot&algorithm=SHA1&digits=6&period=30`;
    return { secret, otpauthUrl };
  }

  static async generateQrCodeDataUrl(otpauthUrl: string): Promise<string> {
    return QRCode.toDataURL(otpauthUrl, {
      margin: 1,
      width: 256,
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      }
    });
  }

  static verifyTotp(token: string, secret: string): boolean {
    try {
      const codeToVerify = token.trim();
      const currentStep = Math.floor(Date.now() / 1000 / 30);
      for (let offset = -1; offset <= 1; offset++) {
        if (computeTotpCode(secret, currentStep + offset) === codeToVerify) {
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  }

  // --- Recovery Codes ---

  static generateRecoveryCodes(): { plainCodes: string[]; hashedCodes: Array<{ hash: string; used: boolean }> } {
    const plainCodes: string[] = [];
    const hashedCodes: Array<{ hash: string; used: boolean }> = [];

    for (let i = 0; i < 10; i++) {
      const raw = crypto.randomBytes(4).toString('hex').toUpperCase(); // 8 character code e.g. 9F4A-3B2C
      const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
      plainCodes.push(formatted);
      const hash = crypto.createHash('sha256').update(formatted).digest('hex');
      hashedCodes.push({ hash, used: false });
    }

    return { plainCodes, hashedCodes };
  }

  static verifyAndConsumeRecoveryCode(userId: string, enteredCode: string): boolean {
    const rawData = db.getRaw();
    const codes = rawData.recoveryCodes[userId];
    if (!codes || !Array.isArray(codes)) return false;

    const normalized = enteredCode.trim().toUpperCase();
    const enteredHash = crypto.createHash('sha256').update(normalized).digest('hex');

    const codeObj = codes.find(c => c.hash === enteredHash && !c.used);
    if (!codeObj) return false;

    codeObj.used = true;
    db.save();
    return true;
  }

  // --- Security Audit Logging ---

  static logSecurityEvent(userId: string, type: string, ip: string, userAgent: string, status: 'success' | 'failure', details?: string) {
    const rawData = db.getRaw();
    const event = {
      id: crypto.randomUUID(),
      userId,
      type,
      ipAddress: ip || '127.0.0.1',
      userAgent: userAgent || 'Unknown Client',
      timestamp: new Date().toISOString(),
      status,
      details
    };
    rawData.securityEvents.unshift(event);
    // Keep last 500 events
    if (rawData.securityEvents.length > 500) {
      rawData.securityEvents.pop();
    }
    db.save();
  }
}
