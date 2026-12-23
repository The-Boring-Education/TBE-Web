# C2: Admin course editor

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 31, 32, 35

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md)

## What to build

Replace the Admin course modal with a **course editor page** that later slices add tabs to.

- **Route:** Courses list → `/courses/:courseId`, plus `/courses/new`. The list keeps its status filter and adds Price ("Free" or ₹) and Steps count columns.
- **Tabs:** Details & Price · Landing Page (empty placeholder until C11) · Steps · Coupons (placeholder until C6) · Learners & Submissions (placeholder until C9). Empty tabs show "Coming soon" and the slice that fills them.
- **Details & Price:**
  - Today's fields.
  - **Price (₹, whole rupees)**, with the helper text "Leave empty or 0 for a Free Course". This replaces the wrong "₹ INR / Paise" label.
  - **Crossed-out price (₹)**, validated per [§2](./00-contracts.md#2-course-fields).
  - No `isPremium` checkbox. A read-only badge shows "Paid Course" or "Free Course", from `isPaidCourse` (add it to `@tbe/utils` here if C1 hasn't yet).
- **Steps tab:**
  - A list of steps showing title, "Preview" and "Optional" badges, duration and a drag handle.
  - Dragging (or the arrow buttons) saves through the existing admin content-order endpoint ([§11](./00-contracts.md#11-api)), using Admin's existing `ReorderableList`. It's atomic, and the API refuses a list that isn't exactly the stored ids, or that's stale because someone else reordered first.
  - Add, edit and delete use today's chapter endpoints. The step form has the name, key, content (a textarea until C7), Free Preview, optional and duration.
- **Status:** a DRAFT → PUBLISHED → ARCHIVED control in the header, using the existing status route.
- A "Preview as learner" button is added by [C11](./11-landing-template.md), because previewing needs Course Access and the landing page.
- `sonner` toasts for every success and failure. `AlertDialog` for delete.

### Tests to write

1. Integration: the reorder endpoint persists the new order. It refuses missing, extra or duplicate ids with `400`, and refuses non-admins. Already covered for `course-chapters` by `integration/content-order.integration.test.ts` and `unit/api-routes/admin-content-order.test.ts`, since C2 reuses that endpoint.
2. Integration: course create and update store `price` and `compareAtPrice` in whole rupees, refuse a `compareAtPrice` below `price`, and derive `isPremium`.
3. Unit (Admin): the editor renders the tabs, shows "Free Course" or "Paid Course" from the price, and shows a validation error for a bad crossed-out price.
4. Unit (Admin): dragging a step calls the reorder API with the new order, and rolls back with an error toast on failure.

## Acceptance criteria

- [ ] Admins create and edit courses on the editor page. The modal is gone.
- [ ] Price is whole rupees, labelled clearly, with an optional crossed-out price. There's no `isPremium` control.
- [ ] Steps can be added, edited, deleted and reordered by dragging, and the order is saved atomically.
- [ ] Tests 1–4 pass.

## Blocked by

None. This can start immediately. C1's Free Preview toggle moves into this editor when both have merged.
