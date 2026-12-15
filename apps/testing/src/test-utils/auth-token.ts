import { signAccessToken } from "@api/lib/auth/jwt";

/** A real signed access-token header for route tests (secret comes from setup.ts). */
export const bearerFor = (userId: string): string =>
  `Bearer ${signAccessToken({
    sub: userId,
    email: `${userId}@test.dev`,
    name: "Test User",
  })}`;
