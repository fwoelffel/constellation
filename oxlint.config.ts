import { defineConfig, type OxlintConfig } from "oxlint";

// Hexagonal architecture: dependencies point towards the domain, never the other way.
const forbidden = (...layers: string[]) =>
  layers.map((layer) => ({
    group: [`@/${layer}`, `@/${layer}/**`, `**/${layer}`, `**/${layer}/**`, "!react-dom/server"], // which is not our server
    message: `Forbidden import from this layer (${layer}): see "Architecture" in CLAUDE.md.`,
  }));
const restrict = (patterns: { group: string[]; message: string }[]): OxlintConfig["rules"] => ({
  "no-restricted-imports": ["error", { patterns }],
});
const frameworks = {
  group: ["react", "react/**", "react-dom", "react-dom/**"],
  message: "Domain and application must not depend on any framework.",
};

export default defineConfig({
  plugins: ["typescript", "react"],
  categories: { correctness: "error" },
  // Useful rules that "correctness" leaves out.
  rules: {
    "no-array-constructor": "error",
    "no-case-declarations": "error",
    "no-empty": "error",
    "no-fallthrough": "error",
    "no-prototype-builtins": "error",
    "no-redeclare": "error",
    "no-regex-spaces": "error",
    "no-unexpected-multiline": "error",
    "no-var": "error",
    "prefer-const": "error",
    "prefer-rest-params": "error",
    "prefer-spread": "error",
    "preserve-caught-error": "error",
    "react/rules-of-hooks": "error",
    "react/unsupported-syntax": "error",
    "typescript/ban-ts-comment": "error",
    "typescript/no-empty-object-type": "error",
    "typescript/no-explicit-any": "error",
    "typescript/no-namespace": "error",
    "typescript/no-require-imports": "error",
    "typescript/no-unnecessary-type-constraint": "error",
    "typescript/no-unsafe-function-type": "error",
  },
  overrides: [
    { files: ["src/domain/**"], rules: restrict([...forbidden("application", "adapters", "ui", "server"), frameworks]) },
    { files: ["src/application/**"], rules: restrict([...forbidden("adapters", "ui", "server"), frameworks]) },
    { files: ["src/adapters/**"], rules: restrict(forbidden("ui", "server")) },
    { files: ["src/ui/**"], rules: restrict(forbidden("adapters", "server")) },
    { files: ["src/server/**"], rules: restrict([...forbidden("ui"), frameworks]) },
    {
      // Application tests run against the in-memory adapter.
      files: ["src/application/**/*.test.ts"],
      rules: restrict([...forbidden("ui", "server"), frameworks]),
    },
  ],
});
