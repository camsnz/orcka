import { execSync } from "node:child_process";

export interface RunComposeOptions {
  configFile: string;
  overrideFile: string;
  quiet: boolean;
}

export function runComposeUp({
  configFile,
  overrideFile,
  quiet,
}: RunComposeOptions): void {
  const stdio = quiet ? "pipe" : "inherit";
  execSync(
    `docker compose --file ${configFile} --file ${overrideFile} up`,
    {
      stdio,
      env: process.env,
    },
  );
}
