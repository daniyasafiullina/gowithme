import { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { auth } from "../firebase";
import { onAuthStateChanged } from "firebase/auth";

const ADMIN_EMAIL = "daniyas@gmail.com";

export default function Header() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { pathname } = location;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      console.log("AUTH STATE CHANGED:", u?.email);
      setUser(u);
      setIsAdmin(u?.email === ADMIN_EMAIL);
      setLoading(false);
    });
    return () => unsub();
  }, [pathname]);

  const handleLogout = async () => {
    await auth.signOut();
    navigate("/login");
  };

  if (loading) return null;

  return (
    <header style={sx.header}>
      <Link to="/" style={{ textDecoration: "none", color: "white" }}>
        <h1 style={{ fontWeight: 800, fontSize: 26 }}>GoWithMe</h1>
      </Link>

      <nav style={sx.navLinks}>
        <Link
          to="/create"
          style={pathname === "/create" ? sx.activeLink : sx.link}
        >
          Home
        </Link>

        <span style={sx.separator}>|</span>

        <Link
          to="/trips"
          style={pathname === "/trips" ? sx.activeLink : sx.link}
        >
          My Trips
        </Link>

        {isAdmin && (
          <>
            <span style={sx.separator}>|</span>
            <Link
              to="/admin"
              style={pathname === "/admin" ? sx.activeLink : sx.link}
            >
              Admin
            </Link>
          </>
        )}

        <span style={sx.separator}>|</span>

        <Link
          to="/profile"
          style={pathname === "/profile" ? sx.activeLink : sx.link}
        >
          Profile
        </Link>

        <span style={sx.separator}>|</span>

        <button onClick={handleLogout} style={sx.linkBtn}>
          Log out
        </button>
      </nav>
    </header>
  );
}

const sx = {
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "0px 60px",
    background: "#3B82F6",
    borderBottom: "2px solid #ffff",
    position: "sticky",
    top: 0,
    zIndex: 100,
    fontFamily:
      '"system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"',
  },
  navLinks: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    fontSize: 14,
  },
  link: {
    fontSize: 14,
    color: "#ffffffff",
    textDecoration: "none",
    fontWeight: 600,
  },
  activeLink: {
    fontSize: 14,
    color: "#ffffffff",
    fontWeight: 600,
    textDecoration: "underline",
  },
  separator: {
    color: "#ffffffff",
    margin: "0 6px",
  },
  linkBtn: {
    background: "none",
    border: "none",
    padding: 0,
    fontSize: 14,
    color: "#ffffffff",
    fontWeight: 600,
    cursor: "pointer",
  },
};
