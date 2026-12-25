import {
  applyDSAFreemiumGating,
  getDSAFreemiumBucket,
  isPaidCourse,
  PRODUCT_CATALOG,
} from "@tbe/constants";

import type { ProductType } from "@/lib/constants/database";
import {
  checkPaymentStatusFromDB,
  getACourseFromDBById,
  getCourseAccessFactsFromDB,
} from "@/lib/database";
import { stripLockedAnswerFields } from "@/lib/database/queries/dsaSheet";
import { decideCourseAccess } from "@/lib/services/shiksha/courseAccess";

/** Share of a premium sheet that stays readable without paying (the OnCampus preview). */
export const PREMIUM_SHEET_FREE_PREVIEW_RATIO = 0.3;

/** A one-time product can't be bought again while the buyer owns it. */
export const ownsOneTimeProduct = async (
  userId: string,
  productType: ProductType,
  productId: string,
): Promise<boolean> => {
  if (PRODUCT_CATALOG[productType].accessType !== "ONE_TIME") return false;
  if (productType === "SHIKSHA") {
    const { data: course } = await getACourseFromDBById(productId);
    if (!course || !isPaidCourse(course)) return false;
    const { data, error } = await getCourseAccessFactsFromDB({
      userId,
      courseId: productId,
      checkPurchase: true,
    });
    if (!data) throw new Error(error ?? "Course access unavailable");
    return decideCourseAccess(
      course,
      { userId, isAdmin: false },
      {
        isOwner: data.isOwner,
        isEnrolled: Boolean(data.userCourse),
        enrolledWhileFree: data.userCourse?.enrolledWhileFree !== false,
      },
    ).hasFullAccess;
  }
  const owned = await checkPaymentStatusFromDB(userId, productId, productType);
  return owned.data?.purchased === true;
};

/** DSA answers are paid content of both DSA Yatra and On-Campus. */
export const hasDsaAccess = async (
  userId: string | null | undefined,
): Promise<boolean> => {
  if (!userId) return false;
  const [dsaYatra, onCampus] = await Promise.all([
    checkPaymentStatusFromDB(userId, "lifetime", "DSA_YATRA"),
    checkPaymentStatusFromDB(userId, "oncampus", "ONCAMPUS"),
  ]);
  return dsaYatra.data?.purchased === true || onCampus.data?.purchased === true;
};

/**
 * Server-side paywall for DSA questions grouped by topic: the DSA sheet's free
 * tier (per-difficulty caps in each topic, locked answers removed) unless the
 * viewer has DSA access or is an admin.
 */
export const applyDsaTopicGroupsPaywall = async <
  G extends { questions: Record<string, unknown>[] },
>(
  groups: G[],
  viewerId: string | null,
  isAdmin = false,
): Promise<G[]> => {
  if (isAdmin || (await hasDsaAccess(viewerId))) return groups;
  return groups.map((group) => ({
    ...group,
    questions: applyDSAFreemiumGating(group.questions, (question) =>
      getDSAFreemiumBucket(
        typeof question.difficulty === "string" ? question.difficulty : null,
        Boolean(question.isRealWorldProblem),
      ),
    ).map(stripLockedAnswerFields),
  }));
};

/** A premium interview sheet unlocks with its own purchase or an OnCampus subscription. */
export const hasInterviewSheetAccess = async (
  userId: string | null | undefined,
  sheetId: string,
): Promise<boolean> => {
  if (!userId) return false;
  const [sheetPurchase, onCampus] = await Promise.all([
    checkPaymentStatusFromDB(userId, sheetId, "INTERVIEW_SHEET"),
    checkPaymentStatusFromDB(userId, "oncampus", "ONCAMPUS"),
  ]);
  return (
    sheetPurchase.data?.purchased === true || onCampus.data?.purchased === true
  );
};

type SheetQuestion = Record<string, unknown> & {
  content?: Record<string, unknown>;
};

/** Keeps the free preview and blanks every answer after it. */
export const lockPremiumSheetQuestions = <Q extends SheetQuestion>(
  questions: Q[],
): Array<Q & { isLocked: boolean }> => {
  const freeCount = Math.ceil(
    questions.length * PREMIUM_SHEET_FREE_PREVIEW_RATIO,
  );
  return questions.map((question, index) =>
    index < freeCount
      ? { ...question, isLocked: false }
      : {
          ...question,
          isLocked: true,
          answer: "",
          resources: {},
          content: { ...question.content, markdownContent: "" },
        },
  );
};

/**
 * Server-side paywall for interview sheets. Every endpoint that returns sheet
 * questions must pass them through here; the apps' own locking is only UI.
 */
export const applyInterviewSheetPaywall = async <
  S extends { _id?: unknown; isPremium?: boolean; questions?: SheetQuestion[] },
>(
  sheet: S,
  viewerId: string | null,
  isAdmin = false,
): Promise<S & { hasAccess: boolean }> => {
  if (!sheet.isPremium || isAdmin) {
    return { ...sheet, hasAccess: true };
  }
  const hasAccess = await hasInterviewSheetAccess(viewerId, String(sheet._id));
  return hasAccess
    ? { ...sheet, hasAccess }
    : {
        ...sheet,
        hasAccess,
        questions: lockPremiumSheetQuestions(sheet.questions ?? []),
      };
};
