export default {
  testEnvironment: 'node',
  extensionsToTreatAsEsm: ['.ts'],
  // The generated Prisma client ships as .ts files but is imported with .js
  // specifiers (Wrangler/esbuild rewrites these at build time). Mirror that
  // behaviour for Jest so the pre-existing integration suites can resolve it.
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.ts$': '<rootDir>/jest-esbuild-transform.mjs',
  },
  transformIgnorePatterns: ['/node_modules/'],
}
