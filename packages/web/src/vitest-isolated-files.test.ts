import { describe, expect, it } from 'vitest';

import { isolatedTestFiles } from './vitest-isolated-files.ts';

const mockCall = /vi\.(?:do)?mock\s*\(/;

const testSources: Record<string, string> = import.meta.glob(
  ['./**/*.test.ts', './**/*.test.tsx'],
  { eager: true, import: 'default', query: '?raw' },
);

describe('vitest isolated files', () => {
  it('lists every web test file that calls vi.mock, and no other file', () => {
    const mocked = Object.entries(testSources)
      .filter(([, source]) => mockCall.test(source))
      .map(([filePath]) => filePath.replace(/^\.\//, 'src/'))
      .sort();

    expect([...isolatedTestFiles].sort()).toEqual(mocked);
  });
});
