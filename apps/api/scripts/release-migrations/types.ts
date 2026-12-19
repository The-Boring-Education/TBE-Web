import type mongoose from "mongoose";

/**
 * One data change that has to run on every environment when the release that
 * needs it goes out. Runs through `scripts/release-migrate.ts`; see
 * docs/release-migrations.md.
 */
export interface ReleaseMigration {
  /** `YYYY-MM-DD-short-name`. Never change it after the migration has run anywhere. */
  id: string;
  title: string;
  /** Which release needs it and what it changes, shown before it runs. */
  description: string;
  /**
   * Must be idempotent: running it again after it has applied changes nothing.
   * With `apply: false` it only reports what it would do.
   */
  run: (
    db: mongoose.Connection,
    options: { apply: boolean; log: (line: string) => void },
  ) => Promise<ReleaseMigrationResult>;
}

export interface ReleaseMigrationResult {
  /** Documents written (apply) or that would be written (dry run). */
  changes: number;
  /** After applying: the data now satisfies the migration's goal. Always true for a dry run. */
  verified: boolean;
  /** One line kept in the run record, e.g. "12 courses, 3 updated". */
  summary: string;
}
