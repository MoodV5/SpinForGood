import 'reflect-metadata';
import type { Player, Rules, ProjectInfo } from './arcade';
import { config } from 'dotenv';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DataSourceOptions, EntitySchema, EntitySubscriberInterface, EventSubscriber, InsertEvent, MigrationInterface, QueryRunner } from 'typeorm';

config({ path: resolve(__dirname, '../.env'), quiet: true });

type EntityTimestamps = { created_at: Date; updated_at: Date };
export type User = EntityTimestamps & {
  arcade?: Player; friend_code?: string; recovery?: string | null; external_id?: string;
  id: number; name: string; email: string | null; password: string | null; email_verified_at: Date | null;
  installation_hash: string | null; is_guest: boolean; is_admin: boolean; is_suspended: boolean;
  coins: number; total_spins: number; total_wins: number; total_donated: number; version: number; admin_auth_version: number;
};
export type Project = EntityTimestamps & {
  info?: ProjectInfo;
  id: number; name: string; country: string; region: string; description: string; emoji: string; flag: string;
  goal: number; initial_amount: number; return_percent: number; luck_stars: number; is_active: boolean;
};
export type SpinResult = {
  free?: boolean; reels: number[]; symbols: { id: string; emoji: string; name: string; probability: number; multiplier: number; color: string }[];
  isWin: boolean; matchCount: number; rawPayout: number; payout: number; donationAmount: number;
};
export type Spin = EntityTimestamps & {
  id: number; user_id: number; project_id: number; request_id: string; sequence: number; bet: number;
  raw_payout: number; payout: number; donation: number; return_percent: number; rules_version: number; project_name: string; result: SpinResult;
};
export type Credit = EntityTimestamps & { id: number; user_id: number; request_id: string; type: string; amount: number; balance_after: number };
export type Token = EntityTimestamps & { id: number; tokenable_type: string; tokenable_id: number; name: string; token: string; expires_at: Date | null };
export type Audit = EntityTimestamps & { id: number; admin_id: number; user_id: number; action: string; reason: string; details: object };
export type Session = { token: string; user_id: number; auth_version: number; expires_at: Date };
export type SlotSettings = { rules?: Rules; id: number; version: number; weights: Record<string, number> };

export const SlotSettingsEntity = new EntitySchema<SlotSettings>({
  name: 'SlotSettings', tableName: 'slot_settings',
  columns: { id: { type: Number, primary: true }, version: { type: Number, unsigned: true }, weights: { type: 'json' }, rules: { type: 'json', nullable: true } },
});

const id = { type: 'bigint', unsigned: true, primary: true, generated: 'increment' } as const;
const count = { type: 'bigint', unsigned: true, default: 0 } as const;
const foreignId = { type: 'bigint', unsigned: true } as const;
const dates = {
  created_at: { type: 'timestamp', createDate: true },
  updated_at: { type: 'timestamp', updateDate: true },
} as const;

@EventSubscriber()
class TimestampDefaults implements EntitySubscriberInterface {
  beforeInsert(event: InsertEvent<Partial<EntityTimestamps>>): void {
    if (event.entity && event.metadata.createDateColumn) {
      event.entity.created_at ??= new Date();
      event.entity.updated_at ??= event.entity.created_at;
    }
  }
}

export const UserEntity = new EntitySchema<User>({
  name: 'User', tableName: 'users',
  columns: {
    arcade: { type: 'json', nullable: true }, friend_code: { type: String, nullable: true, unique: true },
    recovery: { type: String, nullable: true, select: false }, external_id: { type: String, nullable: true, select: false, unique: true },
    id, name: { type: String }, email: { type: String, nullable: true, unique: true }, password: { type: String, nullable: true, select: false },
    email_verified_at: { type: 'timestamp', nullable: true }, installation_hash: { type: String, length: 64, nullable: true, unique: true, select: false },
    is_guest: { type: Boolean, default: true }, is_admin: { type: Boolean, default: false }, is_suspended: { type: Boolean, default: false },
    coins: { ...count, default: 1000 }, total_spins: count, total_wins: count, total_donated: count, version: count, admin_auth_version: count, ...dates,
  },
});
export const ProjectEntity = new EntitySchema<Project>({
  name: 'Project', tableName: 'projects',
  columns: { id, info: { type: 'json', nullable: true }, name: { type: String }, country: { type: String }, region: { type: String }, description: { type: 'text' }, emoji: { type: String },
    flag: { type: String }, goal: count, initial_amount: count, return_percent: { type: 'tinyint', unsigned: true },
    luck_stars: { type: 'tinyint', unsigned: true }, is_active: { type: Boolean, default: true }, ...dates },
});
export const SpinLogEntity = new EntitySchema<Spin>({
  name: 'Spin', tableName: 'spin_logs',
  columns: { id, user_id: foreignId, project_id: foreignId, request_id: { type: String, length: 36 }, sequence: count, bet: { type: Number },
    raw_payout: count, payout: count, donation: count, return_percent: { type: Number }, rules_version: { type: Number },
    project_name: { type: String }, result: { type: 'json' }, ...dates },
});
export const CoinTransactionEntity = new EntitySchema<Credit>({
  name: 'Credit', tableName: 'coin_transactions',
  columns: { id, user_id: foreignId, request_id: { type: String, length: 36 }, type: { type: String, length: 20 },
    amount: { type: 'bigint' }, balance_after: count, ...dates },
});
export const AccessTokenEntity = new EntitySchema<Token>({
  name: 'Token', tableName: 'personal_access_tokens',
  columns: { id, tokenable_type: { type: String }, tokenable_id: foreignId, name: { type: 'text' },
    token: { type: String, length: 64, unique: true }, expires_at: { type: 'timestamp', nullable: true }, ...dates },
});
export const AdminAuditLogEntity = new EntitySchema<Audit>({
  name: 'Audit', tableName: 'admin_audit_logs',
  columns: { id, admin_id: foreignId, user_id: foreignId, action: { type: String, length: 40 },
    reason: { type: String, length: 300 }, details: { type: 'json' }, ...dates },
});
export const AdminSessionEntity = new EntitySchema<Session>({
  name: 'Session', tableName: 'nest_admin_sessions',
  columns: { token: { type: String, length: 64, primary: true }, user_id: foreignId, auth_version: count, expires_at: { type: 'datetime' } },
});

