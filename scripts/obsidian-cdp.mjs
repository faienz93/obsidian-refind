const port = process.env.OBSIDIAN_DEBUG_PORT ?? '9222';

export const debugPort = port;

/** Sends one DevTools Protocol command to Obsidian's window and resolves with its result. */
export async function call(method, params = {}) {
  let targets;

  try {
    targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  } catch {
    console.error(`No Obsidian on port ${port}: run node scripts/obsidian-launch.mjs.`);
    process.exit(1);
  }

  const page = targets.find((target) => target.type === 'page' && target.webSocketDebuggerUrl);

  if (!page) {
    console.error('Obsidian is listening but has no window to evaluate in.');
    process.exit(1);
  }

  const socket = new WebSocket(page.webSocketDebuggerUrl);

  return new Promise((resolve, reject) => {
    socket.addEventListener('open', () => {
      socket.send(JSON.stringify({ id: 1, method, params }));
    });

    socket.addEventListener('message', (event) => {
      const { id, result, error } = JSON.parse(event.data);

      if (id !== 1) return;

      socket.close();

      if (error) {
        reject(new Error(error.message));
      } else {
        resolve(result);
      }
    });
  });
}

export async function evaluate(expression) {
  const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });

  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
  }

  return result.result.value;
}
