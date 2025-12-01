import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter as Router } from "react-router-dom";
import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { addDoc, setDoc, collection, doc } from "firebase/firestore";
import { auth, db } from "../firebase";

import {
  startOfMonth,
  endOfMonth,
  addMonths,
  getDaysInMonth,
  getDay,
  format,
  isBefore,
  isSameDay,
  parseISO,
  isWithinInterval,
} from "date-fns";

export default function CreateTrip() {
  const user = auth.currentUser;
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [startISO, setStartISO] = useState("");
  const [endISO, setEndISO] = useState("");

  const [calOpenFor, setCalOpenFor] = useState(null);
  const [monthOffset, setMonthOffset] = useState(0);

  async function addTrip(e) {
    e.preventDefault();
    if (!title.trim()) return;

    if (startISO && endISO && new Date(endISO) < new Date(startISO)) {
      alert("End date cannot be before start date.");
      return;
    }

    try {
      let center = { lat: 41.9028, lng: 12.4964 };

      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
            title
          )}`
        );
        const data = await res.json();
        if (data.length > 0) {
          center = {
            lat: parseFloat(data[0].lat),
            lng: parseFloat(data[0].lon),
          };
        }
      } catch (err) {
        console.warn("Geocoding failed, using default center:", err);
      }

      const tripRef = await addDoc(collection(db, "trips"), {
        ownerId: user.uid,
        title: title.trim(),
        startDate: startISO || null,
        endDate: endISO || null,
        createdAt: Date.now(),

        map: {
          center,
          zoom: 12,
        },
      });

      await setDoc(doc(db, "trips", tripRef.id, "members", user.uid), {
        uid: user.uid,
        role: "owner",
        addedAt: new Date(),
      });

      navigate(`/trip/${tripRef.id}`);
    } catch (err) {
      console.error("addTrip error:", err);
      alert("Failed to create trip.");
    }
  }

  const baseMonthDate = useMemo(
    () => addMonths(new Date(), monthOffset),
    [monthOffset]
  );

  const monthsToRender = [baseMonthDate, addMonths(baseMonthDate, 1)];

  function buildMonthMatrix(monthDate) {
    const start = startOfMonth(monthDate);
    const totalDays = getDaysInMonth(monthDate);
    const firstWeekday = getDay(start);

    const cells = [];
    for (let i = 0; i < firstWeekday; i++)
      cells.push({ dateObj: null, iso: null });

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
      <div style={styles.formWrapper}>
        <section style={styles.newTripSection}>
          <h1 style={styles.bigTitle}>Plan a new trip</h1>

          <form onSubmit={addTrip} style={styles.card}>
            <div style={styles.row}>
              <label style={styles.label}>Where to?</label>
              <input
                style={styles.bigInput}
                placeholder="e.g. Paris, Hawaii, Japan"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div style={styles.row}>
              <div style={styles.dateFieldsRow}>
                <div
                  style={{ display: "flex", flexDirection: "column", flex: 1 }}
                >
                  <label style={styles.smallLabel}>Start date</label>
                  <button
                    type="button"
                    onClick={() => openCal("start")}
                    style={{
                      ...styles.fakeDateInput,
                      ...(calOpenFor === "start"
                        ? styles.fakeDateInputActive
                        : {}),
                    }}
                  >
                    {startISO ? format(parseISO(startISO), "dd/MM/yyyy") : "—"}
                  </button>
                </div>

                <div
                  style={{ display: "flex", flexDirection: "column", flex: 1 }}
                >
                  <label style={styles.smallLabel}>End date</label>
                  <button
                    type="button"
                    onClick={() => openCal("end")}
                    style={{
                      ...styles.fakeDateInput,
                      ...(calOpenFor === "end"
                        ? styles.fakeDateInputActive
                        : {}),
                    }}
                  >
                    {endISO
                      ? format(parseISO(endISO), "dd/MM/yyyy")
                      : startISO
                      ? format(parseISO(startISO), "dd/MM/yyyy")
                      : "—"}
                  </button>
                </div>

                <div style={{ alignSelf: "end" }}>
                  <button type="submit" style={styles.primaryBtn}>
                    Create
                  </button>
                </div>
              </div>
            </div>

            {calOpenFor && (
              <div style={styles.calPopup}>
                <div style={styles.calHeader}>
                  <button
                    type="button"
                    style={styles.navBtn}
                    onClick={() => setMonthOffset((m) => m - 1)}
                  >
                    ‹
                  </button>
                  <div style={{ flex: 1 }} />
                  <button
                    type="button"
                    style={styles.navBtn}
                    onClick={() => setMonthOffset((m) => m + 1)}
                  >
                    ›
                  </button>
                </div>

                <div style={styles.twoMonthWrap}>
                  {calendarMonths.map((mInfo, idx) => (
                    <div key={idx} style={styles.monthCol}>
                      <div style={styles.monthLabel}>{mInfo.monthLabel}</div>

                      <div style={styles.weekHeaderRow}>
                        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((w) => (
                          <div key={w} style={styles.weekHeaderCell}>
                            {w}
                          </div>
                        ))}
                      </div>

                      <div style={styles.monthGrid}>
                        {mInfo.cells.map((cell, i) => {
                          if (!cell.dateObj)
                            return (
                              <div
                                key={i}
                                style={{
                                  ...styles.dayCell,
                                  visibility: "hidden",
                                }}
                              />
                            );

                          const inRange = isInSelectedRange(cell.dateObj);
                          const isStart =
                            startISO &&
                            isSameDay(cell.dateObj, parseISO(startISO));
                          const isEnd =
                            endISO && isSameDay(cell.dateObj, parseISO(endISO));

                          return (
                            <button
                              key={i}
                              type="button"
                              onClick={() =>
                                handlePickDay(cell.iso, cell.dateObj)
                              }
                              style={{
                                ...styles.dayButton,
                                ...(inRange ? styles.dayInRange : {}),
                                ...(isStart || isEnd ? styles.dayEdge : {}),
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

                <div style={styles.calFooterRow}>
                  <button
                    type="button"
                    onClick={clearDates}
                    style={styles.clearBtn}
                  >
                    Clear dates
                  </button>
                  <div style={{ flex: 1 }} />
                  <button
                    type="button"
                    onClick={() => setCalOpenFor(null)}
                    style={styles.doneBtn}
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </form>
        </section>
      </div>
    </div>
  );
}

const styles = {
  pageWrap: {
    width: "100%",
    height: "100vh",
    backgroundImage: `url("/danyapat2.png")`,
    backgroundSize: "cover",
    backgroundRepeat: "no-repeat",
    backgroundAttachment: "fixed",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
    overflow: "hidden",
  },

  newTripSection: {
    maxWidth: 920,
    margin: "0 auto",
    padding: "24px 16px 0",
  },

  bigTitle: {
    margin: "0 0 8px 0",
    fontSize: 42,
    fontWeight: 800,
    textAlign: "center",
    color: "#ffffffff",
    letterSpacing: 0.2,
  },

  card: {
    background: "#3B82F6",

    borderRadius: 16,
    padding: 12,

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
    fontSize: 18,
    color: "#ffffffff",
    marginBottom: 8,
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
    marginBottom: 20,
  },

  dateFieldsRow: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr auto",
    gap: 16,
    alignItems: "end",
  },

  smallLabel: {
    fontSize: 16,
    color: "#ffffffff",
    marginBottom: 8,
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
    borderColor: "#2563eb",
    boxShadow: "0 0 0 3px rgba(37,99,235,0.2)",
  },

  primaryBtn: {
    height: 44,
    minWidth: 100,
    padding: "12px 16px",
    borderRadius: 10,
    border: "1px solid #EF4444",
    background: "#EF4444",
    color: "#fff",
    fontSize: 14,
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
    padding: 12,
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
    gap: 10,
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
    height: 30,
  },

  dayButton: {
    height: 30,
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
    background: "#2563eb",
    borderColor: "#1d4ed8",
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
    color: "#F97316",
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
    paddingLeft: 96,
    fontSize: 20,
    fontWeight: 700,
    letterSpacing: 0.2,
    color: "#111827",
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
    border: "1px solid #1d4ed8",
    background: "#2563eb",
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
    maxWidth: "700px",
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
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    minHeight: "100vh",
    border: "2px #ffffff",
    width: "100%",
    display: "flex",
    justifyContent: "center",
    alignItems: "flex-start",
    paddingTop: "100px",
    boxSizing: "border-box",
  },

  tripListSection: {
    maxWidth: 600,
    margin: "8px auto 40px",
    width: "100%",
  },
  formWrapper: {
    transform: "translateY(-50px)",
    backgroundColor: "#3B82F6",
    border: "2px solid #ffffff",
    padding: 18,
    borderRadius: 26,
    width: "100%",
    maxWidth: 640,
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.1)",
  },
};
