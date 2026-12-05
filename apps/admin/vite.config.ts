import react from "@vitejs/plugin-react-swc";
import path from "path";
import { fileURLToPath } from "url";
import { defineConfig, loadEnv } from "vite";

const SENTRY_STUB = `export const captureException=()=>{};
export const captureMessage=()=>{};
export const setUser=()=>{};
export const setTag=()=>{};
export const setContext=()=>{};
export const addBreadcrumb=()=>{};
export const startSpan=async(_n,_o,c)=>c();
export default{};
export const captureAPIError=()=>{};
export const captureDatabaseError=()=>{};
export const captureAuthError=()=>{};
export const capturePaymentError=()=>{};
export const trackPerformance=()=>{};`;

function sentryStubPlugin() {
  // Stub @sentry/nextjs for Vite — @tbe/utils re-exports sentry helpers that
  // depend on Next.js Sentry. resolveId/load only; do NOT add a resolve.alias
  // to "virtual:sentry-stub" (breaks Vite 5 dev pre-transform).
  return {
    name: "stub-sentry-nextjs",
    resolveId(id: string) {
      if (id === "@sentry/nextjs" || id === "@sentry/nextjs/server") {
        return "virtual:sentry-stub";
      }
      return null;
    },
    load(id: string) {
      if (id === "virtual:sentry-stub") {
        return { code: SENTRY_STUB, map: null };
      }
      return null;
    },
  };
}

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, "");
  const adminEnv =
    process.env.VERCEL_ENV === "production"
      ? "prod"
      : process.env.VERCEL_ENV === "preview"
        ? "dev"
        : "local";
  const apiUrl =
    adminEnv === "dev"
      ? env.VITE_DEV_API_URL ||
        "https://api-git-development-tbe.vercel.app/api/v1"
      : adminEnv === "prod"
        ? env.VITE_PROD_API_URL || "https://api.theboringeducation.com/api/v1"
        : env.VITE_BASE_API_URL || "http://localhost:3004/api/v1";

  return {
    server: {
      host: "::",
      port: 3008,
    },
    plugins: [react(), sentryStubPlugin()],
    define: {
      "import.meta.env.VITE_ADMIN_ENV": JSON.stringify(adminEnv),
      "process.env.NEXT_PUBLIC_API_URL": JSON.stringify(apiUrl),
      "process.env.VITE_BASE_API_URL": JSON.stringify(apiUrl),
    },
    resolve: {
      alias: {
        "@": path.resolve(root, "./src"),
        "@tbe/auth": path.resolve(root, "../../packages/auth/src/index.ts"),
        "@tbe/constants": path.resolve(
          root,
          "../../packages/constants/src/index.ts",
        ),
        "@tbe/hooks": path.resolve(root, "../../packages/hooks/src"),
        "@tbe/utils": path.resolve(root, "../../packages/utils/src"),
      },
    },
    optimizeDeps: {
      exclude: ["@tbe/auth", "@tbe/constants", "@tbe/hooks", "@tbe/utils"],
    },
  };
});
