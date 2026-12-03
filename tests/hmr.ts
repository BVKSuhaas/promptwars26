import assert from "node:assert/strict";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:3000");
const response = await fetch(new URL("/@vite/client", origin));
assert.equal(response.status, 200, "Vite client must be served");
const client = await response.text();
assert(
  client.includes("const hmrPort = null;"),
  "HMR must derive the port from the browser origin, not a separate port",
);
assert(
  !client.includes("const hmrPort = 24678;"),
  "The unreachable standalone HMR port must not be injected",
);

const url = new URL("/", origin);
url.protocol = origin.protocol === "https:" ? "wss:" : "ws:";
await new Promise<void>((resolve, reject) => {
  const socket = new WebSocket(url, "vite-hmr");
  const timer = setTimeout(() => {
    socket.close();
    reject(
      new Error("Timed out waiting for Vite's websocket connected message"),
    );
  }, 10000);
  socket.addEventListener("message", (event) => {
    try {
      const message = JSON.parse(String(event.data));
      if (message.type !== "connected") return;
      clearTimeout(timer);
      socket.close();
      resolve();
    } catch (error) {
      clearTimeout(timer);
      socket.close();
      reject(error);
    }
  });
  socket.addEventListener("error", () => {
    clearTimeout(timer);
    reject(new Error("Vite websocket connection failed"));
  });
});
console.log(
  `PASS: same-origin HMR client and real ${url.protocol} websocket handshake.`,
);
