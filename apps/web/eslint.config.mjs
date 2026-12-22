import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}", "scripts/**/*.ts"],
    rules: {
      "no-restricted-syntax": ["error", {
        selector: "MemberExpression[object.name='prisma'][property.name='notification']",
        message: "Таблицею Notification володіє notification-service. Використовуйте notificationClient.",
      }, {
        selector: "MemberExpression[object.name='prisma'][property.name=/^(recommendationFeedback|userContentExclusion)$/]",
        message: "Цією таблицею володіє recommendation-service. Використовуйте recommendationClient.",
      }],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "next-env.d.ts",
    "src/generated/**",
  ]),
]);