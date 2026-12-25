/**
 * One-time pricing backfill. Grandfathers every active DSA Yatra and On-Campus
 * Access Record to Lifetime Access (keeping its previous end date in
 * `grandfatheredFromExpiry`) and creates a Lifetime Access Record for every
 * successful purchase of those products that never got one.
 *
 * Release gate: run this in an environment BEFORE the payments hardening that
 * enforces expiry (#1412) reaches it, or learners lose access at deploy. It is
 * safe with the code before and after that change, and safe to re-run.
 *
 * Env files (next to `apps/api/package.json`): `.env.local`, `.env.development`,
 * `.env.production` — each must define `MONGODB_URI`.
 *
 *   pnpm --filter @tbe/api run backfill:one-time-access -- --env dev --dry-run
 *   pnpm --filter @tbe/api run backfill:one-time-access -- --env dev
 *   pnpm --filter @tbe/api run backfill:one-time-access -- --env prod --dry-run
 *   pnpm --filter @tbe/api run backfill:one-time-access -- --env prod --confirm-prod
 */
import chalk from "chalk";
import mongoose, { type Collection, Types } from "mongoose";
import yargs from "yargs";

import { LIFETIME_EXPIRY } from "../src/lib/constants/database";
import {
  ONE_TIME_ACCESS_PRODUCTS,
  type OneTimeAccessBackfillPlan,
  planOneTimeAccessBackfill,
} from "../src/lib/services/payment/oneTimeAccessBackfill";
import {
  cliArgv,
  loadScriptEnv,
  requireParsedValue,
  SCRIPT_ENV_CHOICES,
  type ScriptEnv,
} from "./lib/script-env";

// Mongoose collection names for the Subscriptions (Access Records) and Payment models.
const ACCESS_RECORDS_COLLECTION = "subscriptions";
const PAYMENTS_COLLECTION = "payments";
const SAMPLE_SIZE = 5;

interface BackfillArgs {
  env: ScriptEnv;
  "confirm-prod": boolean;
  "dry-run": boolean;
}

function loadMongoUri(env: ScriptEnv): string {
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
}

const toObjectId = (id: string): Types.ObjectId | string =>
  Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : id;

async function readPlan(
  records: Collection,
  payments: Collection,
): Promise<OneTimeAccessBackfillPlan> {
  const [recordDocs, paymentDocs] = await Promise.all([
    records
      .find(
        { productType: { $in: ONE_TIME_ACCESS_PRODUCTS } },
        {
          projection: {
            userId: 1,
            productType: 1,
            isActive: 1,
            type: 1,
            expiryDate: 1,
            source: 1,
          },
        },
      )
      .toArray(),
    payments
      .find(
        {
          status: "SUCCESS",
          productType: { $in: ONE_TIME_ACCESS_PRODUCTS },
        },
        {
          projection: {
            orderId: 1,
            user: 1,
            productType: 1,
            productId: 1,
            amount: 1,
            createdAt: 1,
          },
        },
      )
      .toArray(),
  ]);

  return planOneTimeAccessBackfill({
    records: recordDocs.map((doc) => ({
      id: String(doc._id),
      userId: String(doc.userId),
      productType: doc.productType,
      isActive: doc.isActive === true,
      type: doc.type,
      expiryDate: doc.expiryDate,
      source: doc.source,
    })),
    successfulPayments: paymentDocs.map((doc) => ({
      orderId: String(doc.orderId),
      userId: String(doc.user),
      productType: doc.productType,
      productId: String(doc.productId ?? ""),
      amount: Number(doc.amount ?? 0),
      createdAt: doc.createdAt,
    })),
  });
}

