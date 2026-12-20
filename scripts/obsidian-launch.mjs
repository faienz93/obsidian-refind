// Starts Obsidian with the DevTools port open, so obsidian-eval, obsidian-query and
// obsidian-screenshot can drive it. Obsidian runs as a single instance: launched while a window
// without the port is open, it hands off to that window and exits 0, and the port never opens.
import { execFileSync, spawn } from 'node:child_process';
import { debugPort } from './obsidian-cdp.mjs';

const listening = async () => {
  try {
    await fetch(`http://127.0.0.1:${debugPort}/json/version`);

    return true;
  } catch {
    return false;
  }
};

const obsidianRunning = () => {
  try {
    execFileSync('pgrep', ['-f', 'obsidian/.*/app/obsidian'], { stdio: 'ignore' });

    return true;
  } catch {
    return false;
  }
};

if (await listening()) {
  console.log(`Obsidian is already listening on port ${debugPort}.`);
  process.exit(0);
}

if (obsidianRunning()) {
  console.error(
    `Obsidian is open without port ${debugPort}. Ask the maintainer to close it, then run this script again.`
  );
  process.exit(2);
}

spawn('/snap/bin/obsidian', [`--remote-debugging-port=${debugPort}`], { detached: true, stdio: 'ignore' }).unref();

for (let attempt = 0; attempt < 60; attempt++) {
  if (await listening()) {
    console.log(`Obsidian is listening on port ${debugPort}.`);
    process.exit(0);
  }

  await new Promise((resolve) => setTimeout(resolve, 500));
}

console.error(`Obsidian started but port ${debugPort} did not open within 30 s.`);
process.exit(1);
