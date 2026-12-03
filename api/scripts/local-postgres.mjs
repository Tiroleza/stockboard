import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const local = path.join(root, '.local');
const data = path.join(local, 'postgres');
const passwordFile = path.join(local, 'postgres-password');
const port = '55432';
const brew = spawnSync('brew', ['--prefix', 'postgresql@17'], { encoding: 'utf8' });
if (brew.status !== 0) throw new Error('Instale PostgreSQL com: brew install postgresql@17');
const bin = path.join(brew.stdout.trim(), 'bin');
function run(name, args, allowFailure = false) {
  const result = spawnSync(path.join(bin, name), args, { encoding: 'utf8' });
  if (result.status !== 0 && !allowFailure) throw new Error(`${name}: ${result.stderr || result.stdout}`);
  return result;
}

if (process.argv[2] === 'stop') {
  if (existsSync(data)) run('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
  console.log('PostgreSQL local parado. Os dados foram preservados.');
} else {
  mkdirSync(local, { recursive: true, mode: 0o700 });
  if (!existsSync(passwordFile)) writeFileSync(passwordFile, randomBytes(24).toString('hex'), { mode: 0o600 });
  const password = readFileSync(passwordFile, 'utf8').trim();
  if (!existsSync(path.join(data, 'PG_VERSION'))) {
    run('initdb', ['-D', data, '-U', 'stockboard', '--encoding=UTF8', '--auth-local=trust', '--auth-host=scram-sha-256', `--pwfile=${passwordFile}`]);
  }
  if (run('pg_ctl', ['-D', data, 'status'], true).status !== 0) {
    run('pg_ctl', ['-D', data, '-l', path.join(local, 'postgres.log'), '-o', `-h 127.0.0.1 -p ${port} -k ${local}`, '-w', 'start']);
  }
  const check = run('psql', ['-h', local, '-p', port, '-U', 'stockboard', '-d', 'postgres', '-tAc', "SELECT 1 FROM pg_database WHERE datname = 'stockboard'" ]);
  if (check.stdout.trim() !== '1') run('createdb', ['-h', local, '-p', port, '-U', 'stockboard', 'stockboard']);
  const envPath = path.join(root, '.env.local');
  const existing = existsSync(envPath) ? readFileSync(envPath, 'utf8') : '';
  const preserved = existing.split('\n').filter((line) => !/^\s*(DATABASE_URL|DATABASE_POOL_URL|NODE_ENV)\s*=/.test(line)).join('\n').trim();
  const url = `postgresql://stockboard:${password}@127.0.0.1:${port}/stockboard`;
  writeFileSync(envPath, `${preserved}\nNODE_ENV=development\nDATABASE_URL=${url}\nDATABASE_POOL_URL=${url}\n`, { mode: 0o600 });
  console.log('PostgreSQL local pronto na porta 55432. Conexão salva em .env.local.');
  console.log('Prepare as tabelas: npm run db:deploy. Depois inicie a API: npm run dev.');
}
