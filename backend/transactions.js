const { getClient } = require("./db");

/**
 * MongoDB multi-document transactions use snapshot isolation.
 *
 * Snapshot: the transaction sees a consistent view of the data from when
 * it started. It does not see dirty writes from other users, and two
 * roommates cannot both consume the last yogurt (the second writer
 * conflicts and the driver retries or the quantity check fails).
 *
 * Atlas replica sets support this. Isolation is set explicitly so it
 * shows up in the Stage 3 demo.
 */
const SNAPSHOT_OPTIONS = {
  readConcern: { level: "snapshot" },
  writeConcern: { w: "majority" },
  readPreference: "primary",
};

async function runInSnapshotTransaction(work) {
  const session = getClient().startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    }, SNAPSHOT_OPTIONS);
    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = { runInSnapshotTransaction, SNAPSHOT_OPTIONS };
