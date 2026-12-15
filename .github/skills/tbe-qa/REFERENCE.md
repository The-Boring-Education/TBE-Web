# TBE QA reference

## Local stack

| App                                                         | Port                             | Filter            |
| ----------------------------------------------------------- | -------------------------------- | ----------------- |
| api                                                         | 3004                             | `@tbe/api`        |
| platform                                                    | 3000                             | `@tbe/platform`   |
| prep-yatra / techyatra / dsayatra / resume-yatra / oncampus | 3001 / 3003 / 3005 / 3006 / 3007 | `@tbe/<app>`      |
| admin                                                       | 3008                             | `@tbe/admin`      |
| onboarding                                                  | 5173                             | `@tbe/onboarding` |

- Mongo runs from Homebrew with `mongod --config /opt/homebrew/etc/mongod.conf`; override the path with `MONGOD_CONF`. The database is `tbe` on `localhost:27017`.
- In dev, Next.js loads `.env.local` over `.env.development`. The API's `.env.local` points at local Mongo and Cashfree sandbox.
- Platform's `.env.local` points `CASHFREE_BASE_URL` at **production**. That's safe only because orders are created by the API, and the browser SDK takes its mode from the payment link.
- Logs are in `$QA_DIR/.stack/<app>.log`. When a page 500s, read the log before guessing.

## Auth without Google

- Google blocks automated logins, so `qa-db.cjs login` signs HS256 tokens the same way `apps/api/src/lib/auth/jwt.ts` does. The secret is `AUTH_JWT_SECRET`, falling back to `NEXTAUTH_SECRET`.
- It sets `tbe_access_token` and `tbe_refresh_token` cookies for `http://localhost`. Cookies ignore the port, so every app on localhost sees the login.
- **Admins** are users whose email is in `adminusers`. They bypass paywalls and access rules, so test paywalls with a non-admin.
- The access token lasts 24h. Re-run `login` for long sessions.

## agent-browser recipes

Load the full guide first: `agent-browser skills get core`.

```bash
S="--session qa-learner"
agent-browser $S set viewport 1440 900          # mobile: 390 844
agent-browser $S open about:blank
node .github/skills/tbe-qa/scripts/qa-db.cjs login qa-learner qa-learner@tbe.local
agent-browser $S record start $QA_DIR/videos/01-journey.webm http://localhost:3000/shiksha/x
agent-browser $S wait --load networkidle; agent-browser $S wait 1500
agent-browser $S snapshot -i -c                  # refs @eN; re-snapshot after every page change
agent-browser $S find role button click --name "Enroll free to preview →"
agent-browser $S screenshot $QA_DIR/screenshots/01a-state.png
agent-browser $S eval '[...document.querySelectorAll("a")].filter(a=>/Buy/.test(a.innerText)).map(a=>a.href)'
agent-browser $S record stop
```

- `record start` opens a fresh tab and keeps the cookies. The old tab stays behind on its last URL, which is not an app bug.
- If a click fails with "covered by <nav>", the sticky header is in the way. Run `snapshot -i`, then `scrollintoview @eN` and `click @eN`, or use `find text "…" click`.
- To check whether a floating widget really blocks a button, scroll the button into view and compare `elementFromPoint` at its centre.
- Use a separate `--session` for each user to test multi-user flows in parallel.

## Payments (Cashfree sandbox)

