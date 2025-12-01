import { useEffect, useState, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  doc,
  getDoc,
  collection,
  addDoc,
  getDocs,
  orderBy,
  query,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from "firebase/firestore";
import { db, auth } from "../firebase";
import { onAuthStateChanged } from "firebase/auth";

import SectionItems from "../components/SectionItems";
import ShareDialog from "../components/ShareDialog";

import {
  MapContainer,
  TileLayer,
  useMap,
  useMapEvents,
  Marker,
  Popup,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";
import "react-calendar/dist/Calendar.css";
import Calendar from "react-calendar";
import { format } from "date-fns";
import TripMarkers from "../components/TripMarkers";
import { Share2 } from "lucide-react";

import L from "leaflet";
import iconUrl from "leaflet/dist/images/marker-icon.png";
import iconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl,
  iconUrl,
  shadowUrl,
});

function SetViewOnChange({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

function ClickToAddMarker({ tripId, sections }) {
  const [draft, setDraft] = useState(null);
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [editedName, setEditedName] = useState("");
  const markerRef = useRef(null);

  useMapEvents({
    async click(e) {
      const { lat, lng } = e.latlng;

      setDraft({ lat, lng, name: "Loading…", loading: true });
      setEditedName("Loading…");

      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
        );
        const data = await res.json();

        const placeName =
          (data.display_name && data.display_name.split(",")[0]) ||
          data.name ||
          "Unnamed place";

        setDraft({ lat, lng, name: placeName, loading: false });
        setEditedName(placeName);
      } catch (err) {
        console.error("Reverse geocode failed:", err);
        setDraft({ lat, lng, name: "Unknown place", loading: false });
        setEditedName("Unknown place");
      }
    },
  });

  useEffect(() => {
    if (markerRef.current) {
      markerRef.current.openPopup();
    }
  }, [draft]);

  async function saveMarkerAndAddToList() {
    if (!draft || !editedName.trim()) return;

    const markerRef = await addDoc(collection(db, "trips", tripId, "markers"), {
      title: editedName.trim(),
      notes: "",
      lat: draft.lat,
      lng: draft.lng,
      createdAt: Date.now(),
      createdBy: auth.currentUser?.uid || null,
    });

    if (selectedSectionId) {
      const listItemRef = collection(
        db,
        "trips",
        tripId,
        "sections",
        selectedSectionId,
        "items"
      );
      await addDoc(listItemRef, {
        title: editedName.trim(),
        done: false,
        createdAt: Date.now(),
        lat: draft.lat,
        lng: draft.lng,
      });
    }

    setDraft(null);
    setEditedName("");
    setSelectedSectionId("");
  }

  if (!draft) return null;

  return (
    <Marker position={[draft.lat, draft.lng]} ref={markerRef}>
      <Popup autoClose={false} closeOnClick={false}>
        <div style={{ fontSize: 14, maxWidth: 200, lineHeight: 1.4 }}>
          <label style={{ fontWeight: 600, display: "block", marginBottom: 6 }}>
            Marker name:
          </label>
          <input
            type="text"
            value={editedName}
            onChange={(e) => setEditedName(e.target.value)}
            style={{
              width: "100%",
              marginBottom: 8,
              padding: "6px 8px",
              borderRadius: 4,
              border: "1px solid #ccc",
              fontSize: 14,
            }}
          />
          <label style={{ fontWeight: 600, display: "block", marginBottom: 6 }}>
            Add to list:
          </label>
          <select
            value={selectedSectionId}
            onChange={(e) => setSelectedSectionId(e.target.value)}
            style={{
              width: "100%",
              marginBottom: 10,
              padding: "6px 8px",
              borderRadius: 4,
              border: "1px solid #ccc",
              fontSize: 14,
            }}
          >
            <option value="">None</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>

          <button
            onClick={saveMarkerAndAddToList}
            style={{
              width: "100%",
              background: "#3B82F6",
              border: "1px solid #3B82F6",
              borderRadius: 6,
              padding: "6px 8px",
              color: "#fff",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Save to trip
          </button>
        </div>
      </Popup>
    </Marker>
  );
}

function SectionBlock({
  sec,
  tripId,
  collapsed,
  onToggle,
  onRemove,
  onFocusMap,
}) {
  const [hoverHeader, setHoverHeader] = useState(false);

  return (
    <div style={styles.sectionItem}>
      <div
        style={styles.sectionHeader}
        onClick={onToggle}
        onMouseEnter={() => setHoverHeader(true)}
        onMouseLeave={() => setHoverHeader(false)}
      >
        <span
          style={{
            transform: `rotate(${collapsed ? 0 : 90}deg)`,
          }}
        >
          ▶
        </span>

        <h3 style={styles.sectionTitle}>{sec.title}</h3>

        {hoverHeader && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (confirm("Delete this section?")) {
                onRemove();
              }
            }}
            style={styles.sectionTrashBtn}
            title="Delete section"
          >
            🗑
          </button>
        )}
      </div>

      {!collapsed && (
        <div style={{ paddingLeft: 24 }}>
          <SectionItems tripId={tripId} section={sec} onFocusMap={onFocusMap} />
        </div>
      )}
    </div>
  );
}

