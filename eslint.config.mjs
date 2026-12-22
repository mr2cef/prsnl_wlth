import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      eqeqeq: ["error", "smart"],
      "no-console": ["error", { allow: ["info", "warn", "error"] }],
      "prefer-const": "error",
      // AppLink turns off prefetch, which only loads the shell of the dynamic pages
      "no-restricted-imports": [
        "error",
        {
          paths: [{ name: "next/link", message: "Use AppLink from @/components/app-link." }],
          patterns: [{ group: ["next/dist/client/**/link"], message: "Use AppLink." }],
        },
      ],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "import/order": [
        "error",
        {
          groups: ["builtin", "external", "internal", ["parent", "sibling", "index"]],
          pathGroups: [{ pattern: "@/**", group: "internal" }],
          "newlines-between": "always",
          alphabetize: { order: "asc", caseInsensitive: true },
        },
      ],
    },
  },
  {
    // CLI scripts write their output to the console
    files: ["scripts/**"],
    rules: { "no-console": "off" },
  },
  prettier,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Other checkouts of this repo, with their own build output
    ".claude/worktrees/**",
    "src/generated/**",
    // shadcn/ui: managed by the shadcn CLI, kept as generated
    "src/components/ui/**",
  ]),
]);

export default eslintConfig;
