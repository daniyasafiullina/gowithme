import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  addDoc,
  setDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  where,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "../firebase";
import {
  startOfMonth,
  endOfMonth,
  addMonths,
  getDaysInMonth,
  getDay,
  format,
  isAfter,
  isBefore,
  isSameDay,
  parseISO,
  isWithinInterval,
} from "date-fns";
import "./Trips.css";
import { Edit3, Trash2 } from "lucide-react";

export default function Trips() {
  const user = auth.currentUser;

  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(false);

  const [title, setTitle] = useState("");
  const [startISO, setStartISO] = useState("");
  const [endISO, setEndISO] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");

  const [calOpenFor, setCalOpenFor] = useState(null);
  const [monthOffset, setMonthOffset] = useState(0);

  async function loadTrips() {
    if (!user?.uid) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const ownedQ = query(
        collection(db, "trips"),
        where("ownerId", "==", user.uid),
        orderBy("createdAt", "desc")
      );

      const ownedSnap = await getDocs(ownedQ);

      const ownedTrips = ownedSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));

      setTrips(ownedTrips);
    } catch (err) {
      console.error("loadTrips error:", err);
      alert(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTrips();
  }, [user?.uid]);

  async function addTrip(e) {
    e.preventDefault();
    if (!title.trim()) return;

    if (startISO && endISO) {
      const sd = new Date(startISO);
      const ed = new Date(endISO);
      if (ed < sd) {
        alert("End date cannot be before start date.");
        return;
      }
    }

    try {
      const tripRef = await addDoc(collection(db, "trips"), {
        ownerId: user.uid,
        title: title.trim(),
        startDate: startISO || null,
        endDate: endISO || null,
        createdAt: Date.now(),
        map: {
          center: { lat: 41.9028, lng: 12.4964 },
          zoom: 12,
        },
      });

      await setDoc(doc(db, "trips", tripRef.id, "members", user.uid), {
        uid: user.uid,
        role: "owner",
        addedAt: new Date(),
      });

      setTitle("");
      setStartISO("");
      setEndISO("");
      setCalOpenFor(null);

      loadTrips();
    } catch (err) {
      console.error("addTrip error:", err);
      alert("Failed to create trip. Check console for details.");
    }
  }

  function beginEdit(t) {
    setEditingId(t.id);
    setEditTitle(t.title || "");
    setEditStart(t.startDate || "");
    setEditEnd(t.endDate || "");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditTitle("");
    setEditStart("");
    setEditEnd("");
  }

  async function saveEdit(id) {
    if (!editTitle.trim()) return;
    if (editStart && editEnd && new Date(editEnd) < new Date(editStart)) {
      alert("End date cannot be before start date.");
      return;
    }

    try {
      await updateDoc(doc(db, "trips", id), {
        title: editTitle.trim(),
        startDate: editStart || null,
        endDate: editEnd || null,
        updatedAt: Date.now(),
      });

      cancelEdit();
      loadTrips();
    } catch (err) {
      console.error("saveEdit error:", err);
      alert(err.message);
    }
  }

  async function removeTrip(id) {
    if (!confirm("Delete this trip?")) return;
    try {
      await deleteDoc(doc(db, "trips", id));
      setTrips((t) => t.filter((x) => x.id !== id));
    } catch (err) {
      console.error("removeTrip error:", err);
      alert(err.message);
    }
  }

  const baseMonthDate = useMemo(
    () => addMonths(new Date(), monthOffset),
    [monthOffset]
  );

  const monthsToRender = [baseMonthDate, addMonths(baseMonthDate, 1)];

  function buildMonthMatrix(monthDate) {
    const start = startOfMonth(monthDate);
    const end = endOfMonth(monthDate);

    const totalDays = getDaysInMonth(monthDate);
    const firstWeekday = getDay(start);

    const cells = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ dateObj: null, iso: null });
    }

    for (let day = 1; day <= totalDays; day++) {
      const d = new Date(start.getFullYear(), start.getMonth(), day);
      const iso = format(d, "yyyy-MM-dd");
      cells.push({ dateObj: d, iso });
    }

    return {
      monthLabel: format(monthDate, "MMMM yyyy"),
      cells,
    };
  }

  const calendarMonths = monthsToRender.map(buildMonthMatrix);

  function isInSelectedRange(d) {
    if (!d || !startISO) return false;
    const s = parseISO(startISO);
    const e = endISO ? parseISO(endISO) : s;
    return isWithinInterval(d, { start: s, end: e });
  }

  function handlePickDay(iso, dObj) {
    if (!iso || !dObj) return;

    if (!startISO) {
      setStartISO(iso);
      setEndISO("");
      setCalOpenFor("end");
      return;
    }

    if (!endISO) {
      const s = parseISO(startISO);

      if (isBefore(dObj, s)) {
        setStartISO(iso);
        setEndISO(format(s, "yyyy-MM-dd"));
      } else {
        setEndISO(iso);
      }
      setCalOpenFor(null);
      return;
    }

    setStartISO(iso);
    setEndISO("");
    setCalOpenFor("end");
  }

  function clearDates() {
    setStartISO("");
    setEndISO("");
    setCalOpenFor(null);
  }

  function openCal(which) {
    setCalOpenFor(which);
    setMonthOffset(0);
  }

  return (
    <div style={styles.pageWrap}>
      <div style={styles.overlay}>
        <section style={styles.newTripSection}>
          <h1 style={styles.bigTitle}></h1>
        </section>

        <section
          style={{ maxWidth: 920, margin: "24px auto 80px", width: "100%" }}
        >
          <h2 style={styles.sectionTitle}>My Trips</h2>

          {loading ? (
            <div style={styles.emptyCard}>Loading…</div>
          ) : trips.length === 0 ? (
            <div style={styles.emptyCard}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>
                No trips yet
              </div>
            </div>
          ) : (
            <ul style={styles.list}>
              {trips.map((t) => (
                <li
                  key={t.id}
                  style={{ listStyle: "none", padding: 0, margin: 0 }}
                >
                  {editingId === t.id ? (
                    <div style={{ ...styles.tripBoxHover, padding: 14 }}>
                      <div style={styles.rowGridTrips}>
                        <input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          style={styles.smallInput}
                        />
                        <input
                          value={editStart}
                          onChange={(e) => setEditStart(e.target.value)}
                          placeholder="YYYY-MM-DD"
                          style={styles.smallInput}
                        />
                        <input
                          value={editEnd}
                          onChange={(e) => setEditEnd(e.target.value)}
                          placeholder="YYYY-MM-DD"
                          style={styles.smallInput}
                        />
                        <div style={styles.btnRow}>
                          <button
                            onClick={() => saveEdit(t.id)}
                            style={styles.saveBtnSm}
                          >
                            Save
                          </button>
                          <button
                            onClick={cancelEdit}
                            style={styles.ghostBtnSm}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <Link to={`/trip/${t.id}`} className="trip-card-link">
                      <div
                        className="trip-card"
                        style={{ ...styles.tripBoxHover, padding: 14 }}
                      >
                        <div>
                          <div style={styles.tripTitle}>{t.title}</div>
                          <div style={styles.metaText}>
                            {t.startDate || "—"} → {t.endDate || "—"}
                          </div>
                        </div>
                        <div style={styles.actions}>
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              beginEdit(t);
                            }}
                            style={styles.iconBtn}
                            title="Edit trip"
                          >
                            <Edit3 size={18} />
                          </button>

                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              removeTrip(t.id);
                            }}
                            style={styles.iconBtnDanger}
                            title="Delete trip"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

const styles = {
  pageWrap: {
    minHeight: "100vh",

    backgroundImage: `url("/danyapat2.png")`,
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    backgroundAttachment: "fixed",
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  },

  newTripSection: {
    maxWidth: 920,
    margin: "0 auto",
    padding: "24px 16px 0",
  },

  bigTitle: {
    margin: "0 0 16px 0",
    fontSize: 28,
    fontWeight: 800,
    textAlign: "center",
    color: "#ffffffff",
    letterSpacing: 0.2,
  },

  card: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 14,
    padding: 16,
    boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
    position: "relative",
    maxWidth: "600px",
    margin: "0 auto",
  },

  row: {
    marginBottom: 16,
  },

  label: {
    display: "block",
    fontWeight: 600,
    fontSize: 15,
    color: "#111827",
    marginBottom: 6,
  },

  bigInput: {
    width: "100%",
    background: "#fff",
    border: "1px solid #d1d5db",
    borderRadius: 10,
    padding: "12px 14px",
    fontSize: 15,
    outline: "none",
    height: 44,
    boxSizing: "border-box",
  },

  dateFieldsRow: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr auto",
    gap: 16,
    alignItems: "end",
  },

  smallLabel: {
    fontSize: 13,
    color: "#111827",
    marginBottom: 6,
    fontWeight: 600,
  },

  fakeDateInput: {
    width: "100%",
    height: 44,
    background: "#fff",
    border: "1px solid #d1d5db",
    borderRadius: 10,
    padding: "12px 14px",
    fontSize: 14,
    textAlign: "left",
    cursor: "pointer",
    boxSizing: "border-box",
  },

  fakeDateInputActive: {
    borderColor: "#3B82F6",
    boxShadow: "0 0 0 3px rgba(37,99,235,0.2)",
  },

  primaryBtn: {
    height: 44,
    minWidth: 100,
    padding: "12px 16px",
    borderRadius: 10,
    border: "1px solid #3B82F6",
    background: "#3B82F6",
    color: "#fff",
    fontWeight: 600,
    cursor: "pointer",
  },

  calPopup: {
    position: "relative",
    marginTop: 8,
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    boxShadow: "0 12px 28px rgba(0,0,0,0.12)",
    background: "#fff",
    padding: 16,
  },

  calHeader: {
    display: "flex",
    alignItems: "center",
    marginBottom: 12,
  },

  navBtn: {
    border: "1px solid #d1d5db",
    background: "#fff",
    borderRadius: 8,
    padding: "6px 10px",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: 14,
    color: "#111827",
  },

  twoMonthWrap: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 24,
  },

  monthCol: {
    border: "1px solid #e5e7eb",
    borderRadius: 10,
    padding: 12,
    background: "#fafafa",
  },

  monthLabel: {
    fontWeight: 600,
    fontSize: 14,
    color: "#111827",
    marginBottom: 8,
    textAlign: "center",
  },

  weekHeaderRow: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    fontSize: 12,
    color: "#6b7280",
    marginBottom: 4,
    textAlign: "center",
  },

  weekHeaderCell: {
    padding: "4px 0",
  },

  monthGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    gap: 4,
  },

  dayCell: {
    height: 36,
  },

  dayButton: {
    height: 36,
    background: "#fff",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    fontSize: 14,
    fontWeight: 500,
    color: "#111827",
    cursor: "pointer",
  },

  dayInRange: {
    background: "#dbeafe",
    borderColor: "#93c5fd",
  },

  dayEdge: {
    background: "#3B82F6",
    borderColor: "#3B82F6",
    color: "#fff",
    fontWeight: 600,
  },

  calFooterRow: {
    display: "flex",
    alignItems: "center",
    marginTop: 16,
  },

  clearBtn: {
    border: "none",
    background: "transparent",
    color: "#2563eb",
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
    padding: 0,
  },

  doneBtn: {
    border: "1px solid #d1d5db",
    background: "#fff",
    borderRadius: 8,
    padding: "6px 12px",
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 500,
    color: "#111827",
  },

  sectionTitle: {
    margin: "0 0 12px 0",
    paddingLeft: 149,
    fontSize: 24,
    fontWeight: 700,
    letterSpacing: 0.2,
    color: "#ffffffff",
  },

  emptyCard: {
    background: "#fff",
    border: "1px dashed #cbd5e1",
    borderRadius: 12,
    padding: 18,
    textAlign: "center",
    color: "#475569",
    maxWidth: "700px",
    margin: "0 auto",
  },

  list: {
    listStyle: "none",
    padding: 0,
    display: "grid",
    gap: 10,
  },

  listItem: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 14,
  },

  rowBetweenTrips: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
  },

  rowGridTrips: {
    display: "grid",
    gap: 16,
    gridTemplateColumns: "2fr 1fr 1fr auto",
    alignItems: "center",
  },

  tripTitle: {
    fontWeight: 700,
    fontSize: 16,
    marginBottom: 2,
  },

  metaText: {
    fontSize: 12,
    color: "#6b7280",
  },

  actions: {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
  },

  smallInput: {
    width: "100%",
    padding: "10px 12px",
    borderRadius: 8,
    border: "1px solid #d1d5db",
    outline: "none",
    fontSize: 14,
    height: "44px",
    boxSizing: "border-box",
  },

  btnRow: {
    display: "flex",
    gap: 8,
    justifyContent: "flex-end",
    flexWrap: "wrap",
  },

  secondaryBtnSm: {
    padding: "8px 10px",
    borderRadius: 10,
    border: "1px solid #334155",
    background: "#475569",
    color: "white",
    fontWeight: 600,
    cursor: "pointer",
    height: 40,
  },
  ghostBtnSm: {
    padding: "8px 10px",
    borderRadius: 10,
    border: "1px solid #e5e7eb",
    background: "#fff",
    color: "#111827",
    fontWeight: 600,
    cursor: "pointer",
    height: 40,
  },
  saveBtnSm: {
    padding: "8px 10px",
    borderRadius: 10,
    border: "1px solid #3B82F6",
    background: "#3B82F6",
    color: "white",
    fontWeight: 600,
    cursor: "pointer",
    height: 40,
  },
  dangerBtnSm: {
    padding: "8px 10px",
    borderRadius: 10,
    border: "1px solid #dc2626",
    background: "#ef4444",
    color: "white",
    fontWeight: 600,
    cursor: "pointer",
    height: 40,
  },
  tripBoxHover: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
    transition: "transform 0.2s ease",
    maxWidth: "600px",
    margin: "0 auto",
    border: "1px solid #e5e7eb",
    borderRadius: 14,
    background: "#fff",
    boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
  },

  listItemHover: {
    transform: "scale(1.02)",
  },

  overlay: {
    minHeight: "100vh",
    width: "100%",
    paddingBottom: 80,
  },
  tripListSection: {
    maxWidth: 600,
    margin: "8px auto 40px",
    width: "100%",
  },
};
