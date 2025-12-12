export const Cmds = {
  init: "init",
  stat: "stat",
  scan: "scan",
  write: "write",
  modify: "modify",
  build: "build",
  up: "up",
  down: "down",
  run: "run",
  workflow: "workflow",
} as const;

export type Cmd = (typeof Cmds)[keyof typeof Cmds];

export const ParamNames = {
  file: "file",
  help: "help",
  dryRun: "dryRun",
  output: "output",
} as const;

export type ParamName = (typeof ParamNames)[keyof typeof ParamNames];
