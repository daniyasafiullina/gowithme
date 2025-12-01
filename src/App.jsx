import { useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { auth } from "./firebase";
import { onAuthStateChanged } from "firebase/auth";

import Auth from "./Auth";
import TripDetail from "./pages/TripDetail";
import DayPlan from "./pages/DayPlan";
import Admin from "./pages/Admin";

import { useUserDoc } from "./hooks/useUserDoc";
import Layout from "./components/Layout";

import CreateTrip from "./pages/CreateTrip";
import TripsList from "./pages/TripList";
import Profile from "./pages/Profile";

function AdminGuard({ profile, children }) {
  if (profile === undefined) {
    return <p style={{ padding: 24 }}>Loading…</p>;
  }
  if (!profile || profile.role !== "admin") {
    return <Navigate to="/" replace />;
  }
  return children;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const profile = useUserDoc();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setReady(true);
    });
    return () => unsub();
  }, []);

  if (!ready) {
    return <p style={{ padding: 24 }}>Loading…</p>;
  }

  if (!user) {
    return <Auth />;
  }

  console.log("auth uid:", user.uid);
  console.log("profile from Firestore:", profile);

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<CreateTrip />} />
        <Route path="trip/:id" element={<TripDetail />} />
        <Route path="trip/:id/day/:date" element={<DayPlan />} />
        <Route path="create" element={<CreateTrip />} />
        <Route path="trips" element={<TripsList />} />
        <Route
          path="admin"
          element={
            <AdminGuard profile={profile}>
              <Admin />
            </AdminGuard>
          }
        />
      </Route>
      <Route path="/profile" element={<Profile />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
