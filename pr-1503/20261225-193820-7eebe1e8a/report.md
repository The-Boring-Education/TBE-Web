## 🤖 Local QA: fix(api): only apply a referral code when the learner is signed in

**Verdict: ✅ Ready.** A referral code without the learner's own token gets a 401 and changes nothing; a signed-in learner coming in through `?ref=` still joins as a referral.

|           |                                                                                           |
| --------- | ----------------------------------------------------------------------------------------- |
| **Build** | `fix/referral-requires-signin` at 7eebe1e                                                  |
| **Stack** | Local Mongo, API (:3004), Platform (:3000, onboarding URL pointed at :5173), Onboarding (:5173) |
| **Data**  | `sitesettings` referralSystem = true (qaSeed)                                              |
| **Users** | qa-ref-referrer (code TBE-QAR7), qa-ref-tokenless, qa-ref-spoofed, qa-ref-noref, qa-ref-browser (all `@tbe.local`) |

### Recordings

| Signed-in learner joins through `?ref=TBE-QAR7` |
| ----------------------------------------------- |
| [![ref onboarding](videos/01-ref-onboarding.gif)](videos/01-ref-onboarding.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | `POST /user/onboarding` with a referral code and no token | ✅ 401 `AUTH_REQUIRED`, learner stays not onboarded, no referral ([response](api/01-tokenless-with-code.json)) |
| 2 | Same call with the referrer's token for another learner's id | ✅ 403 from the owner check, no referral ([response](api/02-other-token-with-code.json), [own token, other id in body](api/02b-own-token-other-body.json)) |
| 3 | No token and no code | ✅ 200, learner onboarded as before ([response](api/03-tokenless-no-code.json)) |
| 4 | Signed-in learner opens platform `/?ref=TBE-QAR7`, onboarding prefills and validates the code, finish | ✅ 200, lands on `/learn`; Referral `{status: JOINED, referralCode: TBE-QAR7}` saved |
| 5 | Referrer's `/referrals` | ✅ Friends Joined 1, activity shows the friend as Joined (desktop and 390px) |

### Findings (fixed in — / open)

None.

### Follow-ups (not in scope)

- With another learner's token the real middleware (`ownerRequired`) answers 403 before the new check; the handler's 401 there is defence in depth, which is why the integration test (middleware mocked) sees 401.
- PrepYatra's handoff (`useProductOnboardingGate`) still sends no token, so a `?ref=` arriving that way would now get the 401. Next: send the token there, then drop `allowUnauthenticated` from the onboarding routes.
- `qa-db cleanup` may not remove the Referral doc (its owner fields are `referrerId`/`refereeId`).

<details><summary>All screenshots</summary>

![onboarding with ref](screenshots/01a-onboarding-with-ref.png)
![after submit](screenshots/01b-after-submit.png)
![referrer referrals](screenshots/02-referrer-referrals.png)
![referrer referrals mobile](screenshots/02m-referrer-referrals-mobile.png)

</details>
