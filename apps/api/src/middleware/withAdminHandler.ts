import { withVerifiedAdminAuth } from "./admin";
import { withApiHandler } from "./requestLogger";

export const withAdminHandler = (
  handler: Parameters<typeof withVerifiedAdminAuth>[0],
) => withApiHandler(withVerifiedAdminAuth(handler));
