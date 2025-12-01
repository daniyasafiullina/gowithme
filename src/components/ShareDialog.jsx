import { useEffect, useState } from "react";
import {
  collection,
  doc,
  getDocs,
  query,
  where,
  setDoc,
  deleteDoc,
  getDoc,
} from "firebase/firestore";
import { db } from "../firebase";

export default function ShareDialog({
  tripId,
  ownerId,
  currentUserId,
  open,
  onClose,
}) {
  const [inviteEmail, setInviteEmail] = useState("");
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState("");

  const [members, setMembers] = useState([]);
  const [ownerEmail, setOwnerEmail] = useState("");

  useEffect(() => {
    async function loadMembers() {
      if (!open || !tripId) return;

      const membersCol = collection(db, "trips", tripId, "members");
      const snap = await getDocs(membersCol);
      const arr = [];

      for (const d of snap.docs) {
        const m = { uid: d.id, ...d.data() };
        try {
          const userDoc = await getDoc(doc(db, "users", d.id));
          if (userDoc.exists()) {
            m.email = userDoc.data().email || "";
            m.name = userDoc.data().name || "";
          }
        } catch (err) {
          console.warn("Couldn't fetch user doc for", d.id, err);
        }
        arr.push(m);
      }

      setMembers(arr);

      try {
        const ownerDoc = await getDoc(doc(db, "users", ownerId));
        if (ownerDoc.exists()) {
          setOwnerEmail(ownerDoc.data().email || ownerId);
        } else {
          setOwnerEmail(ownerId);
        }
      } catch (err) {
        console.warn("Couldn't fetch owner email:", err);
        setOwnerEmail(ownerId);
      }
    }

    loadMembers();
  }, [open, tripId, ownerId]);

  const iAmOwner = currentUserId === ownerId;

  async function handleAddMember(e) {
    e.preventDefault();
    setErr("");

    if (!inviteEmail.trim()) {
      setErr("Please enter an email.");
      return;
    }

    if (!iAmOwner) {
      setErr("Only the trip owner can invite.");
      return;
    }

    try {
      setAdding(true);

      const usersQ = query(
        collection(db, "users"),
        where("email", "==", inviteEmail.trim().toLowerCase())
      );
      const usersSnap = await getDocs(usersQ);

      if (usersSnap.empty) {
        setErr("No user with that email is registered.");
        setAdding(false);
        return;
      }

      const targetUserDoc = usersSnap.docs[0];
      const targetUid = targetUserDoc.id;

      await setDoc(doc(db, "trips", tripId, "members", targetUid), {
        uid: targetUid,
        role: "editor",
        addedAt: new Date(),
      });

      setMembers((prev) => [
        ...prev.filter((m) => m.uid !== targetUid),
        { uid: targetUid, role: "editor" },
      ]);

      setInviteEmail("");
      setAdding(false);
    } catch (e2) {
      console.error("handleAddMember error:", e2);
      setErr("Failed to add member.");
      setAdding(false);
    }
  }

  async function handleRemove(uidToKick) {
    if (!iAmOwner) {
      alert("Only the owner can remove collaborators.");
      return;
    }
    if (!confirm("Remove this collaborator from the trip?")) return;
    try {
      await deleteDoc(doc(db, "trips", tripId, "members", uidToKick));
      setMembers((prev) => prev.filter((m) => m.uid !== uidToKick));
    } catch (e3) {
      console.error("remove member error:", e3);
      alert("Failed to remove member.");
    }
  }

  if (!open) return null;

  return (
    <div style={sx.backdrop}>
      <div style={sx.modal}>
        <div style={sx.headerRow}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Share this trip</h2>
          <button style={sx.closeBtn} onClick={onClose}>
            ✕
          </button>
        </div>

        <div style={sx.section}>
          <div style={{ fontSize: 14, marginBottom: 4 }}>
            <strong>Trip owner:</strong>{" "}
            <span style={{ fontFamily: "monospace" }}>{ownerEmail}</span>
          </div>
          <div style={{ fontSize: 12, color: "#6b7280" }}>
            Anyone listed below can open this trip by URL and edit it.
          </div>
        </div>

        <div style={sx.section}>
          <div style={sx.subhead}>People with access</div>
          {members.length === 0 ? (
            <div style={sx.emptyBox}>No collaborators yet.</div>
          ) : (
            <ul style={sx.memberList}>
              {members.map((m) => (
                <li key={m.uid} style={sx.memberRow}>
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {m.name ? `${m.name} (${m.email})` : m.email || m.uid}
                    </div>
                    <div style={{ fontSize: 12, color: "#6b7280" }}>
                      role: {m.role || "editor"}
                    </div>
                  </div>
                  {iAmOwner && m.uid !== ownerId && (
                    <button
                      style={sx.removeBtn}
                      onClick={() => handleRemove(m.uid)}
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <form onSubmit={handleAddMember} style={sx.section}>
          <div style={sx.subhead}>Invite collaborator by email</div>
          <div style={sx.inviteRow}>
            <input
              style={sx.inviteInput}
              placeholder="friend@email.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
            />
            <button
              type="submit"
              disabled={adding || !iAmOwner}
              style={sx.inviteBtn}
            >
              {adding ? "Adding..." : "Add"}
            </button>
          </div>
          {err && (
            <div style={{ color: "#dc2626", fontSize: 12, marginTop: 6 }}>
              {err}
            </div>
          )}
        </form>

        <div
          style={{
            display: "flex",
            gap: 8,
            justifyContent: "center",
            marginBottom: 12,
          }}
        >
          <button
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              alert("Link copied to clipboard.");
            }}
            style={{
              padding: "8px 14px",
              borderRadius: 8,
              background: "#f3f4f6",
              border: "1px solid #d1d5db",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            📋 Copy link
          </button>

          <button
            onClick={() => {
              const subject = encodeURIComponent("Join my trip on TripPlanner");
              const body = encodeURIComponent(
                `Hey! Here's the trip link:\n\n${window.location.href}`
              );
              window.location.href = `mailto:?subject=${subject}&body=${body}`;
            }}
            style={{
              padding: "8px 14px",
              borderRadius: 8,
              background: "#f3f4f6",
              border: "1px solid #d1d5db",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            ✉️ Invite by email
          </button>
        </div>

        <div style={sx.footerNote}>
          Send them this page link after you add them.
        </div>
      </div>
    </div>
  );
}

const sx = {
  backdrop: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,.4)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
  },
  modal: {
    width: "100%",
    maxWidth: 400,
    background: "#fff",
    borderRadius: 12,
    boxShadow: "0 20px 40px rgba(0,0,0,.2)",
    padding: 16,
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  },
  headerRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "start",
    marginBottom: 12,
  },
  closeBtn: {
    background: "transparent",
    border: "none",
    fontSize: 16,
    lineHeight: 1,
    cursor: "pointer",
  },
  section: {
    marginBottom: 16,
    border: "1px solid #e5e7eb",
    borderRadius: 10,
    padding: 12,
    background: "#fafafa",
  },
  subhead: {
    fontSize: 14,
    fontWeight: 600,
    marginBottom: 8,
  },
  emptyBox: {
    fontSize: 14,
    color: "#6b7280",
  },
  memberList: {
    listStyle: "none",
    padding: 0,
    margin: 0,
    display: "grid",
    gap: 8,
  },
  memberRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 8,
    padding: "8px 10px",
  },
  removeBtn: {
    padding: "6px 8px",
    fontSize: 12,
    borderRadius: 8,
    border: "1px solid #dc2626",
    background: "#ef4444",
    color: "#fff",
    fontWeight: 600,
    cursor: "pointer",
  },
  inviteRow: {
    display: "flex",
    gap: 8,
    width: "100%",
    boxSizing: "border-box",
  },
  inviteInput: {
    flex: 1,
    minWidth: 0,
    padding: "10px 12px",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    outline: "none",
    fontSize: 14,
    background: "#fff",
    height: 44,
    boxSizing: "border-box",
  },
  inviteBtn: {
    borderRadius: 8,
    border: "1px solid #3B82F6",
    background: "#3B82F6",
    color: "#fff",
    fontWeight: 600,
    fontSize: 14,
    padding: "0 20px",
    height: 44,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },
  footerNote: {
    fontSize: 12,
    color: "#6b7280",
    textAlign: "center",
  },
};
