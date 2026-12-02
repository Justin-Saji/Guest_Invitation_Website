import { useEffect, useMemo, useState } from "react";
import "./App.css";

// Leave VITE_API_URL empty in development (Vite proxies /api to Flask).
const API = `${import.meta.env.VITE_API_URL || ""}/api/families`;
const EMPTY = { family_name: "", guest_names: "", guest_count: 1, phone: "", notes: "" };

export default function App() {
  const [families, setFamilies] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadFamilies() {
    try {
      const res = await fetch(API);
      if (!res.ok) throw new Error();
      setFamilies(await res.json());
      setError("");
    } catch {
      setError("Can't reach the server. Check that the Flask backend is running.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFamilies();
  }, []);

  const totalGuests = useMemo(
    () => families.reduce((sum, f) => sum + f.guest_count, 0),
    [families]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return families;
    return families.filter((f) =>
      [f.family_name, f.guest_names, f.phone].some((v) => v.toLowerCase().includes(q))
    );
  }, [families, search]);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function resetForm() {
    setForm(EMPTY);
    setEditingId(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(editingId ? `${API}/${editingId}` : API, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Couldn't save this family.");
        return;
      }
      resetForm();
      setError("");
      await loadFamilies();
    } catch {
      setError("Can't reach the server. Try again.");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(family) {
    setEditingId(family.id);
    setForm({
      family_name: family.family_name,
      guest_names: family.guest_names,
      guest_count: family.guest_count,
      phone: family.phone,
      notes: family.notes,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(family) {
    if (!window.confirm(`Remove the ${family.family_name} family from the guest list?`)) return;
    try {
      const res = await fetch(`${API}/${family.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      if (editingId === family.id) resetForm();
      await loadFamilies();
    } catch {
      setError("Couldn't remove this family. Try again.");
    }
  }

  return (
    <div className="page">
      <header className="masthead">
        <div className="masthead-text">
          <h1>Wedding guest list</h1>
          <p>Add each family once, with the people coming and how many seats to set.</p>
        </div>
        <div className="totals">
          <div className="total">
            <span className="total-num">{totalGuests}</span>
            <span className="total-label">guests</span>
          </div>
          <div className="total">
            <span className="total-num">{families.length}</span>
            <span className="total-label">families</span>
          </div>
        </div>
      </header>

      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}

      <main className="layout">
        <form className="panel form" onSubmit={handleSubmit}>
          <h2>{editingId ? "Edit family" : "Add a family"}</h2>

          <label>
            Family name
            <input name="family_name" value={form.family_name} onChange={handleChange} placeholder="e.g. Saji Family" required />
          </label>

          <label>
            Guest names
            <textarea name="guest_names" rows="3" value={form.guest_names} onChange={handleChange} placeholder="One name per line, or separated by commas" />
          </label>

          <div className="row">
            <label>
              Number of guests
              <input type="number" min="1" name="guest_count" value={form.guest_count} onChange={handleChange} required />
            </label>
            <label>
              Phone
              <input name="phone" value={form.phone} onChange={handleChange} placeholder="Optional" />
            </label>
          </div>

          <label>
            Notes
            <input name="notes" value={form.notes} onChange={handleChange} placeholder="e.g. Travelling from Dubai" />
          </label>

          <div className="actions">
            <button type="submit" className="btn primary" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Save changes" : "Add family"}
            </button>
            {editingId && (
              <button type="button" className="btn" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>

        <section className="list">
          <input
            className="search"
            type="search"
            placeholder="Search by family, guest or phone"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search guests"
          />

          {loading && <p className="empty">Loading guest list...</p>}
          {!loading && families.length === 0 && !error && (
            <p className="empty">No families yet. Add the first one using the form.</p>
          )}
          {!loading && families.length > 0 && visible.length === 0 && (
            <p className="empty">No family matches "{search}".</p>
          )}

          {visible.map((f) => (
            <article key={f.id} className={`family ${editingId === f.id ? "editing" : ""}`}>
              <div className="family-count">{f.guest_count}</div>
              <div className="family-body">
                <h3>{f.family_name}</h3>
                {f.guest_names && <p className="names">{f.guest_names}</p>}
                {(f.phone || f.notes) && (
                  <p className="meta">{[f.phone, f.notes].filter(Boolean).join(" | ")}</p>
                )}
              </div>
              <div className="family-actions">
                <button className="btn small" onClick={() => startEdit(f)}>Edit</button>
                <button className="btn small danger" onClick={() => handleDelete(f)}>Delete</button>
              </div>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
