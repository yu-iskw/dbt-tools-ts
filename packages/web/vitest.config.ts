import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, mergeConfig } from 'vitest/config';
import shared from '../../vitest.shared.js';

import { isolatedTestFiles } from './src/vitest-isolated-files.ts';

const packageRoot = path.dirname(fileURLToPath(import.meta.url));

export default mergeConfig(
  shared,
  defineConfig({
    root: packageRoot,
    test: {
      name: '@dbt-tools/web',
      // Only the stylesheets that lineage-contrast.test.ts reads as text.
      css: { include: [/styles\/(lineage-graph|tokens)\.css/] },
      projects: [
        {
          test: {
            name: 'shared',
            include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
            exclude: [...isolatedTestFiles],
          },
        },
        {
          test: {
            name: 'mocked',
            isolate: true,
            include: [...isolatedTestFiles],
          },
        },
      ],
    },
  }),
);
