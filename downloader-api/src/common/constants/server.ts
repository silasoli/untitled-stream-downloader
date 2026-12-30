// Loopback only: the app downloads and writes files for whoever can reach it.
export const SERVER_HOST = '127.0.0.1';
export const SERVER_PORT = 3000;

// Vite serves the page on its own port in development and proxies /api here.
const DEV_PAGE_PORT = 5173;

export const ALLOWED_HOSTS: readonly string[] = [
  SERVER_PORT,
  DEV_PAGE_PORT,
].flatMap((port) => [`localhost:${port}`, `127.0.0.1:${port}`]);
export const ALLOWED_ORIGINS: readonly string[] = ALLOWED_HOSTS.map(
  (host) => `http://${host}`,
);
