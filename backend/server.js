const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const express = require("express");
const cors = require("cors");
const { connectDb, getDb, getMongoStatus, setMongoStatus } = require("./db");
const { seedIfEmpty } = require("./seed");
const { INDEXES } = require("./indexes");
const { parseItemBody, parseReportQuery, asObjectId } = require("./sanitize");
const { runInSnapshotTransaction, SNAPSHOT_OPTIONS } = require("./transactions");

const app = express();
const PORT = 5001;

app.use(cors());
app.use(express.json());

const itemLookups = [
  {
    $lookup: {
      from: "roommates",
      localField: "roommateId",
      foreignField: "_id",
      as: "roommate",
    },
  },
  { $unwind: { path: "$roommate", preserveNullAndEmptyArrays: true } },
  {
    $lookup: {
      from: "categories",
      localField: "categoryId",
      foreignField: "_id",
      as: "category",
    },
  },
  { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
  {
    $lookup: {
      from: "fridges",
      localField: "fridgeId",
      foreignField: "_id",
      as: "fridge",
    },
  },
  { $unwind: { path: "$fridge", preserveNullAndEmptyArrays: true } },
];

async function itemWithJoins(id, session) {
  const options = session ? { session } : {};
  const rows = await getDb()
    .collection("items")
    .aggregate([{ $match: { _id: id } }, ...itemLookups], options)
    .toArray();
  return rows[0] || null;
}

async function requireLookup(collection, id, label, session) {
  const doc = await getDb().collection(collection).findOne({ _id: id }, { session });
  if (!doc) {
    const err = new Error(`${label} was not found`);
    err.status = 400;
    throw err;
  }
  return doc;
}

async function writeLog(session, entry) {
  await getDb()
    .collection("activityLogs")
    .insertOne({ ...entry, isolation: "snapshot", createdAt: new Date() }, { session });
}

app.get("/api/hello", (_req, res) => {
  res.json({
    message: "Hello World",
    stack: "MongoDB, Express.js, React, Node.js",
    mongo: getMongoStatus(),
    app: "Fridge Claim",
    stage: 3,
  });
});

app.get("/api/indexes", async (_req, res) => {
  try {
    const live = {};
    for (const collection of ["roommates", "categories", "fridges", "items", "activityLogs"]) {
      live[collection] = await getDb().collection(collection).indexes();
    }
    res.json({
      documented: INDEXES,
      live,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/activity", async (_req, res) => {
  try {
    const logs = await getDb()
      .collection("activityLogs")
      .find()
      .sort({ createdAt: -1 })
      .limit(20)
      .toArray();
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/roommates", async (_req, res) => {
  try {
    const roommates = await getDb().collection("roommates").find().sort({ name: 1 }).toArray();
    res.json(roommates);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/categories", async (_req, res) => {
  try {
    const categories = await getDb().collection("categories").find().sort({ name: 1 }).toArray();
    res.json(categories);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/fridges", async (_req, res) => {
  try {
    const fridges = await getDb().collection("fridges").find().sort({ name: 1 }).toArray();
    res.json(fridges);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/items", async (_req, res) => {
  try {
    const items = await getDb()
      .collection("items")
      .aggregate([...itemLookups, { $sort: { expiresOn: 1, name: 1 } }])
      .toArray();
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/items", async (req, res) => {
  try {
    const doc = parseItemBody(req.body);
    const created = await runInSnapshotTransaction(async (session) => {
      await requireLookup("roommates", doc.roommateId, "Roommate", session);
      await requireLookup("categories", doc.categoryId, "Category", session);
      await requireLookup("fridges", doc.fridgeId, "Fridge", session);
      const result = await getDb().collection("items").insertOne(doc, { session });
      await writeLog(session, {
        action: "create",
        itemId: result.insertedId,
        itemName: doc.name,
        detail: `Added ${doc.quantity} × ${doc.name}`,
      });
      return itemWithJoins(result.insertedId, session);
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.put("/api/items/:id", async (req, res) => {
  try {
    const id = asObjectId(req.params.id, "Item id");
    const doc = parseItemBody(req.body);
    const updated = await runInSnapshotTransaction(async (session) => {
      await requireLookup("roommates", doc.roommateId, "Roommate", session);
      await requireLookup("categories", doc.categoryId, "Category", session);
      await requireLookup("fridges", doc.fridgeId, "Fridge", session);
      const result = await getDb()
        .collection("items")
        .findOneAndUpdate({ _id: id }, { $set: doc }, { returnDocument: "after", session });
      if (!result) {
        const err = new Error("Item not found");
        err.status = 404;
        throw err;
      }
      await writeLog(session, {
        action: "update",
        itemId: id,
        itemName: doc.name,
        detail: `Updated ${doc.name} to ${doc.status} (qty ${doc.quantity})`,
      });
      return itemWithJoins(id, session);
    });
    res.json(updated);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.delete("/api/items/:id", async (req, res) => {
  try {
    const id = asObjectId(req.params.id, "Item id");
    await runInSnapshotTransaction(async (session) => {
      const existing = await getDb().collection("items").findOne({ _id: id }, { session });
      if (!existing) {
        const err = new Error("Item not found");
        err.status = 404;
        throw err;
      }
      await getDb().collection("items").deleteOne({ _id: id }, { session });
      await writeLog(session, {
        action: "delete",
        itemId: id,
        itemName: existing.name,
        detail: `Deleted ${existing.name}`,
      });
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

/**
 * Concurrent access demo: two roommates cannot both eat the last unit.
 * Reads the item, decrements quantity, writes an activity log — one snapshot
 * transaction. If quantity hits 0, status becomes eaten.
 */
app.post("/api/items/:id/consume", async (req, res) => {
  try {
    const id = asObjectId(req.params.id, "Item id");
    const updated = await runInSnapshotTransaction(async (session) => {
      const item = await getDb().collection("items").findOne({ _id: id }, { session });
      if (!item) {
        const err = new Error("Item not found");
        err.status = 404;
        throw err;
      }
      if (item.status !== "in-fridge") {
        const err = new Error("Only items still in the fridge can be eaten");
        err.status = 400;
        throw err;
      }
      if (item.quantity < 1) {
        const err = new Error("Nothing left to eat");
        err.status = 409;
        throw err;
      }

      const quantityAfter = item.quantity - 1;
      const statusAfter = quantityAfter === 0 ? "eaten" : "in-fridge";
      await getDb()
        .collection("items")
        .updateOne({ _id: id }, { $set: { quantity: quantityAfter, status: statusAfter } }, { session });
      await writeLog(session, {
        action: "consume",
        itemId: id,
        itemName: item.name,
        quantityBefore: item.quantity,
        quantityAfter,
        statusAfter,
        detail: `Ate 1 ${item.name} (${item.quantity} → ${quantityAfter})`,
      });
      return itemWithJoins(id, session);
    });
    res.json(updated);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.get("/api/report", async (req, res) => {
  try {
    const parsed = parseReportQuery(req.query);
    const pipeline = [
      { $match: parsed.match },
      ...itemLookups,
      {
        $facet: {
          items: [{ $sort: { expiresOn: 1, name: 1 } }],
          stats: [
            {
              $group: {
                _id: null,
                itemCount: { $sum: 1 },
                eatenCount: {
                  $sum: { $cond: [{ $eq: ["$status", "eaten"] }, 1, 0] },
                },
                expiredCount: {
                  $sum: { $cond: [{ $eq: ["$status", "expired"] }, 1, 0] },
                },
                trashedCount: {
                  $sum: { $cond: [{ $eq: ["$status", "trashed"] }, 1, 0] },
                },
                inFridgeCount: {
                  $sum: { $cond: [{ $eq: ["$status", "in-fridge"] }, 1, 0] },
                },
                avgShelfDays: {
                  $avg: {
                    $dateDiff: {
                      startDate: { $dateFromString: { dateString: "$addedDate" } },
                      endDate: { $dateFromString: { dateString: "$expiresOn" } },
                      unit: "day",
                    },
                  },
                },
              },
            },
          ],
        },
      },
    ];

    const [result] = await getDb().collection("items").aggregate(pipeline).toArray();
    const stats = result.stats[0] || {
      itemCount: 0,
      eatenCount: 0,
      expiredCount: 0,
      trashedCount: 0,
      inFridgeCount: 0,
      avgShelfDays: 0,
    };
    const total = stats.itemCount || 0;
    const wasted = (stats.expiredCount || 0) + (stats.trashedCount || 0);
    const pct = (part) => (total ? Number(((part / total) * 100).toFixed(1)) : 0);

    res.json({
      filters: {
        from: parsed.from,
        to: parsed.to,
        roommateId: parsed.roommateId,
        categoryId: parsed.categoryId,
        fridgeId: parsed.fridgeId,
        status: parsed.status,
      },
      items: result.items,
      stats: {
        itemCount: total,
        eatenPct: pct(stats.eatenCount || 0),
        wastedPct: pct(wasted),
        inFridgePct: pct(stats.inFridgeCount || 0),
        avgShelfDays: Number((stats.avgShelfDays || 0).toFixed(1)),
      },
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.get("/api/explain/report", async (req, res) => {
  try {
    const parsed = parseReportQuery(req.query);
    const explain = await getDb().collection("items").find(parsed.match).explain("executionStats");
    res.json({
      match: parsed.match,
      indexUsed:
        explain.queryPlanner?.winningPlan?.inputStage?.indexName ||
        explain.queryPlanner?.winningPlan?.indexName ||
        JSON.stringify(explain.queryPlanner?.winningPlan?.stage),
      isolation: SNAPSHOT_OPTIONS.readConcern.level,
      explain,
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

async function start() {
  try {
    const db = await connectDb();
    await seedIfEmpty(db);
    console.log("MongoDB connected (" + (process.env.DB_NAME || "cs348") + ")");
  } catch (err) {
    setMongoStatus("not connected");
    console.log("MongoDB error:", err.message);
  }

  app.listen(PORT, () => {
    console.log("Express server running on http://localhost:" + PORT);
  });
}

start();
