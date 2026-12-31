import { cpSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dir, '..');
const result = await Bun.build({
  entrypoints: [resolve(root, 'src/index.ts')],
  outdir: resolve(root, 'lib'),
  target: 'node',
  format: 'esm',
  minify: false,
  sourcemap: 'external',
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
mkdirSync(resolve(root, 'lib/types'), { recursive: true });
cpSync(resolve(root, 'types/index.d.ts'), resolve(root, 'lib/types/index.d.ts'));
console.log('built lib/index.js + lib/types/index.d.ts');
