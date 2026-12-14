import type { Element, ElementContent, Root as HastRoot } from "hast";
import type { Code, Nodes as MdastNodes, Root as MdastRoot } from "mdast";
import { type State, toHast } from "mdast-util-to-hast";
import remarkGfm from "remark-gfm";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";

import type {
  StepCompileError,
  StepCompileResult,
  StepContentFormat,
} from "@/lib/interfaces";

/**
 * Step Content: turns a Course Step's MDX into a JSON tree the learn page and
 * Admin preview render with a fixed set of components. Nothing in the MDX is
 * ever executed: imports, exports and `{…}` expressions are refused, and only
 * the allowlisted components with string-literal props are accepted, so the
 * tree is safe to render under a CSP without 'unsafe-eval'.
 * See docs/specs/shiksha-paid-courses/00-contracts.md §7.
 */

type Position = { start?: { line?: number; column?: number } };

interface JsxAttribute {
  type: "mdxJsxAttribute" | "mdxJsxExpressionAttribute";
  name?: string;
  value?: string | null | { type: string };
}

interface JsxElement {
  type: "mdxJsxFlowElement" | "mdxJsxTextElement";
  name: string | null;
  attributes: JsxAttribute[];
  children: MdastNodes[];
  position?: Position;
}

type PropRule = {
  required?: boolean;
  /** Returns an error message for a bad value. */
  check?: (value: string) => string | null;
};

interface ComponentRule {
  props: Record<string, PropRule>;
  /** Returns an error message when the children aren't what the component needs. */
  children?: (children: MdastNodes[]) => string | null;
}

const oneOf =
  (values: string[]) =>
  (value: string): string | null =>
    values.includes(value) ? null : `must be one of ${values.join(", ")}`;

const httpsUrl = (value: string): string | null =>
  /^https:\/\/[^\s]+$/.test(value) ? null : "must be an https:// URL";

const meaningful = (children: MdastNodes[]) =>
  children.filter((child) => !(child.type === "text" && !child.value.trim()));

/** C7 components. C8 adds Quiz and Playground. */
const COMPONENTS: Record<string, ComponentRule> = {
  Video: {
    props: {
      provider: { required: true, check: oneOf(["youtube"]) },
      id: {
        required: true,
        check: (value) =>
          /^[A-Za-z0-9_-]{6,20}$/.test(value)
            ? null
            : "must be a YouTube video id (e.g. dQw4w9WgXcQ)",
      },
      title: {},
      start: {
        check: (value) =>
          /^\d+$/.test(value) ? null : "must be a whole number of seconds",
      },
    },
  },
  Callout: {
    props: {
      type: { check: oneOf(["INFO", "TIP", "WARNING", "DANGER"]) },
      title: {},
    },
  },
  CodeTabs: {
    props: {},
    children: (children) => {
      const items = meaningful(children);
      return items.length > 0 && items.every((child) => child.type === "code")
        ? null
        : "<CodeTabs> must contain only fenced code blocks, one per tab";
    },
  },
  Checklist: {
    props: {},
    children: (children) => {
      const items = meaningful(children);
      return items.length === 1 && items[0]?.type === "list"
        ? null
        : "<Checklist> must contain one Markdown list";
    },
  },
  Image: {
    props: {
      src: { required: true, check: httpsUrl },
      alt: { required: true },
      caption: {},
    },
  },
  Diagram: {
    props: {},
    children: (children) => {
      const items = meaningful(children);
      return items.length === 1 &&
        items[0]?.type === "code" &&
        items[0].lang === "mermaid"
        ? null
        : "<Diagram> must contain one ```mermaid code block";
    },
  },
};

export const STEP_CONTENT_COMPONENTS = Object.keys(COMPONENTS);

class StepContentProblem extends Error {
  constructor(
    message: string,
    readonly position?: Position,
  ) {
    super(message);
  }
}

const isJsx = (node: { type: string }): node is JsxElement =>
  node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement";

