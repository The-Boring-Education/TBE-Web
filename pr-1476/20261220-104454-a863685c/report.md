## 🤖 Local QA: fix(api): issue webinar certificates only to registered, signed-in learners

**Verdict: ✅ Ready.** Strangers and signed-out callers can't mint a webinar certificate any more, and a registered learner still gets theirs with the name they type.

|           |                                                                 |
| --------- | --------------------------------------------------------------- |
| **Build** | `fix/daily-2026-12-20-webinar-certificate-owner` at a863685     |
| **Stack** | Local Mongo, API (:3004), Platform (:3000)                      |
| **Data**  | `QA Webinar Certificates` (`/webinar/qa-webinar-cert`), cloned from a past webinar, with only qa-learner registered |
| **Users** | qa-learner@tbe.local (registered), qa-stranger@tbe.local (not)  |

### Recordings

| Registered learner gets the certificate | Stranger is refused |
| --- | --- |
| [![learner](videos/01-learner-certificate.gif)](videos/01-learner-certificate.mp4) | [![stranger](videos/02-stranger-refused.gif)](videos/02-stranger-refused.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Signed out, `POST /api/v1/certificate` with a WEBINAR body naming qa-learner: 401 "Authentication required", nothing saved ([shot](screenshots/00-api-responses.png)) | ✅ |
| 2 | qa-stranger, not registered, with `userId` spoofed to qa-learner: 403 "Register for this webinar to get its certificate", nothing saved | ✅ |
| 3 | qa-learner on `/webinar/qa-webinar-cert` edits the name and clicks Generate Certificate: lands on `/certificate/<id>` with "QA Learner Edited" and the webinar's real name ([card](screenshots/01a-learner-card.png), [modal](screenshots/01b-learner-modal.png), [certificate](screenshots/01c-learner-certificate.png)). Mongo has one certificate: `userId` qa-learner, `programName` "QA Webinar Certificates" | ✅ |
| 4 | Generating again returns "Certificate already exists" with the same id; still one certificate in Mongo | ✅ |
| 5 | qa-stranger in the browser clicks Generate Certificate: stays on the page with "User is not registered for the webinar." ([shot](screenshots/02a-stranger-refused.png)); no certificate added | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- New webinar certificates store the date as `20 Dec 2026` (the server's en-GB format, same as Shiksha). Older webinar ones read `May 19, 2025`. The certificate shows whatever is stored, so only the format differs.
- The page's own pre-check, `GET /webinar/[slug]?email=`, still answers "is this email registered?" for any email, and compares case-sensitively. The API check this PR adds is case-insensitive.

<details><summary>All screenshots</summary>

![](screenshots/00-api-responses.png)
![](screenshots/01a-learner-card.png)
![](screenshots/01b-learner-modal.png)
![](screenshots/01c-learner-certificate.png)
![](screenshots/02a-stranger-refused.png)

</details>
