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
  children?: (
    children: MdastNodes[],
    props: Record<string, string>,
  ) => string | null;
  /** Only allowed directly inside this component (e.g. Option inside Question). */
  parent?: string;
}

const oneOf =
  (values: string[]) =>
  (value: string): string | null =>
    values.includes(value) ? null : `must be one of ${values.join(", ")}`;

const httpsUrl = (value: string): string | null =>
  /^https:\/\/[^\s]+$/.test(value) ? null : "must be an https:// URL";

const meaningful = (children: MdastNodes[]) =>
  children.filter((child) => !(child.type === "text" && !child.value.trim()));

const jsxChildren = (children: MdastNodes[], name: string) =>
  meaningful(children).every(
    (child) => isJsx(child) && (child as unknown as JsxElement).name === name,
  );

const PLAYGROUND_TEMPLATES = [
  "vanilla",
  "vanilla-ts",
  "react",
  "react-ts",
  "static",
];

/** `file=/App.js active` or `file="/App.js"` on a Playground code block. */
const playgroundFileOf = (meta?: string | null) => {
  const match = meta?.match(/(?:^|\s)file=(?:"([^"]+)"|(\S+))/);
  const file = match?.[1] ?? match?.[2];
  return file
    ? { file, active: /(?:^|\s)active(?:\s|$)/.test(meta ?? "") }
    : null;
};

/** C7 components, plus C8's Quiz (Question, Option) and Playground. */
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
  Quiz: {
    props: {},
    children: (children) => {
      const questions = meaningful(children);
      if (!questions.length || !jsxChildren(children, "Question")) {
        return "<Quiz> must contain only <Question> elements";
      }
      return questions.length > 10
        ? "<Quiz> can have at most 10 questions"
        : null;
    },
  },
  Question: {
    parent: "Quiz",
    props: {
      text: { required: true },
      answer: {
        required: true,
        check: (value) =>
          /^\d+$/.test(value)
            ? null
            : "must be the number of the right option (1, 2, …)",
      },
      explanation: {},
    },
    children: (children, props) => {
      const options = meaningful(children);
      if (!jsxChildren(children, "Option")) {
        return "<Question> must contain only <Option> elements";
      }
      if (options.length < 2 || options.length > 6) {
        return "<Question> needs 2 to 6 options";
      }
      const answer = Number(props.answer);
      return answer >= 1 && answer <= options.length
        ? null
        : `<Question answer="${props.answer}"> must be between 1 and ${options.length}`;
    },
  },
  Option: { parent: "Question", props: {} },
  Playground: {
    props: {
      template: { required: true, check: oneOf(PLAYGROUND_TEMPLATES) },
    },
    children: (children) => {
      const blocks = meaningful(children);
      if (!blocks.length || !blocks.every((child) => child.type === "code")) {
        return "<Playground> must contain only fenced code blocks, one per file";
      }
      if (blocks.length > 20) return "<Playground> can have at most 20 files";
      const files = (blocks as Code[]).map((block) =>
        playgroundFileOf(block.meta),
      );
      if (files.some((file) => !file?.file.startsWith("/"))) {
        return 'Each <Playground> code block needs a file="/path" (e.g. ```jsx file=/App.js)';
      }
      return new Set(files.map((file) => file?.file)).size === files.length
        ? null
        : "<Playground> files must have different names";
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

// Only components usable on their own; <Question>/<Option> live inside <Quiz>.
export const STEP_CONTENT_COMPONENTS = Object.keys(COMPONENTS).filter(
  (name) => !COMPONENTS[name]?.parent,
);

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

const checkElement = (node: JsxElement, parentName: string | null) => {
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

  if (rule.parent && parentName !== rule.parent) {
    throw new StepContentProblem(
      `<${node.name}> can only be used directly inside <${rule.parent}>`,
      node.position,
    );
  }

  const props = Object.fromEntries(
    node.attributes.map((attribute) => [attribute.name, attribute.value]),
  ) as Record<string, string>;
  const childProblem = rule.children?.(node.children, props);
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
  const lifted = new Map<number, MdastNodes[]>();
  children.forEach((child, index) => {
    if (child.type !== "paragraph") return;
    const content = meaningful(child.children as MdastNodes[]);
    const components = content.filter((item) => isJsx(item));
    if (!components.length) return;
    if (components.length !== content.length) {
      const first = components[0] as unknown as JsxElement;
      throw new StepContentProblem(
        `<${first.name ?? ""}> must be on its own line, not inside a sentence`,
        first.position,
      );
    }
    // A paragraph made only of components (e.g. one <Option> per line) becomes those blocks.
    lifted.set(
      index,
      components.map(
        (element) =>
          ({ ...element, type: "mdxJsxFlowElement" }) as unknown as MdastNodes,
      ),
    );
  });
  if (lifted.size) {
    const next = children.flatMap(
      (child, index) => lifted.get(index) ?? [child],
    );
    children.splice(0, children.length, ...next);
  }
  for (const child of children) liftBlockComponents(child);
};

const checkTree = (
  node: MdastNodes | MdastRoot,
  parentName: string | null = null,
) => {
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
  if (isJsx(node)) checkElement(node, parentName);
  const childParent = isJsx(node) ? node.name : null;
  if ("children" in node) {
    for (const child of node.children as MdastNodes[]) {
      checkTree(child, childParent);
    }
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

  // A Playground's files travel as one JSON prop; Sandpack builds the sandbox from it.
  if (node.name === "Playground") {
    const files: Record<string, { code: string; active?: boolean }> = {};
    for (const block of meaningful(node.children) as Code[]) {
      const file = playgroundFileOf(block.meta);
      if (file) {
        files[file.file] = {
          code: block.value,
          ...(file.active ? { active: true } : {}),
        };
      }
    }
    return {
      type: "element",
      tagName: "Playground",
      properties: {
        template: properties.template ?? "",
        files: JSON.stringify(files),
      },
      children: [],
    };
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

    liftBlockComponents(mdast);
    checkTree(mdast);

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
