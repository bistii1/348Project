import { useEffect, useState } from "react";

export default function Stage3Page() {
  const [indexes, setIndexes] = useState(null);
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState("");

  async function load() {
    const [indexRes, logRes] = await Promise.all([fetch("/api/indexes"), fetch("/api/activity")]);
    const indexData = await indexRes.json();
    const logData = await logRes.json();
    if (!indexRes.ok) throw new Error(indexData.error || "Could not load indexes");
    if (!logRes.ok) throw new Error(logData.error || "Could not load activity");
    setIndexes(indexData);
    setLogs(logData);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  return (
    <>
      <section className="panel">
        <h2>Injection protection</h2>
        <p className="copy">
          MongoDB’s Node driver sends values as BSON, not concatenated query strings (the
          prepared-statement equivalent). <code>backend/sanitize.js</code> still rejects operator
          objects like <code>{`{ "$gt": "" }`}</code>, allow-lists status, checks ObjectIds, and
          only then builds the filter. The report never copies <code>req.query</code> straight into
          <code>$match</code>.
        </p>
      </section>

      <section className="panel">
        <h2>Indexes</h2>
        <p className="copy">
          Created on startup in <code>backend/indexes.js</code>. Each one backs a real query:
          dropdowns, the waste report, the fridge list, or the activity log.
        </p>
        {indexes ? (
          <table>
            <thead>
              <tr>
                <th>Collection</th>
                <th>Index</th>
                <th>Used by</th>
              </tr>
            </thead>
            <tbody>
              {indexes.documented.map((index) => (
                <tr key={index.options.name}>
                  <td>{index.collection}</td>
                  <td>
                    <code>{index.options.name}</code>
                    <div>{JSON.stringify(index.spec)}</div>
                  </td>
                  <td>{index.supports}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="empty">Loading indexes…</p>
        )}
      </section>

      <section className="panel">
        <h2>Transactions · snapshot isolation</h2>
        <p className="copy">
          Create, update, delete, and <strong>Ate 1</strong> run in{" "}
          <code>runInSnapshotTransaction</code> (<code>backend/transactions.js</code>). Snapshot
          isolation means the transaction sees a consistent view and two roommates cannot both
          consume the last unit. The item change and the activity log commit together, or neither
          does.
        </p>
        {error && <p className="form-error">{error}</p>}
        {logs.length === 0 ? (
          <p className="empty">No activity yet. Add, edit, delete, or eat an item on Fridge.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>When</th>
                <th>Action</th>
                <th>Detail</th>
                <th>Isolation</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log._id}>
                  <td>{log.createdAt ? new Date(log.createdAt).toLocaleString() : "—"}</td>
                  <td>{log.action}</td>
                  <td>{log.detail}</td>
                  <td>{log.isolation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
