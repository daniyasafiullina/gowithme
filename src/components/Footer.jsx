import { FaFacebookF, FaInstagram, FaEnvelope } from "react-icons/fa";

export default function Footer() {
  return (
    <footer style={styles.wrap}>
      <div style={styles.inner}>
        <div style={styles.column}>
          <h4 style={styles.heading}>GoWithMe</h4>
          <p style={styles.text}>
            Plan, share, and explore your adventures with ease.
          </p>
        </div>

        <div style={styles.column}>
          <h4 style={styles.heading}>Connect</h4>
          <div style={styles.iconRow}>
            <a href="mailto:contact@gowithme.com" style={styles.iconLink}>
              <FaEnvelope />
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              style={styles.iconLink}
            >
              <FaInstagram />
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              style={styles.iconLink}
            >
              <FaFacebookF />
            </a>
          </div>
        </div>
      </div>
      <p style={styles.bottomText}>
        © {new Date().getFullYear()} GoWithMe. All rights reserved.
      </p>
    </footer>
  );
}

const styles = {
  wrap: {
    backgroundColor: "#f3f4f6",
    padding: "40px 20px 20px",
    borderTop: "1px solid #e5e7eb",
    fontSize: 14,
    color: "#6b7280",
    marginTop: 40,
  },
  inner: {
  display: "flex",
  justifyContent: "flex-start", 
  maxWidth: 960,
  margin: "0 auto",
  flexWrap: "wrap",
  gap: 100, 
  paddingLeft: 120, 
},
  column: {
    flex: "1 1 200px",
  },
  heading: {
    fontSize: 16,
    fontWeight: 600,
    marginBottom: 10,
    color: "#111827",
  },
  text: {
    fontSize: 14,
    lineHeight: 1.5,
  },
  iconRow: {
    display: "flex",
    gap: 16,
    marginTop: 10,
  },
  iconLink: {
    fontSize: 22,
    color: "#2563eb",
    textDecoration: "none",
  },
  bottomText: {
    textAlign: "center",
    marginTop: 30,
    fontSize: 13,
    color: "#9ca3af",
  },
};