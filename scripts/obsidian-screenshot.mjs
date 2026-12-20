// Saves a PNG of Obsidian's window, or of the first element matching a CSS selector.
// Usage: node scripts/obsidian-screenshot.mjs <out.png> [selector] [scale]
import { writeFileSync } from 'node:fs';
import { call, evaluate } from './obsidian-cdp.mjs';

const [out, selector, scale = '1'] = process.argv.slice(2);

if (!out) {
  console.error('Usage: node scripts/obsidian-screenshot.mjs <out.png> [selector] [scale]');
  process.exit(2);
}

const params = { format: 'png' };

if (selector) {
  const rect = await evaluate(
    `(() => { const r = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect();
      return r && { x: r.x, y: r.y, width: r.width, height: r.height }; })()`
  );

  if (!rect) {
    console.error(`No element matches ${selector}.`);
    process.exit(1);
  }

  params.clip = { ...rect, scale: Number(scale) };
}

try {
  const { data } = await call('Page.captureScreenshot', params);
  writeFileSync(out, Buffer.from(data, 'base64'));
  console.log(out);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
