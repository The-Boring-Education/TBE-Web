import { shikshaCoursePricing } from "./2026-12-14-shiksha-course-pricing";
import type { ReleaseMigration } from "./types";

/**
 * Every release migration, oldest first. `release-migrate` runs the ones an
 * environment hasn't recorded yet, in this order. Append new migrations at the
 * end; never reorder or remove one that has run anywhere.
 */
export const RELEASE_MIGRATIONS: ReleaseMigration[] = [shikshaCoursePricing];

export type { ReleaseMigration, ReleaseMigrationResult } from "./types";
