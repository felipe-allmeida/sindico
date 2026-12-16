// @ts-check
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  packageManager: 'pnpm',
  testRunner: 'vitest',
  // pnpm keeps packages isolated, so Stryker cannot discover the runner next to itself.
  plugins: ['@stryker-mutator/vitest-runner'],
  // The logic of the site, like Domain and Sindico.Common on the API. Screens are guarded by behavior tests and
  // coverage; their mutants are mostly CSS classes and layout, which tests should not pin down.
  // infoTopics.ts is a list of texts, with no rule to test.
  mutate: ['src/lib/**/*.ts', 'src/api/**/*.ts', 'src/app/session/session.ts', 'src/app/session/me.tsx', '!src/**/*.test.{ts,tsx}', '!src/api/types.ts', '!src/lib/infoTopics.ts'],
  // TypeScript 7 has no JavaScript API, which Stryker uses to rewrite tsconfig `extends` and `references`
  // inside its sandbox. tsconfig.json uses neither, so the rewrite is skipped by naming a file that does not exist.
  tsconfigFile: 'tsconfig.stryker-skip.json',
  ignoreStatic: true,
  incremental: true,
  incrementalFile: 'reports/stryker-incremental.json',
  reporters: ['progress', 'html', 'json', 'clear-text'],
  thresholds: { high: 85, low: 70, break: 70 },
}
