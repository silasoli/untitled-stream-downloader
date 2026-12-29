/** @type {import('jest').Config} */
module.exports = {
  displayName: 'integration-tests',
  rootDir: './',
  testMatch: ['**/tests/integration/**/*.int.spec.ts'],
  preset: 'ts-jest',
  testEnvironment: 'node',
  collectCoverageFrom: ['src/**/*.ts', '!src/**/*.module.ts', '!src/main.ts'],
  coverageDirectory: './coverage/integration',
  clearMocks: true,
};