function printPlan(plan: OneTimeAccessBackfillPlan): void {
  const grandfathered = plan.conversions.filter(
    (c) => c.grandfatheredFromExpiry,
  );
  const sourceOnly = plan.conversions.filter(
    (c) => !c.grandfatheredFromExpiry && c.source,
  );

  for (const productType of ONE_TIME_ACCESS_PRODUCTS) {
    const count = (rows: { productType: string }[]) =>
      rows.filter((r) => r.productType === productType).length;
    console.log(chalk.blue(productType));
    console.log(`  grandfather to Lifetime Access: ${count(grandfathered)}`);
    console.log(`  add missing source only:        ${count(sourceOnly)}`);
    console.log(`  repair (create Access Record):  ${count(plan.creations)}`);
  }

  if (grandfathered.length) {
    console.log(chalk.gray("\n  Examples — grandfather:"));
    for (const c of grandfathered.slice(0, SAMPLE_SIZE)) {
      console.log(
        chalk.gray(
          `    record ${c.recordId} · user ${c.userId} · ${c.productType} · ended ${c.grandfatheredFromExpiry?.toISOString()}`,
        ),
      );
    }
  }
  if (plan.creations.length) {
    console.log(chalk.gray("\n  Examples — repair:"));
    for (const c of plan.creations.slice(0, SAMPLE_SIZE)) {
      console.log(
        chalk.gray(
          `    order ${c.orderId} · user ${c.userId} · ${c.productType}/${c.planKey}`,
        ),
      );
    }
  }
  console.log("");
}

async function applyPlan(
  records: Collection,
  plan: OneTimeAccessBackfillPlan,
): Promise<void> {
  if (plan.conversions.length) {
    const result = await records.bulkWrite(
      plan.conversions.map((c) => ({
        updateOne: {
          filter: { _id: new Types.ObjectId(c.recordId), isActive: true },
          update: {
            $set: {
              ...(c.grandfatheredFromExpiry && {
                type: "Lifetime",
                duration: 0,
                expiryDate: LIFETIME_EXPIRY,
                grandfatheredFromExpiry: c.grandfatheredFromExpiry,
              }),
              ...(c.source && { source: c.source }),
            },
          },
        },
      })),
      { ordered: false },
    );
    console.log(
      chalk.green(`Updated ${result.modifiedCount} Access Record(s)`),
    );
  }

  if (plan.creations.length) {
    const now = new Date();
    const result = await records.insertMany(
      plan.creations.map((c) => ({
        userId: toObjectId(c.userId),
        productType: c.productType,
        orderId: c.orderId,
        planKey: c.planKey,
        type: "Lifetime",
        amount: c.amount,
        duration: 0,
        startDate: c.startDate,
        expiryDate: LIFETIME_EXPIRY,
        isActive: true,
        features: [],
        source: "BACKFILL",
        createdAt: now,
        updatedAt: now,
      })),
      { ordered: false },
    );
    console.log(
      chalk.green(`Created ${result.insertedCount} Access Record(s)`),
    );
  }
}

async function main() {
  const argv = (await yargs(cliArgv())
    .option("env", {
      type: "string",
      choices: SCRIPT_ENV_CHOICES,
      demandOption: true,
      describe: "Target environment",
    })
    .option("confirm-prod", {
      type: "boolean",
      default: false,
      describe: "Required safety flag when writing to prod",
    })
    .option("dry-run", {
      type: "boolean",
      default: false,
      describe: "Report the plan without writing anything",
    })
    .strict()
    .parse()) as BackfillArgs;

  if (argv.env === "prod" && !argv["dry-run"] && !argv["confirm-prod"]) {
    console.error(
      chalk.red("Refusing to write to prod without --confirm-prod flag"),
    );
    process.exit(1);
  }

  console.log(
    chalk.yellow(`\nOne-time access backfill — environment: ${argv.env}`),
  );
  console.log(chalk.yellow("=".repeat(50)));

  const uri = loadMongoUri(argv.env);
  const conn = await mongoose.createConnection(uri).asPromise();
  console.log(chalk.green("Connected to MongoDB\n"));

  try {
    const records = conn.collection(ACCESS_RECORDS_COLLECTION);
    const payments = conn.collection(PAYMENTS_COLLECTION);

    const plan = await readPlan(records, payments);
    printPlan(plan);

    if (argv["dry-run"]) {
      console.log(chalk.yellow("Dry run — nothing was written\n"));
      return;
    }

    await applyPlan(records, plan);

    const remaining = await readPlan(records, payments);
    const left = remaining.conversions.length + remaining.creations.length;
    if (left === 0) {
      console.log(
        chalk.green("\nVerification passed: a second run has nothing to do\n"),
      );
    } else {
      console.error(
        chalk.red(
          `\nVerification FAILED — ${left} change(s) still planned after the run\n`,
        ),
      );
      process.exitCode = 1;
    }
  } finally {
    await conn.close();
  }
}

main().catch((error) => {
  console.error(chalk.red("Fatal error:"), error);
  process.exit(1);
});
