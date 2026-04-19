import React, { useEffect, useState } from "react";
import { api } from "../api";
import { getUser, logout } from "../auth";
import { useNavigate } from "react-router-dom";

export default function Staff() {
  const nav = useNavigate();
  const user = getUser();

  const [tab, setTab] = useState("dashboard");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [lectures, setLectures] = useState([]);
  const [students, setStudents] = useState([]);
  
  // FIX: Added the missing alerts variable here!
  const [alerts, setAlerts] = useState([]);

  const [selectedLectureId, setSelectedLectureId] = useState("");
  const [attendanceRecords, setAttendanceRecords] = useState({});

  useEffect(() => {
    async function loadData() {
      try {
        // FIX: Added the api call to fetch the alerts
        const [lecsRes, stuRes, alertsRes] = await Promise.all([
          api.get("/staff/lectures"),
          api.get("/staff/students"),
          api.get("/alerts").catch(() => ({ data: { alerts: [] } })) // Catch just in case alerts fail
        ]);

        setLectures(lecsRes.data);
        if (lecsRes.data.length > 0)
          setSelectedLectureId(String(lecsRes.data[0].id));

        setStudents(stuRes.data);
        
        if (alertsRes.data?.alerts) {
            setAlerts(alertsRes.data.alerts);
        }
        
      } catch (error) {
        setErr("Failed to load dashboard data.");
      }
    }
    loadData();
  }, []);

  function signOut() {
    logout();
    nav("/");
  }
  
  function showTempMsg(message) {
    setMsg(message);
    setErr("");
    setTimeout(() => setMsg(""), 3000);
  }
  
  function showTempErr(error) {
    setErr(error);
    setMsg("");
    setTimeout(() => setErr(""), 3000);
  }

  async function markStudent(studentId, statusName) {
    if (!selectedLectureId)
      return showTempErr("Please select a lecture first.");

    // 1. Ask the browser for the user's physical GPS location
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;

          console.log(`User is at Lat: ${lat}, Lng: ${lng}`);

          try {
            await api.post("/attendance/mark", {
              lecture_id: Number(selectedLectureId),
              student_id: Number(studentId),
              status: statusName,
              latitude: lat, 
              longitude: lng,
            });

            setAttendanceRecords((prev) => ({
              ...prev,
              [`${selectedLectureId}-${studentId}`]: statusName,
            }));
            showTempMsg(`Marked as ${statusName}`);
          } catch (e2) {
            showTempErr("Failed to mark attendance");
          }
        },
        (error) => {
          showTempErr("Location access denied. Please enable GPS to mark attendance.");
        },
      );
    } else {
      showTempErr("Geolocation is not supported by your browser.");
    }
  }

  return (
    <div style={styles.layout}>
      {/* SIDEBAR */}
      <div style={styles.sidebar}>
        <div>
          <h2 style={styles.sidebarBrand}>MiSched</h2>
          <div style={styles.sidebarUserBox}>
            <span style={styles.userRoleBadge}>STAFF</span>
            <p style={styles.sidebarUserName}>{user?.name}</p>
          </div>

          <div style={styles.navMenu}>
            <button
              style={tab === "dashboard" ? styles.navActive : styles.navItem}
              onClick={() => setTab("dashboard")}
            >
              My Dashboard
            </button>
            <button
              style={tab === "attendance" ? styles.navActive : styles.navItem}
              onClick={() => setTab("attendance")}
            >
              Mark Attendance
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
          <h2 style={styles.pageTitle}>Staff Dashboard</h2>
          <p style={styles.subtitle}>
            View your schedule and manage class attendance.
          </p>
        </div>

        <div style={styles.alertContainer}>
          {msg && (
            <div style={{ ...styles.alert, ...styles.alertSuccess }}>{msg}</div>
          )}
          {err && (
            <div style={{ ...styles.alert, ...styles.alertDanger }}>{err}</div>
          )}
        </div>

        {tab === "dashboard" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
              
            {/* The Alerts now render perfectly because the variable exists */}
            {alerts.length > 0 && (
              <div style={styles.alertBanner}>
                <span style={{ fontSize: "24px", marginRight: "15px" }}>📍</span>
                <div>
                  <strong style={{ fontSize: "18px", display: "block", marginBottom: "5px" }}>
                    Location Reminder for Tomorrow
                  </strong>
                  <span style={{ display: "block", marginBottom: "8px" }}>
                    You have {alerts.length} class(es) scheduled. Please head to:
                  </span>
                  <ul style={{ margin: 0, paddingLeft: "20px", fontWeight: "600", color: "#856404" }}>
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

            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Your Assigned Lectures</h3>
              {lectures.length === 0 ? (
                <p style={{ color: "#64748b" }}>
                  No lectures assigned to you yet.
                </p>
              ) : (
                <div style={styles.grid}>
                  {lectures.map((l) => (
                    <div key={l.id} style={styles.lectureCard}>
                      <h4 style={styles.lectureTitle}>
                        Lecture #{l.id} — {l.professor_name}
                      </h4>
                      <div style={styles.lectureInfo}>
                        <strong>Module ID:</strong> {l.module_id} •{" "}
                        <strong>Room:</strong> {l.room_name}
                      </div>
                      <div style={styles.lectureTime}>
                        🕒{" "}
                        {new Date(l.start_time).toLocaleString([], {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}{" "}
                        ➝{" "}
                        {new Date(l.end_time).toLocaleTimeString([], {
                          timeStyle: "short",
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "attendance" && (
          <div style={{ ...styles.card, padding: "24px" }}>
            <div style={styles.attendanceHeader}>
              <h3 style={styles.cardTitle}>Class Attendence</h3>
              <div style={{ minWidth: "250px" }}>
                <select
                  style={styles.selectInput}
                  value={selectedLectureId}
                  onChange={(e) => setSelectedLectureId(e.target.value)}
                  disabled={lectures.length === 0}
                >
                  {lectures.length === 0 && (
                    <option value="">No lectures available</option>
                  )}
                  {lectures.map((l) => (
                    <option key={l.id} value={String(l.id)}>
                      Lecture #{l.id} —{" "}
                      {new Date(l.start_time).toLocaleDateString()}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={styles.studentListContainer}>
              {students.length === 0 ? (
                <div
                  style={{
                    padding: "24px",
                    textAlign: "center",
                    color: "#64748b",
                  }}
                >
                  No students found in the system.
                </div>
              ) : (
                students.map((student) => {
                  const currentStatus =
                    attendanceRecords[`${selectedLectureId}-${student.id}`];
                  return (
                    <div key={student.id} style={styles.studentRow}>
                      <div style={styles.studentName}>
                        {student.name}{" "}
                        <span style={styles.studentId}>(ID: {student.id})</span>
                      </div>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          onClick={() => markStudent(student.id, "present")}
                          style={{
                            ...styles.actionBtn,
                            backgroundColor:
                              currentStatus === "present" ? "#dcfce7" : "#fff",
                            borderColor:
                              currentStatus === "present"
                                ? "#22c55e"
                                : "#e2e8f0",
                            color:
                              currentStatus === "present"
                                ? "#166534"
                                : "#475569",
                          }}
                        >
                          Present
                        </button>
                        <button
                          onClick={() => markStudent(student.id, "late")}
                          style={{
                            ...styles.actionBtn,
                            backgroundColor:
                              currentStatus === "late" ? "#fef3c7" : "#fff",
                            borderColor:
                              currentStatus === "late" ? "#f59e0b" : "#e2e8f0",
                            color:
                              currentStatus === "late" ? "#92400e" : "#475569",
                          }}
                        >
                          Late
                        </button>
                        <button
                          onClick={() => markStudent(student.id, "absent")}
                          style={{
                            ...styles.actionBtn,
                            backgroundColor:
                              currentStatus === "absent" ? "#fee2e2" : "#fff",
                            borderColor:
                              currentStatus === "absent"
                                ? "#ef4444"
                                : "#e2e8f0",
                            color:
                              currentStatus === "absent"
                                ? "#991b1b"
                                : "#475569",
                          }}
                        >
                          Absent
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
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

  // FIX: Added the missing alertBanner style!
  alertBanner: { 
    padding: '16px', 
    backgroundColor: '#fff3cd', 
    color: '#856404', 
    borderRadius: '8px', 
    border: '1px solid #ffeeba', 
    display: 'flex', 
    alignItems: 'flex-start', 
    boxShadow: '0 2px 4px rgba(0,0,0,0.05)' 
  },
  alertContainer: { minHeight: "50px", marginBottom: "10px" },
  alert: {
    padding: "12px 16px",
    borderRadius: "8px",
    margin: 0,
    fontWeight: "500",
    fontSize: "14px",
  },
  alertSuccess: {
    backgroundColor: "#dcfce7",
    color: "#166534",
    border: "1px solid #bbf7d0",
  },
  alertDanger: {
    backgroundColor: "#fee2e2",
    color: "#991b1b",
    border: "1px solid #fecaca",
  },
  card: {
    backgroundColor: "white",
    padding: 32,
    borderRadius: 16,
    boxShadow: "0 10px 25px rgba(0, 0, 0, 0.05)",
  },
  cardTitle: {
    margin: "0 0 16px 0",
    fontSize: "20px",
    fontWeight: "600",
    color: "#111827",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
    gap: "16px",
  },
  lectureCard: {
    padding: "16px",
    border: "1px solid #e2e8f0",
    borderLeft: "4px solid #5b5ced",
    borderRadius: "10px",
    backgroundColor: "#f8fafc",
  },
  lectureTitle: {
    margin: "0 0 6px 0",
    fontSize: "16px",
    fontWeight: "600",
    color: "#0f172a",
  },
  lectureInfo: { fontSize: "13px", color: "#64748b", marginBottom: "4px" },
  lectureTime: {
    fontSize: "13px",
    color: "#5b5ced",
    fontWeight: "600",
    marginTop: "8px",
  },
  attendanceHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "20px",
    flexWrap: "wrap",
    gap: "16px",
  },
  selectInput: {
    margin: 0,
    width: "100%",
    padding: "10px",
    borderRadius: "8px",
    border: "1px solid #cbd5e1",
    outline: "none",
  },
  studentListContainer: {
    maxHeight: "500px",
    overflowY: "auto",
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
    backgroundColor: "#f8fafc",
  },
  studentRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "16px",
    borderBottom: "1px solid #e2e8f0",
    flexWrap: "wrap",
    gap: "12px",
  },
  studentName: { fontWeight: "600", color: "#1e293b", fontSize: "15px" },
  studentId: { color: "#94a3b8", fontSize: "13px", fontWeight: "400" },
  actionBtn: {
    padding: "6px 14px",
    borderRadius: "6px",
    border: "1px solid",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
    transition: "all 0.2s ease",
  },
};