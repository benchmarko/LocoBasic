
import { defineConfig } from "eslint/config";
import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

const typedLintWarnings = {
  "@typescript-eslint/no-confusing-void-expression": "warn",
  "@typescript-eslint/no-deprecated": "warn",
  "@typescript-eslint/no-floating-promises": "warn",
  "@typescript-eslint/no-implied-eval": "warn",
  "@typescript-eslint/no-misused-promises": "warn",
  "@typescript-eslint/no-unsafe-argument": "warn",
  "@typescript-eslint/no-unsafe-assignment": "warn",
  "@typescript-eslint/no-unsafe-call": "warn",
  "@typescript-eslint/no-unsafe-member-access": "warn",
  "@typescript-eslint/no-unsafe-return": "warn",
  "@typescript-eslint/no-unnecessary-boolean-literal-compare": "warn",
  "@typescript-eslint/no-unnecessary-condition": "warn",
  "@typescript-eslint/no-unnecessary-template-expression": "warn",
  "@typescript-eslint/no-unnecessary-type-assertion": "warn",
  "@typescript-eslint/no-unnecessary-type-conversion": "warn",
  "@typescript-eslint/no-unnecessary-type-parameters": "warn",
  "@typescript-eslint/prefer-promise-reject-errors": "warn",
  "@typescript-eslint/require-await": "warn",
  "@typescript-eslint/restrict-plus-operands": "warn",
  "@typescript-eslint/restrict-template-expressions": "warn",
  "@typescript-eslint/unbound-method": "warn"
};

export default defineConfig(
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "tmp/**"
    ]
  },
  js.configs.recommended,
  tseslint.configs.strict,
  ...tseslint.configs.strictTypeChecked.map((config) => ({
    ...config,
    files: ["src/**/*.ts"]
  })),
  ...tseslint.configs.strictTypeChecked.map((config) => ({
    ...config,
    files: ["tests/**/*.ts"]
  })),
  {
    files: ["src/**/*.ts", "tests/**/*.ts"],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.es2021
      }
    },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }]
    }
  },
  {
    files: ["src/**/*.ts"],
    languageOptions: {
      parserOptions: {
        projectService: true
      }
    },
    rules: typedLintWarnings
  },
  {
    files: ["tests/**/*.ts"],
    languageOptions: {
      parserOptions: {
        project: "./tsconfig.tests.json"
      }
    },
    rules: typedLintWarnings
  }
);
