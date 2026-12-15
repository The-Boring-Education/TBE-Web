#!/usr/bin/env node
/*
 * QA data + login helper for local agent QA. Local Mongo only.
 *
 *   qa-db.cjs user <email> [--name "QA X"] [--admin]   upsert a QA user (email must end with @tbe.local)
 *   qa-db.cjs login <session> <email> [--url http://localhost]
 *                                                       sign tokens and set auth cookies in an agent-browser session
 *   qa-db.cjs bearer <email>                            print an access token (use inside $(...) for curl, never echo it)
 *   qa-db.cjs insert <collection> '<ejson>'             insert a doc tagged qaSeed:true, prints its _id
 *   qa-db.cjs clone <collection> <_id> '<ejson overrides>'  copy a real doc as qaSeed (new _id), prints its _id
 *   qa-db.cjs update <collection> '<filter>' '<update>' [--any]
 *                                                       only touches qaSeed docs unless --any
 *   qa-db.cjs find <collection> '<filter>' [limit] [--raw]
 *                                                       print matching docs (long strings trimmed unless --raw;
 *                                                       use --raw when the output feeds an insert)
 *   qa-db.cjs cleanup                                   delete every qaSeed doc, every doc owned by a QA user, and the QA users
 *
 * EJSON lets you pass ObjectIds/dates: {"courseId":{"$oid":"..."},"at":{"$date":"2026-01-01T00:00:00Z"}}
 * Tokens are signed like apps/api/src/lib/auth/jwt.ts with the secret Next.js would load in dev
 * (.env.local over .env.development, AUTH_JWT_SECRET over NEXTAUTH_SECRET). .env.production is never read.
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const REPO_ROOT = execFileSync("git", ["rev-parse", "--show-toplevel"])
  .toString()
  .trim();
const load = (name) =>
  require(
    require.resolve(name, {
      paths: [REPO_ROOT, path.join(REPO_ROOT, "apps/api")],
    }),
  );
const mongoose = load("mongoose");
const jwt = load("jsonwebtoken");
const { EJSON } = mongoose.mongo.BSON;

const QA_EMAIL = /@tbe\.local$/;
const OWNER_FIELDS = ["userId", "user", "createdBy", "owner", "learnerId"];
const MONGODB_URI =
  process.env.QA_MONGODB_URI || "mongodb://localhost:27017/tbe";

const die = (msg) => {
  console.error(msg);
  process.exit(1);
};

const assertLocal = (uri) => {
  const host = uri
    .replace(/^mongodb(\+srv)?:\/\//, "")
    .split(/[/?]/)[0]
    .split("@")
    .pop();
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host))
    die(`refusing non-local Mongo: ${host}`);
};

const readEnv = (file) => {
  const p = path.join(REPO_ROOT, "apps/api", file);
  if (!fs.existsSync(p)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(p, "utf8")
      .split("\n")
      .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/))
      .filter(Boolean)
      .map(([, k, v]) => [k, v.replace(/^["']|["']$/g, "")]),
  );
};

const jwtSecret = () => {
  const env = { ...readEnv(".env.development"), ...readEnv(".env.local") };
  const secret = env.AUTH_JWT_SECRET || env.NEXTAUTH_SECRET;
  if (!secret)
    die(
      "no AUTH_JWT_SECRET/NEXTAUTH_SECRET in apps/api/.env.local or .env.development",
    );
  return secret;
};

const db = () => mongoose.connection.db;
const parse = (s, fallback = {}) =>
  s ? EJSON.parse(s, { relaxed: false }) : fallback;
const trim = (v) =>
  JSON.parse(JSON.stringify(EJSON.serialize(v)), (_k, x) =>
    typeof x === "string" && x.length > 120 ? `${x.slice(0, 117)}...` : x,
  );

const findQaUser = async (email) => {
  if (!QA_EMAIL.test(email)) die("QA users must use an @tbe.local email");
  const user = await db().collection("users").findOne({ email });
  if (!user) die(`no QA user ${email}; run: qa-db.cjs user ${email}`);
  return user;
};

const tokensFor = (user) => {
  const secret = jwtSecret();
  const access = jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      name: user.name,
      image: user.image ?? undefined,
      isOnboarded: user.isOnboarded ?? true,
      userName: user.userName,
      type: "access",
    },
    secret,
    { expiresIn: "24h" },
  );
  const refresh = jwt.sign({ sub: String(user._id), type: "refresh" }, secret, {
    expiresIn: "30d",
  });
  return { access, refresh };
};

const commands = {
  async user([email, ...rest]) {
    if (!email || !QA_EMAIL.test(email))
      die("usage: user <name@tbe.local> [--name N] [--admin]");
    const nameIdx = rest.indexOf("--name");
    const name = nameIdx >= 0 ? rest[nameIdx + 1] : `QA ${email.split("@")[0]}`;
    const now = new Date();
    await db()
      .collection("users")
      .updateOne(
        { email },
        {
          $setOnInsert: { email, createdAt: now, __v: 0 },
          $set: {
            name,
            userName: email.split("@")[0],
            isOnboarded: true,
            qaSeed: true,
            updatedAt: now,
          },
        },
        { upsert: true },
      );
    if (rest.includes("--admin")) {
      await db()
        .collection("adminusers")
        .updateOne(
          { email },
          { $setOnInsert: { email, createdAt: now }, $set: { qaSeed: true } },
          { upsert: true },
        );
    }
    const user = await db().collection("users").findOne({ email });
    console.log(String(user._id));
  },

  async login([session, email, ...rest]) {
    if (!session || !email)
      die("usage: login <session> <email> [--url http://localhost]");
    const urlIdx = rest.indexOf("--url");
    const url = urlIdx >= 0 ? rest[urlIdx + 1] : "http://localhost";
    const { access, refresh } = tokensFor(await findQaUser(email));
    for (const [name, value] of [
      ["tbe_access_token", access],
      ["tbe_refresh_token", refresh],
    ]) {
      execFileSync(
        "agent-browser",
        [
          "--session",
          session,
          "cookies",
          "set",
          name,
          value,
          "--url",
          url,
          "--sameSite",
          "Lax",
        ],
        { stdio: "ignore" },
      );
    }
    console.log(`session ${session} logged in as ${email}`);
  },

  async bearer([email]) {
    process.stdout.write(tokensFor(await findQaUser(email)).access);
  },

  async insert([collection, json]) {
    const doc = { ...parse(json), qaSeed: true };
    const { insertedId } = await db().collection(collection).insertOne(doc);
    console.log(String(insertedId));
  },

  async clone([collection, id, json]) {
    const src = await db()
      .collection(collection)
      .findOne({ _id: new mongoose.Types.ObjectId(id) });
    if (!src) die(`${collection} ${id} not found`);
    const { _id, ...rest } = src;
    const now = new Date();
    const doc = {
      ...rest,
      createdAt: now,
      updatedAt: now,
      ...parse(json),
      qaSeed: true,
    };
    const { insertedId } = await db().collection(collection).insertOne(doc);
    console.log(String(insertedId));
  },

  async update([collection, filter, update, flag]) {
    const f = parse(filter);
    const scoped = flag === "--any" ? f : { $and: [f, { qaSeed: true }] };
    const r = await db()
      .collection(collection)
      .updateMany(scoped, parse(update));
    console.log(`matched ${r.matchedCount}, modified ${r.modifiedCount}`);
  },

  async find([collection, filter, limit, flag]) {
    const raw = [limit, flag].includes("--raw");
    const n = Number(limit) || 20;
    const docs = await db()
      .collection(collection)
      .find(parse(filter))
      .limit(n)
      .toArray();
    for (const d of docs)
      console.log(JSON.stringify(raw ? EJSON.serialize(d) : trim(d)));
    if (!docs.length) console.log("(none)");
  },

  async cleanup() {
    const users = await db()
      .collection("users")
      .find({ email: QA_EMAIL })
      .project({ _id: 1 })
      .toArray();
    const ids = users.flatMap((u) => [u._id, String(u._id)]);
    const counts = {};
    for (const { name } of await db().listCollections().toArray()) {
      if (name.startsWith("system.")) continue;
      const or = [{ qaSeed: true }];
      if (ids.length)
        for (const f of OWNER_FIELDS) or.push({ [f]: { $in: ids } });
      const { deletedCount } = await db()
        .collection(name)
        .deleteMany({ $or: or });
      if (deletedCount) counts[name] = deletedCount;
    }
    const { deletedCount } = await db()
      .collection("users")
      .deleteMany({ email: QA_EMAIL });
    if (deletedCount) counts.users = (counts.users || 0) + deletedCount;
    console.log(JSON.stringify(counts));
  },
};

(async () => {
  const [cmd, ...args] = process.argv.slice(2);
  if (!commands[cmd])
    die(`unknown command: ${cmd ?? "(none)"}; see header of ${__filename}`);
  assertLocal(MONGODB_URI);
  await mongoose.connect(MONGODB_URI);
  try {
    await commands[cmd](args);
  } finally {
    await mongoose.disconnect();
  }
})().catch((e) => die(e.message));
