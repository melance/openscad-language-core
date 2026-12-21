import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-plugin-prettier/recommended';
import sort from 'eslint-plugin-simple-import-sort';
import unicorn from 'eslint-plugin-unicorn';
import tseslint from 'typescript-eslint';

export default defineConfig(
    {
        ignores: ['**/dist/**', '**/coverage/**', '**/*.d.ts'],
    },
    {
        files: ['src/**/*.ts', 'tests/**/*.ts'],
        extends: [
            js.configs.recommended,
            tseslint.configs.recommended,
            unicorn.configs.recommended,
            prettier,
        ],
        plugins: {
            'simple-import-sort': sort,
        },
        rules: {
            'prettier/prettier': 'warn',
            'simple-import-sort/imports': 'warn',
            'simple-import-sort/exports': 'warn',
            'no-duplicate-imports': 'error',
            'unicorn/import-style': 'off',
            'unicorn/single-line-block-comment-style': ['error', 'single-line'],
        },
    },
    {
        files: ['**/*.test.ts'],
        rules: {
            'unicorn/no-null': 'off',
        },
    }
);
