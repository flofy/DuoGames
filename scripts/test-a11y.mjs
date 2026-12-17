import { spawnSync } from 'node:child_process';

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit', env: process.env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run('npm', [
  'install', '--no-save', '--package-lock=false',
  '@playwright/test@1.58.2', '@axe-core/playwright@4.10.3'
]);
run('npx', ['playwright', 'install', '--with-deps', 'chromium']);
run('npx', ['playwright', 'test']);
