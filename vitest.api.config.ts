import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['tests/backend/*.integration.ts'],
    fileParallelism: false,
    testTimeout: 45000,
    hookTimeout: 45000,
  },
});
