import { defineConfig } from "vitest/config";
export default defineConfig({ test: { include: ["server/**/*.test.ts", "src/**/*.test.tsx"], testTimeout: 30000, hookTimeout: 90000 } });
