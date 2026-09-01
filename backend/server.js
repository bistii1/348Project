const { MongoClient, ServerApiVersion } = require("mongodb");
const express = require("express");
const cors = require("cors");
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });

const app = express();
const PORT = 5001;
const uri = process.env.MONGO_URI;

app.use(cors());
app.use(express.json());

let mongoStatus = "connecting";

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

app.get("/api/hello", (_req, res) => {
  res.json({
    message: "Hello World",
    stack: "MongoDB, Express.js, React, Node.js",
    mongo: mongoStatus,
  });
});

async function start() {
  app.listen(PORT, () => {
    console.log("Express server running on http://localhost:" + PORT);
  });

  if (!uri || uri.includes("<db_password>")) {
    mongoStatus = "not connected: add your Atlas password to .env";
    console.log("Set MONGO_URI in .env with your database password.");
    return;
  }

  try {
    await client.connect();
    await client.db("admin").command({ ping: 1 });
    mongoStatus = "connected";
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } catch (err) {
    mongoStatus = "not connected";
    console.log("MongoDB error:", err.message);
  }
}

start();
