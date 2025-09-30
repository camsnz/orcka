import { execSync } from "node:child_process";

function runDockerCommand(command: string): boolean {
  try {
    execSync(command, { stdio: "pipe", encoding: "utf-8" });
    return true;
  } catch {
    return false;
  }
}

export function checkImageAvailability(images: string[]): Array<{
  image: string;
  local: boolean;
  remote: boolean;
}> {
  return images.map((image) => {
    const local = runDockerCommand(`docker image inspect ${image}`);
    const remote = runDockerCommand(`docker manifest inspect ${image}`);

    return {
      image,
      local,
      remote,
    };
  });
}
