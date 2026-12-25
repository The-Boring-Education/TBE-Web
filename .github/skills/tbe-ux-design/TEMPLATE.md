# <Feature>: design

PRD: [link](../../prd/<feature>.md) · Specs: [README](./README.md) · Status: draft | approved

## 1. Frame

- **User and situation:** <who, on which device, when>
- **Job:** <what they're trying to get done>
- **Blocker today:** <what's wrong now, with evidence: screenshot, metric or feedback>
- **Primary action:** <the one thing this screen or flow must make easy>
- **Success metric / guardrail:** <metric and baseline> / <metric that must not get worse>
- **Out of scope:** <what this design deliberately doesn't change>

## 2. What exists and references

- Current flow: <routes, what works, what doesn't>
- Sibling screens reused: <apps and components>
- References: <link: take / leave>

## 3. Flow

```mermaid
flowchart LR
  entry["Entry point"] --> step1["Step"] --> done["Outcome and next step"]
```

## 4. States

| Screen or component | User | Data | Request | Action | What the user sees |
| ------------------- | ---- | ---- | ------- | ------ | ------------------ |
|                     |      |      |         |        |                    |

## 5. Options

| Option | Idea | Strengths | Costs | Fit to frame |
| ------ | ---- | --------- | ----- | ------------ |
| A      |      |           |       |              |
| B      |      |           |       |              |

**Chosen:** <option>, because <reason>. **Trade-off:** <what we give up>.

<ASCII wireframe of the chosen option at 390px and, if different, 1440px>

## 6. Specification

- **Components:** <reused / extended / new (with justification)>
- **Responsive:** <390px → 1440px behavior>
- **Accessibility:** <focus order, labels, contrast checks, motion>
- **Copy:**

| Element | Text |
| ------- | ---- |
|         |      |

- **Analytics:** <ANALYTICS_EVENTS used or proposed, funnel, where to read them>

## 7. Open questions

- [ ] <question> (owner: <who>)