const tableOptions = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
const rowId = 'BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY';
const timestamps = 'created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP';

export class Baseline1760000000000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    // The existing MySQL tables have the same columns, so adoption does not rewrite player data.
    await db.query(`CREATE TABLE IF NOT EXISTS users (
      id ${rowId}, name VARCHAR(255) NOT NULL, email VARCHAR(255) UNIQUE, email_verified_at TIMESTAMP NULL,
      password VARCHAR(255), installation_hash VARCHAR(64) UNIQUE, remember_token VARCHAR(100),
      is_guest BOOLEAN NOT NULL DEFAULT TRUE, is_admin BOOLEAN NOT NULL DEFAULT FALSE, is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
      coins BIGINT UNSIGNED NOT NULL DEFAULT 1000, total_spins BIGINT UNSIGNED NOT NULL DEFAULT 0,
      total_wins BIGINT UNSIGNED NOT NULL DEFAULT 0, total_donated BIGINT UNSIGNED NOT NULL DEFAULT 0,
      version BIGINT UNSIGNED NOT NULL DEFAULT 0, admin_auth_version BIGINT UNSIGNED NOT NULL DEFAULT 0, ${timestamps}
    ) ${tableOptions}`);
    await db.query(`CREATE TABLE IF NOT EXISTS projects (
      id ${rowId}, name VARCHAR(255) NOT NULL, country VARCHAR(255) NOT NULL, region VARCHAR(255) NOT NULL,
      description TEXT NOT NULL, emoji VARCHAR(255) NOT NULL, flag VARCHAR(255) NOT NULL, goal BIGINT UNSIGNED NOT NULL,
      initial_amount BIGINT UNSIGNED NOT NULL DEFAULT 0, return_percent TINYINT UNSIGNED NOT NULL,
      luck_stars TINYINT UNSIGNED NOT NULL, is_active BOOLEAN NOT NULL DEFAULT TRUE, ${timestamps}
    ) ${tableOptions}`);
    await db.query(`CREATE TABLE IF NOT EXISTS spin_logs (
      id ${rowId}, user_id BIGINT UNSIGNED NOT NULL, project_id BIGINT UNSIGNED NOT NULL, request_id CHAR(36) NOT NULL,
      sequence BIGINT UNSIGNED NOT NULL, bet INT UNSIGNED NOT NULL, raw_payout BIGINT UNSIGNED NOT NULL,
      payout BIGINT UNSIGNED NOT NULL, donation BIGINT UNSIGNED NOT NULL, return_percent TINYINT UNSIGNED NOT NULL,
      rules_version INT UNSIGNED NOT NULL, project_name VARCHAR(255) NOT NULL, result JSON NOT NULL, ${timestamps},
      UNIQUE (user_id, request_id), UNIQUE (user_id, sequence), INDEX (user_id, created_at), INDEX (project_id, created_at),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (project_id) REFERENCES projects(id)
    ) ${tableOptions}`);
    await db.query(`CREATE TABLE IF NOT EXISTS coin_transactions (
      id ${rowId}, user_id BIGINT UNSIGNED NOT NULL, request_id CHAR(36) NOT NULL, type VARCHAR(20) NOT NULL,
      amount BIGINT NOT NULL, balance_after BIGINT UNSIGNED NOT NULL, ${timestamps},
      UNIQUE (user_id, request_id), FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ${tableOptions}`);
    await db.query(`CREATE TABLE IF NOT EXISTS personal_access_tokens (
      id ${rowId}, tokenable_type VARCHAR(255) NOT NULL, tokenable_id BIGINT UNSIGNED NOT NULL, name TEXT NOT NULL,
      token VARCHAR(64) NOT NULL UNIQUE, abilities TEXT, last_used_at TIMESTAMP NULL, expires_at TIMESTAMP NULL,
      ${timestamps}, INDEX (tokenable_type, tokenable_id)
    ) ${tableOptions}`);
    await db.query(`CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id ${rowId}, admin_id BIGINT UNSIGNED NOT NULL, user_id BIGINT UNSIGNED NOT NULL, action VARCHAR(40) NOT NULL,
      reason VARCHAR(300) NOT NULL, details JSON NOT NULL, ${timestamps}, INDEX (user_id, created_at),
      FOREIGN KEY (admin_id) REFERENCES users(id)
    ) ${tableOptions}`);
    await db.query(`CREATE TABLE IF NOT EXISTS nest_admin_sessions (
      token CHAR(64) PRIMARY KEY, user_id BIGINT UNSIGNED NOT NULL, auth_version BIGINT UNSIGNED NOT NULL,
      expires_at DATETIME NOT NULL, INDEX (expires_at), FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ${tableOptions}`);
    const userTable = await db.getTable('users');
    if (userTable && !userTable.findColumnByName('admin_auth_version')) {
      await db.query('ALTER TABLE users ADD admin_auth_version BIGINT UNSIGNED NOT NULL DEFAULT 0');
    }
    const auditTable = await db.getTable('admin_audit_logs');
    const subject = auditTable?.foreignKeys.find(key => key.columnNames.length === 1 && key.columnNames[0] === 'user_id');
    if (auditTable && subject) await db.dropForeignKey(auditTable, subject);
  }

  async down(): Promise<void> {
    throw new Error('The shared baseline contains application data and cannot be automatically dropped.');
  }
}

