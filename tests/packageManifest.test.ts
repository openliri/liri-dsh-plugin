import { describe, expect, it } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dir, '..');

describe('DSH plugin package manifest', () => {
  it('declares Cordis peer/dev dependencies and DSH bundle patch', () => {
    const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
      name: string;
      main: string;
      types: string;
      exports: Record<string, unknown>;
      files: string[];
      peerDependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
      dsh?: { bundle?: { patch?: string } };
    };
    expect(pkg.name).toBe('@openliri/dsh-plugin');
    expect(pkg.main).toBe('lib/index.js');
    expect(pkg.types).toBe('lib/types/index.d.ts');
    expect(existsSync(resolve(root, pkg.main))).toBe(true);
    expect(existsSync(resolve(root, pkg.types))).toBe(true);
    expect(pkg.peerDependencies?.['@deepseek-ai/cordis']).toBeTruthy();
    expect(pkg.devDependencies?.['@deepseek-ai/cordis']).toBe(pkg.peerDependencies?.['@deepseek-ai/cordis']);
    expect(pkg.peerDependencies?.['@deepseek-ai/dsh-mcp-manager']).toBeTruthy();
    expect(pkg.dsh?.bundle?.patch).toBe('./cordis.patch.yml');
    expect(pkg.files).toContain('locale/*.json');
    expect(pkg.files).toContain('cordis.patch.yml');
    expect(pkg.exports['./cordis.patch.yml']).toBe('./cordis.patch.yml');
    expect(existsSync(resolve(root, 'cordis.patch.yml'))).toBe(true);
  });

  it('ships valid locale metadata and referenced detail documents', () => {
    for (const lang of ['en', 'zh']) {
      const meta = JSON.parse(
        readFileSync(resolve(root, `locale/${lang}.json`), 'utf8')
      ) as { meta?: { title?: string; description?: string; detail?: string } };
      expect(meta.meta?.title).toBeTruthy();
      expect(meta.meta?.description).toBeTruthy();
      expect(meta.meta?.detail).toBeTruthy();
      expect(existsSync(resolve(root, meta.meta?.detail ?? ''))).toBe(true);
    }
  });

  it('declares a valid bundle patch row for the plugin', () => {
    const patch = readFileSync(resolve(root, 'cordis.patch.yml'), 'utf8');
    expect(patch).toContain('insert:');
    expect(patch).toContain("name: '@openliri/dsh-plugin'");
    expect(patch).toContain('servers: []');
  });
});
