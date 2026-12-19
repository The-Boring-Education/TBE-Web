import { isPaidCourse } from "@tbe/constants";
import type mongoose from "mongoose";

import type { ReleaseMigration, ReleaseMigrationResult } from "./types";

/**
 * Shiksha Paid Courses C3. A course is paid when its price is above 0
 * (whole rupees), so `isPremium` must equal `price > 0` on every course.
 * Every enrollment made before paid courses existed gets `enrolledWhileFree:
 * true` (C1 already treats a missing value as true; this makes it explicit).
 * See docs/specs/shiksha-paid-courses/03-pricing-migration.md.
 */

const COURSES = "courses";
const ENROLLMENTS = "usercourses";

type Outcome =
  | "Free (unchanged)"
  | "Paid (unchanged)"
  | "Free (isPremium recorded)"
  | "Becomes Free: isPremium without price"
  | "Becomes Paid: price without isPremium";

interface CourseRow {
  _id: mongoose.Types.ObjectId;
  slug?: string;
  status?: string;
  isPremium?: boolean;
  price?: number | null;
}

const outcomeOf = (course: CourseRow): Outcome => {
  const paid = isPaidCourse(course);
  if (course.isPremium === paid) {
    return paid ? "Paid (unchanged)" : "Free (unchanged)";
  }
  if (paid) return "Becomes Paid: price without isPremium";
  return course.isPremium === true
    ? "Becomes Free: isPremium without price"
    : "Free (isPremium recorded)";
};

const pad = (value: unknown, width: number) =>
  String(value ?? "")
    .padEnd(width)
    .slice(0, width);

const printTable = (rows: CourseRow[], log: (line: string) => void) => {
  log(
    `  ${pad("slug", 44)} ${pad("status", 10)} ${pad("isPremium", 10)} ${pad("price", 8)} outcome`,
  );
  for (const row of rows) {
    log(
      `  ${pad(row.slug, 44)} ${pad(row.status ?? "(none)", 10)} ${pad(row.isPremium ?? "(none)", 10)} ${pad(row.price ?? "", 8)} ${outcomeOf(row)}`,
    );
  }
};

const readCourses = (db: mongoose.Connection) =>
  db
    .collection<CourseRow>(COURSES)
    .find({}, { projection: { slug: 1, status: 1, isPremium: 1, price: 1 } })
    .sort({ slug: 1 })
    .toArray();

const LEGACY_ENROLLMENT = { enrolledWhileFree: { $exists: false } };

export const shikshaCoursePricing: ReleaseMigration = {
  id: "2026-12-14-shiksha-course-pricing",
  title:
    "Shiksha: isPremium follows price; legacy enrollments keep Full Access",
  description:
    "Needed by Shiksha Paid Courses (C1+). Sets isPremium = price > 0 on every course and enrolledWhileFree = true on enrollments that predate paid courses. Review every 'Becomes Free' / 'Becomes Paid' row first: set a price in Admin for any course that must stay paid.",

  run: async (db, { apply, log }): Promise<ReleaseMigrationResult> => {
    const courses = await readCourses(db);
    const toFix = courses.filter(
      (course) => course.isPremium !== isPaidCourse(course),
    );
    const legacyEnrollments = await db
      .collection(ENROLLMENTS)
      .countDocuments(LEGACY_ENROLLMENT);

    printTable(courses, log);
    const counts = new Map<Outcome, number>();
    for (const course of courses) {
      const outcome = outcomeOf(course);
      counts.set(outcome, (counts.get(outcome) ?? 0) + 1);
    }
    log("");
    for (const [outcome, count] of counts) log(`  ${outcome}: ${count}`);
    log(`  Enrollments to mark enrolledWhileFree: ${legacyEnrollments}`);

    const summary = (written: number, enrollments: number) =>
      `${courses.length} courses, ${written} isPremium fixed; ${enrollments} enrollments marked enrolledWhileFree`;

    if (!apply) {
      return {
        changes: toFix.length + legacyEnrollments,
        verified: true,
        summary: summary(toFix.length, legacyEnrollments),
      };
    }

    // Each write is conditional on the value read, so a course edited in Admin
    // meanwhile is left for the next run instead of being overwritten.
    const courseWrites = toFix.length
      ? await db.collection(COURSES).bulkWrite(
          toFix.map((course) => ({
            updateOne: {
              filter: {
                _id: course._id,
                isPremium: course.isPremium ?? { $in: [null] },
                price: course.price ?? { $in: [null] },
              },
              update: { $set: { isPremium: isPaidCourse(course) } },
            },
          })),
        )
      : null;
    const enrollmentWrites = await db
      .collection(ENROLLMENTS)
      .updateMany(LEGACY_ENROLLMENT, { $set: { enrolledWhileFree: true } });

    const after = await readCourses(db);
    const stillWrong = after.filter(
      (course) => course.isPremium !== isPaidCourse(course),
    );
    const stillLegacy = await db
      .collection(ENROLLMENTS)
      .countDocuments(LEGACY_ENROLLMENT);
    for (const course of stillWrong) {
      log(`  ✗ still inconsistent (edited during the run?): ${course.slug}`);
    }

    const written = courseWrites?.modifiedCount ?? 0;
    return {
      changes: written + enrollmentWrites.modifiedCount,
      verified: stillWrong.length === 0 && stillLegacy === 0,
      summary: summary(written, enrollmentWrites.modifiedCount),
    };
  },
};
