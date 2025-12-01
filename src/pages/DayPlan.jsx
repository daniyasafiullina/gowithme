import { useEffect, useState, useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { db, auth } from "../firebase";
import {
  doc,
  setDoc,
  getDoc,
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";
import {
  startOfMonth,
  endOfMonth,
  addMonths,
  getDaysInMonth,
  getDay,
  format,
  isSameDay,
  parseISO,
} from "date-fns";
import { Edit3, Trash2 } from "lucide-react";
import { eachDayOfInterval } from "date-fns";

export default function DayPlan() {
  const { id: tripId, date } = useParams();
  const navigate = useNavigate();

  const [plannedDays, setPlannedDays] = useState([]);
  const [tripRange, setTripRange] = useState({ start: null, end: null });
  const [tripTitle, setTripTitle] = useState("");
  const loadPlannedDays = async () => {
    const daysCol = collection(db, "trips", tripId, "days");
    const snap = await getDocs(daysCol);

    setPlannedDays(snap.docs.map((d) => d.id));
  };

  const [title, setTitle] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const [allowed, setAllowed] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);

  const [monthOffset, setMonthOffset] = useState(0);
  const baseMonthDate = useMemo(
    () => addMonths(new Date(date), monthOffset),
    [monthOffset, date]
  );
  const monthsToRender = [baseMonthDate, addMonths(baseMonthDate, 1)];
  const todayISO = format(new Date(), "yyyy-MM-dd");

  function buildMonthMatrix(monthDate) {
    const start = startOfMonth(monthDate);
    const totalDays = getDaysInMonth(monthDate);
    const firstWeekday = getDay(start);
    const cells = [];

    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let day = 1; day <= totalDays; day++) {
      const d = new Date(start.getFullYear(), start.getMonth(), day);
      const iso = format(d, "yyyy-MM-dd");
      cells.push({ dateObj: d, iso });
    }

    return { monthLabel: format(monthDate, "MMMM yyyy"), cells };
  }

  const calendarMonths = monthsToRender.map(buildMonthMatrix);
  const tripDays = useMemo(() => {
    if (!tripRange.start || !tripRange.end) return [];
    try {
      return eachDayOfInterval({
        start: parseISO(tripRange.start),
        end: parseISO(tripRange.end),
      }).map((d) => format(d, "yyyy-MM-dd"));
    } catch {
      return [];
    }
  }, [tripRange]);

  const load = async () => {
    setLoading(true);
    const dayRef = doc(db, "trips", tripId, "days", date);
    const daySnap = await getDoc(dayRef);
    if (!daySnap.exists()) await setDoc(dayRef, { createdAt: Date.now() });
    const itemsRef = collection(dayRef, "items");
    const qItems = query(itemsRef, orderBy("startTime", "asc"));
    const snap = await getDocs(qItems);
    setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    setLoading(false);
  };

  useEffect(() => {
    async function checkAccessAndLoad() {
      const me = auth.currentUser?.uid;
      if (!me) return setAllowed(false), setCheckingAccess(false);
      const tripRef = doc(db, "trips", tripId);
      const tripSnap = await getDoc(tripRef);
      if (!tripSnap.exists())
        return setAllowed(false), setCheckingAccess(false);

      const tripData = tripSnap.data();
      const iAmOwner = tripData.ownerId === me;

      if (tripData.startDate && tripData.endDate) {
        setTripRange({
          start: tripData.startDate,
          end: tripData.endDate,
        });
      }
      let iAmMember = false;
      if (!iAmOwner) {
        const memberRef = doc(db, "trips", tripId, "members", me);
        const memberSnap = await getDoc(memberRef);
        iAmMember = memberSnap.exists();
      }
      if (!iAmOwner && !iAmMember) {
        setAllowed(false);
        setCheckingAccess(false);
        return;
      }

      setAllowed(true);
      setCheckingAccess(false);
      await load();
      await loadPlannedDays();
    }
    checkAccessAndLoad();
  }, [tripId, date]);

  useEffect(() => {
    const fetchTripTitle = async () => {
      const tripDoc = await getDoc(doc(db, "trips", tripId));
      if (tripDoc.exists()) {
        setTripTitle(tripDoc.data().title || "");
      }
    };
    fetchTripTitle();
  }, [tripId]);

  const addActivity = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const dayRef = doc(db, "trips", tripId, "days", date);
    const itemsRef = collection(dayRef, "items");
    await addDoc(itemsRef, {
      title,
      startTime,
      endTime,
      notes,
      createdAt: Date.now(),
      createdBy: auth.currentUser?.uid || null,
    });
    setTitle("");
    setStartTime("");
    setEndTime("");
    setNotes("");
    load();
  };

  const remove = async (id) => {
    if (!confirm("Delete this activity?")) return;
    const ref = doc(db, "trips", tripId, "days", date, "items", id);
    await deleteDoc(ref);
    load();
  };

  const beginEdit = (it) => {
    setEditingId(it.id);
    setEditTitle(it.title);
    setEditStart(it.startTime);
    setEditEnd(it.endTime);
    setEditNotes(it.notes);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTitle("");
    setEditStart("");
    setEditEnd("");
    setEditNotes("");
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    const ref = doc(db, "trips", tripId, "days", date, "items", editingId);
    await updateDoc(ref, {
      title: editTitle,
      startTime: editStart,
      endTime: editEnd,
      notes: editNotes,
      updatedAt: Date.now(),
    });
    cancelEdit();
    load();
  };

  return (
    <div style={st.pageWrap}>
      <div style={st.overlay}>
        <main style={st.container}>
          {checkingAccess ? (
            <div style={st.emptyCard}>Checking access…</div>
          ) : !allowed ? (
            <div style={st.emptyCard}>You don’t have access to this trip.</div>
          ) : (
            <>
              <h1 style={st.title}>
                {tripTitle ? `${tripTitle} — ` : ""}
                {date}
              </h1>

              {/* Calendar */}
              <div style={st.calPopup}>
                <div style={st.calHeader}>
                  <button
                    type="button"
                    style={st.navBtn}
                    onClick={() => setMonthOffset((m) => m - 1)}
                  >
                    ‹
                  </button>
                  <div style={{ flex: 1 }} />
                  <button
                    type="button"
                    style={st.navBtn}
                    onClick={() => setMonthOffset((m) => m + 1)}
                  >
                    ›
                  </button>
                </div>

                <div style={st.twoMonthWrap}>
                  {calendarMonths.map((mInfo, idx) => (
                    <div key={idx} style={st.monthCol}>
                      <div style={st.monthLabel}>{mInfo.monthLabel}</div>

                      <div style={st.weekHeaderRow}>
                        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((w) => (
                          <div key={w} style={st.weekHeaderCell}>
                            {w}
                          </div>
                        ))}
                      </div>

                      <div style={st.monthGrid}>
                        {mInfo.cells.map((cell, i) => {
                          if (!cell) return <div key={i} />;

                          const isSelected = cell.iso === date;
                          const isTripDay = tripDays.includes(cell.iso);
                          const isToday = cell.iso === todayISO;
                          return (
                            <button
                              key={i}
                              type="button"
                              onClick={() => {
                                if (isTripDay)
                                  navigate(`/trip/${tripId}/day/${cell.iso}`);
                              }}
                              style={{
                                ...st.dayButton,
                                ...(isTripDay
                                  ? isSelected
                                    ? st.dayEdge
                                    : st.dayTripBorder
                                  : {}),
                                ...(isToday ? st.todayBorder : {}),
                              }}
                            >
                              {cell.dateObj.getDate()}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div style={st.card}>
                <div style={st.cardHeader}>New activity</div>
                <form onSubmit={addActivity} style={st.formGrid}>
                  <input
                    placeholder="Title (e.g., Colosseum)"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    style={st.input}
                  />
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    style={st.input}
                  />
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    style={st.input}
                  />
                  <button type="submit" style={st.primaryBtn}>
                    Add
                  </button>
                  <textarea
                    placeholder="Notes (optional)"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    style={st.textarea}
                  />
                </form>
              </div>

              <div style={{ marginTop: 18 }}>
                {loading ? (
                  <div style={st.emptyCard}>Loading…</div>
                ) : items.length === 0 ? (
                  <div style={st.emptyCard}>No activities yet.</div>
                ) : (
                  <ul style={st.list}>
                    {items.map((it) => (
                      <li key={it.id}>
                        {editingId === it.id ? (
                          <div style={st.card}>
                            <div style={st.cardHeader}>Edit activity</div>
                            <form onSubmit={saveEdit} style={st.formGrid}>
                              <input
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                placeholder="Title"
                                required
                                style={st.input}
                              />
                              <input
                                type="time"
                                value={editStart}
                                onChange={(e) => setEditStart(e.target.value)}
                                style={st.input}
                              />
                              <input
                                type="time"
                                value={editEnd}
                                onChange={(e) => setEditEnd(e.target.value)}
                                style={st.input}
                              />
                              <div style={{ display: "flex", gap: 8 }}>
                                <button type="submit" style={st.primaryBtn}>
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={cancelEdit}
                                  style={st.ghostBtn}
                                >
                                  Cancel
                                </button>
                              </div>
                              <textarea
                                value={editNotes}
                                onChange={(e) => setEditNotes(e.target.value)}
                                placeholder="Notes"
                                style={st.textarea}
                              />
                            </form>
                          </div>
                        ) : (
                          <div style={st.itemRow}>
                            <div style={st.timeCol}>
                              {it.startTime || "—"}
                              {it.endTime ? `–${it.endTime}` : ""}
                            </div>
                            <div style={st.itemBody}>
                              <div style={st.itemTitle}>{it.title}</div>
                              {it.notes && (
                                <div style={st.itemNote}>{it.notes}</div>
                              )}
                            </div>
                            <div style={{ display: "flex", gap: 8 }}>
                              <button
                                onClick={() => beginEdit(it)}
                                style={st.iconBtn}
                              >
                                <Edit3 size={18} />
                              </button>
                              <button
                                onClick={() => remove(it.id)}
                                style={st.iconBtnDanger}
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

// ---------- Styles ----------
const st = {
  pageWrap: {
    minHeight: "100vh",
    backgroundImage: `url("/danyapat2.png")`,
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    backgroundAttachment: "fixed",
  },
  container: {
    maxWidth: 700,
    margin: "0 auto",
    padding: "24px 16px 40px",
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  },
  title: {
    fontSize: 28,
    fontWeight: 800,
    marginBottom: 20,
    color: "#ffffffff",
  },
  card: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 14,
    padding: 16,
    boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 120px 120px 120px",
    gap: 12,
  },
  input: {
    height: 44,
    borderRadius: 10,
    border: "1px solid #d1d5db",
    padding: "0 14px",
    fontSize: 14,
    textAlign: "center",
  },
  textarea: {
    gridColumn: "1 / -1",
    minHeight: 20,
    borderRadius: 12,
    border: "1px solid #d1d5db",
    padding: 12,
  },
  primaryBtn: {
    height: 44,
    borderRadius: 10,
    background: "#3B82F6",
    border: "1px solid #3B82F6",
    color: "#fff",
    fontWeight: 650,
    fontSize: 16,
    cursor: "pointer",
  },
  ghostBtn: {
    height: 44,
    borderRadius: 10,
    border: "1px solid #e5e7eb",
    background: "#fff",
    color: "#111827",
    fontWeight: 600,
    cursor: "pointer",
  },
  itemRow: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 12,
    display: "grid",
    gridTemplateColumns: "140px 1fr auto",
    alignItems: "center",
  },
  timeCol: {
    color: "#374151",
    fontWeight: 600,
  },
  itemTitle: { fontWeight: 600 },
  itemNote: { fontSize: 13, color: "#6b7280" },
  iconBtn: {
    border: "1px solid #d1d5db",
    borderRadius: 8,
    background: "#fff",
    cursor: "pointer",
    padding: 6,
  },
  iconBtnDanger: {
    border: "1px solid #dc2626",
    borderRadius: 8,
    background: "#fee2e2",
    color: "#dc2626",
    cursor: "pointer",
    padding: 6,
  },
  emptyCard: {
    background: "#fff",
    border: "1px dashed #cbd5e1",
    borderRadius: 12,
    padding: 18,
    textAlign: "center",
  },
  // Calendar styles
  calPopup: {
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    background: "#fff",
    padding: 16,
    marginBottom: 24,
  },
  calHeader: { display: "flex", alignItems: "center", marginBottom: 12 },
  navBtn: {
    border: "1px solid #d1d5db",
    background: "#fff",
    borderRadius: 8,
    padding: "6px 10px",
    cursor: "pointer",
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
  monthLabel: { fontWeight: 600, textAlign: "center", marginBottom: 8 },
  weekHeaderRow: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    textAlign: "center",
    color: "#6b7280",
    fontSize: 12,
  },
  weekHeaderCell: { padding: "4px 0" },
  monthGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    gap: 4,
  },
  dayButton: {
    height: 36,
    border: "1px solid #d1d5db",
    borderRadius: 8,
    background: "#fff",
    fontSize: 14,
    cursor: "pointer",
  },
  dayEdge: {
    background: "#3B82F6",
    color: "#fff",
    borderColor: "#3B82F6",
    fontWeight: 600,
  },

  cardHeader: {
    fontWeight: 700, // bold
    fontSize: 18,
    marginBottom: 16, // bigger space under heading
    color: "#111827",
  },
  list: {
    listStyle: "none",
    padding: 0,
    margin: 0,
  },
  dayPlanned: {
    borderColor: "#3B82F6",
  },
  dayTripBorder: {
    borderColor: "#3B82F6",
    color: "#2563eb",
    fontWeight: 600,
    background: "#fff",
  },
  todayBorder: {
    border: "2px solid #f59e0b",
  },
};
