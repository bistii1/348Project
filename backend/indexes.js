/**
 * Indexes used by Fridge Claim. Each one maps to a real query in the app.
 * MongoDB can use an index when the query’s equality/range fields match
 * a prefix of the index keys (ESR: equality, then sort, then range).
 */
const INDEXES = [
  {
    collection: "roommates",
    spec: { name: 1 },
    options: { name: "roommates_by_name" },
    supports: "GET /api/roommates — Fridge and Report roommate dropdowns, sorted by name",
  },
  {
    collection: "roommates",
    spec: { email: 1 },
    options: { unique: true, name: "roommates_email_unique" },
    supports: "Unique roommate emails so two people cannot share a login-style key",
  },
  {
    collection: "categories",
    spec: { name: 1 },
    options: { unique: true, name: "categories_by_name" },
    supports: "GET /api/categories — category dropdowns on Fridge and Report",
  },
  {
    collection: "fridges",
    spec: { name: 1 },
    options: { unique: true, name: "fridges_by_name" },
    supports: "GET /api/fridges — fridge dropdowns on Fridge and Report",
  },
  {
    collection: "items",
    spec: { roommateId: 1, categoryId: 1, fridgeId: 1, status: 1, expiresOn: 1 },
    options: { name: "items_report_filters" },
    supports:
      "GET /api/report — waste report $match on roommate, category, fridge, status, then expiry range",
  },
  {
    collection: "items",
    spec: { expiresOn: 1, name: 1 },
    options: { name: "items_list_by_expiry" },
    supports: "GET /api/items — fridge list sorted by expiry date then name",
  },
  {
    collection: "activityLogs",
    spec: { createdAt: -1 },
    options: { name: "activity_recent" },
    supports: "GET /api/activity — Stage 3 transaction log, newest first",
  },
];

async function ensureIndexes(db) {
  for (const index of INDEXES) {
    await db.collection(index.collection).createIndex(index.spec, index.options);
  }
}

module.exports = { INDEXES, ensureIndexes };
