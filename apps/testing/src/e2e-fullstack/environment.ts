import path from "node:path";

const basePort = process.env.C15_ALT_PORTS === "1" ? 13000 : 3000;
export const platform = `http://127.0.0.1:${basePort}`;
export const admin = `http://127.0.0.1:${basePort + 8}`;
export const apiBase = `http://127.0.0.1:${basePort + 4}/api/v1`;

export const testDatabase = () => {
  const uri = process.env.MONGODB_URI;
  if (
    !uri ||
    !/^mongodb:\/\/127\.0\.0\.1:\d+\/tbe_c15_[a-f0-9]{32}\?directConnection=true$/.test(
      uri,
    ) ||
    !process.env.C15_STATE_DIR ||
    process.env.NODE_ENV !== "development" ||
    process.env.PAYMENT_GATEWAY !== "fake"
  ) {
    throw new Error("Run with pnpm --filter @tbe/testing test:e2e:fullstack");
  }
  return uri;
};

export type Role = "admin" | "learner";
export const statePath = (role: Role) =>
  path.join(process.env.C15_STATE_DIR!, `${role}.json`);
