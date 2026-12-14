import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";

/**
 * Connects the default mongoose connection (used by the API models) to an
 * in-memory single-node replica set, so the Point Ledger's transactions run for real.
 */
export const startMongo = async (dbName: string) => {
  const mongod = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  await mongoose.connect(mongod.getUri(dbName));
  // Unique indexes are part of the behaviour under test (once-per-item, one counter per Period, one email per occasion).
  const leaderboardModels = [
    "Gamification",
    "LearningCredit",
    "PeriodScore",
    "PointEvent",
    "PeriodClose",
    "LearnerEmailDelivery",
  ];
  await Promise.all(
    leaderboardModels
      .map((name) => mongoose.models[name])
      .filter(Boolean)
      .map((model) => model!.syncIndexes()),
  );
  return async () => {
    await mongoose.disconnect();
    await mongod.stop();
  };
};

export const clearCollections = async () => {
  const collections = await mongoose.connection.db!.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
};

/** Build a UTC instant from an IST wall-clock time. */
export const ist = (iso: string) => new Date(`${iso}+05:30`);

export const oid = () => new mongoose.Types.ObjectId();

export const minutesLater = (date: Date, minutes: number) =>
  new Date(date.getTime() + minutes * 60_000);
