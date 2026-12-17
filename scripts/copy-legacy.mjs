// Copies the untouched 2019 game into dist/2019 so it stays playable next to the revamp.
import { cpSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
if (!existsSync(dist)) throw new Error('Run vite build first');
cpSync(join(root, 'legacy'), join(dist, '2019'), { recursive: true });
console.log('Copied legacy/ to dist/2019');
