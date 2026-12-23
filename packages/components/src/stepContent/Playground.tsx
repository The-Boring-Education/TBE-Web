import type { SandpackPredefinedTemplate } from "@codesandbox/sandpack-react";
import {
  Component,
  type ComponentType,
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { parsePlaygroundFiles, type PlaygroundFiles } from "./playgroundFiles";

/** Sandpack is large, so it's a separate chunk loaded only when a playground is on screen. */
const loadSandpack = () => import("./PlaygroundSandpack");
const PlaygroundSandpack = lazy(loadSandpack) as ComponentType<{
  template: SandpackPredefinedTemplate;
  files: PlaygroundFiles;
  theme: "light" | "dark";
}>;

const CopyButton = ({ code }: { code: string }) => {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(code).then(() => setCopied(true));
      }}
      className="rounded-md border border-slate-600 px-2 py-0.5 text-xs text-slate-200 hover:bg-slate-800"
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
};

/** The playground's files as read-only code: before it loads, and if it can't. */
const ReadOnlyFiles = ({
  files,
  note,
}: {
  files: PlaygroundFiles;
  note: ReactNode;
}) => (
  <div className="space-y-3">
    <p className="text-xs text-slate-500 dark:text-slate-400">{note}</p>
    {Object.entries(files).map(([path, file]) => (
      <div key={path} className="overflow-hidden rounded-lg bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-700 px-3 py-1.5">
          <span className="font-mono text-xs text-slate-300">{path}</span>
          <CopyButton code={file.code} />
        </div>
        <pre className="m-0 overflow-x-auto p-3 text-sm text-slate-100">
          <code>{file.code}</code>
        </pre>
      </div>
    ))}
  </div>
);

class SandpackBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** A web code playground (Sandpack). Edits stay in the browser and aren't saved. */
const Playground = ({
  template,
  files: filesJson,
}: {
  template?: string;
  files?: string;
}) => {
  const files = useMemo(() => parsePlaygroundFiles(filesJson), [filesJson]);
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const theme =
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("dark")
      ? "dark"
      : "light";

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const readOnly = (note: ReactNode) => (
    <ReadOnlyFiles files={files} note={note} />
  );

  return (
    <div
      ref={containerRef}
      className="my-6 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
      data-testid="playground"
    >
      {inView ? (
        <SandpackBoundary
          fallback={
            <div className="p-3">
              {readOnly(
                "The playground couldn't load here, so the code is shown instead.",
              )}
            </div>
          }
        >
          <Suspense
            fallback={
              <div className="p-3">{readOnly("Loading the playground…")}</div>
            }
          >
            <PlaygroundSandpack
              template={(template || "vanilla") as SandpackPredefinedTemplate}
              files={files}
              theme={theme}
            />
          </Suspense>
        </SandpackBoundary>
      ) : (
        <div className="p-3">
          {readOnly("Scroll here to load the live playground.")}
        </div>
      )}
    </div>
  );
};

export default Playground;