const checkElement = (node: JsxElement) => {
  if (!node.name) {
    throw new StepContentProblem(
      "Fragments (<>…</>) aren't allowed",
      node.position,
    );
  }
  const rule = COMPONENTS[node.name];
  if (!rule) {
    throw new StepContentProblem(
      `Unknown component <${node.name}>. Allowed: ${STEP_CONTENT_COMPONENTS.map((name) => `<${name}>`).join(", ")}`,
      node.position,
    );
  }

  const seen = new Set<string>();
  for (const attribute of node.attributes) {
    if (attribute.type === "mdxJsxExpressionAttribute" || !attribute.name) {
      throw new StepContentProblem(
        `<${node.name}> can't take spread props ({...})`,
        node.position,
      );
    }
    const { name, value } = attribute;
    if (/^on/i.test(name)) {
      throw new StepContentProblem(
        `<${node.name}> can't take event handlers (${name})`,
        node.position,
      );
    }
    const propRule = rule.props[name];
    if (!propRule) {
      const allowed = Object.keys(rule.props);
      throw new StepContentProblem(
        `<${node.name}> has no prop "${name}"${allowed.length ? `. Allowed: ${allowed.join(", ")}` : ""}`,
        node.position,
      );
    }
    if (typeof value !== "string") {
      throw new StepContentProblem(
        `<${node.name} ${name}> must be a string: write ${name}="…", not ${name}={…}`,
        node.position,
      );
    }
    const problem = propRule.check?.(value);
    if (problem) {
      throw new StepContentProblem(
        `<${node.name} ${name}> ${problem}`,
        node.position,
      );
    }
    seen.add(name);
  }

  for (const [name, propRule] of Object.entries(rule.props)) {
    if (propRule.required && !seen.has(name)) {
      throw new StepContentProblem(
        `<${node.name}> needs ${name}="…"`,
        node.position,
      );
    }
  }

  const childProblem = rule.children?.(node.children);
  if (childProblem) throw new StepContentProblem(childProblem, node.position);
};

/**
 * Every component is block-level. A component written on one line
 * (`<Callout>Hi</Callout>`) parses as inline inside a paragraph; unwrap that
 * paragraph so it renders as a block. A component mixed into running text is
 * refused, because it can't render inside a sentence.
 */
const liftBlockComponents = (node: MdastNodes | MdastRoot) => {
  if (!("children" in node)) return;
  const children = node.children as MdastNodes[];
  children.forEach((child, index) => {
    if (child.type !== "paragraph") return;
    const content = meaningful(child.children as MdastNodes[]);
    const components = content.filter((item) => isJsx(item));
    if (!components.length) return;
    if (content.length !== 1) {
      const first = components[0] as unknown as JsxElement;
      throw new StepContentProblem(
        `<${first.name ?? ""}> must be on its own line, not inside a sentence`,
        first.position,
      );
    }
    const element = content[0] as unknown as JsxElement;
    children[index] = {
      ...element,
      type: "mdxJsxFlowElement",
    } as unknown as MdastNodes;
  });
  for (const child of children) liftBlockComponents(child);
};

const checkTree = (node: MdastNodes | MdastRoot) => {
  const type = node.type as string;
  if (type === "mdxjsEsm") {
    throw new StepContentProblem(
      "import and export aren't allowed in a step",
      (node as { position?: Position }).position,
    );
  }
  if (type === "mdxFlowExpression" || type === "mdxTextExpression") {
    throw new StepContentProblem(
      "{…} expressions aren't allowed. Write plain text, or use a component with string props",
      (node as { position?: Position }).position,
    );
  }
  if (isJsx(node)) checkElement(node);
  if ("children" in node) {
    for (const child of node.children as MdastNodes[]) checkTree(child);
  }
};

const SAFE_HREF = /^(https?:|mailto:|\/|#)/i;

/** Drops link and image URLs that could run script (javascript:, data:, …). */
const sanitize = (node: HastRoot | ElementContent) => {
  if (node.type === "element") {
    const { properties } = node;
    if (
      node.tagName === "a" &&
      typeof properties.href === "string" &&
      !SAFE_HREF.test(properties.href)
    ) {
      delete properties.href;
    }
    if (
      node.tagName === "img" &&
      typeof properties.src === "string" &&
      !/^https:\/\//i.test(properties.src)
    ) {
      delete properties.src;
    }
  }
  if ("children" in node) {
    for (const child of node.children) sanitize(child as ElementContent);
  }
};

const titleFromMeta = (meta?: string | null) =>
  meta?.match(/title="([^"]*)"/)?.[1];

