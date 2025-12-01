import { useEffect, useState } from "react";
import { auth } from "./firebase";
import { db } from "./firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { updateProfile } from "firebase/auth";

export default function Auth() {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  const handleSignup = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);

    try {
      await createUserWithEmailAndPassword(auth, email, password);

      await updateProfile(auth.currentUser, {
        displayName: name.trim(),
      });

      const uid = auth.currentUser.uid;
      await setDoc(doc(db, "users", uid), {
        email: auth.currentUser.email,
        name: name.trim(),
        role: "user",
        createdAt: Date.now(),
      });

      setEmail("");
      setPassword("");
      setName("");
    } catch (e) {
      setErr(cleanFirebaseError(e.message));
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      setEmail("");
      setPassword("");
    } catch (e) {
      setErr(cleanFirebaseError(e.message));
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  if (user) {
    return (
      <div style={styles.screen}>
        <div style={styles.card}>
          <h1 style={styles.brand}>GoWithMe</h1>
          <p style={{ color: "#374151", marginTop: 8 }}>
            Signed in as <b>{user.email}</b>
          </p>
          <button style={styles.primaryBtn} onClick={handleLogout}>
            Log out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.screen}>
      <div style={styles.card}>
        <h1 style={styles.brand}>GoWithMe</h1>
        <h2 style={styles.title}>
          {mode === "login" ? "" : "Create your account"}
        </h2>

        {err && <div style={styles.errorBox}>{err}</div>}

        <form
          onSubmit={mode === "login" ? handleLogin : handleSignup}
          style={{ display: "grid", gap: 10 }}
        >
          <label style={styles.label}>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              style={styles.input}
            />
          </label>

          <label style={styles.label}>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              minLength={6}
              style={styles.input}
            />
          </label>

          {mode === "signup" && (
            <label style={styles.label}>
              Name
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                required
                style={styles.input}
              />
            </label>
          )}

          <button disabled={busy} type="submit" style={styles.primaryBtn}>
            {busy ? "Please wait…" : mode === "login" ? "Log in" : "Sign up"}
          </button>
        </form>

        <div style={styles.divider} />

        <p style={styles.switchLine}>
          {mode === "login" ? "No account?" : "Already have an account?"}{" "}
          <button
            type="button"
            onClick={() => {
              setMode(mode === "login" ? "signup" : "login");
              setErr("");
            }}
            style={styles.linkBtn}
          >
            {mode === "login" ? "Sign up" : "Log in"}
          </button>
        </p>

        {mode === "signup" && (
          <p style={styles.finePrint}>
            Password must be at least 6 characters.
          </p>
        )}
      </div>
    </div>
  );
}

const styles = {
  screen: {
    minHeight: "100vh",
    display: "grid",
    placeItems: "center",
    padding: 16,
    backgroundImage: `url("/danyapat2.png")`,
    backgroundColor: "#3B82F6",
    backgroundSize: "cover",
    backgroundRepeat: "no-repeat",
  },
  card: {
    width: "100%",
    maxWidth: 380,
    background: "#fff",
    borderRadius: 16,
    padding: 24,
    boxShadow:
      "0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1)",
    border: "1px solid #e5e7eb",
  },
  brand: {
    margin: 0,
    fontSize: 28,
    fontWeight: 800,
    letterSpacing: 0.2,
    color: "#3B82F6",
    textAlign: "center",
    fontFamily:
      '"system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"',
  },
  title: {
    margin: "18px 0 16px",
    fontSize: 16,
    color: "#374151",
    fontWeight: 600,
    fontFamily:
      '"system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"',
  },
  label: {
    fontSize: 16,
    color: "#374151",
    display: "grid",
    gap: 6,
    fontFamily:
      '"system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"',
  },
  input: {
    padding: "10px 12px",
    borderRadius: 10,
    border: "1px solid #e5e7eb",
    outline: "none",
    fontSize: 14,
    transition: "box-shadow 120ms ease, border-color 120ms ease",
  },
  primaryBtn: {
    marginTop: 6,
    padding: "10px 12px",
    width: "100%",
    borderRadius: 10,
    border: "1px solid #3B82F6",
    background: "#3B82F6",
    color: "white",
    fontWeight: 600,
    fontSize: 16,
    cursor: "pointer",
  },
  divider: {
    height: 1,
    background: "#f1f5f9",
    margin: "16px 0",
  },
  switchLine: {
    margin: 0,
    color: "#4b5563",
    fontSize: 14,
    fontFamily:
      '"system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"',
  },
  linkBtn: {
    background: "none",
    border: "none",
    color: "#2563eb",
    cursor: "pointer",
    padding: 0,
    fontWeight: 600,
    fontSize: 14,
    fontFamily:
      '"system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"',
  },
  errorBox: {
    background: "#fee2e2",
    color: "#b91c1c",
    padding: "10px 12px",
    borderRadius: 10,
    border: "1px solid #fecaca",
    marginBottom: 10,
    fontSize: 14,
  },
  finePrint: {
    marginTop: 28,
    fontSize: 12,
    color: "#6b7280",
    textAlign: "center",
    fontFamily:
      '"system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"',
  },
};

function cleanFirebaseError(msg = "") {
  if (msg.includes("auth/invalid-email")) return "Invalid email address.";
  if (msg.includes("auth/user-not-found")) return "No account with this email.";
  if (msg.includes("auth/wrong-password")) return "Incorrect password.";
  if (msg.includes("auth/email-already-in-use")) return "Email already in use.";
  if (msg.includes("auth/weak-password")) return "Password is too weak.";
  return msg.replace("Firebase: ", "");
}
