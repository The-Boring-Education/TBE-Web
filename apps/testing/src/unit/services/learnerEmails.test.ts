import { envConfig } from "@api/lib/constants";
import {
  buildLearnerEmailLinks,
  signLearnerEmailToken,
  verifyLearnerEmailToken,
} from "@api/lib/services/learnerEmails/links";
import {
  communityInviteEmailTemplate,
  courseCompletionEmailTemplate,
  dailyNudgeEmailTemplate,
  sheetCompletionEmailTemplate,
} from "@api/lib/services/learnerEmails/templates";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

const USER_ID = "64b7f0c2a1b2c3d4e5f60718";
const OTHER_ID = "64b7f0c2a1b2c3d4e5f60719";
const original = { ...envConfig };

beforeEach(() => {
  Object.assign(envConfig, {
    NEXTAUTH_SECRET: "test-secret-at-least-32-chars-long-123",
    PLATFORM_URL: "https://www.example.com/",
  });
});

afterAll(() => {
  Object.assign(envConfig, original);
});

describe("learner email signed links", () => {
  it.each([
    "completionEmails",
    "dailyNudges",
    "communityInvites",
    "community-join",
    "all",
  ] as const)("round-trips a %s token", (scope) => {
    expect(
      verifyLearnerEmailToken(signLearnerEmailToken(USER_ID, scope)),
    ).toEqual({
      userId: USER_ID,
      scope,
    });
  });

  it("rejects tampered userIds, scopes and signatures", () => {
    const [, scope, sig] = signLearnerEmailToken(
      USER_ID,
      "completionEmails",
    ).split(".");
    const otherUser = Buffer.from(OTHER_ID).toString("base64url");
    const encoded = Buffer.from(USER_ID).toString("base64url");

    expect(verifyLearnerEmailToken(`${otherUser}.${scope}.${sig}`)).toBeNull();
    expect(verifyLearnerEmailToken(`${encoded}.all.${sig}`)).toBeNull();
    expect(
      verifyLearnerEmailToken(`${encoded}.${scope}.${sig!.slice(0, -2)}xx`),
    ).toBeNull();
    expect(verifyLearnerEmailToken(`${encoded}.unknown.${sig}`)).toBeNull();
    expect(verifyLearnerEmailToken("garbage")).toBeNull();
    expect(verifyLearnerEmailToken(undefined)).toBeNull();
  });

  it("only works for the scope it was signed for", () => {
    const allToken = signLearnerEmailToken(USER_ID, "all");
    const [encoded, , sig] = allToken.split(".");
    expect(verifyLearnerEmailToken(`${encoded}.dailyNudges.${sig}`)).toBeNull();
  });

  it("fails closed when the secret is missing", () => {
    const token = signLearnerEmailToken(USER_ID, "completionEmails");
    envConfig.NEXTAUTH_SECRET = "";
    expect(verifyLearnerEmailToken(token)).toBeNull();
  });
});