const codeHandler = (_state: State, node: Code): Element => ({
  type: "element",
  tagName: "pre",
  properties: {
    ...(node.lang ? { dataLanguage: node.lang } : {}),
    ...(titleFromMeta(node.meta)
      ? { dataTitle: titleFromMeta(node.meta) }
      : {}),
  },
  children: [
    {
      type: "element",
      tagName: "code",
      properties: node.lang ? { className: [`language-${node.lang}`] } : {},
      children: [{ type: "text", value: node.value }],
    },
  ],
});

const jsxHandler = (state: State, node: JsxElement): Element => {
  const properties: Record<string, string> = {};
  for (const attribute of node.attributes) {
    if (attribute.name && typeof attribute.value === "string") {
      properties[attribute.name] = attribute.value;
    }
  }

  // A Diagram's Mermaid source travels as a prop; the browser renders it.
  if (node.name === "Diagram") {
    const code = meaningful(node.children)[0] as Code;
    return {
      type: "element",
      tagName: "Diagram",
      properties: { source: code.value },
      children: [],
    };
  }

  return {
    type: "element",
    tagName: node.name as string,
    properties,
    children: state.all(node as unknown as MdastNodes) as ElementContent[],
  };
};

const withoutPositions = <T>(tree: T): T =>
  JSON.parse(
    JSON.stringify(tree, (key, value) =>
      key === "position" ? undefined : value,
    ),
  );

const toError = (error: unknown): StepCompileError => {
  if (error instanceof StepContentProblem) {
    return {
      message: error.message,
      line: error.position?.start?.line,
      column: error.position?.start?.column,
    };
  }
  // Syntax errors from the MDX parser carry their own place.
  const parseError = error as {
    reason?: string;
    message?: string;
    line?: number;
    column?: number;
  };
  const message = parseError.reason || parseError.message || "Invalid MDX";
  // Some errors (e.g. an unclosed tag) only carry their place in the text: "… (5:1-5:10)".
  const placeInText = message.match(/\((\d+):(\d+)(?:-\d+:\d+)?\)\s*$/);
  const line =
    typeof parseError.line === "number"
      ? parseError.line
      : placeInText
        ? Number(placeInText[1])
        : undefined;
  const column =
    typeof parseError.column === "number"
      ? parseError.column
      : placeInText
        ? Number(placeInText[2])
        : undefined;
  return {
    message,
    ...(line !== undefined ? { line } : {}),
    ...(column !== undefined ? { column } : {}),
  };
};

const compileMdx = (content: string): StepCompileResult => {
  try {
    const mdast = unified()
      .use(remarkParse)
      .use(remarkMdx)
      .use(remarkGfm)
      .parse(content) as MdastRoot;

    checkTree(mdast);
    liftBlockComponents(mdast);

    const hast = toHast(mdast, {
      handlers: {
        code: codeHandler,
        mdxJsxFlowElement: jsxHandler as never,
        mdxJsxTextElement: jsxHandler as never,
      },
    }) as HastRoot;
    sanitize(hast);

    return {
      ok: true,
      compiled: { format: "MDX", tree: withoutPositions(hast) },
    };
  } catch (error) {
    return { ok: false, error: toError(error) };
  }
};

/** Recently compiled content; the same step is read by every learner. */
const cache = new Map<string, StepCompileResult>();
const CACHE_LIMIT = 500;

export const compileStepContent = (
  content: string,
  format: StepContentFormat = "MARKDOWN",
): StepCompileResult => {
  if (format !== "MDX") {
    return { ok: true, compiled: { format: "MARKDOWN", markdown: content } };
  }

  const cached = cache.get(content);
  if (cached) return cached;

  const result = compileMdx(content);
  if (cache.size >= CACHE_LIMIT) {
    cache.delete(cache.keys().next().value as string);
  }
  cache.set(content, result);
  return result;
};
