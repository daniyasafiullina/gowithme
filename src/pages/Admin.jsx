import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
} from "firebase/firestore";
import { db } from "../firebase";
import { useUserDoc } from "../hooks/useUserDoc";

export default function Admin() {
  const me = useUserDoc();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [trips, setTrips] = useState([]);

  const [uFilter, setUFilter] = useState("");
  const [tFilter, setTFilter] = useState("");

  const [viewingUserId, setViewingUserId] = useState(null);
  const [selectedTripId, setSelectedTripId] = useState(null);

  const [tripSections, setTripSections] = useState([]);
  const [tripActivities, setTripActivities] = useState([]);

  if (me && me.role !== "admin") return <Navigate to="/" replace />;

  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      const [usersSnap, tripsSnap] = await Promise.all([
        getDocs(query(collection(db, "users"))),
        getDocs(query(collection(db, "trips"), orderBy("createdAt", "desc"))),
      ]);

      setUsers(usersSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setTrips(tripsSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    };
    loadAll();
  }, []);

  const loadTripDetails = async (tripId) => {
    const secSnap = await getDocs(collection(db, "trips", tripId, "sections"));
    const sections = await Promise.all(
      secSnap.docs.map(async (s) => {
        const itemsSnap = await getDocs(
          collection(db, "trips", tripId, "sections", s.id, "items")
        );
        return {
          id: s.id,
          title: s.data().title,
          items: itemsSnap.docs.map((i) => ({ id: i.id, ...i.data() })),
        };
      })
    );
    setTripSections(sections);

    const daysSnap = await getDocs(collection(db, "trips", tripId, "days"));
    const allActs = [];
    for (const d of daysSnap.docs) {
      const actSnap = await getDocs(
        collection(db, "trips", tripId, "days", d.id, "items")
      );
      actSnap.docs.forEach((a) =>
        allActs.push({ id: a.id, date: d.id, ...a.data() })
      );
    }
    setTripActivities(allActs);
  };

  useEffect(() => {
    selectedTripId
      ? loadTripDetails(selectedTripId)
      : (setTripSections([]), setTripActivities([]));
  }, [selectedTripId]);

  const deleteUserDoc = async (uid) => {
    if (!confirm("Delete user profile only?")) return;
    await deleteDoc(doc(db, "users", uid));
    setUsers((u) => u.filter((x) => x.id !== uid));
  };
  const deleteUserTrips = async (uid) => {
    if (!confirm("Delete ALL trips from this user?")) return;
    const q = query(collection(db, "trips"), where("ownerId", "==", uid));
    const snap = await getDocs(q);
    await Promise.all(snap.docs.map((d) => deleteDoc(doc(db, "trips", d.id))));
    setTrips((t) => t.filter((x) => x.ownerId !== uid));
  };

  const deleteTrip = async (id) => {
    if (!confirm("Delete trip?")) return;
    await deleteDoc(doc(db, "trips", id));
    setTrips((t) => t.filter((x) => x.id !== id));
    setSelectedTripId(null);
  };
  const editTrip = async (t) => {
    const title = prompt("Title:", t.title);
    const start = prompt("Start date:", t.startDate);
    const end = prompt("End date:", t.endDate);
    if (!title || !start || !end) return;
    await updateDoc(doc(db, "trips", t.id), {
      title,
      startDate: start,
      endDate: end,
    });
    loadTripDetails(t.id);
  };

  const usersFiltered = useMemo(
    () =>
      users.filter((u) =>
        u.email?.toLowerCase().includes(uFilter.toLowerCase())
      ),
    [users, uFilter]
  );

  const tripsFiltered = useMemo(
    () =>
      trips.filter(
        (t) =>
          t.title?.toLowerCase().includes(tFilter.toLowerCase()) &&
          (!viewingUserId || viewingUserId === t.ownerId)
      ),
    [trips, tFilter, viewingUserId]
  );

  const viewingUser = users.find((u) => u.id === viewingUserId);

  return (
    <div style={sx.page}>
      <div style={sx.content}>
        <h1 style={sx.h1}>Admin Dashboard</h1>

        {loading ? (
          <div style={sx.card}>Loading…</div>
        ) : (
          <>
            <section style={sx.card}>
              <div style={sx.sectionHead}>
                <h2 style={sx.h2}>Users</h2>
                <input
                  style={sx.search}
                  placeholder="Search user..."
                  value={uFilter}
                  onChange={(e) => setUFilter(e.target.value)}
                />
              </div>
              <table style={sx.table}>
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>ID</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {usersFiltered.map((u) => (
                    <tr key={u.id}>
                      <td>{u.name ? `${u.name} (${u.email})` : u.email}</td>
                      <td style={{ fontFamily: "monospace" }}>{u.id}</td>
                      <td style={sx.actions}>
                        <button
                          style={sx.viewBtn}
                          onClick={() => setViewingUserId(u.id)}
                        >
                          View trips
                        </button>
                        <button
                          style={sx.warnBtn}
                          onClick={() => deleteUserTrips(u.id)}
                        >
                          Delete trips
                        </button>
                        <button
                          style={sx.dangerBtn}
                          onClick={() => deleteUserDoc(u.id)}
                        >
                          Delete user
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section style={sx.card}>
              <div style={sx.sectionHead}>
                <h2 style={sx.h2}>
                  {viewingUserId
                    ? `Trips of ${viewingUser.email}`
                    : "All Trips"}
                </h2>
                {viewingUserId && (
                  <button
                    style={sx.resetBtn}
                    onClick={() => {
                      setViewingUserId(null);
                      setSelectedTripId(null);
                    }}
                  >
                    Back
                  </button>
                )}
                <input
                  style={sx.search}
                  placeholder="Search trips..."
                  value={tFilter}
                  onChange={(e) => setTFilter(e.target.value)}
                />
              </div>
              <table style={sx.table}>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Owner</th>
                    <th>Dates</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {tripsFiltered.map((t) => (
                    <tr
                      key={t.id}
                      style={{
                        background: selectedTripId === t.id ? "#e8f0ff" : "",
                      }}
                    >
                      <td
                        style={{ cursor: "pointer" }}
                        onClick={() => setSelectedTripId(t.id)}
                      >
                        {t.title}
                      </td>
                      <td>
                        {users.find((u) => u.id === t.ownerId)?.name
                          ? `${users.find((u) => u.id === t.ownerId).name} (${
                              users.find((u) => u.id === t.ownerId).email
                            })`
                          : t.ownerId}
                      </td>
                      <td>
                        {t.startDate} → {t.endDate}
                      </td>
                      <td style={sx.actions}>
                        <button style={sx.smallBtn} onClick={() => editTrip(t)}>
                          ✏️
                        </button>
                        <button
                          style={sx.smallBtnDanger}
                          onClick={() => deleteTrip(t.id)}
                        >
                          🗑
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {selectedTripId && (
              <section style={sx.card}>
                <h2 style={sx.h2}>Trip Details</h2>

                <h3>Lists</h3>
                {tripSections.map((sec) => (
                  <div key={sec.id} style={{ marginBottom: 12 }}>
                    <strong>{sec.title}</strong>
                    <button
                      style={sx.smallBtn}
                      onClick={async () => {
                        const v = prompt("Rename list:", sec.title);
                        if (!v || v === sec.title) return;
                        await updateDoc(
                          doc(db, "trips", selectedTripId, "sections", sec.id),
                          { title: v }
                        );
                        loadTripDetails(selectedTripId);
                      }}
                    >
                      ✏️
                    </button>

                    <button
                      style={sx.smallBtnDanger}
                      onClick={async () => {
                        if (confirm("Delete list?")) {
                          await deleteDoc(
                            doc(db, "trips", selectedTripId, "sections", sec.id)
                          );
                          loadTripDetails(selectedTripId);
                        }
                      }}
                    >
                      🗑
                    </button>

                    <ul>
                      {sec.items.map((it) => (
                        <li key={it.id}>
                          {it.title}
                          <button
                            style={sx.smallBtn}
                            onClick={async () => {
                              const v = prompt("Edit item:", it.title);
                              if (!v || v === it.title) return;
                              await updateDoc(
                                doc(
                                  db,
                                  "trips",
                                  selectedTripId,
                                  "sections",
                                  sec.id,
                                  "items",
                                  it.id
                                ),
                                { title: v }
                              );
                              loadTripDetails(selectedTripId);
                            }}
                          >
                            ✏️
                          </button>

                          <button
                            style={sx.smallBtnDanger}
                            onClick={async () => {
                              if (confirm("Delete item?")) {
                                await deleteDoc(
                                  doc(
                                    db,
                                    "trips",
                                    selectedTripId,
                                    "sections",
                                    sec.id,
                                    "items",
                                    it.id
                                  )
                                );
                                loadTripDetails(selectedTripId);
                              }
                            }}
                          >
                            🗑
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}

                <h3 style={{ marginTop: 24 }}>Day Planner</h3>
                {tripActivities.map((act) => (
                  <div key={act.id}>
                    {act.date} → {act.title} ({act.startTime}–{act.endTime})
                    <button
                      style={sx.smallBtn}
                      onClick={async () => {
                        const title = prompt("Edit title:", act.title);
                        const start = prompt("Start time:", act.startTime);
                        const end = prompt("End time:", act.endTime);
                        if (!title || !start || !end) return;
                        await updateDoc(
                          doc(
                            db,
                            "trips",
                            selectedTripId,
                            "days",
                            act.date,
                            "items",
                            act.id
                          ),
                          { title, startTime: start, endTime: end }
                        );
                        loadTripDetails(selectedTripId);
                      }}
                    >
                      ✏️
                    </button>
                    <button
                      style={sx.smallBtnDanger}
                      onClick={async () => {
                        if (confirm("Delete activity?")) {
                          await deleteDoc(
                            doc(
                              db,
                              "trips",
                              selectedTripId,
                              "days",
                              act.date,
                              "items",
                              act.id
                            )
                          );
                          loadTripDetails(selectedTripId);
                        }
                      }}
                    >
                      🗑
                    </button>
                  </div>
                ))}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const sx = {
  page: {
    minHeight: "100vh",
    backgroundImage: `url("/danyapat2.png")`,
    backgroundColor: "#3B82F6",
    backgroundSize: "cover",
    backgroundRepeat: "no-repeat",
    backgroundPosition: "center",
    padding: "24px 16px",
    fontFamily: "system-ui",
  },
  content: {
    maxWidth: 900,
    margin: "0 auto",
  },
  h1: { fontSize: 28, fontWeight: 800, marginBottom: 16, color: "white" },
  h2: { fontSize: 18, fontWeight: 700, marginBottom: 6 },
  card: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    boxShadow: "0 6px 18px rgba(0,0,0,.05)",
  },
  sectionHead: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    flexWrap: "wrap",
    gap: "12px",
  },
  search: {
    padding: "8px 10px",
    borderRadius: 10,
    border: "1px solid #e5e7eb",
    minWidth: 260,
    outline: "none",
  },
  table: {
    width: "100%",
    borderCollapse: "separate",
    borderSpacing: 1,
  },
  actions: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },
  warnBtn: {
    padding: "6px 10px",
    borderRadius: 8,
    border: "1px solid #f59e0b",
    background: "#f59e0b",
    color: "#ffffffff",
    fontWeight: 600,
    cursor: "pointer",
  },
  dangerBtn: {
    padding: "6px 10px",
    borderRadius: 8,
    border: "1px solid #ef4444",
    background: "#ef4444",
    color: "#fff",
    fontWeight: 600,
    cursor: "pointer",
  },
  viewBtn: {
    padding: "6px 10px",
    borderRadius: 8,
    border: "1px solid #3b82f6",
    background: "#3b82f6",
    color: "#fff",
    fontWeight: 600,
    cursor: "pointer",
  },
  resetBtn: {
    padding: "6px 10px",
    borderRadius: 8,
    border: "1px solid #6b7280",
    background: "#f3f4f6",
    color: "#111",
    fontWeight: 500,
    cursor: "pointer",
  },
  empty: {
    color: "#6b7280",
    padding: "12px 0",
  },
  smallBtn: {
    marginLeft: 8,
    fontSize: 12,
    padding: "2px 6px",
    borderRadius: 6,
    border: "1px solid #3b82f6",
    background: "#eff6ff",
    color: "#3b82f6",
    cursor: "pointer",
  },
  smallBtnDanger: {
    marginLeft: 4,
    fontSize: 12,
    padding: "2px 6px",
    borderRadius: 6,
    border: "1px solid #ef4444",
    background: "#fee2e2",
    color: "#ef4444",
    cursor: "pointer",
  },
};
