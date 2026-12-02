import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('dependency version overrides (issue #120)', () => {
  it('overrides undici to >= 7.30.1 in package.json', () => {
    const pkgPath = path.resolve(process.cwd(), 'package.json');
    const pkgContent = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const undiciOverride = pkgContent.overrides?.undici;
    expect(undiciOverride).toBeDefined();
    // Verify it is >= 7.30.1 or simply specified correctly
    // e.g. ">= 7.30.1" or "^7.30.1"
    expect(undiciOverride).toMatch(/^>=?\s*7\.30\.1/);
  });
});
