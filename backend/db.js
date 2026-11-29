const { MongoClient, ServerApiVersion } = require("mongodb");
const { ensureIndexes } = require("./indexes");

const uri = process.env.MONGO_URI;
const dbName = process.env.DB_NAME || "cs348";

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

let db;
let mongoStatus = "connecting";

async function connectDb() {
  if (!uri || uri.includes("<db_password>")) {
    mongoStatus = "not connected: add your Atlas password to .env";
    throw new Error("Set MONGO_URI in .env with your database password.");
  }

  await client.connect();
  await client.db("admin").command({ ping: 1 });
  db = client.db(dbName);
  mongoStatus = "connected";
  await ensureIndexes(db);

  return db;
}

function getDb() {
  if (!db) {
    throw new Error("Database is not connected yet.");
  }
  return db;
}

function getClient() {
  return client;
}

function getMongoStatus() {
  return mongoStatus;
}

function setMongoStatus(status) {
  mongoStatus = status;
}

module.exports = { connectDb, getDb, getClient, getMongoStatus, setMongoStatus };
