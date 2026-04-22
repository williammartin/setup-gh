module.exports = {
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:jest/recommended',
    'eslint-config-prettier'
  ],
  parser: '@typescript-eslint/parser',
  plugins: ['@typescript-eslint', 'node', 'jest'],
  rules: {
    '@typescript-eslint/no-non-null-assertion': 'off',
    'no-console': 'error',
    'prefer-const': [
      'error',
      {
        destructuring: 'all'
      }
    ],
    'node/no-extraneous-import': 'error'
  },
  overrides: [
    {
      files: ['**/*.test.ts'],
      rules: {
        'no-console': 'off'
      }
    }
  ],
  env: {
    node: true,
    es6: true,
    'jest/globals': true
  }
};
