## 🤖 Local QA: fix(dsayatra): only mark real DSA questions done, so made-up ids earn no points

**Verdict: ✅ Ready.** Made-up question ids now get a 404 and earn nothing. Ticking and unticking real questions on DSA Yatra's Sheets page works as before, points included.

|           |                                                                     |
| --------- | ------------------------------------------------------------------- |
| **Build** | `fix/dsayatra-progress-real-question` at e1d1a62                    |
| **Stack** | Local Mongo, API (:3004), DSA Yatra (:3005)                         |
| **Data**  | Real DSA questions from the local copy, no seeded content           |
| **Users** | `qa-dsa@tbe.local` (learner, DSA Yatra onboarded), `qa-other@tbe.local` |

### Recordings

| Tick a question, reload | Untick, reload |
| --- | --- |
| [![tick](videos/01-tick-question.gif)](videos/01-tick-question.mp4) | [![untick](videos/02-untick-question.gif)](videos/02-untick-question.mp4) |

The first recording ends with a second question (Move Zeroes) ticked by a slip in my test script, not by the app. The second recording unticks both.

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | `PATCH /user/dsayatra/progress` with `fake-1`, and with a valid ObjectId that isn't a question: 404 "DSA question not found". No progress, credit or point event saved | ✅ |
| 2 | Real question via the API: 200, +10 points, one credit; sending it again adds nothing; un-marking takes the 10 back | ✅ |
| 3 | Un-marking a made-up id still returns 200; another user's `userId` gets 403; logged out gets 401 | ✅ |
| 4 | Sheets page: ticking "Remove Duplicates from Sorted Array" shows the +10 points toast and stays ticked after a reload | ✅ |
| 5 | Sheets page: unticking brings progress back to 0 / 399 and points to 0 after a reload; the user's progress is empty in Mongo | ✅ |

Point events in Mongo for the QA user hold only real question ids: +10 and −10 for each of the three ticked. There's none for `fake-1` or the made-up ObjectId.

### Findings

None.

### Follow-ups (not in scope)

- The PUT merge (local progress synced up at login) still stores any id. It awards no points, so it stays out of this PR, as planned.

<details><summary>All screenshots</summary>

![](screenshots/00-api-progress-patch.png)
![](screenshots/01a-sheets-before-tick.png)
![](screenshots/01b-ticked-toast.png)
![](screenshots/01c-after-reload.png)
![](screenshots/02-unticked-after-reload.png)

</details>
