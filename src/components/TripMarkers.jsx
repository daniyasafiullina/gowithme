import { useEffect, useState, useMemo } from "react";
import { Marker, Popup, useMapEvents } from "react-leaflet";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "../firebase";

export default function TripMarkers({ tripId }) {
  const [markers, setMarkers] = useState([]);
  const [draft, setDraft] = useState(null);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const ref = collection(db, "trips", tripId, "markers");
    const q = query(ref, orderBy("createdAt", "asc"));
    const unsub = onSnapshot(q, (snap) => {
      setMarkers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [tripId]);

  useMapEvents({
    click(e) {
      setDraft({ lat: e.latlng.lat, lng: e.latlng.lng });
      setTitle("");
      setNotes("");
    },
  });

  const canSave = useMemo(() => title.trim().length > 0, [title]);

  const save = async () => {
    if (!draft || !canSave) return;
    setSaving(true);
    try {
      const ref = collection(db, "trips", tripId, "markers");
      await addDoc(ref, {
        title: title.trim(),
        notes: notes.trim(),
        lat: draft.lat,
        lng: draft.lng,
        createdAt: Date.now(),
        createdBy: auth.currentUser?.uid || null,
      });
      setDraft(null);
      setTitle("");
      setNotes("");
    } finally {
      setSaving(false);
    }
  };

  const cancelDraft = () => {
    setDraft(null);
    setTitle("");
    setNotes("");
  };

  const onDragEnd = async (markerId, latlng) => {
    try {
      await updateDoc(doc(db, "trips", tripId, "markers", markerId), {
        lat: latlng.lat,
        lng: latlng.lng,
        updatedAt: Date.now(),
      });

      setMarkers((prev) =>
        prev.map((m) =>
          m.id === markerId ? { ...m, lat: latlng.lat, lng: latlng.lng } : m
        )
      );
    } catch (err) {
      console.error("Failed to update marker position:", err);
    }
  };

  const remove = async (markerId) => {
    if (!confirm("Delete this marker?")) return;
    await deleteDoc(doc(db, "trips", tripId, "markers", markerId));
  };

  return (
    <>
      {markers.map((m) => (
        <Marker key={m.id} position={[m.lat, m.lng]}>
          <Popup>
            <div style={{ minWidth: 100 }}>
              <div style={{ fontWeight: 700 }}>{m.title || "Untitled"}</div>
              {m.notes && (
                <div style={{ marginTop: 4, color: "#6b7280" }}>{m.notes}</div>
              )}
              <div style={{ marginTop: 8, fontSize: 12, color: "#6b7280" }}>
                {m.lat.toFixed(5)}, {m.lng.toFixed(5)}
              </div>
              <button
                onClick={() => remove(m.id)}
                style={{
                  marginTop: 8,
                  padding: "6px 10px",
                  borderRadius: 8,
                  border: "1px solid #dc2626",
                  background: "#ef4444",
                  color: "white",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Delete
              </button>
            </div>
          </Popup>
        </Marker>
      ))}

      {draft && (
        <Marker position={[draft.lat, draft.lng]}>
          <Popup onClose={cancelDraft}>
            <div style={{ minWidth: 220 }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>New place</div>
              <input
                placeholder="Title (required)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{
                  width: "100%",
                  padding: 8,
                  border: "1px solid #e5e7eb",
                  borderRadius: 8,
                  marginBottom: 8,
                }}
                autoFocus
              />
              <textarea
                placeholder="Notes (optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                style={{
                  width: "100%",
                  minHeight: 50,
                  padding: 8,
                  border: "1px solid #e5e7eb",
                  borderRadius: 8,
                }}
              />
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  marginTop: 8,
                  justifyContent: "flex-end",
                }}
              >
                <button
                  onClick={cancelDraft}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 8,
                    border: "1px solid #e5e7eb",
                    background: "#fff",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  disabled={!canSave || saving}
                  onClick={save}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 8,
                    border: "1px solid #1d4ed8",
                    background: canSave ? "#2563eb" : "#93c5fd",
                    color: "white",
                    fontWeight: 700,
                    cursor: canSave ? "pointer" : "default",
                  }}
                >
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
              <div style={{ marginTop: 6, fontSize: 12, color: "#6b7280" }}>
                Drag the pin after saving to fine-tune the position.
              </div>
            </div>
          </Popup>
        </Marker>
      )}
    </>
  );
}
