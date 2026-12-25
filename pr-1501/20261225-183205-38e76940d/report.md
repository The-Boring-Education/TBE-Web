## 🤖 Local QA: refactor(components): remove orphaned PrepYatra onboarding step components

**Verdict: ✅ Ready.** The six deleted components and the `@/onboarding` alias had no users. PrepYatra's dashboard and its Edit Onboarding modal still load and save.

|           |                                                         |
| --------- | ------------------------------------------------------- |
| **Build** | `refactor/remove-orphan-prepyatra-onboarding-steps` at 38e7694 |
| **Stack** | Local Mongo, API, Platform, PrepYatra (:3001)           |
| **Data**  | One QA user already onboarded to PrepYatra (goal 3Months, Startup, DSA) |
| **Users** | `qa-py1501@tbe.local`                                   |

### Recordings

| Edit profile on PrepYatra dashboard |
| ----------------------------------- |
| [![edit](videos/01-edit-profile.gif)](videos/01-edit-profile.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Nothing references the removed files: `git grep` for the six names and `@/onboarding` finds only the API URL `/prepyatra/onboarding` in `EditOnboardingModal` | ✅ |
| 2 | Lint and type checks for `@tbe/components` and `@tbe/prep-yatra`: 14/14 pass; prep-yatra dev server compiles `/dashboard` with no module errors | ✅ |
| 3 | PrepYatra `/dashboard` loads with the profile card (Fresher, 3 Months) | ✅ ![](screenshots/01a-dashboard.png) |
| 4 | Edit Details opens Edit Onboarding Details, prefilled with the QA user's name and username | ✅ ![](screenshots/01b-edit-modal.png) |
| 5 | Save shows "Profile details updated successfully!"; the user doc now has `targetCompanies: ["Startup","FAANG"]` | ✅ ![](screenshots/01d-saved.png) |
| 6 | Dashboard at 390px: loads, no sideways scroll (sidebar is hidden at this width) | ✅ ![](screenshots/02-edit-modal-mobile.png) |

### Findings

None in this PR.

### Follow-ups (not in scope)

- `EditOnboardingModal` (unchanged here, from 3a499d087) uses goal values `GET_JOB` / `SWITCH_CAREER` / `LEARN_NEW_SKILL`, while the API schema expects `3Months` / `6Months` / `1Year`. Picking "6 Months" saved `prepYatra.goal: "SWITCH_CAREER"`, and the sidebar then shows "SWITCH CAREER" instead of "6 Months". The modal also opens on "3 Months" whatever the saved goal is.
- CI on this PR is red because GitHub didn't start the jobs: "your account is locked due to a billing issue". Not the code.

<details><summary>All screenshots</summary>

![](screenshots/01a-dashboard.png)
![](screenshots/01b-edit-modal.png)
![](screenshots/01c-edited.png)
![](screenshots/01d-saved.png)
![](screenshots/02-edit-modal-mobile.png)

</details>
