import { useEffect, useId, useState } from "react";

/**
 * A Mermaid diagram. Mermaid is loaded only when a diagram is on screen; until
 * it renders (or if it can't), the source is shown instead.
 */
const Diagram = ({ source = "" }: { source?: string }) => {
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const renderId = `mermaid-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  useEffect(() => {
    let cancelled = false;
    setSvg(null);
    setFailed(false);

    import("mermaid")
      .then(async ({ default: mermaid }) => {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: document.documentElement.classList.contains("dark")
            ? "dark"
            : "default",
        });
        const { svg: rendered } = await mermaid.render(renderId, source);
        if (!cancelled) setSvg(rendered);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [renderId, source]);

  if (svg) {
    return (
      <figure
        className="my-6 flex justify-center overflow-x-auto"
        role="img"
        aria-label="Diagram"
        // Mermaid renders with securityLevel "strict", which sanitises its SVG.
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    );
  }

  return (
    <figure className="my-6">
      <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 text-sm text-slate-100">
        <code>{source}</code>
      </pre>
      {failed && (
        <figcaption className="mt-2 text-xs text-slate-500">
          This diagram couldn&apos;t be drawn; its source is shown instead.
        </figcaption>
      )}
    </figure>
  );
};

export default Diagram;
