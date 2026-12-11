import { DatabaseSync } from 'node:sqlite';
import { DataSource } from 'typeorm';
import { runTransactionWithRetry } from './auth.service';

const tables = {
  users: 'id name email email_verified_at password installation_hash is_guest is_admin is_suspended coins total_spins total_wins total_donated version admin_auth_version remember_token created_at updated_at',
  projects: 'id name country region description emoji flag goal initial_amount return_percent luck_stars is_active created_at updated_at',
  spin_logs: 'id user_id project_id request_id sequence bet raw_payout payout donation return_percent rules_version project_name result created_at updated_at',
  coin_transactions: 'id user_id request_id type amount balance_after created_at updated_at',
  personal_access_tokens: 'id tokenable_type tokenable_id name token abilities last_used_at expires_at created_at updated_at',
  admin_audit_logs: 'id admin_id user_id action reason details created_at updated_at',
} as const;

export async function importLegacySqlite(dataSource: DataSource, filename: string) {
  const legacy = new DatabaseSync(filename, { readOnly: true });
  const counts: Record<string, number> = {};
  try {
    legacy.exec('BEGIN');
    await runTransactionWithRetry(dataSource, async manager => {
      for (const table of Object.keys(tables)) {
        if (table === 'projects') continue;
        const [row] = await manager.query('SELECT EXISTS (SELECT 1 FROM ' + table + ') AS occupied');
        if (Number(row.occupied)) throw new Error('取り込み先に既存データがあります。空の MySQL データベースを指定してください。');
      }
      for (const [table, allowedColumns] of Object.entries(tables)) {
        const exists = legacy.prepare('SELECT 1 FROM sqlite_master WHERE type = ? AND name = ?').get('table', table);
        if (!exists) {
          if (table === 'admin_audit_logs') continue;
          throw new Error('旧 SQLite に必要なテーブルがありません: ' + table);
        }
        const sourceColumns = legacy.prepare('PRAGMA table_info(' + table + ')').all();
        const columns = allowedColumns.split(' ').filter(name => sourceColumns.some(column => column.name === name));
        const quoted = columns.map(name => '`' + name + '`').join(', ');
        const placeholders = '(' + columns.map(() => '?').join(', ') + ')';
        const updateProjects = table === 'projects' ? ' AS incoming ON DUPLICATE KEY UPDATE ' +
          columns.filter(name => name !== 'id').map(name => '`' + name + '` = incoming.`' + name + '`').join(', ') : '';
        let batch: unknown[][] = [];
        counts[table] = 0;
        const flush = async () => {
          if (!batch.length) return;
          await manager.query('INSERT INTO ' + table + ' (' + quoted + ') VALUES ' + batch.map(() => placeholders).join(', ') + updateProjects, batch.flat());
          counts[table] += batch.length;
          batch = [];
        };
        for (const row of legacy.prepare('SELECT ' + quoted + ' FROM ' + table + ' ORDER BY id').iterate()) {
          batch.push(columns.map(name => row[name]));
          if (batch.length === 200) await flush();
        }
        await flush();
      }
    });
    return counts;
  } finally {
    legacy.close();
  }
}
