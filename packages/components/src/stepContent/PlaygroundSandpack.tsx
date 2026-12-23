import {
  OpenInCodeSandboxButton,
  SandpackCodeEditor,
  SandpackLayout,
  type SandpackPredefinedTemplate,
  SandpackPreview,
  SandpackProvider,
  useSandpack,
} from "@codesandbox/sandpack-react";

import type { PlaygroundFiles } from "./playgroundFiles";

const ResetButton = () => {
  const { sandpack } = useSandpack();
  return (
    <button
      type="button"
      onClick={() => sandpack.resetAllFiles()}
      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
    >
      Reset
    </button>
  );
};

/** Loaded on demand by Playground; this module (and Sandpack) is its own chunk. */
const PlaygroundSandpack = ({
  template,
  files,
  theme,
}: {
  template: SandpackPredefinedTemplate;
  files: PlaygroundFiles;
  theme: "light" | "dark";
}) => (
  <SandpackProvider template={template} files={files} theme={theme}>
    <SandpackLayout>
      <SandpackCodeEditor showTabs showLineNumbers style={{ height: 360 }} />
      <SandpackPreview
        showOpenInCodeSandbox={false}
        showRefreshButton
        style={{ height: 360 }}
      />
    </SandpackLayout>
    <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
      <ResetButton />
      <OpenInCodeSandboxButton />
    </div>
  </SandpackProvider>
);

export default PlaygroundSandpack;
