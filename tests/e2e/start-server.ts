import { spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const webDir = path.join(root, "apps", "web");
const nextBin = path.join(webDir, "node_modules", "next", "dist", "bin", "next");
const port = process.env.VEYRA_E2E_PORT ?? "3100";
const dataDir = path.join(root, ".data", "e2e");
const dbDir = path.join(dataDir, "database");
const documentDir = path.join(dataDir, "documents");

rmSync(dataDir, { recursive: true, force: true });
mkdirSync(dataDir, { recursive: true });

const env = {
  ...process.env,
  VEYRA_DB_DIR: dbDir,
  VEYRA_DOCUMENT_DIR: documentDir,
  VEYRA_AUTH_MODE: "local",
  VEYRA_AUTO_SEED: "true",
  VEYRA_DIST_DIR: ".next-e2e",
  DATABASE_URL: "",
  NEXT_TELEMETRY_DISABLED: "1"
};

const child = spawn(
  process.execPath,
  [nextBin, "dev", "--hostname", "127.0.0.1", "--port", port],
  { cwd: webDir, env, stdio: "inherit" }
);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => child.kill(signal));
}

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
