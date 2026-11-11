import { useEffect, useState } from "react";

const STATUSES = [
  { value: "in-fridge", label: "In fridge" },
  { value: "eaten", label: "Eaten" },
  { value: "expired", label: "Expired" },
  { value: "trashed", label: "Trashed" },
];

function statusLabel(value) {
  return STATUSES.find((s) => s.value === value)?.label || value;
}

export default function ReportPage() {
  const [roommates, setRoommates] = useState([]);
  const [categories, setCategories] = useState([]);
  const [fridges, setFridges] = useState([]);
  const [filters, setFilters] = useState({
    from: "2026-11-01",
    to: "2026-11-30",
    roommateId: "",
    categoryId: "",
    fridgeId: "",
    status: "",
  });
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  async function loadLookups() {
    const [roommateRes, categoryRes, fridgeRes] = await Promise.all([
      fetch("/api/roommates"),
      fetch("/api/categories"),
      fetch("/api/fridges"),
    ]);
    setRoommates(await roommateRes.json());
    setCategories(await categoryRes.json());
    setFridges(await fridgeRes.json());
  }

  async function runReport(nextFilters = filters) {
    const params = new URLSearchParams();
    if (nextFilters.from) params.set("from", nextFilters.from);
    if (nextFilters.to) params.set("to", nextFilters.to);
    if (nextFilters.roommateId) params.set("roommateId", nextFilters.roommateId);
    if (nextFilters.categoryId) params.set("categoryId", nextFilters.categoryId);
    if (nextFilters.fridgeId) params.set("fridgeId", nextFilters.fridgeId);
    if (nextFilters.status) params.set("status", nextFilters.status);
    const res = await fetch(`/api/report?${params.toString()}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not load report");
      return;
    }
    setError("");
    setReport(data);
  }

  useEffect(() => {
    loadLookups()
      .then(() => runReport())
      .catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateFilter(event) {
    const { name, value } = event.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  }

  function submit(event) {
    event.preventDefault();
    runReport(filters);
  }

  return (
    <>
      <section className="panel">
        <h2>Filter by expiry window, roommate, and category</h2>
        <form className="filters" onSubmit={submit}>
          <label>
            Expires from
            <input type="date" name="from" value={filters.from} onChange={updateFilter} />
          </label>
          <label>
            Expires to
            <input type="date" name="to" value={filters.to} onChange={updateFilter} />
          </label>
          <label>
            Roommate
            <select name="roommateId" value={filters.roommateId} onChange={updateFilter}>
              <option value="">All roommates</option>
              {roommates.map((person) => (
                <option key={person._id} value={person._id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Category
            <select name="categoryId" value={filters.categoryId} onChange={updateFilter}>
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Fridge
            <select name="fridgeId" value={filters.fridgeId} onChange={updateFilter}>
              <option value="">All fridges</option>
              {fridges.map((fridge) => (
                <option key={fridge._id} value={fridge._id}>
                  {fridge.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select name="status" value={filters.status} onChange={updateFilter}>
              <option value="">All statuses</option>
              {STATUSES.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
          </label>
          <div className="actions wide">
            <button type="submit">Run report</button>
          </div>
        </form>
        {error && <p className="form-error">{error}</p>}
      </section>

      {report && (
        <>
          <section className="stats">
            <div className="stat">
              <span>Items</span>
              <strong>{report.stats.itemCount}</strong>
            </div>
            <div className="stat">
              <span>Eaten</span>
              <strong>{report.stats.eatenPct}%</strong>
            </div>
            <div className="stat">
              <span>Wasted</span>
              <strong>{report.stats.wastedPct}%</strong>
            </div>
            <div className="stat">
              <span>Avg shelf life</span>
              <strong>{report.stats.avgShelfDays} days</strong>
            </div>
          </section>

          <section className="panel">
            <h2>Matching claims</h2>
            {report.items.length === 0 ? (
              <p className="empty">No items match these filters.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Food</th>
                    <th>Roommate</th>
                    <th>Category</th>
                    <th>Fridge</th>
                    <th>Expires</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {report.items.map((item) => (
                    <tr key={item._id}>
                      <td>
                        {item.name} <span className="qty">×{item.quantity}</span>
                      </td>
                      <td>{item.roommate ? item.roommate.name : "—"}</td>
                      <td>{item.category ? item.category.name : "—"}</td>
                      <td>{item.fridge ? item.fridge.name : "—"}</td>
                      <td>{item.expiresOn}</td>
                      <td>
                        <span className={`pill pill-${item.status}`}>{statusLabel(item.status)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </>
  );
}
