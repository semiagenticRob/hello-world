/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: 'logic',
      preset: 'ts-jest',
      testEnvironment: 'node',
      roots: ['<rootDir>/lib'],
      moduleFileExtensions: ['ts', 'tsx', 'js', 'json'],
      moduleNameMapper: {
        '^@/(.*)$': '<rootDir>/$1',
      },
      transform: {
        '^.+\\.tsx?$': ['ts-jest', {
          tsconfig: {
            module: 'commonjs',
            target: 'es2020',
            strict: true,
            esModuleInterop: true,
            moduleResolution: 'node',
            jsx: 'react',
          },
        }],
      },
    },
    {
      displayName: 'screens',
      preset: 'jest-expo',
      testMatch: ['<rootDir>/__tests__/screens/**/*.test.tsx'],
      setupFiles: ['<rootDir>/__tests__/screens/jest.setup.ts'],
      moduleFileExtensions: ['ts', 'tsx', 'js', 'json'],
      transformIgnorePatterns: [
        'node_modules/(?!(jest-)?react-native|@react-native|@react-navigation|expo(nent)?|@expo|expo-router|expo-modules-core|@unimodules|unimodules|sentry-expo|native-base|react-clone-referenced-element|@expo-google-fonts)',
      ],
    },
  ],
};
