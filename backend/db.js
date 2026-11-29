const { MongoClient, ServerApiVersion } = require("mongodb");
const { ensureIndexes } = require("./indexes");

const uri = process.env.MONGO_URI;
const dbName = process.env.DB_NAME || "cs348";

let client;
let db;
let memoryServer;
let mongoStatus = "connecting";

function createAtlasClient() {
  return new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
    serverSelectionTimeoutMS: 4000,
  });
}

async function connectAtlas() {
  if (!uri || uri.includes("<db_password>")) {
    throw new Error("Set MONGO_URI in .env with your database password.");
  }

  const atlas = createAtlasClient();
  try {
    await atlas.connect();
    await atlas.db("admin").command({ ping: 1 });
    return atlas;
  } catch (err) {
    await atlas.close().catch(() => {});
    throw err;
  }
}

/**
 * Atlas free-tier clusters can reject the TLS handshake (SSL alert 80) when
 * their certificate does not match the shard hostname. A one-node replica set
 * still supports the snapshot transactions this demo has to show, and
 * seedIfEmpty fills it on startup.
 */
async function connectLocalReplicaSet() {
  const { MongoMemoryReplSet } = require("mongodb-memory-server");
  memoryServer = await MongoMemoryReplSet.create({
    replSet: {
      count: 1,
      dbName,
      storageEngine: "wiredTiger",
    },
  });
  const local = new MongoClient(memoryServer.getUri());
  await local.connect();
  return local;
}

async function assertSnapshotTransactions(database, mongoClient) {
  const session = mongoClient.startSession();
  try {
    await session.withTransaction(
      async () => {
        await database.collection("_txcheck").insertOne({ ok: true }, { session });
      },
      {
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
        readPreference: "primary",
      },
    );
  } finally {
    await session.endSession();
  }
  await database.collection("_txcheck").drop().catch(() => {});
}

async function connectDb() {
  try {
    client = await connectAtlas();
    console.log("MongoDB Atlas connected");
  } catch (err) {
    const reason = String(err.message || err).split("\n")[0];
    console.log("Atlas connection failed (" + reason + ").");
    console.log("Starting a local replica set so the demo has data and snapshot transactions.");
    client = await connectLocalReplicaSet();
    console.log("Local replica set ready");
  }

  db = client.db(dbName);
  await ensureIndexes(db);
  await assertSnapshotTransactions(db, client);
  mongoStatus = "connected";
  return db;
}

function getDb() {
  if (!db) {
    throw new Error("Database is not connected yet.");
  }
  return db;
}

function getClient() {
  if (!client) {
    throw new Error("Database is not connected yet.");
  }
  return client;
}

function getMongoStatus() {
  return mongoStatus;
}

function setMongoStatus(status) {
  mongoStatus = status;
}

module.exports = { connectDb, getDb, getClient, getMongoStatus, setMongoStatus };
