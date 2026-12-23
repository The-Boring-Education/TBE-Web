import { envConfig } from "@api/lib/constants";
import {
  signLearnerEmailToken,
  verifyLearnerEmailToken,
} from "@api/lib/services/learnerEmails/links";
import {
  courseCompletionEmailTemplate,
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
