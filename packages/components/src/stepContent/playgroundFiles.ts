export type PlaygroundFiles = Record<
  string,
  { code: string; active?: boolean }
>;

/** Files from the compiled `files` prop (JSON). Bad input gives no files rather than throwing. */
export const parsePlaygroundFiles = (files?: string): PlaygroundFiles => {
  try {
    const parsed = JSON.parse(files ?? "{}") as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    return Object.fromEntries(
      Object.entries(
        parsed as Record<string, { code?: unknown; active?: unknown }>,
      )
        .filter(([, file]) => typeof file?.code === "string")
        .map(([path, file]) => [
          path,
          {
            code: file.code as string,
            ...(file.active === true ? { active: true } : {}),
          },
        ]),
    );
  } catch {
    return {};
  }
};
