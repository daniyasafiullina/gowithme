import { useEffect, useState } from "react";
import { auth, db } from "../firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { updatePassword } from "firebase/auth";

export default function Profile() {
  const [userData, setUserData] = useState(null);
  const [name, setName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    async function load() {
      if (!auth.currentUser) return;
      const ref = doc(db, "users", auth.currentUser.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        setUserData(snap.data());
        setName(snap.data().name || "");
      }
    }
    load();
  }, []);

  async function saveProfile() {
    try {
      setBusy(true);
      setMsg("");

      const uid = auth.currentUser.uid;

      await updateDoc(doc(db, "users", uid), {
        name: name.trim(),
      });

      setMsg("Changes saved successfully ✔");
    } catch (err) {
      setMsg("Failed to update profile.");
      console.error(err);
    } finally {
      setBusy(false);
    }
  }

  async function changeUserPassword() {
    if (!newPassword.trim()) return alert("Enter a valid password");
    try {
      setBusy(true);
      await updatePassword(auth.currentUser, newPassword);
      setNewPassword("");
      setMsg("Password updated successfully 🔑");
    } catch (err) {
      setMsg("Password update failed.");
      console.log(err);
    } finally {
      setBusy(false);
    }
  }

  if (!userData) return null;

  return (
    <div style={styles.screen}>
      <div style={styles.card}>
        <h1 style={styles.brand}>My Profile</h1>

        {msg && <div style={styles.msgBox}>{msg}</div>}

        <label style={styles.label}>
          Name
          <input
            style={styles.input}
            type="text"
            value={name}
            placeholder="Your full name"
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <label style={styles.label}>
          Email
          <input
            style={styles.input}
            type="email"
            disabled
            value={userData.email}
          />
        </label>

        <button style={styles.primaryBtn} disabled={busy} onClick={saveProfile}>
          {busy ? "Saving..." : "Save Profile"}
        </button>

        <div style={styles.divider} />

        <label style={styles.label}>
          New Password
          <input
            style={styles.input}
            type="password"
            placeholder="Enter new password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </label>

        <button
          style={styles.primaryBtn}
          disabled={busy}
          onClick={changeUserPassword}
        >
          Change Password
        </button>
      </div>
    </div>
  );
}

const styles = {
  screen: {
    minHeight: "100vh",
    display: "grid",
    placeItems: "center",
    backgroundImage: `url("/danyapat2.png")`,
    backgroundSize: "cover",
    backgroundRepeat: "no-repeat",
    backgroundColor: "#3B82F6",
    padding: 20,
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
    display: "grid",
    gap: 14,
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
    border: "1px solid #d1d5db",
    fontSize: 14,
    outline: "none",
  },
  primaryBtn: {
    padding: "10px 12px",
    borderRadius: 10,
    border: "1px solid #3B82F6",
    background: "#3B82F6",
    color: "#fff",
    fontWeight: 600,
    fontSize: 15,
    cursor: "pointer",
  },
  divider: {
    height: 1,
    background: "#f1f5f9",
    margin: "6px 0",
  },
  msgBox: {
    background: "#e0f7ff",
    color: "#0369a1",
    borderRadius: 8,
    padding: "8px 12px",
    fontSize: 14,
    border: "1px solid #bae6fd",
    textAlign: "center",
  },
};
