## 🤖 Local QA: feat(interview-sheets): brand C#/.NET, AI and ML engineering sheet covers

**Verdict: ✅ Ready.** Sheets named C# & .NET, AI Engineering and ML Engineering get their own covers on both the explore page and the Learn dashboard, and every existing sheet's card looks the same as before.

|           |                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------- |
| **Build** | `feat/interview-sheet-cover-new-tracks` at 2182592                                                |
| **Stack** | Local Mongo, API, Platform                                                                        |
| **Data**  | 3 QA sheets cloned from the Java sheet, renamed C# & .Net / AI Engineering / ML Engineering, no cover image |
| **Users** | qa-learner@tbe.local                                                                              |

### Recordings

| Explore page | Learn dashboard |
| ------------ | --------------- |
| [![explore](videos/01-explore-covers.gif)](videos/01-explore-covers.mp4) | [![learn](videos/02-learn-sheets.gif)](videos/02-learn-sheets.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | `/interview-prep/explore`: Java, C++, Node, React, Python, SQL and JavaScript cards keep their covers | ✅ [screenshot](screenshots/01a-explore-existing-covers.png) |
| 2 | `/interview-prep/explore`: C# & .Net, AI Engineering and ML Engineering sheets show the C# logo on purple, the sparkle on violet and the PyTorch logo on orange | ✅ [screenshot](screenshots/01b-explore-new-covers.png) |
| 3 | `/learn/interview-prep` (signed in): existing cards unchanged | ✅ [screenshot](screenshots/02a-learn-existing-covers.png) |
| 4 | `/learn/interview-prep`: the three new sheets show their new covers | ✅ [screenshot](screenshots/02b-learn-new-covers.png) |
| 5 | Mobile 390px: C# card fits, no horizontal scroll (390 / 390) | ✅ [screenshot](screenshots/03-explore-mobile-csharp.png) |

### Findings

None.

### Follow-ups (not in scope)

- Sheets that have their own uploaded cover (Node.js on explore; React, Python, Database on the Learn dashboard) keep showing that image instead of the vector cover. That's existing behaviour; new sheets uploaded with a `coverImageURL` will do the same.
- Couldn't compare against production (local only): the "same as before" checks are against this branch's unchanged branding for those sheets.

<details><summary>All screenshots</summary>

![](screenshots/01a-explore-existing-covers.png)
![](screenshots/01b-explore-new-covers.png)
![](screenshots/02a-learn-existing-covers.png)
![](screenshots/02b-learn-new-covers.png)
![](screenshots/03-explore-mobile-csharp.png)

</details>
