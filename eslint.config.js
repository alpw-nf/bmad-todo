import tseslint from 'typescript-eslint';
import eslintConfigPrettier from 'eslint-config-prettier';

export default tseslint.config(
  {
    ignores: ['**/dist/', '**/node_modules/', 'client/eslint.config.js'],
  },
  ...tseslint.configs.recommended,
  eslintConfigPrettier,
);
