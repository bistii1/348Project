const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const express = require("express");
const cors = require("cors");
const { ObjectId } = require("mongodb");
const { connectDb, getDb, getMongoStatus, setMongoStatus } = require("./db");
const { seedIfEmpty } = require("./seed");

const app = express();
const PORT = 5001;
const STATUSES = ["in-fridge", "eaten", "expired", "trashed"];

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

function parseObjectId(value, field) {
  if (!value || !ObjectId.isValid(value)) {
    const err = new Error(`${field} is required and must be a valid id`);
    err.status = 400;
    throw err;
  }
  return new ObjectId(value);
}

function parseItemBody(body) {
  const name = String(body.name || "").trim();
  const notes = String(body.notes || "").trim();
  const addedDate = String(body.addedDate || "").trim();
  const expiresOn = String(body.expiresOn || "").trim();
  const status = String(body.status || "").trim();
  const quantity = Number(body.quantity);

  if (!name) {
    const err = new Error("Food name is required");
    err.status = 400;
    throw err;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(addedDate) || !/^\d{4}-\d{2}-\d{2}$/.test(expiresOn)) {
    const err = new Error("Dates must be YYYY-MM-DD");
    err.status = 400;
    throw err;
  }
  if (expiresOn < addedDate) {
    const err = new Error("Expiry date cannot be before the added date");
    err.status = 400;
    throw err;
  }
  if (!STATUSES.includes(status)) {
    const err = new Error("Status must be in-fridge, eaten, expired, or trashed");
    err.status = 400;
    throw err;
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    const err = new Error("Quantity must be a positive number");
    err.status = 400;
    throw err;
  }

  return {
    name,
    notes,
    addedDate,
    expiresOn,
    status,
    quantity,
    roommateId: parseObjectId(body.roommateId, "Roommate"),
    categoryId: parseObjectId(body.categoryId, "Category"),
    fridgeId: parseObjectId(body.fridgeId, "Fridge"),
  };
}

async function itemWithJoins(id) {
  const rows = await getDb()
    .collection("items")
    .aggregate([{ $match: { _id: id } }, ...itemLookups])
    .toArray();
  return rows[0] || null;
}

app.get("/api/hello", (_req, res) => {
  res.json({
    message: "Hello World",
    stack: "MongoDB, Express.js, React, Node.js",
    mongo: getMongoStatus(),
    app: "Fridge Claim",
  });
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
    const result = await getDb().collection("items").insertOne(doc);
    res.status(201).json(await itemWithJoins(result.insertedId));
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.put("/api/items/:id", async (req, res) => {
  try {
    const id = parseObjectId(req.params.id, "Item id");
    const doc = parseItemBody(req.body);
    const result = await getDb()
      .collection("items")
      .findOneAndUpdate({ _id: id }, { $set: doc }, { returnDocument: "after" });
    if (!result) {
      return res.status(404).json({ error: "Item not found" });
    }
    res.json(await itemWithJoins(id));
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.delete("/api/items/:id", async (req, res) => {
  try {
    const id = parseObjectId(req.params.id, "Item id");
    const result = await getDb().collection("items").deleteOne({ _id: id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: "Item not found" });
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.get("/api/report", async (req, res) => {
  try {
    const { from, to, roommateId, categoryId, fridgeId, status } = req.query;
    const match = {};

    if (from || to) {
      match.expiresOn = {};
      if (from) match.expiresOn.$gte = String(from);
      if (to) match.expiresOn.$lte = String(to);
    }
    if (roommateId) match.roommateId = parseObjectId(roommateId, "Roommate");
    if (categoryId) match.categoryId = parseObjectId(categoryId, "Category");
    if (fridgeId) match.fridgeId = parseObjectId(fridgeId, "Fridge");
    if (status) {
      if (!STATUSES.includes(String(status))) {
        const err = new Error("Invalid status filter");
        err.status = 400;
        throw err;
      }
      match.status = String(status);
    }

    const pipeline = [
      { $match: match },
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
        from: from || "",
        to: to || "",
        roommateId: roommateId || "",
        categoryId: categoryId || "",
        fridgeId: fridgeId || "",
        status: status || "",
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
