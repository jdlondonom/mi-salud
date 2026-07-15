import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', 'dev-dist'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // Garantía estructural de cifrado en reposo: la instancia Dexie es privada.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/data/internal/**', '**/data/internal'],
              message:
                'Acceso directo a Dexie prohibido: usa los repositorios cifrados de src/data para que ningún dato se lea o escriba sin pasar por la capa de cifrado.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/data/**'],
    rules: { 'no-restricted-imports': 'off' },
  },
)
