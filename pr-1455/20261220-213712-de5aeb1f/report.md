## 🤖 Local QA: feat(referrals): S1 referral code and identity

**Verdict: ✅ Ready.** Re-QA at de5aeb1. That commit only merges development, which adds two Release Engineer docs files; the PR's own diff is unchanged. It's still off by default, each learner gets one `TBE-XXXX` code that never changes, and validate never returns an email.

**About the red CI:** none of the jobs ran. GitHub Actions says "The job was not started because your account is locked due to a billing issue". In its place I ran these locally: `turbo lint check-types` for api, constants, utils, types and testing (15/15 pass) and the 41 referral tests (all pass).

|           |                                                                                    |
| --------- | ---------------------------------------------------------------------------------- |
| **Build** | `feat/referral-system/s1-referral-code` at de5aeb1                                  |
| **Stack** | Local Mongo (copy of real data), API, Platform, Admin                               |
| **Data**  | A seeded `referralSystem` Site Setting (on), cleaned up after the run               |
| **Users** | `qa-referrer` (onboarded), `qa-newbie` (not onboarded), `qa-old` (onboarded), `qa-admin` |

### Recordings

| Referrer: code and own code | Newbie: valid and malformed codes | Admin: Site Settings |
| --- | --- | --- |
| [![a](videos/01-referrer-api.gif)](videos/01-referrer-api.mp4) | [![b](videos/02-newbie-validate.gif)](videos/02-newbie-validate.mp4) | [![c](videos/03-admin-site-settings.gif)](videos/03-admin-site-settings.mp4) |

### Results

| # | Check | Result |
| --- | --- | --- |
| 1 | Off by default: signed out gets 401; `/me` gives `enabled:false, referralCode:null`; validate gives `DISABLED`; no code stored | ✅ |
| 2 | Setting on: `/me` gives `TBE-7P4J` and `shareUrl` `http://localhost:3000/?ref=TBE-7P4J`, the same on reload ([01](screenshots/01-me-code.png), [02](screenshots/02-me-same-code.png)). Four concurrent first calls for `qa-old` all got `TBE-STQ5`, and only one code was stored | ✅ |
| 3 | Validate: own code gives `SELF_REFERRAL` ([03](screenshots/03-validate-own-code.png)); newbie with `tbe-7p4j` gives `valid:true, referrerFirstName:"Asha"`, no email ([04](screenshots/04-validate-newbie-valid.png)); `TBE-0OOO` and empty give `INVALID_FORMAT` ([05](screenshots/05-validate-malformed.png)); `ALREADY_ONBOARDED`, `NOT_FOUND`, spoofed `?userId=` ignored, POST 405; the newbie gets no code from validating | ✅ |
| 4 | `referralCode_1` index is unique and sparse; local lint, check-types and the 41 referral tests pass | ✅ |
| 5 | Admin → Site Settings shows the **Referral System** card, On, with who changed it ([06](screenshots/06-admin-referral-toggle.png)) | ✅ |

### Findings

None in this PR.

### Follow-ups (not in scope)

- GitHub Actions is locked by a billing issue, so CI shows red on every PR until someone fixes the billing on the org account.
- Admin still isn't laid out for phones (reported in an earlier run).

<details><summary>All screenshots</summary>

![](screenshots/01-me-code.png)
![](screenshots/02-me-same-code.png)
![](screenshots/03-validate-own-code.png)
![](screenshots/04-validate-newbie-valid.png)
![](screenshots/05-validate-malformed.png)
![](screenshots/06-admin-referral-toggle.png)

</details>
