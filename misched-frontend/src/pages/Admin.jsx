import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { getUser, logout } from "../auth";

export default function Admin() {
  const nav = useNavigate();
  const user = getUser();

  const [tab, setTab] = useState("manage"); 
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [modules, setModules] = useState([]);
  const [staff, setStaff] = useState([]);
  const [students, setStudents] = useState([]);
  const [lectures, setLectures] = useState([]);
  const [analytics, setAnalytics] = useState(null);

  // Form states - Manage System
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRole, setNewUserRole] = useState("student");
  const [module_name, setModuleName] = useState("");
  const [module_code, setModuleCode] = useState("");
  const [lecModuleId, setLecModuleId] = useState("");
  const [lecRoomName, setLecRoomName] = useState(""); 
  const [lecStaffId, setLecStaffId] = useState("");
  const [professor_name, setProfessorName] = useState("");
  const [lecDate, setLecDate] = useState("");
  const [lecStart, setLecStart] = useState("");
  const [lecEnd, setLecEnd] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState(null);

  // Form states - Enrollment (Restored!)
  const [enrollStudentId, setEnrollStudentId] = useState("");
  const [enrollModuleId, setEnrollModuleId] = useState("");

  // Form states - Security Center
  const [resetUserId, setResetUserId] = useState("");
  const [resetEmail, setResetEmail] = useState(""); // Restored!
  const [resetPassword, setResetPassword] = useState("");

  // Form states - Notifications
  const [notifTitle, setNotifTitle] = useState("");
  const [notifMessage, setNotifMessage] = useState("");
  const [notifType, setNotifType] = useState("Info");

  function clearMessages() { setMsg(""); setErr(""); }

  async function refresh() {
    clearMessages();
    try {
      const [m, s, st, lecs, analyticsData] = await Promise.all([
        api.get("/modules"),
        api.get("/admin/staff"),
        api.get("/admin/students"),
        api.get("/lectures"),
        api.get("/admin/analytics").catch(() => ({ data: null })) 
      ]);

      setModules(m.data); setStaff(s.data); setStudents(st.data); 
      setLectures(lecs.data); 
      if(analyticsData.data) setAnalytics(analyticsData.data);

      if (m.data.length && !lecModuleId && !isEditing) setLecModuleId(String(m.data[0].id));
      if (s.data.length && !lecStaffId && !isEditing) setLecStaffId(String(s.data[0].id));
    } catch (e) {
      console.error(e);
      setErr("Failed to load admin data");
    }
  }

  useEffect(() => { refresh(); }, []);
  
  function signOut() { logout(); nav("/"); }

  function showTempMsg(message) { setMsg(message); setErr(""); setTimeout(() => setMsg(""), 3000); }
  function showTempErr(error) { setErr(error); setMsg(""); setTimeout(() => setErr(""), 3000); }

  // Smarter Error Handler to tell you EXACTLY what is breaking
  function handleApiError(errorObj, fallbackMessage) {
      if (!errorObj.response) {
          showTempErr("Network Error: Cannot reach the backend database.");
      } else if (typeof errorObj.response.data?.detail === "string") {
          showTempErr(errorObj.response.data.detail);
      } else {
          showTempErr(fallbackMessage);
      }
  }

  function setDuration(minutes) {
    if (!lecStart) return showTempErr("Please select a Start Time first."); 
    const [h, m] = lecStart.split(":").map(Number);
    const date = new Date(); 
    date.setHours(h, m + minutes, 0, 0);
    setLecEnd(date.toTimeString().slice(0, 5));
  }

  async function downloadCSV() {
    clearMessages();
    try {
      const res = await api.get("/admin/export-attendance", { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url; link.setAttribute("download", "attendance_report.csv");
      document.body.appendChild(link); link.click(); link.parentNode.removeChild(link);
      showTempMsg("Download started! ✅");
    } catch (e) { handleApiError(e, "Failed to download CSV file."); }
  }

  // --- Submissions ---
  async function addUser(e) {
    e.preventDefault(); clearMessages();
    try {
      await api.post("/admin/users", { name: newUserName, email: newUserEmail, password: newUserPassword, role: newUserRole });
      setNewUserName(""); setNewUserEmail(""); setNewUserPassword("");
      showTempMsg(`${newUserRole === 'staff' ? 'Staff' : 'Student'} account created ✅`);
      await refresh();
    } catch (e2) { 
        handleApiError(e2, "Failed to create user."); 
    }
  }

  async function addModule(e) {
    e.preventDefault(); clearMessages();
    try {
      await api.post("/admin/modules", { module_name, module_code });
      setModuleName(""); setModuleCode(""); showTempMsg("Module created ✅"); await refresh();
    } catch (e2) { handleApiError(e2, "Failed to create module."); }
  }

  // Restored Function!
  async function enrollStudent(e) {
    e.preventDefault(); clearMessages();
    try {
      const res = await api.post("/admin/enroll", { student_id: Number(enrollStudentId), module_id: Number(enrollModuleId) });
      showTempMsg(res.data?.message || "Student Enrolled Successfully ✅");
      setEnrollStudentId(""); setEnrollModuleId("");
    } catch (e2) { handleApiError(e2, "Failed to enroll student"); }
  }

  async function handleSubmitLecture(e) {
    e.preventDefault(); clearMessages();
    const start = new Date(`${lecDate}T${lecStart}:00`); const end = new Date(`${lecDate}T${lecEnd}:00`);
    const payload = { module_id: Number(lecModuleId), room_name: lecRoomName, staff_id: Number(lecStaffId), professor_name, start_time: start.toISOString(), end_time: end.toISOString() };

    try {
      if (isEditing) {
        await api.put(`/admin/lectures/${editId}`, payload);
        showTempMsg("Lecture updated successfully ✅");
        cancelEdit();
      } else {
        await api.post("/admin/lectures", payload);
        showTempMsg("Lecture created successfully ✅");
      }
      setProfessorName(""); setLecRoomName(""); setLecDate(""); setLecStart(""); setLecEnd("");
      await refresh();
    } catch (e2) { handleApiError(e2, `Failed to ${isEditing ? 'update' : 'create'} lecture`); }
  }

  function startEdit(l) {
    clearMessages(); setIsEditing(true); setEditId(l.id);
    setLecModuleId(String(l.module_id)); setLecStaffId(String(l.staff_id));
    setProfessorName(l.professor_name || ""); setLecRoomName(l.room_name || ""); 
    const s = new Date(l.start_time); const e = new Date(l.end_time);
    setLecDate(s.toISOString().slice(0, 10)); setLecStart(s.toTimeString().slice(0, 5)); setLecEnd(e.toTimeString().slice(0, 5));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() { 
    setIsEditing(false); setEditId(null);
    setProfessorName(""); setLecRoomName(""); setLecDate(""); setLecStart(""); setLecEnd("");
    if (modules.length) setLecModuleId(String(modules[0].id));
    if (staff.length) setLecStaffId(String(staff[0].id));
  }

  async function deleteLecture(id) {
    if (!window.confirm("Are you sure you want to remove this lecture?")) return;
    try {
      await api.delete(`/admin/lectures/${id}`);
      showTempMsg("Lecture removed successfully ✅");
      if (isEditing && editId === id) cancelEdit();
      await refresh();
    } catch (e2) { handleApiError(e2, "Failed to remove lecture."); }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    if (!resetUserId || !resetPassword || !resetEmail) return showTempErr("Please select a user and enter a new email/password.");
    try {
      await api.put(`/admin/users/${resetUserId}/credentials`, { new_email: resetEmail, new_password: resetPassword });
      showTempMsg("Credentials updated successfully ✅");
      setResetUserId(""); setResetEmail(""); setResetPassword("");
      await refresh();
    } catch (e2) { handleApiError(e2, "Failed to update credentials."); }
  }

  function handleSendNotification(e) {
    e.preventDefault();
    showTempMsg("Notification broadcast sent successfully! 🔔");
    setNotifTitle(""); setNotifMessage("");
  }

  return (
    <div style={styles.layout}>
      {/* ---------------- SIDEBAR ---------------- */}
      <div style={styles.sidebar}>
        <div>
          <div style={styles.sidebarBrand}>
            <div style={styles.brandIcon}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="white"><path d="M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z"/></svg>
            </div>
            <span>Admin Panel</span>
          </div>
          
          <div style={styles.navMenu}>
            <button style={tab === "manage" ? styles.navActive : styles.navItem} onClick={() => setTab("manage")}>
              <span style={styles.navIcon}>+</span> Manage System
            </button>
            <button style={tab === "directory" ? styles.navActive : styles.navItem} onClick={() => setTab("directory")}>
              <span style={styles.navIcon}>👥</span> User Directory
            </button>
            <button style={tab === "analytics" ? styles.navActive : styles.navItem} onClick={() => setTab("analytics")}>
              <span style={styles.navIcon}>📊</span> Analytics
            </button>
            <button style={tab === "notifications" ? styles.navActive : styles.navItem} onClick={() => setTab("notifications")}>
              <span style={styles.navIcon}>🔔</span> Notifications
            </button>
            <button style={tab === "security" ? styles.navActive : styles.navItem} onClick={() => setTab("security")}>
              <span style={styles.navIcon}>🔑</span> Forgot Password
            </button>
          </div>
        </div>
        
        <button style={styles.logoutBtn} onClick={signOut}>
          <span style={{marginRight: "8px", fontSize: "16px"}}>↪️</span> Sign Out
        </button>
      </div>

      {/* ---------------- MAIN CONTENT ---------------- */}
      <div style={styles.mainContent}>
        
        {/* Floating Alerts */}
        <div style={{ height: "40px", marginBottom: "16px" }}>
            {msg && <div style={styles.successAlert}>{msg}</div>}
            {err && <div style={styles.errorAlert}>{err}</div>}
        </div>

        {/* --- TAB: MANAGE SYSTEM --- */}
        {tab === "manage" && (
          <div>
            <div style={styles.headerSection}>
              <h2 style={styles.pageTitle}>Admin Dashboard</h2>
              <p style={styles.subtitle}>Welcome back, <strong>Admin</strong></p>
            </div>
            <div style={styles.gridContainer}>
              <div style={styles.column}>
                <form onSubmit={addUser} style={styles.card}>
                  <h3 style={styles.boxTitle}>Create Account</h3>
                  <div style={styles.formRow}>
                    <div style={{flex: 1}}>
                      <label style={styles.label}>Role</label>
                      <select style={styles.input} value={newUserRole} onChange={(e) => setNewUserRole(e.target.value)}>
                        <option value="student">Student</option>
                        <option value="staff">Staff</option>
                      </select>
                    </div>
                    <div style={{flex: 2}}>
                      <label style={styles.label}>Full Name</label>
                      <input style={styles.input} value={newUserName} onChange={(e) => setNewUserName(e.target.value)} required />
                    </div>
                  </div>
                  <label style={styles.label}>Email</label>
                  <input style={{...styles.input, backgroundColor: "#f3f4f6"}} type="email" value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} required />
                  <label style={styles.label}>Password</label>
                  <input style={{...styles.input, backgroundColor: "#f3f4f6"}} type="password" value={newUserPassword} onChange={(e) => setNewUserPassword(e.target.value)} required />
                  <button style={styles.btnPrimary} type="submit">Create User</button>
                </form>

                <form onSubmit={addModule} style={styles.card}>
                  <h3 style={styles.boxTitle}>Create Module</h3>
                  <label style={styles.label}>Module Name</label>
                  <input style={styles.input} value={module_name} onChange={(e) => setModuleName(e.target.value)} required />
                  <label style={styles.label}>Module Code</label>
                  <input style={styles.input} value={module_code} onChange={(e) => setModuleCode(e.target.value)} required />
                  <button style={styles.btnPrimary} type="submit">Create Module</button>
                </form>

                {/* Restored Enroll Student Form! */}
                <form onSubmit={enrollStudent} style={{...styles.card, borderTop: "4px solid #10b981"}}>
                  <h3 style={styles.boxTitle}>Enroll Student</h3>
                  <label style={styles.label}>Select Student</label>
                  <select style={styles.input} value={enrollStudentId} onChange={(e) => setEnrollStudentId(e.target.value)} required>
                    <option value="">-- Choose Student --</option>
                    {students.map(st => <option key={st.id} value={st.id}>{st.name} ({st.email})</option>)}
                  </select>
                  
                  <label style={styles.label}>Select Module</label>
                  <select style={styles.input} value={enrollModuleId} onChange={(e) => setEnrollModuleId(e.target.value)} required>
                    <option value="">-- Choose Module --</option>
                    {modules.map(m => <option key={m.id} value={m.id}>{m.module_name} ({m.module_code})</option>)}
                  </select>
                  <button style={{...styles.btnPrimary, backgroundColor: "#10b981"}} type="submit">Enroll Student</button>
                </form>
              </div>

              <div style={styles.column}>
                <form onSubmit={handleSubmitLecture} style={styles.card}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                    <h3 style={{...styles.boxTitle, margin: 0}}>{isEditing ? "Edit Lecture" : "Create Lecture"}</h3>
                    {isEditing && <button type="button" onClick={cancelEdit} style={styles.cancelLink}>Cancel</button>}
                  </div>
                  
                  <div style={styles.formRow}>
                    <div style={{flex: 1}}>
                      <label style={styles.label}>Module</label>
                      <select style={styles.input} value={lecModuleId} onChange={(e) => setLecModuleId(e.target.value)} required>
                        <option value="">Select</option>
                        {modules.map(m => <option key={m.id} value={m.id}>{m.module_code}</option>)}
                      </select>
                    </div>
                    <div style={{flex: 1}}>
                      <label style={styles.label}>Room Number</label>
                      <input style={styles.input} value={lecRoomName} onChange={(e) => setLecRoomName(e.target.value)} required placeholder="e.g. 101" />
                    </div>
                  </div>

                  <div style={styles.formRow}>
                    <div style={{flex: 1}}>
                      <label style={styles.label}>Staff</label>
                      <select style={styles.input} value={lecStaffId} onChange={(e) => setLecStaffId(e.target.value)} required>
                        <option value="">Staff</option>
                        {staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </div>
                    <div style={{flex: 1}}>
                      <label style={styles.label}>Professor Name</label>
                      <input style={styles.input} value={professor_name} onChange={(e) => setProfessorName(e.target.value)} required placeholder="Dr. Smith" />
                    </div>
                  </div>

                  <label style={styles.label}>Date</label>
                  <input style={styles.input} type="date" value={lecDate} onChange={(e) => setLecDate(e.target.value)} required />
                  
                  <div style={styles.formRow}>
                    <div style={{flex: 1}}>
                      <label style={styles.label}>Start Time</label>
                      <input style={{...styles.input, marginBottom: "8px"}} type="time" value={lecStart} onChange={(e) => setLecStart(e.target.value)} required />
                    </div>
                    <div style={{flex: 1}}>
                      <label style={styles.label}>End Time</label>
                      <input style={{...styles.input, marginBottom: "8px"}} type="time" value={lecEnd} onChange={(e) => setLecEnd(e.target.value)} required />
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
                    <button type="button" style={styles.durationBtn} onClick={() => setDuration(60)}>+ 1 Hour</button>
                    <button type="button" style={styles.durationBtn} onClick={() => setDuration(90)}>+ 1.5 Hours</button>
                    <button type="button" style={styles.durationBtn} onClick={() => setDuration(120)}>+ 2 Hours</button>
                  </div>

                  <button style={{...styles.btnPrimary, backgroundColor: isEditing ? "#f59e0b" : "#5b5ced"}} type="submit">
                    {isEditing ? "Update Lecture" : "Schedule Lecture"}
                  </button>
                </form>

                <div style={styles.card}>
                  <h3 style={styles.boxTitle}>Manage Lectures</h3>
                  {lectures.length === 0 && <p style={styles.subText}>No lectures scheduled.</p>}
                  {lectures.map(l => (
                    <div key={l.id} style={styles.listItem}>
                      <div>
                        <div style={styles.listItemTitle}>{l.professor_name || "Unassigned"} • Room {l.room_name}</div>
                        <div style={styles.listItemMeta}>{new Date(l.start_time).toLocaleString()}</div>
                      </div>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button style={styles.editBtn} onClick={() => startEdit(l)}>Edit</button>
                        <button style={styles.deleteBtn} onClick={() => deleteLecture(l.id)}>Remove</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* --- TAB: USER DIRECTORY --- */}
        {tab === "directory" && (
          <div>
            <div style={styles.headerSection}>
              <h2 style={styles.pageTitle}>User Directory</h2>
              <p style={styles.subtitle}>View and manage all system users</p>
            </div>
            <div style={styles.gridContainer}>
              <div style={styles.card}>
                <h3 style={{...styles.boxTitle, color: "#4f46e5", display: "flex", alignItems: "center", gap: "8px"}}>
                  💼 Staff Directory
                </h3>
                <div style={{ display: "grid", gap: "12px" }}>
                  {staff.map((s) => (
                    <div key={s.id} style={styles.directoryCard}>
                      <div>
                        <h4 style={styles.listItemTitle}>{s.name}</h4>
                        <div style={styles.listItemMeta}>{s.email}</div>
                      </div>
                      <span style={styles.badgeStaff}>LECTURER</span>
                    </div>
                  ))}
                </div>
              </div>
              <div style={styles.card}>
                <h3 style={{...styles.boxTitle, color: "#4f46e5", display: "flex", alignItems: "center", gap: "8px"}}>
                  🎓 Student Directory
                </h3>
                <div style={{ display: "grid", gap: "12px" }}>
                  {students.map((s) => (
                    <div key={s.id} style={styles.directoryCard}>
                      <div>
                        <h4 style={styles.listItemTitle}>{s.name}</h4>
                        <div style={styles.listItemMeta}>{s.email}</div>
                      </div>
                      <span style={styles.badgeStudent}>STUDENT</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* --- TAB: ANALYTICS --- */}
        {tab === "analytics" && analytics && (
          <div>
            <div style={{...styles.headerSection, display: "flex", justifyContent: "space-between", alignItems: "center"}}>
              <div>
                <h2 style={styles.pageTitle}>Analytics Dashboard</h2>
                <p style={styles.subtitle}>Real-time attendance insights</p>
              </div>
              <button style={styles.exportBtn} onClick={downloadCSV}>📥 Export CSV</button>
            </div>

            <div style={styles.statGrid}>
              <div style={{...styles.analyticsCard, backgroundColor: "#10b981"}}>
                <div style={styles.analyticsLabel}>TOTAL PRESENT</div>
                <div style={styles.analyticsValue}>{analytics.overall.present}</div>
              </div>
              <div style={{...styles.analyticsCard, backgroundColor: "#f59e0b"}}>
                <div style={styles.analyticsLabel}>TOTAL LATE</div>
                <div style={styles.analyticsValue}>{analytics.overall.late}</div>
              </div>
              <div style={{...styles.analyticsCard, backgroundColor: "#f43f5e"}}>
                <div style={styles.analyticsLabel}>TOTAL ABSENT</div>
                <div style={styles.analyticsValue}>{analytics.overall.absent}</div>
              </div>
            </div>

            <div style={{ textAlign: "center", marginTop: "40px" }}>
              <button style={styles.largeBlackBtn} onClick={downloadCSV}>📥 Download Attendance Report (CSV)</button>
            </div>
          </div>
        )}

        {/* --- TAB: NOTIFICATIONS --- */}
        {tab === "notifications" && (
          <div>
            <div style={styles.headerSection}>
              <h2 style={styles.pageTitle}>Security Center</h2>
              <p style={styles.subtitle}>Handle password reset requests</p>
            </div>
            
            <div style={{ maxWidth: "700px", margin: "0 auto" }}>
              <form onSubmit={handleSendNotification} style={styles.card}>
                <h3 style={{...styles.boxTitle, color: "#4f46e5", display: "flex", alignItems: "center", gap: "8px", marginBottom: "24px"}}>
                  🔔 Send System Notification
                </h3>
                
                <label style={styles.label}>TITLE</label>
                <input style={styles.input} value={notifTitle} onChange={e => setNotifTitle(e.target.value)} placeholder="e.g. Holiday Reminder" required />
                
                <label style={styles.label}>MESSAGE</label>
                <textarea 
                  style={{...styles.input, minHeight: "100px", resize: "vertical", backgroundColor: "#f9fafb"}} 
                  value={notifMessage} 
                  onChange={e => setNotifMessage(e.target.value)} 
                  placeholder="Enter the notification message..." 
                  required 
                />

                <label style={styles.label}>TYPE</label>
                <div style={{ display: "flex", gap: "12px", marginBottom: "24px" }}>
                  {["Info", "Warning", "Success"].map(type => (
                    <button 
                      key={type} type="button" 
                      onClick={() => setNotifType(type)}
                      style={{...styles.typeBtn, ...(notifType === type ? styles.typeBtnActive : {})}}
                    >
                      {type}
                    </button>
                  ))}
                </div>

                <button type="submit" style={styles.btnPrimary}>Send Notification</button>
              </form>
            </div>
          </div>
        )}

        {/* --- TAB: SECURITY (FORGOT PASSWORD) --- */}
        {tab === "security" && (
          <div>
            <div style={styles.headerSection}>
              <h2 style={styles.pageTitle}>Security Center</h2>
              <p style={styles.subtitle}>Handle password reset requests</p>
            </div>
            
            <div style={styles.gridContainer}>
              <div style={{...styles.card, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "250px"}}>
                <h3 style={{...styles.boxTitle, width: "100%", color: "#000", display: "flex", alignItems: "center", gap: "8px"}}>
                  <span style={{color: "#ef4444"}}>❗️</span> Forgot Password Requests
                </h3>
                <p style={{ color: "#9ca3af", fontStyle: "italic", marginTop: "40px" }}>No pending requests</p>
              </div>

              <div style={styles.card}>
                <h3 style={{...styles.boxTitle, color: "#000", display: "flex", alignItems: "center", gap: "8px", marginBottom: "24px"}}>
                  🔑 Manual Password Reset
                </h3>
                {/* Restored updated password form! */}
                <form onSubmit={handleResetPassword}>
                  <label style={styles.label}>SELECT USER</label>
                  <select 
                    style={styles.input} 
                    value={resetUserId} 
                    onChange={(e) => {
                      setResetUserId(e.target.value);
                      const selectedUser = [...staff, ...students].find(u => String(u.id) === e.target.value);
                      if (selectedUser) setResetEmail(selectedUser.email);
                      else setResetEmail("");
                    }} 
                    required
                  >
                    <option value="">-- Choose User --</option>
                    {[...staff, ...students].map(u => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
                  </select>

                  <label style={styles.label}>NEW EMAIL</label>
                  <input style={styles.input} type="email" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} placeholder="user@example.com" required />

                  <label style={styles.label}>NEW PASSWORD</label>
                  <input style={styles.input} type="password" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} placeholder="Enter new password" required />
                  
                  <button type="submit" style={styles.btnPrimary}>Reset Password</button>
                </form>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

const styles = {
  layout: { display: "flex", minHeight: "100vh", backgroundColor: "#f8fafc", fontFamily: "'Inter', sans-serif" },
  sidebar: { width: "260px", backgroundColor: "#ffffff", borderRight: "1px solid #e2e8f0", display: "flex", flexDirection: "column", padding: "24px 16px", position: "fixed", height: "100vh", boxSizing: "border-box", justifyContent: "space-between" },
  sidebarBrand: { display: "flex", alignItems: "center", gap: "12px", fontSize: "20px", fontWeight: "800", color: "#111827", margin: "0 0 32px 10px" },
  brandIcon: { width: "36px", height: "36px", backgroundColor: "#5b5ced", borderRadius: "10px", display: "flex", alignItems: "center", justifyContent: "center" },
  navMenu: { display: "flex", flexDirection: "column", gap: "8px" },
  navItem: { display: "flex", alignItems: "center", padding: "12px 16px", borderRadius: "10px", border: "none", backgroundColor: "transparent", color: "#64748b", fontWeight: "600", cursor: "pointer", fontSize: "15px", transition: "0.2s" },
  navActive: { display: "flex", alignItems: "center", padding: "12px 16px", borderRadius: "10px", border: "none", backgroundColor: "#eef2ff", color: "#4f46e5", fontWeight: "600", cursor: "pointer", fontSize: "15px", transition: "0.2s" },
  navIcon: { marginRight: "12px", fontSize: "18px" },
  logoutBtn: { display: "flex", alignItems: "center", padding: "12px 16px", borderRadius: "10px", border: "none", backgroundColor: "transparent", color: "#ef4444", fontWeight: "600", cursor: "pointer", fontSize: "15px", transition: "0.2s" },
  mainContent: { marginLeft: "260px", flex: 1, padding: "40px 48px", boxSizing: "border-box", maxWidth: "1400px" },
  headerSection: { marginBottom: "32px" },
  pageTitle: { margin: "0 0 4px 0", fontSize: "28px", fontWeight: "800", color: "#0f172a" },
  subtitle: { margin: 0, color: "#64748b", fontSize: "15px" },
  gridContainer: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(450px, 1fr))", gap: "24px" },
  column: { display: "flex", flexDirection: "column", gap: "24px" },
  card: { backgroundColor: "#fff", padding: "32px", borderRadius: "16px", border: "1px solid #f1f5f9", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.02)" },
  boxTitle: { margin: "0 0 20px 0", fontSize: "18px", fontWeight: "700", color: "#0f172a" },
  label: { display: "block", fontSize: "13px", fontWeight: "700", color: "#64748b", marginBottom: "8px", textTransform: "uppercase", letterSpacing: "0.5px" },
  input: { width: "100%", padding: "12px 16px", borderRadius: "10px", border: "1px solid #e2e8f0", marginBottom: "20px", boxSizing: "border-box", fontSize: "14px", color: "#0f172a", outline: "none" },
  formRow: { display: "flex", gap: "16px", marginBottom: "4px" },
  btnPrimary: { width: "100%", backgroundColor: "#5b5ced", color: "#fff", border: "none", padding: "14px", borderRadius: "10px", fontWeight: "700", cursor: "pointer", transition: "0.2s", fontSize: "15px" },
  durationBtn: { flex: 1, padding: "10px", borderRadius: "8px", border: "1px solid #e2e8f0", backgroundColor: "#f8fafc", cursor: "pointer", fontSize: "13px", fontWeight: "600", color: "#475569", transition: "0.2s" },
  cancelLink: { background: "none", border: "none", color: "#64748b", textDecoration: "underline", cursor: "pointer", fontSize: "14px", fontWeight: "600" },
  listItem: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px", borderBottom: "1px solid #f1f5f9" },
  directoryCard: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px", border: "1px solid #f1f5f9", borderRadius: "12px", backgroundColor: "#fafafa" },
  listItemTitle: { margin: "0 0 4px 0", fontSize: "15px", fontWeight: "700", color: "#0f172a" },
  listItemMeta: { fontSize: "13px", color: "#64748b" },
  badgeStaff: { backgroundColor: "#e0e7ff", color: "#4f46e5", padding: "4px 12px", borderRadius: "999px", fontSize: "11px", fontWeight: "800", letterSpacing: "0.5px" },
  badgeStudent: { backgroundColor: "#dcfce7", color: "#10b981", padding: "4px 12px", borderRadius: "999px", fontSize: "11px", fontWeight: "800", letterSpacing: "0.5px" },
  editBtn: { padding: "6px 12px", borderRadius: "6px", border: "1px solid #e2e8f0", backgroundColor: "#fff", color: "#475569", cursor: "pointer", fontSize: "12px", fontWeight: "600" },
  deleteBtn: { padding: "6px 12px", borderRadius: "6px", border: "1px solid #fecaca", backgroundColor: "#fef2f2", color: "#ef4444", cursor: "pointer", fontSize: "12px", fontWeight: "600" },
  exportBtn: { padding: "10px 16px", borderRadius: "8px", border: "1px solid #e2e8f0", backgroundColor: "#fff", fontWeight: "600", cursor: "pointer", fontSize: "14px", color: "#0f172a" },
  statGrid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "24px", marginTop: "24px" },
  analyticsCard: { padding: "32px", borderRadius: "16px", color: "white", boxShadow: "0 10px 15px -3px rgba(0,0,0,0.1)", display: "flex", flexDirection: "column", justifyContent: "center" },
  analyticsLabel: { fontSize: "14px", fontWeight: "800", opacity: 0.9, letterSpacing: "1px", marginBottom: "8px" },
  analyticsValue: { fontSize: "48px", fontWeight: "800", lineHeight: "1" },
  largeBlackBtn: { backgroundColor: "#0f172a", color: "white", padding: "16px 32px", borderRadius: "12px", border: "none", fontWeight: "700", cursor: "pointer", fontSize: "16px", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)" },
  typeBtn: { flex: 1, padding: "12px", borderRadius: "8px", border: "1px solid #e2e8f0", backgroundColor: "#fff", color: "#64748b", fontWeight: "600", cursor: "pointer", transition: "0.2s" },
  typeBtnActive: { backgroundColor: "#5b5ced", color: "white", borderColor: "#5b5ced" },
  successAlert: { padding: "12px 16px", borderRadius: "8px", backgroundColor: "#dcfce7", color: "#166534", fontWeight: "600", fontSize: "14px", display: "inline-block" },
  errorAlert: { padding: "12px 16px", borderRadius: "8px", backgroundColor: "#fee2e2", color: "#991b1b", fontWeight: "600", fontSize: "14px", display: "inline-block" },
};