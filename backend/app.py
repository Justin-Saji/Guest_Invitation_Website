import os
import sqlite3
from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

DB_PATH = os.environ.get("DB_PATH", os.path.join(os.path.dirname(__file__), "guests.db"))


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    conn.execute(
        """CREATE TABLE IF NOT EXISTS families (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            family_name TEXT NOT NULL,
            guest_names TEXT NOT NULL DEFAULT '',
            guest_count INTEGER NOT NULL DEFAULT 1,
            phone TEXT NOT NULL DEFAULT '',
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )"""
    )
    conn.commit()
    conn.close()


def validate(data):
    name = (data.get("family_name") or "").strip()
    if not name:
        return None, "Enter the family name."
    try:
        count = int(data.get("guest_count"))
    except (TypeError, ValueError):
        return None, "Number of guests must be a whole number."
    if count < 1:
        return None, "Number of guests must be at least 1."
    return {
        "family_name": name,
        "guest_names": (data.get("guest_names") or "").strip(),
        "guest_count": count,
        "phone": (data.get("phone") or "").strip(),
        "notes": (data.get("notes") or "").strip(),
    }, None


def fetch_one(conn, family_id):
    row = conn.execute("SELECT * FROM families WHERE id = ?", (family_id,)).fetchone()
    return dict(row) if row else None


# READ (all)
@app.get("/api/families")
def list_families():
    conn = get_db()
    rows = conn.execute("SELECT * FROM families ORDER BY family_name COLLATE NOCASE").fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


# CREATE
@app.post("/api/families")
def create_family():
    clean, error = validate(request.get_json(silent=True) or {})
    if error:
        return jsonify({"error": error}), 400
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO families (family_name, guest_names, guest_count, phone, notes) VALUES (?, ?, ?, ?, ?)",
        (clean["family_name"], clean["guest_names"], clean["guest_count"], clean["phone"], clean["notes"]),
    )
    conn.commit()
    created = fetch_one(conn, cur.lastrowid)
    conn.close()
    return jsonify(created), 201


# READ (one)
@app.get("/api/families/<int:family_id>")
def get_family(family_id):
    conn = get_db()
    family = fetch_one(conn, family_id)
    conn.close()
    if not family:
        return jsonify({"error": "Family not found."}), 404
    return jsonify(family)


# UPDATE
@app.put("/api/families/<int:family_id>")
def update_family(family_id):
    clean, error = validate(request.get_json(silent=True) or {})
    if error:
        return jsonify({"error": error}), 400
    conn = get_db()
    if not fetch_one(conn, family_id):
        conn.close()
        return jsonify({"error": "Family not found."}), 404
    conn.execute(
        "UPDATE families SET family_name=?, guest_names=?, guest_count=?, phone=?, notes=? WHERE id=?",
        (clean["family_name"], clean["guest_names"], clean["guest_count"], clean["phone"], clean["notes"], family_id),
    )
    conn.commit()
    updated = fetch_one(conn, family_id)
    conn.close()
    return jsonify(updated)


# DELETE
@app.delete("/api/families/<int:family_id>")
def delete_family(family_id):
    conn = get_db()
    if not fetch_one(conn, family_id):
        conn.close()
        return jsonify({"error": "Family not found."}), 404
    conn.execute("DELETE FROM families WHERE id = ?", (family_id,))
    conn.commit()
    conn.close()
    return jsonify({"deleted": family_id})


init_db()

if __name__ == "__main__":
    app.run(debug=True, port=5000)
