import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { saveAuth } from "../auth";

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    console.log("Attempting login for:", email); // Debug step
    setError("");

    try {
      const res = await axios.post("http://127.0.0.1:8000/auth/login", {
        email,
        password,
      });

      console.log("Login Success! Response data:", res.data);
      saveAuth(res.data);
      
      const role = res.data.user.role;
      navigate(`/${role}`); // Shortened navigation logic

    } catch (err) {
      console.error("Login Error:", err);
      setError(err?.response?.data?.detail || "Connection Error");
    }
  }

  return (
    <div style={styles.container}>
      {/* Icon and Header as seen in the design */}
      <div style={styles.logoContainer}>
        <div style={styles.iconBox}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 10v6M2 10l10-5 10 5-10 5z"></path>
            <path d="M6 12v5c3 3 9 3 12 0v-5"></path>
          </svg>
        </div>
      </div>

      <div style={styles.header}>
        <h1 style={styles.title}>Welcome Back</h1>
        <p style={styles.subtitle}>Sign in to MiSched</p>
      </div>

      <form onSubmit={handleSubmit} style={styles.card}>
        <div style={styles.inputGroup}>
          <label style={styles.label}>Email Address</label>
          <input
            type="email"
            placeholder="you@misched.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={styles.input}
            required
          />
        </div>

        <div style={styles.inputGroup}>
          <label style={styles.label}>Password</label>
          <input
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={styles.input}
            required
          />
        </div>

        <button type="submit" style={styles.button}>
          Login
        </button>

        {error && <p style={styles.error}>{error}</p>}
      </form>
    </div>
  );
}

const styles = {
  container: {
    height: "100vh",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    background: "#f9fafb", // Light background
    fontFamily: "'Inter', sans-serif",
  },
  logoContainer: {
    marginBottom: 20,
  },
  iconBox: {
    background: "#5b5ced", // Exact purple from design
    width: 60,
    height: 60,
    borderRadius: 14,
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    boxShadow: "0 4px 10px rgba(91, 92, 237, 0.3)",
  },
  header: {
    textAlign: "center",
    marginBottom: 30,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#111827",
    margin: 0,
  },
  subtitle: {
    fontSize: 16,
    color: "#6b7280",
    marginTop: 5,
  },
  card: {
    padding: "32px",
    borderRadius: 16,
    background: "white",
    width: "100%",
    maxWidth: 420,
    display: "flex",
    flexDirection: "column",
    gap: 20,
    boxShadow: "0 10px 25px rgba(0, 0, 0, 0.05)", // Soft shadow
  },
  inputGroup: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },
  input: {
    padding: "12px 16px",
    borderRadius: 8,
    border: "1px solid #d1d5db",
    fontSize: 16,
    outline: "none",
  },
  button: {
    padding: "14px",
    borderRadius: 8,
    border: "none",
    background: "#5b5ced", // Same purple as icon
    color: "white",
    fontSize: 16,
    fontWeight: "600",
    cursor: "pointer",
    marginTop: 10,
    boxShadow: "0 4px 10px rgba(91, 92, 237, 0.2)",
  },
  error: {
    color: "#ef4444",
    fontSize: 14,
    textAlign: "center",
    marginTop: 10,
  },
};