1. On checkout, click **Pay**. Cashfree's sandbox page opens.
2. Choose Net Banking and any bank, then **Proceed to Pay**.
3. In the simulator, enter OTP `111000`, pick a status (SUCCESS / FAILED / PENDING / USER_DROPPED) and submit.
4. The webhook can't reach localhost, so settlement depends on `/payment/status` polling the order. That path is worth testing.
5. Check the database with `find payments '{"orderId":"…"}'`: `status`, `fulfillmentStatus` (after #1412), and the enrollment or subscription it should create.

## Seeding recipes

```bash
Q=".github/skills/tbe-qa/scripts/qa-db.cjs"
node $Q user qa-learner@tbe.local                       # prints _id
node $Q clone interviewsheets <realId> '{"slug":"qa-premium-sheet","isPremium":true,"price":1}'
node $Q insert coupons '{"code":"QAFREE","discountPercentage":100,"isActive":true,"maxUsage":1,"currentUsage":0,"applicableProducts":[],"expiryDate":{"$date":"2099-01-01T00:00:00Z"}}'
node $Q insert usercourses '{"userId":{"$oid":"<qaUserId>"},"courseId":{"$oid":"<courseId>"},"chapters":[]}'   # legacy-shaped row
node $Q update courses '{"slug":"qa-course"}' '{"$set":{"price":499}}'
node $Q find payments '{"user":{"$oid":"<qaUserId>"}}'
```

- Sub-documents copied by `clone` keep their `_id`s. When IDs must be unique (course chapters), build the doc from `find --raw` with fresh `ObjectId`s and `insert` it.
- `find` trims long strings unless you pass `--raw`. Never seed from trimmed output.

## Checks worth doing on every PR

- **Access:** logged out, wrong user, spoofed `?userId=` and body `userId`, refresh token used as an access token, admin-only writes without admin.
- **Leaks:** every route returning the guarded data (lists, by-id, by-slug, search, SSR page props, emails).
- **States:** before and after enrolling, purchasing and completing; legacy data with missing new fields.
- **UI:** copy that contradicts the feature (for example "Free" on a paid item), empty and locked states, mobile 390px with no horizontal scroll, disabled buttons that should be disabled.
- **Data:** each write happens once (no double enrollment), and denied writes change nothing.

## Fix-loop commands

```bash
cd apps/testing && npx vitest run --config vitest.config.ts <files>     # unit + integration
cd apps/<app> && npx tsc --noEmit -p .                                   # compare the error count with the base branch (platform has ~117)
npx eslint <changed files>
```

- Test conventions: `apps/testing/src/unit/...` and `src/integration/...`. Reuse the helpers in `src/integration/leaderboard/mongo.ts`.
- Page tests often `vi.mock("@tbe/components")` with explicit factories. If a page starts using a new export, those mocks need it too.
- Pre-commit runs lint-staged and `check-types`.

## Report template (`$QA_DIR/report.md`)

```md
## 🤖 Local QA: <PR title>

**Verdict: ✅ Ready / ⚠️ Ready after fixes / ❌ Blocked.** One line on why.

|           |                                              |
| --------- | -------------------------------------------- |
| **Build** | `<branch>` at <sha>                          |
| **Stack** | Local Mongo, API, Platform, Cashfree sandbox |
| **Data**  | …                                            |
| **Users** | …                                            |

### Recordings

| Journey A                                | Journey B |
| ---------------------------------------- | --------- |
| [![a](videos/01-a.gif)](videos/01-a.mp4) | …         |

### Results

| # | Check | Result |

### Findings (fixed in <sha> / open)

| # | Severity | What QA saw | Fix | Regression test |
| Before | After |

### Follow-ups (not in scope)

<details><summary>All screenshots</summary> ![](screenshots/…) </details>
```

Link evidence with **relative** paths (`screenshots/x.png`, `videos/x.gif`, `videos/x.mp4`). `publish-evidence.sh` rewrites them to the `qa-evidence` branch.

## Evidence branch

- `qa-evidence` is an orphan branch with one `pr-<n>/<run>/` folder per run. It never merges anywhere.
- It contains `vercel.json` files with `git.deploymentEnabled: false` so Vercel skips the branch. GitHub workflows don't trigger on it.
- Images and GIFs render inline in PR comments. MP4s open in the browser.
- Prune old runs with `git rm -r pr-<n>` on the branch when it grows.

## Gotchas learned the hard way

- **Never `git stash`.** A failed `stash push` followed by `stash pop` applies someone else's stash. This repo has `rerere` enabled, so a conflict "resolution" from undoing that gets recorded and replayed later. If it happens:
  1. `git restore --source=HEAD --staged --worktree <files>`.
  2. Delete the new `$(git rev-parse --git-common-dir)/rr-cache/<id>` entry.
  3. Confirm `git stash list` is unchanged.
- Background servers from scripts: use `nohup cmd </dev/null >log 2>&1 &`. With `cd x && cmd &`, the subshell keeps the caller's pipe open and the script never returns.
- Chain verification steps with `&&` and `set -e`. A `;` after a failed step runs the next one anyway.
- Next.js compiles a page on its first request. Run `stack.sh warm` on pages before recording so videos don't show 5–10s of spinner.
- Unit tests that import an app page (for example Platform's learn page) pull that page into `@tbe/testing`'s `next build` type-check.
  - Every `@/...` alias the page uses needs a mapping in `apps/testing/tsconfig.json`, not just in `vitest.config.ts`.
  - The page's own type errors now fail the testing build.
  - Check with `pnpm --filter @tbe/testing build`, which is what the "Build testing" CI step runs.
