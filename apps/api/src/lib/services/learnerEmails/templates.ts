import { LEARNER_EMAIL_PREFERENCE_LABELS } from "@/lib/constants";
import type { LearnerEmailContext, LearnerEmailLinks } from "@/lib/interfaces";

import { getBaseTemplate } from "../templates";
import { learnerEmailPlatformUrl } from "./links";

export const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

/** The first whitespace-separated part of the name, or "there". */
export const learnerFirstName = (name: string) =>
  (name || "").trim().split(/\s+/)[0] || "there";

export const learnerEmailFooter = (
  reason: string,
  kindLabel: string,
  links: LearnerEmailLinks,
) => `
    <div class="main-text" style="font-size: 12px; color: #6b7280; margin-top: 24px;">
      You're getting this because ${reason}.<br>
      <a href="${escapeHtml(links.unsubscribeKind)}">Unsubscribe from ${kindLabel}</a> ·
      <a href="${escapeHtml(links.unsubscribeAll)}">Unsubscribe from all TBE learner emails</a> ·
      <a href="${escapeHtml(links.managePreferences)}">Manage email preferences</a>
    </div>`;

export const courseCompletionEmailTemplate = (
  learner: { name: string },
  { item }: LearnerEmailContext["COMPLETION_EMAIL"],
  links: LearnerEmailLinks,
) => {
  const course = escapeHtml(item.name);
  const certificateUrl = learnerEmailPlatformUrl(
    `/shiksha/${encodeURIComponent(item.slug)}/learn`,
  );
  const exploreUrl = learnerEmailPlatformUrl("/shiksha/explore");
  const content = `
    <div class="greeting">Hi ${escapeHtml(learnerFirstName(learner.name))},</div>
    <div class="main-text">
      You just finished <strong>${course}</strong> on TBE. Every chapter, done. 🎉
      <br><br>
      Your certificate is ready. Grab it, share it, and be proud of it.
    </div>
    <div style="text-align: center;">
      <a href="${escapeHtml(certificateUrl)}" class="cta-button">🏆 Get your certificate</a>
    </div>
    <div class="main-text" style="margin-top: 24px;">
      Ready for what's next? <a href="${escapeHtml(exploreUrl)}">Explore more courses</a>.
    </div>
    ${learnerEmailFooter(
      "you finished a course on TBE",
      LEARNER_EMAIL_PREFERENCE_LABELS.completionEmails,
      links,
    )}
  `;
  return {
    subject: `🏆 You finished ${item.name}!`,
    html: getBaseTemplate(content),
  };
};

export const sheetCompletionEmailTemplate = (
  learner: { name: string },
  { item }: LearnerEmailContext["COMPLETION_EMAIL"],
  links: LearnerEmailLinks,
) => {
  const sheet = escapeHtml(item.name);
  const sheetUrl = learnerEmailPlatformUrl(
    `/interview-prep/${encodeURIComponent(item.slug)}`,
  );
  const exploreUrl = learnerEmailPlatformUrl("/interview-prep/explore");
  const content = `
    <div class="greeting">Hi ${escapeHtml(learnerFirstName(learner.name))},</div>
    <div class="main-text">
      You just finished every question in <strong>${sheet}</strong> on TBE. 🎯
      <br><br>
      That's real interview prep, done. Revisit your notes and starred questions before the big day.
    </div>
    <div style="text-align: center;">
      <a href="${escapeHtml(sheetUrl)}" class="cta-button">Back to ${sheet}</a>
    </div>
    <div class="main-text" style="margin-top: 24px;">
      Want to keep the streak going? <a href="${escapeHtml(exploreUrl)}">Explore more interview sheets</a>.
    </div>
    ${learnerEmailFooter(
      "you finished an interview sheet on TBE",
      LEARNER_EMAIL_PREFERENCE_LABELS.completionEmails,
      links,
    )}
  `;
  return {
    subject: `🎯 You finished ${item.name}!`,
    html: getBaseTemplate(content),
  };
};

export const communityInviteEmailTemplate = (
  learner: { name: string },
  _context: LearnerEmailContext["COMMUNITY_INVITE"],
  links: LearnerEmailLinks,
) => {
  if (!links.communityJoin) throw new Error("Community Join link required");
  const content = `
    <div class="greeting">Hi ${escapeHtml(learnerFirstName(learner.name))},</div>
    <div class="main-text">
      Learning something new? Join other TBE learners on WhatsApp to ask questions,
      share what you're working on and learn together.
    </div>
    <div style="text-align: center;">
      <a href="${escapeHtml(links.communityJoin)}" class="cta-button">Join the TBE community</a>
    </div>
    ${learnerEmailFooter("you're learning on TBE", LEARNER_EMAIL_PREFERENCE_LABELS.communityInvites, links)}
  `;
  return {
    subject: "Come learn with us on WhatsApp 👋",
    html: getBaseTemplate(content),
  };
};

export const dailyNudgeEmailTemplate = (
  learner: { name: string },
  { daysLearned, nextStep }: LearnerEmailContext["DAILY_NUDGE"],
  links: LearnerEmailLinks,
) => {
  const firstName = learnerFirstName(learner.name);
  const item = escapeHtml(nextStep.itemName);
  const unit = nextStep.itemType === "COURSE" ? "chapters" : "questions";
  const content = `
    <div class="greeting">Hi ${escapeHtml(firstName)},</div>
    <div class="main-text">
      You learned on <strong>${daysLearned} of the last 7 days</strong>. Keep it going today.
      <br><br>
      Your next step in <strong>${item}</strong> is waiting:
      <strong>${escapeHtml(nextStep.stepTitle)}</strong>.
      <br>
      You've done ${nextStep.done} of ${nextStep.total} ${unit} so far.
    </div>
    <div style="text-align: center;">
      <a href="${escapeHtml(nextStep.url)}" class="cta-button">Continue: ${escapeHtml(nextStep.stepTitle)}</a>
    </div>
    ${learnerEmailFooter(
      "you've been learning on TBE this week",
      LEARNER_EMAIL_PREFERENCE_LABELS.dailyNudges,
      links,
    )}
  `;
  return {
    subject: `${firstName}, your next step in ${nextStep.itemName} is waiting`,
    html: getBaseTemplate(content),
  };
};