export default function TripDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);

  const [selectedDate, setSelectedDate] = useState(new Date());

  const [sections, setSections] = useState([]);
  const [newSectionTitle, setNewSectionTitle] = useState("");

  const [mapCenter, setMapCenter] = useState([41.9028, 12.4964]);
  const [mapZoom, setMapZoom] = useState(12);

  const [cityQuery, setCityQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState("");

  const [shareOpen, setShareOpen] = useState(false);

  const [members, setMembers] = useState([]);
  const [isOwner, setIsOwner] = useState(false);

  const [accessDenied, setAccessDenied] = useState(false);

  const [searchMarker, setSearchMarker] = useState(null);

  const [searchEditedName, setSearchEditedName] = useState("");
  const [searchSelectedSectionId, setSearchSelectedSectionId] = useState("");

  useEffect(() => {
    if (!id) return;

    const ref = collection(db, "trips", id, "members");
    const unsub = onSnapshot(ref, async (snapshot) => {
      const membersData = await Promise.all(
        snapshot.docs.map(async (d) => {
          const member = { uid: d.id, ...d.data() };
          try {
            const userDoc = await getDoc(doc(db, "users", d.id));
            if (userDoc.exists()) {
              member.email = userDoc.data().email || "";
            }
          } catch (err) {
            console.warn("Could not fetch email for", d.id, err);
          }
          return member;
        })
      );
      setMembers(membersData);
    });

    return unsub;
  }, [id]);

  useEffect(() => {
    if (!id) return;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      console.log("Auth state changed. User is:", user);

      if (!user) {
        console.log("No user -> access denied");
        setAccessDenied(true);
        setLoading(false);
        return;
      }

      const me = user.uid;

      try {
        const tripRef = doc(db, "trips", id);
        const tripSnap = await getDoc(tripRef);

        if (!tripSnap.exists()) {
          console.log("Trip not found");
          setTrip(null);
          setLoading(false);
          return;
        }

        const data = tripSnap.data();
        const iAmOwner = data.ownerId === me;

        let iAmMember = false;
        if (!iAmOwner) {
          const mRef = doc(db, "trips", id, "members", me);
          const mSnap = await getDoc(mRef);
          iAmMember = mSnap.exists();
        }

        if (!iAmOwner && !iAmMember) {
          console.log("User is not owner or member → access denied");
          setAccessDenied(true);
          setLoading(false);
          return;
        }

        console.log("User has access to trip");
        setTrip({ id: tripSnap.id, ...data });
        setIsOwner(iAmOwner);
        setLoading(false);
      } catch (err) {
        console.error("Error loading trip:", err);
        setTrip(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [id]);

  useEffect(() => {
    if (trip?.map?.center) {
      setMapCenter([trip.map.center.lat, trip.map.center.lng]);
      setMapZoom(trip.map.zoom || 12);
    }
  }, [trip]);

  async function loadSections() {
    const colRef = collection(db, "trips", id, "sections");
    const qy = query(colRef, orderBy("createdAt", "asc"));
    const snap = await getDocs(qy);
    setSections(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  }

  useEffect(() => {
    if (!id) return;

    async function ensureSections() {
      const colRef = collection(db, "trips", id, "sections");
      const qy = query(colRef, orderBy("createdAt", "asc"));
      const snap = await getDocs(qy);
      const existing = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setSections(existing);

      if (existing.length === 0) {
        const defaultSections = ["Sightseeings", "Food", "Museums"];

        await Promise.all(
          defaultSections.map((title, idx) =>
            addDoc(colRef, {
              title,
              createdAt: Date.now(),
              order: idx,
              collapsed: false,
            })
          )
        );

        const snap2 = await getDocs(qy);
        setSections(snap2.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    }

    ensureSections();
  }, [id]);

  async function addSection(e) {
    e.preventDefault();
    const title = newSectionTitle.trim();
    if (!title) return;
    const colRef = collection(db, "trips", id, "sections");
    await addDoc(colRef, {
      title,
      createdAt: Date.now(),
      order: sections.length,
      collapsed: false,
    });
    setNewSectionTitle("");
    loadSections();
  }

  async function toggleSection(sec) {
    const ref = doc(db, "trips", id, "sections", sec.id);
    await updateDoc(ref, { collapsed: !sec.collapsed });
    setSections((list) =>
      list.map((s) =>
        s.id === sec.id ? { ...s, collapsed: !sec.collapsed } : s
      )
    );
  }

  async function removeSection(secId) {
    await deleteDoc(doc(db, "trips", id, "sections", secId));
    setSections((list) => list.filter((s) => s.id !== secId));
  }

  async function handleSearchPlace(e) {
    e.preventDefault();
    const q = cityQuery.trim();
    if (!q) return;

    setSearching(true);
    setSearchErr("");
    setSearchMarker(null);

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          q
        )}`
      );
      const data = await res.json();

      if (!Array.isArray(data) || data.length === 0) {
        setSearchErr("Place not found.");
        return;
      }

      const best = data[0];
      const lat = parseFloat(best.lat);
      const lng = parseFloat(best.lon);

      setMapCenter([lat, lng]);
      setMapZoom(16);

      const shortName =
        (best.display_name && best.display_name.split(",")[0]) ||
        best.name ||
        q;

      setSearchMarker({ lat, lng, title: shortName });
      setSearchEditedName(shortName);
      setSearchSelectedSectionId("");

      if (trip?.id) {
        await updateDoc(doc(db, "trips", trip.id), {
          map: {
            center: { lat, lng },
            zoom: 16,
          },
        });
      }
    } catch (err) {
      console.error(err);
      setSearchErr("Search failed. Try again.");
    } finally {
      setSearching(false);
    }
  }

  if (accessDenied)
    return (
      <p style={{ padding: 20, color: "red", fontSize: 20 }}>
        You are not a member of this trip.
      </p>
    );
  if (loading) return <p style={{ padding: 20 }}>Loading…</p>;

  if (!trip) return <p style={{ padding: 20 }}>Trip not found.</p>;

  return (
    <div style={styles.fullscreenWrap}>
      <aside style={styles.sidebar}>
        <div style={styles.sidebarInner}>
          <div style={styles.sidebarHeader}>
            <h2 style={styles.tripTitle}>{trip.title}</h2>
          </div>

          <div style={styles.metaBlock}>
            <label style={styles.metaLabel}>Shared with</label>
            <p style={styles.metaValue}>
              {members
                .map((m) => `${m.email || m.uid} (${m.role || "editor"})`)
                .join(", ")}
            </p>
          </div>

          <div style={styles.plannerShareRow}>
            <button
              onClick={() =>
                navigate(
                  `/trip/${trip.id}/day/${
                    trip.startDate || format(new Date(), "yyyy-MM-dd")
                  }`
                )
              }
              style={styles.dayPlannerBtn}
            >
              📅 Day Planner
            </button>

            {isOwner && (
              <button
                onClick={() => setShareOpen(true)}
                style={styles.shareBtnFlat}
              >
                <Share2 size={16} />
                <span>Share</span>
              </button>
            )}
          </div>

          <div style={styles.sectionCard}>
            <label style={styles.metaLabel}>Lists</label>
            {sections.length === 0 ? (
              <p style={styles.emptyMsg}>No lists yet. Add one below.</p>
            ) : (
              <div style={styles.sectionList}>
                {sections.map((sec) => (
                  <SectionBlock
                    key={sec.id}
                    sec={sec}
                    tripId={id}
                    collapsed={sec.collapsed}
                    onToggle={() => toggleSection(sec)}
                    onRemove={() => removeSection(sec.id)}
                    onFocusMap={(coords) => {
                      setMapCenter([coords.lat, coords.lng]);
                      setMapZoom(18);
                    }}
                  />
                ))}
              </div>
            )}

            <form onSubmit={addSection} style={styles.newListForm}>
              <label style={styles.newListLabel}>➕ Create new list</label>
              <div style={styles.newListRow}>
                <input
                  value={newSectionTitle}
                  onChange={(e) => setNewSectionTitle(e.target.value)}
                  placeholder="e.g. Food, Museums, Hotels"
                  style={styles.newListInput}
                />
                <button type="submit" style={styles.newListBtn}>
                  Add
                </button>
              </div>
            </form>
          </div>
        </div>
      </aside>

      <div style={styles.mapArea}>
        <form onSubmit={handleSearchPlace} style={styles.mapSearch}>
          <input
            value={cityQuery}
            onChange={(e) => setCityQuery(e.target.value)}
            placeholder="Search place or city (e.g., Rijksmuseum)"
            style={styles.searchInput}
          />
          <button type="submit" disabled={searching} style={styles.goBtn}>
            {searching ? "Searching…" : "Go"}
          </button>
        </form>

        {searchErr && <div style={styles.searchErr}>{searchErr}</div>}

        <MapContainer
          center={mapCenter}
          zoom={mapZoom}
          style={{
            height: "100%",
            width: "100%",
            cursor: "crosshair",
          }}
        >
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <SetViewOnChange center={mapCenter} zoom={mapZoom} />
          <TripMarkers tripId={trip.id} />
          {searchMarker && (
            <Marker position={[searchMarker.lat, searchMarker.lng]}>
              <Popup autoClose={false} closeOnClick={false}>
                <div style={{ fontSize: 14, maxWidth: 200, lineHeight: 1.4 }}>
                  <label
                    style={{
                      fontWeight: 600,
                      display: "block",
                      marginBottom: 6,
                    }}
                  >
                    Marker name:
                  </label>
                  <input
                    type="text"
                    value={searchEditedName}
                    onChange={(e) => setSearchEditedName(e.target.value)}
                    style={{
                      width: "100%",
                      marginBottom: 8,
                      padding: "6px 8px",
                      borderRadius: 4,
                      border: "1px solid #ccc",
                      fontSize: 14,
                    }}
                  />

                  <label
                    style={{
                      fontWeight: 600,
                      display: "block",
                      marginBottom: 6,
                    }}
                  >
                    Add to list:
                  </label>
                  <select
                    value={searchSelectedSectionId}
                    onChange={(e) => setSearchSelectedSectionId(e.target.value)}
                    style={{
                      width: "100%",
                      marginBottom: 10,
                      padding: "6px 8px",
                      borderRadius: 4,
                      border: "1px solid #ccc",
                      fontSize: 14,
                    }}
                  >
                    <option value="">None</option>
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={async () => {
                      if (!searchEditedName.trim()) return;

                      await addDoc(collection(db, "trips", id, "markers"), {
                        title: searchEditedName.trim(),
                        notes: "",
                        lat: searchMarker.lat,
                        lng: searchMarker.lng,
                        createdAt: Date.now(),
                        createdBy: auth.currentUser?.uid || null,
                      });

                      if (searchSelectedSectionId) {
                        const listItemRef = collection(
                          db,
                          "trips",
                          id,
                          "sections",
                          searchSelectedSectionId,
                          "items"
                        );
                        await addDoc(listItemRef, {
                          title: searchEditedName.trim(),
                          done: false,
                          createdAt: Date.now(),
                          lat: searchMarker.lat,
                          lng: searchMarker.lng,
                        });
                      }

                      setSearchMarker(null);
                      setSearchEditedName("");
                      setSearchSelectedSectionId("");
                    }}
                    style={{
                      width: "100%",
                      background: "#3B82F6",
                      border: "1px solid #3B82F6",
                      borderRadius: 6,
                      padding: "6px 8px",
                      color: "#fff",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Save to trip
                  </button>
                </div>
              </Popup>
            </Marker>
          )}
          <ClickToAddMarker tripId={trip.id} sections={sections} />
        </MapContainer>
      </div>

      <ShareDialog
        tripId={trip.id}
        ownerId={trip.ownerId}
        currentUserId={auth.currentUser?.uid}
        open={shareOpen}
        onClose={() => setShareOpen(false)}
      />
    </div>
  );
}

const styles = {
  fullscreenWrap: {
    display: "flex",
    height: "100vh",
    overflow: "hidden",
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  },
  sidebar: {
    width: "340px",
    background: "#fff",
    borderRight: "1px solid #e5e7eb",
    display: "flex",
    flexDirection: "column",
    overflowY: "auto",
  },
  sidebarInner: { padding: 16 },
  sidebarHeader: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  tripTitle: {
    margin: 0,
    fontSize: 32,
    fontWeight: 700,
    color: "#111827",
  },
  shareBtn: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    padding: "6px 10px",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    background: "#f9fafb",
    cursor: "pointer",
    fontWeight: 600,
  },
  selectedText: {
    fontSize: 12,
    color: "#6b7280",
    marginTop: 6,
  },

  sectionList: {
    display: "grid",
    gap: 8,
  },

  sectionItem: {
    borderBottom: "1px solid #e5e7eb",
    paddingBottom: 12,
    marginBottom: 12,
  },

  sectionHeader: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    cursor: "pointer",
    position: "relative",
  },

  sectionTitle: {
    margin: 0,
    fontSize: 16,
    fontWeight: 600,
    color: "#111827",
    flex: 1,
  },

  sectionTrashBtn: {
    background: "transparent",
    border: "none",
    color: "#dc2626",
    fontSize: 16,
    lineHeight: 1,
    cursor: "pointer",
    padding: 4,
  },

  mapArea: {
    flex: 1,
    position: "relative",
  },

  mapSearch: {
    position: "absolute",
    top: 12,
    left: 60,
    zIndex: 1000,
    display: "flex",
    gap: 8,
    padding: 8,
    background: "rgba(255,255,255,0.95)",
    borderRadius: 10,
    border: "1px solid #e5e7eb",
    boxShadow: "0 6px 14px rgba(0,0,0,0.08)",
  },
  searchInput: {
    padding: "10px 12px",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    minWidth: 260,
    outline: "none",
  },
  goBtn: {
    padding: "10px 12px",
    borderRadius: 8,
    border: "1px solid #3B82F6",
    background: "#3B82F6",
    color: "#fff",
    fontWeight: 600,
    cursor: "pointer",
  },
  saveBtn: {
    padding: "10px 12px",
    borderRadius: 8,
    border: "1px solid #e5e7eb",
    background: "#fff",
    fontWeight: 600,
    cursor: "pointer",
  },
  searchErr: {
    position: "absolute",
    top: 64,
    left: 12,
    zIndex: 1000,
    background: "#fee2e2",
    color: "#b91c1c",
    padding: "8px 10px",
    borderRadius: 8,
    border: "1px solid #fecaca",
    fontSize: 13,
  },

  newListForm: {
    marginTop: 20,
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },

  newListLabel: {
    fontSize: 16,
    fontWeight: 600,
    color: "#111827",
  },

  newListRow: {
    display: "flex",
    gap: 8,
  },

  newListInput: {
    flex: 1,
    padding: "8px 12px",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    outline: "none",
  },

  newListBtn: {
    padding: "8px 14px",
    background: "#3B82F6",
    color: "#fff",
    border: "none",
    borderRadius: 8,
    fontWeight: 600,
    cursor: "pointer",
  },
  dayPlannerBtn: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    background: "#3B82F6",
    color: "#fff",
    border: "1px solid #3B82F6",
    borderRadius: 10,
    padding: "10px 16px",
    fontWeight: 600,
    cursor: "pointer",
    fontSize: 15,
    transition: "background 0.2s",
    marginLeft: 24,
  },

  metaBlock: {
    marginBottom: 24,
  },

  metaLabel: {
    textTransform: "uppercase",
    fontSize: 11,
    fontWeight: 600,
    color: "#6b7280",
    marginBottom: 4,
    display: "block",
  },

  metaValue: {
    fontSize: 13,
    color: "#374151",
    lineHeight: 1.5,
    margin: 0,
  },

  sectionCard: {
    padding: 16,
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    background: "#f9fafb",
    marginBottom: 24,
  },

  emptyMsg: {
    fontSize: 14,
    color: "#9ca3af",
    marginTop: 6,
    marginBottom: 12,
  },

  plannerShareRow: {
    display: "flex",
    gap: 8,
    marginBottom: 24,
  },

  shareBtnFlat: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    padding: "10px 16px",
    border: "1px solid #d1d5db",
    borderRadius: 10,
    background: "#31b948ff",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: 15,
    color: "white",
    transition: "background 0.2s",
  },
};
