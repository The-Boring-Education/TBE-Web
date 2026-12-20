import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const secret = () => randomBytes(32).toString("hex");

const run = async () => {
  for (const app of ["api", "admin", "platform"]) {
    for (const suffix of ["", ".local", ".development", ".development.local"]) {
      if (
        existsSync(
          path.resolve(import.meta.dirname, `../../../${app}/.env${suffix}`),
        )
      ) {
        throw new Error(`Use a clean worktree: ${app} would load an env file`);
      }
    }
  }

  const servicePort =
    process.env.GITHUB_ACTIONS === "true" && process.env.C15_MONGO_PORT;
  for (const key of Object.keys(process.env)) {
    if (
      ![
        "PATH",
        "HOME",
        "TMPDIR",
        "CI",
        "PLAYWRIGHT_BROWSERS_PATH",
        "MONGOMS_VERSION",
        "C15_ALT_PORTS",
      ].includes(key)
    ) {
      delete process.env[key];
    }
  }
  const stateDir = mkdtempSync(path.resolve("node_modules/c15-"));
  let mongo;
  try {
    let port = Number(servicePort);
    if (!servicePort) {
      process.env.MONGOMS_RUNTIME_DOWNLOAD = "false";
      const { MongoMemoryReplSet } = await import("mongodb-memory-server");
      mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
      port = Number(new URL(mongo.getUri()).port);
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("Invalid disposable Mongo port");
    }
    const db = `tbe_c15_${randomBytes(16).toString("hex")}`;
    const child = spawn(
      process.execPath,
      [
        fileURLToPath(import.meta.resolve("@playwright/test/cli")),
        "test",
        "--config",
        path.join(import.meta.dirname, "playwright.config.ts"),
        ...process.argv.slice(2),
      ],
      {
        stdio: "inherit",
        env: {
          ...process.env,
          NODE_ENV: "development",
          NEXT_TELEMETRY_DISABLED: "1",
          C15_STATE_DIR: stateDir,
          MONGODB_URI: `mongodb://127.0.0.1:${port}/${db}?directConnection=true`,
          AUTH_JWT_SECRET: secret(),
          NEXTAUTH_SECRET: secret(),
          ADMIN_SECRET: secret(),
          FAKE_GATEWAY_SECRET: secret(),
          COURSE_REVALIDATE_SECRET: secret(),
          PAYMENT_GATEWAY: "fake",
          NEXT_PUBLIC_PAYMENT_GATEWAY: "fake",
        },
      },
    );
    for (const signal of ["SIGINT", "SIGTERM"]) {
      process.once(signal, () => child.kill("SIGINT"));
    }
    const [code] = await once(child, "exit");
    process.exitCode = code ?? 1;
  } finally {
    await mongo?.stop();
    rmSync(stateDir, { recursive: true, force: true });
  }
};

await run();
