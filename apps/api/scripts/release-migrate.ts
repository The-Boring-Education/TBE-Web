/**
 * Runs the data migrations a release needs, in order, on one environment, and
 * records each one it applies so it never runs twice. See
 * docs/release-migrations.md for when to run it and how to add a migration.
 *
 * Dry run is the default: it lists every migration, says which are pending, and
 * prints what each pending one would change. Nothing is written without --apply.
 *
 * From monorepo root:
 *   pnpm release:migrate -- --env local                      # dry run
 *   pnpm release:migrate -- --env local --apply
 *   pnpm release:migrate -- --env prod                       # dry run on prod
 *   pnpm release:migrate -- --env prod --apply --confirm-prod
 *
 * Options:
 *   --only <id>   run just that migration (still skipped if already applied, unless --force)
 *   --force       run migrations even if this environment already recorded them
 *                 (safe: every migration is idempotent)
 *   --status      only list applied / pending migrations
 */
import chalk from "chalk";
import mongoose from "mongoose";
import yargs from "yargs";

import {
  cliArgv,
  loadScriptEnv,
  requireParsedValue,
  SCRIPT_ENV_CHOICES,
  type ScriptEnv,
} from "./lib/script-env";
import {
  RELEASE_MIGRATIONS,
  type ReleaseMigration,
} from "./release-migrations";

interface ReleaseMigrateArgs {
  env: ScriptEnv;
  apply: boolean;
  "confirm-prod": boolean;
  only?: string;
  force: boolean;
  status: boolean;
}

/** One document per applied migration: `_id` is the migration id. */
const RECORDS = "releasemigrations";

interface MigrationRecord {
  _id: string;
  title: string;
  appliedAt: Date;
  summary: string;
  changes: number;
  lastRunAt?: Date;
  lastRunSummary?: string;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const loadUri = (env: ScriptEnv): string => {
  const loaded = loadScriptEnv(env);
  if (!loaded.ok) {
    console.error(chalk.red(loaded.error));
    process.exit(1);
  }
  const uri = requireParsedValue(loaded, "MONGODB_URI");
  if (!uri.ok) {
    console.error(chalk.red(uri.error));
    process.exit(1);
  }
  return uri.value;
};

const selectMigrations = (only?: string): ReleaseMigration[] => {
  if (!only) return RELEASE_MIGRATIONS;
  const match = RELEASE_MIGRATIONS.filter((migration) => migration.id === only);
  if (!match.length) {
    console.error(
      chalk.red(
        `Unknown migration "${only}". Known: ${RELEASE_MIGRATIONS.map((m) => m.id).join(", ")}`,
      ),
    );
    process.exit(1);
  }
  return match;
};

async function main() {
  const argv = (await yargs(cliArgv())
    .option("env", {
      type: "string",
      choices: SCRIPT_ENV_CHOICES,
      demandOption: true,
      describe: "Target environment (local | dev | prod)",
    })
    .option("apply", {
      type: "boolean",
      default: false,
      describe: "Write changes. Without it, this is a dry run.",
    })
    .option("confirm-prod", {
      type: "boolean",
      default: false,
      describe: "Required with --apply on prod",
    })
    .option("only", {
      type: "string",
      describe: "Run a single migration by id",
    })
    .option("force", {
      type: "boolean",
      default: false,
      describe: "Run even if already recorded as applied",
    })
    .option("status", {
      type: "boolean",
      default: false,
      describe: "List applied / pending migrations and exit",
    })
    .strict()
    .parse()) as ReleaseMigrateArgs;

  if (argv.env === "prod" && argv.apply && !argv["confirm-prod"]) {
    console.error(
      chalk.red("Refusing to write to prod without --confirm-prod"),
    );
    process.exit(1);
  }

  const migrations = selectMigrations(argv.only);
  const conn = await mongoose.createConnection(loadUri(argv.env)).asPromise();

  try {
    // Host and database only: never print credentials.
    console.log(
      chalk.yellow(
        `\nRelease migrations — env: ${argv.env} — database: ${conn.host}/${conn.name} — ${argv.apply ? "APPLY" : "DRY RUN"}`,
      ),
    );
    console.log(chalk.yellow("=".repeat(72)));

    const records = conn.collection<MigrationRecord>(RECORDS);
    const applied = new Map(
      (await records.find({}).toArray()).map((record) => [record._id, record]),
    );

    for (const migration of migrations) {
      const record = applied.get(migration.id);
      console.log(
        `${record ? chalk.green("applied") : chalk.cyan("pending")}  ${migration.id}  ${chalk.gray(migration.title)}` +
          (record
            ? chalk.gray(
                `  (${record.appliedAt.toISOString()}: ${record.summary})`,
              )
            : ""),
      );
    }
    if (argv.status) return;

    const toRun = migrations.filter(
      (migration) => argv.force || !applied.has(migration.id),
    );
    if (!toRun.length) {
      console.log(chalk.green("\nNothing pending.\n"));
      return;
    }

    if (argv.apply && argv.env === "prod") {
      console.log(
        chalk.red("\nWriting to PROD in 5 seconds (Ctrl+C to cancel)..."),
      );
      await sleep(5000);
    }

    for (const migration of toRun) {
      console.log(chalk.blue(`\n▶ ${migration.id}: ${migration.title}`));
      console.log(chalk.gray(`  ${migration.description}\n`));

      const result = await migration.run(conn, {
        apply: argv.apply,
        log: (line) => console.log(line),
      });

      if (!argv.apply) {
        console.log(
          chalk.yellow(
            `\n  Dry run: would change ${result.changes} document(s). ${result.summary}`,
          ),
        );
        continue;
      }

      if (!result.verified) {
        console.error(
          chalk.red(
            `\n  ✗ ${migration.id} did not verify (${result.summary}). Not recorded; stopping.`,
          ),
        );
        process.exitCode = 1;
        return;
      }

      // The first application is kept; a forced re-run only adds when it last ran.
      const now = new Date();
      await records.updateOne(
        { _id: migration.id },
        {
          $setOnInsert: {
            title: migration.title,
            appliedAt: now,
            summary: result.summary,
            changes: result.changes,
          },
          $set: { lastRunAt: now, lastRunSummary: result.summary },
        },
        { upsert: true },
      );
      console.log(chalk.green(`\n  ✓ Applied and verified: ${result.summary}`));
    }

    console.log(
      argv.apply
        ? chalk.green("\nDone.\n")
        : chalk.yellow("\nDry run complete. Re-run with --apply to write.\n"),
    );
  } finally {
    await conn.close();
  }
}

main().catch((error) => {
  console.error(chalk.red("Fatal error:"), error);
  process.exit(1);
});