describe("course Completion Email template", () => {
  const links = {
    unsubscribeKind: "https://api/unsub-kind?token=a&b",
    unsubscribeAll: "https://api/unsub-all",
    managePreferences: "https://www.example.com/user/profile",
  };

  it("escapes learner and course names and greets by first name", () => {
    const { subject, html } = courseCompletionEmailTemplate(
      { name: "<script>Priya</script> Sharma" },
      {
        item: {
          type: "COURSE",
          id: "c1",
          name: "DSA <script>alert(1)</script>",
          slug: "dsa-basics",
        },
      },
      links,
    );
    expect(subject).toBe("🏆 You finished DSA <script>alert(1)</script>!");
    expect(html).not.toContain("<script>");
    expect(html).toContain("DSA &lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("Hi &lt;script&gt;Priya&lt;/script&gt;,");
  });

  it("links to the certificate, more courses and all three footer links", () => {
    const { html } = courseCompletionEmailTemplate(
      { name: "" },
      { item: { type: "COURSE", id: "c1", name: "Git", slug: "git-basics" } },
      links,
    );
    expect(html).toContain("Hi there,");
    expect(html).toContain(
      'href="https://www.example.com/shiksha/git-basics/learn"',
    );
    expect(html).toContain("Get your certificate");
    expect(html).toContain('href="https://www.example.com/shiksha/explore"');
    expect(html).toContain('href="https://api/unsub-kind?token=a&amp;b"');
    expect(html).toContain("Unsubscribe from Completion Emails");
    expect(html).toContain('href="https://api/unsub-all"');
    expect(html).toContain("Unsubscribe from all TBE learner emails");
    expect(html).toContain('href="https://www.example.com/user/profile"');
    expect(html).toContain("Manage email preferences");
    expect(html).toContain(
      "You're getting this because you finished a course on TBE.",
    );
  });
});

describe("sheet Completion Email template", () => {
  const links = {
    unsubscribeKind: "https://api/unsub-kind",
    unsubscribeAll: "https://api/unsub-all",
    managePreferences: "https://www.example.com/user/profile",
  };

  it("escapes names and links back to the sheet, more sheets and the footer", () => {
    const { subject, html } = sheetCompletionEmailTemplate(
      { name: "Priya <i>S</i>" },
      {
        item: {
          type: "INTERVIEW_SHEET",
          id: "s1",
          name: "Top 50 <script>x</script>",
          slug: "top-50-dsa",
        },
      },
      links,
    );
    expect(subject).toBe("🎯 You finished Top 50 <script>x</script>!");
    expect(html).not.toContain("<script>");
    expect(html).toContain("Hi Priya,");
    expect(html).toContain(
      'href="https://www.example.com/interview-prep/top-50-dsa"',
    );
    expect(html).toContain("Back to Top 50 &lt;script&gt;x&lt;/script&gt;");
    expect(html).toContain(
      'href="https://www.example.com/interview-prep/explore"',
    );
    expect(html).toContain('href="https://api/unsub-kind"');
    expect(html).toContain('href="https://api/unsub-all"');
    expect(html).toContain('href="https://www.example.com/user/profile"');
    expect(html).toContain(
      "You're getting this because you finished an interview sheet on TBE.",
    );
  });
});

it("escapes the invite greeting and uses a scoped join link and preference footer", () => {
  const links = buildLearnerEmailLinks(USER_ID, "communityInvites");
  const { subject, html } = communityInviteEmailTemplate(
    { name: "<Priya> Sharma" },
    { weekKey: "2026-W51", inviteNumber: 1 },
    links,
  );
  expect(subject).toBe("Come learn with us on WhatsApp 👋");
  expect(html).toContain("Hi &lt;Priya&gt;,");
  expect(html).toContain(`href="${links.communityJoin}"`);
  expect(links.communityJoin).toContain(
    `/learner-emails/community?token=${signLearnerEmailToken(USER_ID, "community-join")}`,
  );
  expect(html).toContain("Unsubscribe from Community Invites");
  expect(html).toContain(links.unsubscribeAll);
  expect(html).toContain(links.managePreferences);
});

describe("Daily Nudge template", () => {
  const links = {
    unsubscribeKind: "https://api/unsub-nudges",
    unsubscribeAll: "https://api/unsub-all",
    managePreferences: "https://www.example.com/user/profile",
  };
  const context = {
    dayKey: "2026-12-14",
    daysLearned: 4,
    nextStep: {
      itemType: "COURSE" as const,
      itemId: "c1",
      itemName: "DSA <b>Basics</b>",
      stepId: "ch2",
      stepTitle: "Arrays <script>x</script>",
      url: "https://www.example.com/shiksha/dsa/learn?chapterId=ch2&x=1",
      done: 7,
      total: 12,
    },
  };

  it("escapes names and titles and links to the Next Step", () => {
    const { subject, html } = dailyNudgeEmailTemplate(
      { name: "Priya <i>Sharma</i>" },
      context,
      links,
    );
    expect(subject).toBe(
      "Priya, your next step in DSA <b>Basics</b> is waiting",
    );
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>Basics");
    expect(html).toContain("DSA &lt;b&gt;Basics&lt;/b&gt;");
    expect(html).toContain(
      'href="https://www.example.com/shiksha/dsa/learn?chapterId=ch2&amp;x=1"',
    );
    expect(html).toContain("Continue: Arrays &lt;script&gt;x&lt;/script&gt;");
    expect(html).toContain("4 of the last 7 days");
    expect(html).toContain("7 of 12 chapters");
  });

  it("counts questions for sheets and ends with the footer", () => {
    const { html } = dailyNudgeEmailTemplate(
      { name: "Priya" },
      {
        ...context,
        nextStep: { ...context.nextStep, itemType: "INTERVIEW_SHEET" },
      },
      links,
    );
    expect(html).toContain("7 of 12 questions");
    expect(html).toContain(
      "You're getting this because you've been learning on TBE this week.",
    );
    expect(html).toContain("Unsubscribe from Daily Nudges");
    expect(html).toContain('href="https://api/unsub-nudges"');
    expect(html).toContain('href="https://api/unsub-all"');
    expect(html).toContain('href="https://www.example.com/user/profile"');
  });
});
