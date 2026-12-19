import { writeFile } from "node:fs/promises";

import { signRefreshToken } from "@api/lib/auth/jwt";
import { AdminUser } from "@api/lib/database/models";
import mongoose from "mongoose";

import { AUTH_CONFIG } from "../../../../packages/auth/src/config";
import { seedAdmin, seedLearner } from "../fixtures/shiksha";
import { type Role, statePath, testDatabase } from "./environment";

const saveSession = async (role: Role, user: { id: string; token: string }) => {
  const cookies = [
    { name: AUTH_CONFIG.ACCESS_TOKEN_KEY, value: user.token },
    { name: AUTH_CONFIG.REFRESH_TOKEN_KEY, value: signRefreshToken(user.id) },
  ].map((cookie) => ({
    ...cookie,
    domain: "127.0.0.1",
    path: "/",
    expires: -1,
    httpOnly: false,
    secure: false,
    sameSite: "Lax",
  }));
  await writeFile(statePath(role), JSON.stringify({ cookies, origins: [] }), {
    mode: 0o600,
  });
};

export default async function globalSetup() {
  await mongoose.connect(testDatabase(), { autoIndex: false });
  try {
    const admin = await seedAdmin();
    await AdminUser.create({ email: admin.email, isActive: true });
    await saveSession("admin", admin);
    await saveSession("learner", await seedLearner());
  } finally {
    await mongoose.disconnect();
  }
}
