import { useEffect, useState } from "react";
import { Link, Outlet } from "react-router-dom";
import { auth } from "../firebase";
import { onAuthStateChanged } from "firebase/auth";
import Header from "./Header";
import Footer from "./Footer";

const ADMIN_EMAIL = "daniyas@gmail.com";

export default function Layout() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsAdmin(u?.email === ADMIN_EMAIL);
    });
    return () => unsub();
  }, []);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
        background: "#3B82F6",
        overflow: "hidden",
      }}
    >
      <Header />

      <div style={{ flex: 1 }}>
        <Outlet />
      </div>

      <Footer />
    </div>
  );
}

const sx = {
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "14px 24px",
    borderBottom: "1px solid #e5e7eb",
    background: "transparent",
    position: "sticky",
    top: 0,
    zIndex: 100,
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  },
  brandLink: {
    textDecoration: "none",
    display: "inline-block",
    lineHeight: 1,
    whiteSpace: "nowrap",
  },
  brandText: {
    fontSize: 30,
    fontWeight: 900,
    letterSpacing: -0.5,
    color: "#ffffffff",
    display: "inline-block",
  },
  right: { display: "flex", alignItems: "center", gap: 12 },

  adminBtn: {
    textDecoration: "none",
    border: "1px solid #bfd3ff",
    background: "#e8f0ff",
    color: "#1d4ed8",
    padding: "6px 10px",
    borderRadius: 8,
    fontWeight: 700,
  },

  userEmail: { color: "#ffffffff", fontSize: 14 },
  logoutBtn: {
    border: "1px solid #e5e7eb",
    background: "#fff",
    borderRadius: 8,
    padding: "6px 10px",
    cursor: "pointer",
    fontWeight: 600,
  },
  loginBtn: {
    textDecoration: "none",
    background: "#2563eb",
    color: "#fff",
    padding: "8px 14px",
    borderRadius: 8,
    fontWeight: 600,
  },
};
