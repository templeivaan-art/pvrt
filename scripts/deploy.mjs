// Builds the app and publishes dist/ to the gh-pages branch of the "origin" remote (GitHub Pages).
// Run: npm run deploy
// dist/ is a throwaway repository: its history is replaced on every deploy.

import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const run = (cmd, cwd = root) => execSync(cmd, { cwd, stdio: 'inherit' });
const read = (cmd) => execSync(cmd, { cwd: root }).toString().trim();

const remote = read('git remote get-url origin');
const sha = read('git rev-parse --short HEAD');

run('npm run build');
writeFileSync(resolve(dist, '.nojekyll'), '');
run('git init -q -b gh-pages', dist);
run('git add -A', dist);
run(`git commit -q -m "Deploy ${sha}"`, dist);
run(`git push -f ${remote} gh-pages`, dist);
console.log(`\nPublicado ${sha} en gh-pages.`);
