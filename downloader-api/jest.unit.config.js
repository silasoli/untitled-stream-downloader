/** @type {import('jest').Config} */
module.exports = {
  displayName: 'unit-tests',
  rootDir: './',
  testMatch: ['**/tests/unit/**/*.unit.spec.ts'],
  preset: 'ts-jest',
  testEnvironment: 'node',
  collectCoverageFrom: ['src/**/*.ts', '!src/**/*.module.ts', '!src/main.ts'],
  coverageDirectory: './coverage/unit',
  clearMocks: true,
};
