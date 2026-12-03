import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const api = fileURLToPath(new URL('../', import.meta.url));
const web = fileURLToPath(new URL('../../web/', import.meta.url));
let stopping = false;
const children = [];
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    try { process.kill(-child.pid, 'SIGTERM'); } catch { /* Already exited. */ }
  }
  process.exitCode = code;
}
for (const [cwd, args] of [[api, ['run', 'dev']], [web, ['run', 'dev', '--', '--host', 'localhost', '--strictPort']]]) {
  const child = spawn('npm', args, { cwd, stdio: 'inherit', detached: true });
  children.push(child);
  child.on('error', () => stop(1));
  child.on('exit', code => { if (!stopping) stop(code ?? 1); });
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
console.log('Apresentação: http://localhost:5173 • Ctrl+C encerra os dois serviços.');
