import { useEffect, useState } from "react";
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  updateDoc,
  orderBy,
  query,
} from "firebase/firestore";
import { db } from "../firebase";

export default function SectionItems({
  tripId,
  section,
  onDeleteSection,
  onFocusMap,
}) {
  const [items, setItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(true);

  const [addingMode, setAddingMode] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");

  useEffect(() => {
    if (!tripId || !section?.id) return;

    const colRef = collection(
      db,
      "trips",
      tripId,
      "sections",
      section.id,
      "items"
    );
    const qy = query(colRef, orderBy("createdAt", "asc"));

    const unsub = onSnapshot(qy, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setItems(list);
      setLoadingItems(false);
    });

    return unsub;
  }, [tripId, section?.id]);

  async function toggleDone(it) {
    const ref = doc(
      db,
      "trips",
      tripId,
      "sections",
      section.id,
      "items",
      it.id
    );
    await updateDoc(ref, { done: !it.done });
  }

  async function removeItem(itemId) {
    const ref = doc(
      db,
      "trips",
      tripId,
      "sections",
      section.id,
      "items",
      itemId
    );
    await deleteDoc(ref);
  }

  async function saveNewItem() {
    const title = draftTitle.trim();
    if (!title) {
      setAddingMode(false);
      setDraftTitle("");
      return;
    }

    const colRef = collection(
      db,
      "trips",
      tripId,
      "sections",
      section.id,
      "items"
    );
    await addDoc(colRef, {
      title,
      done: false,
      createdAt: Date.now(),
    });

    setDraftTitle("");
    setAddingMode(false);
  }

  return (
    <div style={sx.wrap}>
      {loadingItems ? (
        <div style={sx.loadingText}>Loading…</div>
      ) : items.length === 0 ? (
        <div style={sx.emptyText}>No items yet.</div>
      ) : (
        <ul style={sx.list}>
          {items.map((it) => (
            <ItemRow
              key={it.id}
              it={it}
              onToggle={() => toggleDone(it)}
              onDelete={() => removeItem(it.id)}
              onFocusMap={onFocusMap}
            />
          ))}
        </ul>
      )}

      {addingMode ? (
        <div style={sx.addInlineRow}>
          <input
            style={sx.addInputInline}
            placeholder="New item…"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                saveNewItem();
              } else if (e.key === "Escape") {
                setAddingMode(false);
                setDraftTitle("");
              }
            }}
          />

          <button style={sx.addSaveBtn} onClick={saveNewItem} title="Add item">
            Add
          </button>
          <button
            style={sx.cancelBtn}
            onClick={() => {
              setAddingMode(false);
              setDraftTitle("");
            }}
            title="Cancel"
          >
            ✕
          </button>
        </div>
      ) : (
        <button
          style={sx.plusBtn}
          onClick={() => setAddingMode(true)}
          title="Add new item"
        >
          +
        </button>
      )}
    </div>
  );
}

function ItemRow({ it, onToggle, onDelete, onFocusMap }) {
  const [hover, setHover] = useState(false);

  return (
    <li
      style={sx.itemRowOuter}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div style={sx.itemRowInner}>
        <div style={sx.itemLeft}>
          <input
            type="checkbox"
            checked={!!it.done}
            onChange={onToggle}
            style={sx.checkbox}
          />
          <span
            onClick={() => {
              if (it.lat && it.lng && onFocusMap) {
                onFocusMap({ lat: it.lat, lng: it.lng });
              }
            }}
            title={it.lat && it.lng ? "Show on map" : ""}
            style={{
              ...sx.itemText,
              textDecoration: it.done ? "line-through" : "none",
              color: it.done ? "#9ca3af" : "#111827",
              cursor: it.lat && it.lng ? "pointer" : "default",
            }}
          >
            {it.title || "(untitled)"}
          </span>
        </div>

        {hover && (
          <button onClick={onDelete} style={sx.trashBtn} title="Delete item">
            🗑
          </button>
        )}
      </div>
    </li>
  );
}

const sx = {
  wrap: {
    display: "grid",
    gap: 12,
    marginBottom: 16,
  },

  loadingText: {
    fontSize: 14,
    color: "#6b7280",
  },

  emptyText: {
    fontSize: 14,
    color: "#6b7280",
  },

  list: {
    listStyle: "none",
    margin: 0,
    padding: 0,
    display: "grid",
    gap: 8,
  },

  itemRowOuter: {
    padding: "4px 0",
    borderBottom: "1px solid #e5e7eb",
  },

  itemRowInner: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },

  itemLeft: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    cursor: "pointer",
    flex: 1,
  },

  checkbox: {
    width: 20,
    height: 20,
    cursor: "pointer",
  },

  itemText: {
    fontSize: 16,
    fontWeight: 500,
    lineHeight: 1.4,
    color: "#111827",
    wordBreak: "break-word",
  },

  trashBtn: {
    background: "transparent",
    border: "none",
    cursor: "pointer",
    fontSize: 16,
    lineHeight: 1,
    color: "#dc2626",
    padding: 4,
  },

  plusBtn: {
    background: "#fff",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    padding: "10px 12px",
    fontSize: 18,
    fontWeight: 600,
    lineHeight: 1,
    cursor: "pointer",
    textAlign: "center",
    width: "100%",
  },

  addInlineRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },

  addInputInline: {
    flex: "1 1 auto",
    minWidth: 0,
    padding: "10px 12px",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    fontSize: 14,
    outline: "none",
  },

  addSaveBtn: {
    border: "1px solid #3B82F6",
    background: "#3B82F6",
    color: "#fff",
    borderRadius: 8,
    padding: "8px 12px",
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
  },

  cancelBtn: {
    border: "1px solid #e5e7eb",
    background: "#fff",
    color: "#111827",
    borderRadius: 8,
    padding: "8px 10px",
    lineHeight: 1,
    fontSize: 14,
    fontWeight: 500,
    cursor: "pointer",
  },
};
