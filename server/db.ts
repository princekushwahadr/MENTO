import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'studypilot_db.json');

export interface DatabaseSchema {
  users: Record<string, any>;
  credentials: Record<string, { passwordHash: string; email: string }>;
  totpSecrets: Record<string, { secret: string; verified: boolean; tempSecret?: string }>;
  recoveryCodes: Record<string, Array<{ hash: string; used: boolean }>>;
  verificationTokens: Record<string, { email: string; token: string; expiresAt: number }>;
  passwordResetTokens: Record<string, { email: string; token: string; expiresAt: number }>;
  securitySessions: Record<string, any>;
  securityEvents: Array<any>;
  exams: Record<string, any>;
  subjects: Record<string, any>;
  topics: Record<string, any>;
  studyPlans: Record<string, any>;
  studySessions: Record<string, any>;
  tasks: Record<string, any>;
  notes: Record<string, any>;
  flashcards: Record<string, any>;
  practiceTests: Record<string, any>;
  testAttempts: Record<string, any>;
  aiConversations: Record<string, any>;
  notifications: Record<string, any>;
}

const defaultSchema: DatabaseSchema = {
  users: {},
  credentials: {},
  totpSecrets: {},
  recoveryCodes: {},
  verificationTokens: {},
  passwordResetTokens: {},
  securitySessions: {},
  securityEvents: [],
  exams: {},
  subjects: {},
  topics: {},
  studyPlans: {},
  studySessions: {},
  tasks: {},
  notes: {},
  flashcards: {},
  practiceTests: {},
  testAttempts: {},
  aiConversations: {},
  notifications: {},
};

class StorageEngine {
  private data: DatabaseSchema;
  private isSaving = false;
  private savePending = false;

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    this.data = this.loadData();
  }

  private loadData(): DatabaseSchema {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        return { ...defaultSchema, ...JSON.parse(raw) };
      }
    } catch (e) {
      console.error('Error reading database file, initializing fallback:', e);
    }
    this.persistSync(defaultSchema);
    return defaultSchema;
  }

  private persistSync(schema: DatabaseSchema) {
    try {
      const tempPath = `${DB_FILE}.tmp.${Date.now()}`;
      fs.writeFileSync(tempPath, JSON.stringify(schema, null, 2), 'utf-8');
      fs.renameSync(tempPath, DB_FILE);
    } catch (err) {
      console.error('Database write error:', err);
    }
  }

  private async scheduleSave() {
    if (this.isSaving) {
      this.savePending = true;
      return;
    }
    this.isSaving = true;
    try {
      this.persistSync(this.data);
    } finally {
      this.isSaving = false;
      if (this.savePending) {
        this.savePending = false;
        this.scheduleSave();
      }
    }
  }

  public getRaw(): DatabaseSchema {
    return this.data;
  }

  public async save(): Promise<void> {
    await this.scheduleSave();
  }

  // --- Collection Query Helpers with Strict Per-User Scoping ---

  public listByUser<T>(collection: keyof DatabaseSchema, userId: string): T[] {
    const col = this.data[collection] as Record<string, any>;
    if (!col || typeof col !== 'object') return [];
    return Object.values(col).filter((item: any) => item && item.userId === userId) as T[];
  }

  public getByUserAndId<T>(collection: keyof DatabaseSchema, userId: string, id: string): T | null {
    const col = this.data[collection] as Record<string, any>;
    if (!col) return null;
    const item = col[id];
    if (item && item.userId === userId) {
      return item as T;
    }
    return null;
  }

  public async insert<T extends { id: string; userId: string }>(
    collection: keyof DatabaseSchema,
    item: T
  ): Promise<T> {
    const col = this.data[collection] as Record<string, any>;
    col[item.id] = item;
    await this.save();
    return item;
  }

  public async update<T extends { id: string; userId: string }>(
    collection: keyof DatabaseSchema,
    userId: string,
    id: string,
    updates: Partial<T>
  ): Promise<T | null> {
    const col = this.data[collection] as Record<string, any>;
    if (!col || !col[id] || col[id].userId !== userId) {
      return null;
    }
    col[id] = { ...col[id], ...updates, updatedAt: new Date().toISOString() };
    await this.save();
    return col[id] as T;
  }

  public async delete(collection: keyof DatabaseSchema, userId: string, id: string): Promise<boolean> {
    const col = this.data[collection] as Record<string, any>;
    if (!col || !col[id] || col[id].userId !== userId) {
      return false;
    }
    delete col[id];
    await this.save();
    return true;
  }

  public async deleteByUser(collection: keyof DatabaseSchema, userId: string): Promise<number> {
    const col = this.data[collection] as Record<string, any>;
    if (!col) return 0;
    let count = 0;
    for (const key of Object.keys(col)) {
      if (col[key]?.userId === userId) {
        delete col[key];
        count++;
      }
    }
    await this.save();
    return count;
  }
}

export const db = new StorageEngine();
