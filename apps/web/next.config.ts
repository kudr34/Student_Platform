import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnvFile } from "node:process";
import type { NextConfig } from "next";

const envFile = resolve(process.cwd(), "../../.env");
if (existsSync(envFile)) loadEnvFile(envFile);

const config: NextConfig = {
  agentRules: false,
  transpilePackages: ["@student/core"],
};
export default config;
