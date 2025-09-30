import { execSync } from "node:child_process";

export interface RunComposeOptions {
  composeFiles: string[];
  quiet: boolean;
}

export function runComposeUp({ composeFiles, quiet }: RunComposeOptions): void {
  if (composeFiles.length === 0) {
    throw new Error("At least one compose file must be provided");
  }

  const stdio = quiet ? "pipe" : "inherit";
  const fileArgs = composeFiles
    .map((file) => `--file ${file}`)
    .join(" ");

  execSync(`docker compose ${fileArgs} up`, {
    stdio,
    env: process.env,
  });
}
