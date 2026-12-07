# PRD: Hall of Fame

## Problem Statement

Learners' real wins are invisible on TBE. A learner who lands a job or wins a hackathon has nowhere to share it, and learners who are still preparing never see that people like them made it. TBE is also built in the open, but the people who build it aren't credited anywhere current.

## Solution

A public **Hall of Fame** page at `/hall-of-fame` with one simple flow:

1. A logged-in learner shares a **Success Story**: a title, their story and an optional link.
2. It waits for **Story Review**. An admin approves or rejects it in the Admin app.
3. Approved stories appear on the Hall of Fame, newest first, with the learner's account name and photo.

The same page has **Open Source Edu**: every **Code Contributor** to TBE's public GitHub repositories, and how to become one.

## User Stories

1. As a visitor, I want to read approved Success Stories, so that I get inspired.
2. As a learner, I want to share my story with a title, the story and an optional link, so that others see what I achieved.
3. As a learner, I want my name and photo to come from my TBE account, so that I don't have to type them.
4. As a logged-out visitor, I want "Share your story" to ask me to log in and bring me back, so that I can share.
5. As an admin, I want to see pending stories with the learner's name and email, so that I can check them.
6. As an admin, I want to approve or reject a story, so that only genuine stories go public.
7. As an admin, I want to take an approved story down, so that I can remove something that shouldn't be public.
8. As a visitor, I want to see everyone who has had code merged into TBE's public repositories, so that the people building TBE get credit.
9. As a developer, I want to see how to start contributing, so that I can join them.

## Implementation Decisions

- **Success Story data**: `userId`, `name`, `email`, `photoUrl`, `title`, `story`, `link`, `status` (`pending` | `approved` | `rejected`), `reviewedBy`, `reviewedAt`, timestamps. Name, email and photo are copied from the account when the story is submitted.
- **Rules**: title 10–100 characters, story 50–2000, link optional and only `http(s)` (at most 500 characters). A learner can have at most 3 stories pending at once.
- **API**:
  - `GET /hall-of-fame/stories`: the newest 60 approved stories, public fields only (never the email or account id).
  - `POST /hall-of-fame/stories`: logged-in learners only; saves a pending story.
  - `GET /admin/hall-of-fame/stories?status=` and `PATCH /admin/hall-of-fame/stories/{id}` with `{ "status": "approved" | "rejected" }`: admins only. The reviewing admin's email and the time are recorded.
  - `GET /hall-of-fame/code-contributors`: the Open Source Edu list.
- **Platform**: `/hall-of-fame` is statically generated and re-rendered every 60 seconds, so an approved story appears within a minute. No on-demand revalidation and no shared secret are needed. If the API fails during a refresh in production, Next.js keeps serving the last good page. `/hall-of-fame/share` is the form (not indexed). The navbar and footer link to the Hall of Fame.
- **Admin**: a Success Stories page with Pending, Approved and Rejected tabs, and Approve, Reject and Take down buttons.
- **Code Contributors**: read from every public, non-fork repository in the GitHub organisation, merged by account, with bots and AI-agent accounts removed, and sorted by contributions. Cached for a day per API instance and on the CDN. A failed refresh keeps the last good list. An optional `GITHUB_API_TOKEN` (no scopes) raises GitHub's limit of 60 requests an hour.

## Testing Decisions

Tests check behaviour through public interfaces, not implementation details.

- An integration test on in-memory MongoDB drives the real API routes:
  - a story stays hidden until it's approved, and the public list exposes no email or account id;
  - rejecting a story hides it;
  - only logged-in learners can submit, and invalid input is refused;
  - a learner can't have more than 3 stories pending.
- Code Contributors unit and route tests, with GitHub mocked (carried from the first draft).
- A Playwright smoke test against Platform without the API, as in CI:
  - the page shows stories and contributors (props stubbed);
  - a logged-out visitor who wants to share is sent to login and back.

## Out of Scope

Everything beyond the simple flow:

- emails and points;
- editing a story after submitting, a "my stories" page, and removal requests;
- Spotlight, reactions, per-story pages, share cards and sitemaps;
- story types, filters and pagination;
- home page and dashboard entry points.

The first draft of this PR built these, and they were dropped to keep the flow simple.

## Slices

1. Share a story, review it, and show it on the Hall of Fame (API, Platform, Admin). Done.
2. Open Source Edu (API and Platform). Done.
