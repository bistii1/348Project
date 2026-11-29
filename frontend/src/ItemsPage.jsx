import { useEffect, useState } from "react";
import { fetchList } from "./api.js";

const STATUSES = [
  { value: "in-fridge", label: "In fridge" },
  { value: "eaten", label: "Eaten" },
  { value: "expired", label: "Expired" },
  { value: "trashed", label: "Trashed" },
];

const emptyForm = {
  name: "",
  roommateId: "",
  categoryId: "",
  fridgeId: "",
  quantity: 1,
  addedDate: "",
  expiresOn: "",
  status: "in-fridge",
  notes: "",
};

function statusLabel(value) {
  return STATUSES.find((s) => s.value === value)?.label || value;
}

export default function ItemsPage() {
  const [items, setItems] = useState([]);
  const [roommates, setRoommates] = useState([]);
  const [categories, setCategories] = useState([]);
  const [fridges, setFridges] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    const [nextItems, nextRoommates, nextCategories, nextFridges] = await Promise.all([
      fetchList("/api/items"),
      fetchList("/api/roommates"),
      fetchList("/api/categories"),
      fetchList("/api/fridges"),
    ]);
    setItems(nextItems);
    setRoommates(nextRoommates);
    setCategories(nextCategories);
    setFridges(nextFridges);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function startEdit(item) {
    setEditingId(item._id);
    setForm({
      name: item.name,
      roommateId: String(item.roommateId),
      categoryId: String(item.categoryId),
      fridgeId: String(item.fridgeId),
      quantity: item.quantity,
      addedDate: item.addedDate,
      expiresOn: item.expiresOn,
      status: item.status,
      notes: item.notes || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
  }

  async function save(event) {
    event.preventDefault();
    setError("");
    const payload = { ...form, quantity: Number(form.quantity) };
    const url = editingId ? `/api/items/${editingId}` : "/api/items";
    const res = await fetch(url, {
      method: editingId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not save item");
      return;
    }
    resetForm();
    await load();
  }

  async function remove(id) {
    if (!window.confirm("Delete this fridge claim?")) return;
    const res = await fetch(`/api/items/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not delete item");
      return;
    }
    if (editingId === id) resetForm();
    await load();
  }

  async function consume(id) {
    setError("");
    const res = await fetch(`/api/items/${id}/consume`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not eat this item");
      return;
    }
    await load();
  }

  return (
    <>
      <section className="panel">
        <h2>{editingId ? "Edit fridge item" : "Claim a fridge item"}</h2>
        <form onSubmit={save}>
          <div className="grid">
            <label className="wide">
              Food
              <input name="name" value={form.name} onChange={updateField} required />
            </label>
            <label>
              Roommate
              <select name="roommateId" value={form.roommateId} onChange={updateField} required>
                <option value="">Who bought it?</option>
                {roommates.map((person) => (
                  <option key={person._id} value={person._id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Category
              <select name="categoryId" value={form.categoryId} onChange={updateField} required>
                <option value="">Select a category</option>
                {categories.map((category) => (
                  <option key={category._id} value={category._id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Fridge
              <select name="fridgeId" value={form.fridgeId} onChange={updateField} required>
                <option value="">Select a fridge</option>
                {fridges.map((fridge) => (
                  <option key={fridge._id} value={fridge._id}>
                    {fridge.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quantity
              <input
                type="number"
                min="1"
                name="quantity"
                value={form.quantity}
                onChange={updateField}
                required
              />
            </label>
            <label>
              Added
              <input type="date" name="addedDate" value={form.addedDate} onChange={updateField} required />
            </label>
            <label>
              Expires
              <input type="date" name="expiresOn" value={form.expiresOn} onChange={updateField} required />
            </label>
            <label>
              Status
              <select name="status" value={form.status} onChange={updateField} required>
                {STATUSES.map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="wide">
              Notes
              <textarea name="notes" value={form.notes} onChange={updateField} />
            </label>
          </div>
          {error && <p className="form-error">{error}</p>}
          <div className="actions">
            <button type="submit">{editingId ? "Save changes" : "Add to fridge"}</button>
            {editingId && (
              <button type="button" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="panel">
        <h2>What's in the fridge</h2>
        {items.length === 0 ? (
          <p className="empty">No claims yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Food</th>
                <th>Owner</th>
                <th>Category</th>
                <th>Fridge</th>
                <th>Expires</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item._id}>
                  <td>
                    <strong>{item.name}</strong>
                    <div>
                      qty {item.quantity}
                      {item.notes ? ` · ${item.notes}` : ""}
                    </div>
                  </td>
                  <td>{item.roommate ? item.roommate.name : "—"}</td>
                  <td>{item.category ? item.category.name : "—"}</td>
                  <td>{item.fridge ? item.fridge.name : "—"}</td>
                  <td>{item.expiresOn}</td>
                  <td>
                    <span className={`pill pill-${item.status}`}>{statusLabel(item.status)}</span>
                  </td>
                  <td>
                    <div className="row-actions">
                      {item.status === "in-fridge" && item.quantity > 0 && (
                        <button type="button" onClick={() => consume(item._id)}>
                          Ate 1
                        </button>
                      )}
                      <button type="button" onClick={() => startEdit(item)}>
                        Edit
                      </button>
                      <button type="button" className="danger" onClick={() => remove(item._id)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
