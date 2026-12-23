## 🤖 Local QA: feat(referrals): S4 platform /referrals hub and /learn entry points

**Verdict: ✅ Ready.** The hub shows the code, link, counts and masked friends, and every entry point follows the `referralSystem` setting.

|           |                                                                                           |
| --------- | ----------------------------------------------------------------------------------------- |
| **Build** | `feat/referral-system/s4-...` at 15cd426                                                  |
| **Stack** | Local Mongo, API, Platform                                                                |
| **Data**  | seeded `referralSystem` site setting (on), two referrals: one Joined, one Successful (20) |
| **Users** | qa-referrer@tbe.local (referrer), qa-friend-one / qa-friend-two@tbe.local (referees)      |

### Recordings

| /learn → Invite Friends → /referrals | Hub with referrals, desktop and 390px |
| --- | --- |
| [![a](videos/01-learn-to-referrals.gif)](videos/01-learn-to-referrals.mp4) | [![b](videos/02-referrals-active.gif)](videos/02-referrals-active.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Setting off: no Invite Friends on /learn, /referrals shows "Referral program is currently unavailable", API returns `enabled:false` with no code | ✅ [learn](screenshots/01a-learn-flag-off.png), [hub](screenshots/01b-referrals-flag-off.png) |
| 2 | Setting on: Invite Friends in the /learn sidebar and the "More features to explore" card, both link to /referrals | ✅ [sidebar](screenshots/02a-learn-sidebar-invite.png), [card](screenshots/02b-learn-invite-card.png) |
| 3 | Hub: code TBE-X444 assigned on first visit (one user holds it), Copy Code shows "Copied!", WhatsApp / LinkedIn / X links carry the encoded invite link | ✅ [empty](screenshots/02c-referrals-empty.png), [copied](screenshots/02d-referrals-copied.png) |
| 4 | Hub with referrals: 2 joined, 1 successful, 20 points; names masked to "Qafriend A." / "Qafriend B.", no emails in the API response; mobile 390px has no horizontal scroll | ✅ [desktop](screenshots/03a-referrals-active-desktop.png), [mobile](screenshots/03b-referrals-mobile-top.png), [mobile list](screenshots/03c-referrals-mobile-activity.png) |
| 5 | Avatar menu "Referrals" and profile "Refer & Earn Points" card link to /referrals | ✅ [menu](screenshots/04a-avatar-menu-referrals.png), [profile](screenshots/04b-profile-refer-card.png) |
| 6 | Access: logged-out /referrals → `/login?returnTo=%2Freferrals`; API 401 without a token; another user's `?userId=` is ignored (returns their own data) | ✅ [redirect](screenshots/05-logged-out-redirect.png) |

### Findings

None.

### Follow-ups (not in scope)

- The shareable link is truncated on the hub (`http://localhost:3000/?ref=TB…`, `http://localh…` at 390px). Copy Link still copies the full link, but people can't read it on mobile.
