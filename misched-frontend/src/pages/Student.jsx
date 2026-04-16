import React, { useEffect, useState } from "react";
import { api } from "../api";
import { getUser, logout } from "../auth";
import { useNavigate } from "react-router-dom";

export default function Student() {
  const nav = useNavigate();
  const user = getUser();

  const [tab, setTab] = useState("timetable");
  const [rows, setRows] = useState([]);
  const [enrolledModules, setEnrolledModules] = useState([]);
  const [summary, setSummary] = useState(null);
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    api
      .get("/student/attendance-summary")
      .then((r) => setSummary(r.data))
      .catch(console.error);
    api
      .get("/alerts")
      .then((r) => {
        if (r.data?.alerts) setAlerts(r.data.alerts);
      })
      .catch(console.error);
    loadTimetable();
  }, []);

  async function loadTimetable() {
    try {
      const res = await api.get("/student/timetable");
      setEnrolledModules(res.data.enrolled_modules || []);
      setRows(res.data.lectures || []);
    } catch (error) {
      console.error("Failed to load timetable", error);
    }
  }

  function signOut() {
    logout();
    nav("/");
  }

  return (
    <div style={styles.layout}>
      {/* SIDEBAR */}
      <div style={styles.sidebar}>
        <div>
          <h2 style={styles.sidebarBrand}>MiSched</h2>
          <div style={styles.sidebarUserBox}>
            <span style={styles.userRoleBadge}>STUDENT</span>
            <p style={styles.sidebarUserName}>{user?.name}</p>
          </div>

          <div style={styles.navMenu}>
            <button
              style={tab === "timetable" ? styles.navActive : styles.navItem}
              onClick={() => setTab("timetable")}
            >
              My Timetable
            </button>
            <button
              style={tab === "home" ? styles.navActive : styles.navItem}
              onClick={() => setTab("home")}
            >
              Attendance Profile
            </button>
          </div>
        </div>

        <button style={styles.logoutBtn} onClick={signOut}>
          Logout
        </button>
      </div>

      {/* MAIN CONTENT AREA */}
      <div style={styles.mainContent}>
        <div style={styles.headerSection}>
          <h2 style={styles.pageTitle}>Student Dashboard</h2>
          <p style={styles.subtitle}>
            Check your upcoming classes and attendance record.
          </p>
        </div>

        {alerts.length > 0 && (
          <div style={styles.alertBanner}>
            <span style={{ fontSize: "24px", marginRight: "15px" }}>📍</span>
            <div>
              <strong
                style={{
                  fontSize: "18px",
                  display: "block",
                  marginBottom: "5px",
                }}
              >
                Location Reminder for Tomorrow
              </strong>
              <span style={{ display: "block", marginBottom: "8px" }}>
                You have {alerts.length} class(es) scheduled. Please head to:
              </span>
              <ul style={{ margin: 0, paddingLeft: "20px", fontWeight: "600" }}>
                {alerts.map((a) => (
                  <li key={a.id}>
                    Room {a.room} at{" "}
                    {new Date(a.start_time).toLocaleTimeString([], {
                      timeStyle: "short",
                    })}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {tab === "timetable" && (
          <div
            style={{ display: "flex", flexDirection: "column", gap: "24px" }}
          >
            <div style={{ ...styles.card, padding: "20px" }}>
              <h3 style={{ ...styles.cardTitle, fontSize: "16px" }}>
                📚 My Enrolled Modules
              </h3>
              {enrolledModules.length > 0 ? (
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  {enrolledModules.map((m) => (
                    <span key={m.id} style={styles.moduleBadge}>
                      {m.code} - {m.name}
                    </span>
                  ))}
                </div>
              ) : (
                <p style={{ color: "#ef4444", fontSize: "14px", margin: 0 }}>
                  You are not enrolled in any modules yet.
                </p>
              )}
            </div>

            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Your Schedule</h3>
              {rows.length > 0 ? (
                rows.map((r) => (
                  <div key={r.lecture_id} style={styles.timetableRow}>
                    <div style={styles.moduleCode}>
                      {r.module_code} - {r.module_name}
                    </div>
                    <div style={styles.moduleDetail}>
                      <strong>Professor:</strong> {r.professor_name} <br />
                      <strong>Room:</strong> {r.room_name} <br />
                      <strong>Time:</strong>{" "}
                      {new Date(r.start_time).toLocaleString()} to{" "}
                      {new Date(r.end_time).toLocaleTimeString()}
                    </div>
                  </div>
                ))
              ) : (
                <p style={{ color: "#6b7280", fontWeight: "500" }}>
                  No lectures are scheduled for your modules at this time.
                </p>
              )}
            </div>
          </div>
        )}

        {tab === "home" && summary && (
          <div style={styles.card}>
            <h3 style={styles.cardTitle}>Attendance Profile</h3>
            <p style={{ color: "#6b7280", marginBottom: "20px" }}>
              Welcome back, <strong>{user?.name || "Student"}</strong>
            </p>

            <div style={styles.grid}>
              <div
                style={{
                  ...styles.gridItem,
                  backgroundColor: "#dcfce7",
                  color: "#166534",
                }}
              >
                Present: {summary.attended}
              </div>
              <div
                style={{
                  ...styles.gridItem,
                  backgroundColor: "#fef2f2",
                  color: "#991b1b",
                }}
              >
                Missed: {summary.missed}
              </div>
              <div
                style={{
                  ...styles.gridItem,
                  backgroundColor: "#fef3c7",
                  color: "#92400e",
                }}
              >
                Late: {summary.late}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  layout: {
    display: "flex",
    minHeight: "100vh",
    backgroundColor: "#f9fafb",
    fontFamily: "'Inter', sans-serif",
  },

  // Sidebar Styles
  sidebar: {
    width: "250px",
    backgroundColor: "#ffffff",
    borderRight: "1px solid #e5e7eb",
    display: "flex",
    flexDirection: "column",
    padding: "24px",
    position: "fixed",
    height: "100vh",
    boxSizing: "border-box",
    justifyContent: "space-between",
  },
  sidebarBrand: {
    fontSize: "24px",
    fontWeight: "800",
    color: "#111827",
    margin: "0 0 24px 0",
  },
  sidebarUserBox: {
    padding: "16px",
    backgroundColor: "#f3f4f6",
    borderRadius: "12px",
    marginBottom: "32px",
  },
  userRoleBadge: {
    fontSize: "11px",
    fontWeight: "700",
    color: "#5b5ced",
    letterSpacing: "1px",
  },
  sidebarUserName: {
    margin: "4px 0 0 0",
    fontSize: "16px",
    fontWeight: "600",
    color: "#1f2937",
  },
  navMenu: { display: "flex", flexDirection: "column", gap: "8px" },
  navItem: {
    padding: "12px 16px",
    borderRadius: "8px",
    border: "none",
    backgroundColor: "transparent",
    color: "#4b5563",
    fontWeight: "600",
    cursor: "pointer",
    textAlign: "left",
    fontSize: "15px",
    transition: "0.2s",
  },
  navActive: {
    padding: "12px 16px",
    borderRadius: "8px",
    border: "none",
    backgroundColor: "#5b5ced",
    color: "#ffffff",
    fontWeight: "600",
    cursor: "pointer",
    textAlign: "left",
    fontSize: "15px",
    transition: "0.2s",
  },
  logoutBtn: {
    padding: "12px 16px",
    borderRadius: "8px",
    border: "1px solid #fca5a5",
    backgroundColor: "#fef2f2",
    color: "#ef4444",
    fontWeight: "600",
    cursor: "pointer",
    textAlign: "center",
    width: "100%",
    transition: "0.2s",
  },

  // Main Content Styles
  mainContent: {
    marginLeft: "250px",
    flex: 1,
    padding: "40px",
    boxSizing: "border-box",
  },
  headerSection: { marginBottom: "32px" },
  pageTitle: {
    margin: "0 0 4px 0",
    fontSize: "28px",
    fontWeight: "700",
    color: "#111827",
  },
  subtitle: { margin: 0, color: "#6b7280" },

  alertBanner: {
    padding: "16px",
    backgroundColor: "#fff3cd",
    color: "#856404",
    borderRadius: "8px",
    border: "1px solid #ffeeba",
    marginBottom: "24px",
    display: "flex",
    alignItems: "flex-start",
    boxShadow: "0 2px 4px rgba(0,0,0,0.05)",
  },
  card: {
    backgroundColor: "white",
    padding: 32,
    borderRadius: 16,
    boxShadow: "0 10px 25px rgba(0, 0, 0, 0.05)",
  },
  cardTitle: { fontSize: 20, marginBottom: 16, color: "#111827", marginTop: 0 },
  grid: { display: "flex", gap: 16 },
  gridItem: {
    flex: 1,
    padding: 20,
    borderRadius: 12,
    textAlign: "center",
    fontWeight: "600",
  },
  timetableRow: {
    padding: "16px",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    marginBottom: "12px",
    backgroundColor: "#f9fafb",
    borderLeft: "4px solid #5b5ced",
  },
  moduleCode: {
    fontWeight: "700",
    color: "#111827",
    fontSize: "16px",
    marginBottom: "4px",
  },
  moduleDetail: { fontSize: 14, color: "#475569", lineHeight: "1.6" },
  moduleBadge: {
    backgroundColor: "#e0e7ff",
    color: "#3730a3",
    padding: "6px 12px",
    borderRadius: "999px",
    fontSize: "13px",
    fontWeight: "600",
    border: "1px solid #c7d2fe",
  },
};
