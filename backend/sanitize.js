const { ObjectId } = require("mongodb");

const STATUSES = ["in-fridge", "eaten", "expired", "trashed"];

/**
 * NoSQL / “SQL injection” protection.
 *
 * MongoDB’s Node driver does not build queries by concatenating strings
 * (the SQL equivalent of prepared statements: values are sent as BSON).
 * We still must reject operator objects such as { "$gt": "" } that a client
 * could put in JSON or query params, and we allow-list fields/types.
 */
function rejectOperators(value, field) {
  if (value !== null && typeof value === "object") {
    const err = new Error(
      `${field} cannot be an object. This blocks NoSQL operator injection such as { "$gt": "" }.`,
    );
    err.status = 400;
    throw err;
  }
}

function asString(value, field, { required = false } = {}) {
  rejectOperators(value, field);
  if (value == null || value === "") {
    if (required) {
      const err = new Error(`${field} is required`);
      err.status = 400;
      throw err;
    }
    return "";
  }
  if (typeof value !== "string" && typeof value !== "number") {
    const err = new Error(`${field} must be a string`);
    err.status = 400;
    throw err;
  }
  return String(value).trim();
}

function asDate(value, field, { required = false } = {}) {
  const text = asString(value, field, { required });
  if (!text) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const err = new Error(`${field} must be YYYY-MM-DD`);
    err.status = 400;
    throw err;
  }
  return text;
}

function asObjectId(value, field) {
  const text = asString(value, field, { required: true });
  if (!ObjectId.isValid(text)) {
    const err = new Error(`${field} is required and must be a valid id`);
    err.status = 400;
    throw err;
  }
  return new ObjectId(text);
}

function asOptionalObjectId(value, field) {
  const text = asString(value, field);
  if (!text) return null;
  return asObjectId(text, field);
}

function asStatus(value, { required = true, allowEmpty = false } = {}) {
  const text = asString(value, "Status", { required: required && !allowEmpty });
  if (!text && allowEmpty) return "";
  if (!STATUSES.includes(text)) {
    const err = new Error("Status must be in-fridge, eaten, expired, or trashed");
    err.status = 400;
    throw err;
  }
  return text;
}

function asQuantity(value) {
  rejectOperators(value, "Quantity");
  const quantity = Number(value);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    const err = new Error("Quantity must be a positive number");
    err.status = 400;
    throw err;
  }
  return quantity;
}

function parseItemBody(body) {
  const name = asString(body.name, "Food name", { required: true });
  const notes = asString(body.notes, "Notes");
  const addedDate = asDate(body.addedDate, "Added date", { required: true });
  const expiresOn = asDate(body.expiresOn, "Expiry date", { required: true });
  if (expiresOn < addedDate) {
    const err = new Error("Expiry date cannot be before the added date");
    err.status = 400;
    throw err;
  }

  return {
    name,
    notes,
    addedDate,
    expiresOn,
    status: asStatus(body.status),
    quantity: asQuantity(body.quantity),
    roommateId: asObjectId(body.roommateId, "Roommate"),
    categoryId: asObjectId(body.categoryId, "Category"),
    fridgeId: asObjectId(body.fridgeId, "Fridge"),
  };
}

function parseReportQuery(query) {
  const from = asDate(query.from, "Expires from");
  const to = asDate(query.to, "Expires to");
  const roommateId = asOptionalObjectId(query.roommateId, "Roommate");
  const categoryId = asOptionalObjectId(query.categoryId, "Category");
  const fridgeId = asOptionalObjectId(query.fridgeId, "Fridge");
  const status = asStatus(query.status, { required: false, allowEmpty: true });

  const match = {};
  if (from || to) {
    match.expiresOn = {};
    if (from) match.expiresOn.$gte = from;
    if (to) match.expiresOn.$lte = to;
  }
  if (roommateId) match.roommateId = roommateId;
  if (categoryId) match.categoryId = categoryId;
  if (fridgeId) match.fridgeId = fridgeId;
  if (status) match.status = status;

  return {
    from,
    to,
    roommateId: roommateId ? String(roommateId) : "",
    categoryId: categoryId ? String(categoryId) : "",
    fridgeId: fridgeId ? String(fridgeId) : "",
    status,
    match,
  };
}

module.exports = {
  STATUSES,
  asObjectId,
  parseItemBody,
  parseReportQuery,
};
