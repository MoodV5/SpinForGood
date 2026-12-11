import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { DataSource } from 'typeorm';
import { resolve } from 'node:path';
import { recordAdminAction, resetAdminCredentials } from './admin.service';
import { createPlayer, readEmailAddress, findUserForUpdate, validateNewPassword, hashPassword, readText, runTransactionWithRetry } from './auth.service';
import { getDataSourceOptions, UserEntity } from './data-source';
import { seedDefaultProjects } from './project-seeder';

async function adminCommand(dataSource: DataSource, reset: boolean) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('対話できるターミナルから実行してください。');
  let mute = false;
  const output = new Writable({ write(chunk, _encoding, done) { if (!mute) process.stdout.write(chunk); done(); } });
  const terminal = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  const promptSecret = async (label: string) => {
    process.stdout.write(label);
    mute = true;
    try { return await terminal.question(''); }
    finally { mute = false; process.stdout.write('\n'); }
  };
  try {
    if (reset) {
      const admins = await dataSource.manager.findBy(UserEntity, { is_admin: true, is_guest: false });
      if (!admins.length) throw new Error('管理者がいません。npm.cmd run backend:admin で作成してください。');
      console.table(admins.map(user => ({ id: user.id, name: user.name, email: user.email })));
    }
    const current = readEmailAddress(await terminal.question(reset ? '再設定する管理者のメールアドレス: ' : '管理者のメールアドレス: '));
    const existing = await dataSource.manager.findOneBy(UserEntity, { email: current });
    if (reset && !existing?.is_admin) throw new Error('管理者アカウントが見つかりません。');
    if (!reset && existing) {
      if (existing.is_guest || existing.is_suspended) throw new Error('利用中の登録アカウントを指定してください。');
      if (existing.is_admin) throw new Error('このアカウントは管理者です。再設定には npm.cmd run backend:admin:reset を使ってください。');
      if ((await terminal.question('既存のアカウントに管理者権限を付与しますか [y/N]? ')).toLowerCase() !== 'y') return;
      await runTransactionWithRetry(dataSource, async manager => {
        const user = await findUserForUpdate(manager, existing.id);
        if (user.is_guest || user.is_suspended || user.email !== current) throw new Error('アカウントが更新されています。');
        await manager.update(UserEntity, user.id, { is_admin: true, version: user.version + 1 });
        await recordAdminAction(manager, user.id, user.id, 'admin_created', '管理者作成コマンドから実行');
      });
    } else {
      const name = readText(await terminal.question('表示名: ') || existing?.name, '表示名', 40);
      const address = reset ? readEmailAddress(await terminal.question('新しいメールアドレス（Enterで維持）: ') || current) : current;
      const password = await hashPassword(validateNewPassword(await promptSecret('パスワード（非表示）: '), await promptSecret('確認用パスワード: ')));
      if (reset && (await terminal.question('再設定してこの管理者の全端末をログアウトしますか [y/N]? ')).toLowerCase() !== 'y') return;
      await runTransactionWithRetry(dataSource, async manager => {
        if (existing) {
          const user = await findUserForUpdate(manager, existing.id);
          if (user.email !== current || user.version !== existing.version) throw new Error('アカウントが更新されています。');
          await resetAdminCredentials(manager, user, { name, email: address, password }, '管理者再設定コマンドから実行');
        } else {
          const user = await createPlayer(manager, { name, email: address, password, is_admin: true, is_guest: false });
          await recordAdminAction(manager, user.id, user.id, 'admin_created', '管理者作成コマンドから実行');
        }
      });
    }
    console.log('管理者を設定しました。/admin/login からログインしてください。');
  } finally {
    terminal.close();
  }
}

async function main() {
  const [command, filename] = process.argv.slice(2);
  const dataSource = await new DataSource(getDataSourceOptions()).initialize();
  try {
    if (command === 'migrate') {
      await dataSource.runMigrations();
      await seedDefaultProjects(dataSource.manager);
      console.log('MySQL のスキーマと初期支援先を設定しました。');
    } else if (command === 'import') {
      if (!filename) throw new Error('旧 SQLite ファイルへのパスを指定してください。');
      const { importLegacySqlite } = await import('./legacy-sqlite-import.js');
      const counts = await importLegacySqlite(dataSource, resolve(filename));
      console.table(counts);
    } else if (command === 'admin' || command === 'reset') {
      await adminCommand(dataSource, command === 'reset');
    } else {
      throw new Error('Unknown command.');
    }
  } finally {
    await dataSource.destroy();
  }
}

main().catch(error => {
  // TypeORM query errors can contain bound values. Report their code only.
  console.error(error?.driverError ? 'MySQL: ' + error.driverError.code : error instanceof Error ? error.message : '処理に失敗しました。');
  process.exitCode = 1;
});