export class SlotSettings1760000000001 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`CREATE TABLE IF NOT EXISTS slot_settings (
      id INT PRIMARY KEY, version INT UNSIGNED NOT NULL, weights JSON NOT NULL
    ) ${tableOptions}`);
    // Preserve the pre-migration distribution, including on a retry after creating the table.
    await db.query(`INSERT INTO slot_settings (id, version, weights)
      VALUES (1, 1, '{"cherry":25,"lemon":22,"bell":18,"diamond":8,"seven":3}')
      ON DUPLICATE KEY UPDATE id = id`);
  }

  async down(): Promise<void> {
    throw new Error('Slot settings contain administrator changes and cannot be automatically dropped.');
  }
}

export class RestoreSlotWeights1760000000002 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    // Only undo the seven-only test distribution. Preserve other administrator edits.
    await db.query(`UPDATE slot_settings
      SET weights = '{"cherry":25,"lemon":22,"bell":18,"diamond":8,"seven":3}', version = version + 1
      WHERE id = 1 AND weights = CAST('{"cherry":0,"lemon":0,"bell":0,"diamond":0,"seven":100}' AS JSON)`);
  }

  async down(): Promise<void> {
    throw new Error('Cannot safely restore previous slot weights after administrator edits.');
  }
}

export class Arcade1760000000003 implements MigrationInterface {
  async up(db: QueryRunner) {
    for (const [table, key, type] of [
      ['users','arcade','JSON'], ['users','friend_code','VARCHAR(24) UNIQUE'], ['users','recovery','CHAR(64)'],
      ['users','external_id','CHAR(64) UNIQUE'], ['projects','info','JSON'], ['slot_settings','rules','JSON'],
    ]) {
      if (!await db.hasColumn(table, key)) await db.query('ALTER TABLE ' + table + ' ADD COLUMN ' + key + ' ' + type);
    }
    await db.query(`CREATE TABLE IF NOT EXISTS login_codes (
      digest CHAR(64) PRIMARY KEY, identity_hash CHAR(64) NOT NULL, expires_at DATETIME NOT NULL, INDEX(expires_at)
    ) ${tableOptions}`);
  }
  async down(): Promise<void> { throw new Error('Player progress cannot be dropped automatically.'); }
}

export function getDataSourceOptions(): DataSourceOptions {
  const host = process.env.DB_HOST ?? '127.0.0.1';
  const ca = process.env.DB_TLS_CA;
  return {
    type: 'mysql', host, port: Number(process.env.DB_PORT ?? 3306),
    username: process.env.DB_USERNAME ?? 'spinforgood', password: process.env.DB_PASSWORD, database: process.env.DB_DATABASE ?? 'spinforgood',
    charset: 'utf8mb4', timezone: 'Z', supportBigNumbers: false,
    ssl: ca ? { ca: readFileSync(ca), rejectUnauthorized: true, verifyIdentity: true } : undefined,
    extra: { allowPublicKeyRetrieval: !ca && ['127.0.0.1', 'localhost', '::1'].includes(host) },
    entities: [UserEntity, ProjectEntity, SpinLogEntity, CoinTransactionEntity, AccessTokenEntity, AdminAuditLogEntity, AdminSessionEntity, SlotSettingsEntity], subscribers: [TimestampDefaults],
    synchronize: false, migrations: [Baseline1760000000000, SlotSettings1760000000001, RestoreSlotWeights1760000000002, Arcade1760000000003],
    migrationsTableName: 'nest_migrations', migrationsTransactionMode: 'none',
  };
}
