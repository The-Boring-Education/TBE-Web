## 🤖 Local QA: feat(referrals): S1 referral code and identity

**Verdict: ✅ Ready.** The setting is off by default. With it on, each learner gets one `TBE-XXXX` code that stays the same. Validate gives the right reason in every case and never returns an email.

|           |                                                                                       |
| --------- | ------------------------------------------------------------------------------------- |
| **Build** | `feat/referral-system/s1-referral-code` at 174ce87                                    |
| **Stack** | Local Mongo (copy of real data, 4,637 users), API, Platform, Admin                    |
| **Data**  | A seeded `referralSystem` Site Setting (on), cleaned up after the run                 |
| **Users** | `qa-referrer` (onboarded), `qa-newbie` (not onboarded), `qa-old` (onboarded), `qa-admin` |

### Recordings

| Referrer: code and own code | Newbie: valid and malformed codes | Admin: Site Settings |
| --- | --- | --- |
| [![a](videos/01-referrer-api.gif)](videos/01-referrer-api.mp4) | [![b](videos/02-newbie-validate.gif)](videos/02-newbie-validate.mp4) | [![c](videos/03-admin-site-settings.gif)](videos/03-admin-site-settings.mp4) |

### Results

| # | Check | Result |
| --- | --- | --- |
| 1 | Off by default: logged out gets 401 on both routes; `/me` gives `enabled:false, referralCode:null`; validate gives `DISABLED`; no code stored | ✅ |
| 2 | Setting on: `/me` gives `TBE-6FGA` and `shareUrl` `http://localhost:3000/?ref=TBE-6FGA`; the same code on repeat calls and on two concurrent calls; one code stored on the user ([01](screenshots/01-me-code.png), [02](screenshots/02-me-same-code.png)) | ✅ |
| 3 | Validate: own code gives `SELF_REFERRAL` ([03](screenshots/03-validate-own-code.png)). Newbie with `tbe-6fga` gives `valid:true, referrerFirstName:"Asha"` and no email ([04](screenshots/04-validate-newbie-valid.png)). Also: onboarded gives `ALREADY_ONBOARDED`; `TBE-0OOO` and an empty code give `INVALID_FORMAT` ([05](screenshots/05-validate-malformed.png)); `TBE-ZZZZ` gives `NOT_FOUND`; a spoofed `?userId=` is ignored; POST gives 405 | ✅ |
| 4 | `referralCode_1` index (unique, sparse) built on the 4,637 copied users with no conflict | ✅ |
| 5 | Admin → Site Settings shows a **Referral System** card with the spec's description and its last change ([06](screenshots/06-admin-referral-toggle.png)) | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- Admin isn't laid out for phones: at 390px the fixed sidebar takes most of the screen on every admin page ([07](screenshots/07-admin-referral-toggle-mobile.png)). This was already the case before this PR.

<details><summary>All screenshots</summary>

![](screenshots/01-me-code.png)
![](screenshots/02-me-same-code.png)
![](screenshots/03-validate-own-code.png)
![](screenshots/04-validate-newbie-valid.png)
![](screenshots/05-validate-malformed.png)
![](screenshots/06-admin-referral-toggle.png)
![](screenshots/07-admin-referral-toggle-mobile.png)

</details>
