## 🤖 Local QA: feat(referrals): S1 referral code and identity

**Verdict: ✅ Ready.** Re-QA after merging development (17facda). The PR's own diff hasn't changed, and it still behaves the same: off by default, one `TBE-XXXX` code per learner that never changes, and validate gives the right reason without ever returning an email.

|           |                                                                                    |
| --------- | ---------------------------------------------------------------------------------- |
| **Build** | `feat/referral-system/s1-referral-code` at 17facda (development merged in)          |
| **Stack** | Local Mongo (copy of real data, 4,634 users), API, Platform, Admin                  |
| **Data**  | A seeded `referralSystem` Site Setting (on), cleaned up after the run               |
| **Users** | `qa-referrer` (onboarded), `qa-newbie` (not onboarded), `qa-old` (onboarded), `qa-admin` |

### Recordings

| Referrer: code and own code | Newbie: valid and malformed codes | Admin: Site Settings |
| --- | --- | --- |
| [![a](videos/01-referrer-api.gif)](videos/01-referrer-api.mp4) | [![b](videos/02-newbie-validate.gif)](videos/02-newbie-validate.mp4) | [![c](videos/03-admin-site-settings.gif)](videos/03-admin-site-settings.mp4) |

### Results

| # | Check | Result |
| --- | --- | --- |
| 1 | Off by default: signed out gets 401 on both routes; `/me` gives `enabled:false, referralCode:null`; validate gives `DISABLED`; no code stored | ✅ |
| 2 | Setting on: `/me` gives `TBE-4JFC` and `shareUrl` `http://localhost:3000/?ref=TBE-4JFC`, the same on reload ([01](screenshots/01-me-code.png), [02](screenshots/02-me-same-code.png)). Four concurrent first calls for `qa-old` all got `TBE-ACUU`, one code stored | ✅ |
| 3 | Validate: own code gives `SELF_REFERRAL` ([03](screenshots/03-validate-own-code.png)); newbie with `tbe-4jfc` gives `valid:true, referrerFirstName:"Asha"`, no email ([04](screenshots/04-validate-newbie-valid.png)); `TBE-0OOO` and empty give `INVALID_FORMAT` ([05](screenshots/05-validate-malformed.png)); `ALREADY_ONBOARDED`, `NOT_FOUND`, spoofed `?userId=` ignored, POST 405; validating never gives the newbie a code | ✅ |
| 4 | `referralCode_1` index (unique, sparse) built on the copied users with no conflict; the PR's 41 referral tests pass on the merged code | ✅ |
| 5 | Admin → Site Settings shows the **Referral System** card next to the settings development added ([06](screenshots/06-admin-referral-toggle.png)) | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- Admin still isn't laid out for phones (seen in the last QA run, unchanged here).

<details><summary>All screenshots</summary>

![](screenshots/01-me-code.png)
![](screenshots/02-me-same-code.png)
![](screenshots/03-validate-own-code.png)
![](screenshots/04-validate-newbie-valid.png)
![](screenshots/05-validate-malformed.png)
![](screenshots/06-admin-referral-toggle.png)

</details>
