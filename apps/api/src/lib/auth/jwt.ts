import jwt from "jsonwebtoken";

const getSecret = (): string => {
  const secret = process.env.AUTH_JWT_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error(
      "AUTH_JWT_SECRET or NEXTAUTH_SECRET environment variable is required",
    );
  }
  return secret;
};

export const signCoursePreview = (courseId: string) =>
  jwt.sign({ type: "course_preview", courseId }, getSecret(), {
    algorithm: "HS256",
    expiresIn: "15m",
    audience: "shiksha-preview",
  });

export function verifyCoursePreview(token: string, courseId: string): boolean {
  try {
    const payload = jwt.verify(token, getSecret(), {
      algorithms: ["HS256"],
      audience: "shiksha-preview",
      maxAge: "15m",
    });
    return (
      typeof payload !== "string" &&
      payload.type === "course_preview" &&
      payload.courseId === courseId
    );
  } catch {
    return false;
  }
}

export interface AccessTokenPayload {
  sub: string;
  email: string;
  name: string;
  image?: string;
  isOnboarded?: boolean;
  userName?: string;
  type: "access";
}

export interface RefreshTokenPayload {
  sub: string;
  type: "refresh";
}

export interface AuthCodePayload {
  sub: string;
  type: "auth_code";
  redirect_uri: string;
  is_new_user?: boolean;
}

export interface OAuthStatePayload {
  redirect_uri: string;
  provider: string;
  type: "oauth_state";
}

export const signAccessToken = (
  payload: Omit<AccessTokenPayload, "type">,
): string => {
  return jwt.sign({ ...payload, type: "access" }, getSecret(), {
    expiresIn: "24h",
  });
};

export const signRefreshToken = (userId: string): string => {
  return jwt.sign(
    { sub: userId, type: "refresh" } satisfies RefreshTokenPayload,
    getSecret(),
    { expiresIn: "30d" },
  );
};

export const signAuthCode = (
  userId: string,
  redirectUri: string,
  isNewUser = false,
): string => {
  return jwt.sign(
    {
      sub: userId,
      type: "auth_code",
      redirect_uri: redirectUri,
      is_new_user: isNewUser,
    } satisfies AuthCodePayload,
    getSecret(),
    { expiresIn: "5m" },
  );
};

export const signOAuthState = (
  redirectUri: string,
  provider: string,
): string => {
  return jwt.sign(
    {
      redirect_uri: redirectUri,
      provider,
      type: "oauth_state",
    } satisfies OAuthStatePayload,
    getSecret(),
    { expiresIn: "10m" },
  );
};

export const verifyToken = <T = Record<string, unknown>>(token: string): T => {
  return jwt.verify(token, getSecret(), { algorithms: ["HS256"] }) as T;
};

/**
 * Verifies an OAuth state's signature even after it has expired, so the
 * callback can still send the learner back to the app they started from.
 */
export const verifyOAuthStateAllowExpired = (
  token: string,
): OAuthStatePayload | null => {
  try {
    const payload = jwt.verify(token, getSecret(), {
      algorithms: ["HS256"],
      ignoreExpiration: true,
    });
    if (typeof payload === "string" || payload.type !== "oauth_state") {
      return null;
    }
    return payload as unknown as OAuthStatePayload;
  } catch {
    return null;
  }
};

/**
 * UNSAFE: Decodes JWT payload without signature verification.
 * Never use for authentication or authorization decisions.
 */
export const decodeTokenUnsafe = <T = Record<string, unknown>>(
  token: string,
): T | null => {
  try {
    return jwt.decode(token) as T;
  } catch {
    return null;
  }
};
