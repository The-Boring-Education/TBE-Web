## 🤖 Local QA: feat(referrals): S5 admin SiteSetting toggle and read-only referral overview

**Verdict: ✅ Ready.** The admin `/referrals` overview shows the right totals, flags and rows. Search and the status filter work, the page is admin-only, and the Referral System toggle in Site Settings flips the overview banner.

|           |                                                                                                      |
| --------- | ---------------------------------------------------------------------------------------------------- |
| **Build** | `feat/referral-system/s5-admin-overview` at fad0987                                                                  |
| **Stack** | Local Mongo, API (:3004), Admin (:3008)                                                               |
| **Data**  | 1 referrer (`TBE-QS5R`), 6 referees on `@tbe.local`: 5 JOINED within 40 min, 1 SUCCESSFUL with 50 points |
| **Users** | `qa-s5-admin@tbe.local` (admin), `qa-s5-learner@tbe.local` (non-admin), referrer and 6 friends          |

### Recordings

| Overview, search, filter, Site Settings toggle | Banner after turning it on |
| --- | --- |
| [![overview](videos/01-admin-referrals-overview.gif)](videos/01-admin-referrals-overview.mp4) | [![banner](videos/02-referrals-banner-on.gif)](videos/02-referrals-banner-on.mp4) |

### Results

| # | Check | Result |
| --- | --- | --- |
| 1 | Overview: 7 joined, 1 successful, 14.3%, 50 points; 2 flags (Rapid Join Burst, Same-Domain Burst) for `TBE-QS5R`; rows newest first. Matches Mongo | ✅ [01a](screenshots/01a-referrals-overview.png) [01b](screenshots/01b-referrals-table.png) |
| 2 | Search `friend3` → 1 row; `friend` + Successful → only friend 6 with 50 points. API: `search=.*` → 0 (escaped), `limit=51` / `page=0` / `status=FOO` → 400, page 2 of 4 at `limit=2` | ✅ [02a](screenshots/02a-search-friend3.png) [02b](screenshots/02b-filter-successful.png) |
| 3 | Site Settings: Referral System Off → confirm dialog → On, "Changed by qa-s5-admin@tbe.local"; overview banner flips to On. Doc `referralSystem: true` saved, then turned back off | ✅ [03a](screenshots/03a-site-settings-off.png) [03b](screenshots/03b-site-settings-confirm.png) [03c](screenshots/03c-site-settings-on.png) [03d](screenshots/03d-referrals-banner-on.png) |
| 4 | Access: logged out 401, learner 403 "Admin access required", POST 405; learner opening admin `/referrals` sees "Access denied". GET wrote nothing (7 referrals, 5 JOINED, unchanged) | ✅ [05a](screenshots/05a-learner-admin-referrals.png) |
| 5 | PR tests locally: `adminReferrals.integration`, `unit/referral` → 40 passed. CI checks on the PR never started (account locked for billing), not a code failure | ✅ |

### Findings

None in this PR.

### Follow-ups (not in scope)

- The admin shell keeps its full sidebar at 390px, so every admin page (this one too) is squeezed on a phone. That's the existing layout, not this PR. [04a](screenshots/04a-referrals-mobile.png)
- A referral whose referrer and referee users are gone shows `—` for both. It renders fine; worth knowing if real data has deleted users.

<details><summary>All screenshots</summary>

![](screenshots/01a-referrals-overview.png)
![](screenshots/01b-referrals-table.png)
![](screenshots/02a-search-friend3.png)
![](screenshots/02b-filter-successful.png)
![](screenshots/03a-site-settings-off.png)
![](screenshots/03b-site-settings-confirm.png)
![](screenshots/03c-site-settings-on.png)
![](screenshots/03d-referrals-banner-on.png)
![](screenshots/04a-referrals-mobile.png)
![](screenshots/05a-learner-admin-referrals.png)

</details>
