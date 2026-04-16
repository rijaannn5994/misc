import csv
import io
import os
from pathlib import Path
from datetime import datetime, timedelta
from typing import Optional

from fastapi import FastAPI, Depends, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel
from passlib.context import CryptContext
from dotenv import load_dotenv

from database import engine, get_db
import models
from models import Base, User, Module, Room, Lecture, Enrollment, Attendance
from schemas import (
    LoginIn, LoginOut,
    ModuleCreate, RoomCreate, LectureCreate, LectureUpdate,
    EnrollIn, MarkAttendanceIn, NextLectureOut, UserCreate
)
from auth import verify_pw, create_token, require_role, get_current_user, hash_pw

# --- INITIALIZATION ---
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")
Base.metadata.create_all(bind=engine)

app = FastAPI(title="MiSched API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# --- SCHEMAS ---
class PasswordUpdate(BaseModel):
    new_password: str

class AssignStaff(BaseModel):
    staff_id: int

class EnrollStudent(BaseModel):
    student_id: int
    module_id: int


# --- SYSTEM ROUTES ---
@app.get("/")
def root():
    return {"status": "ok", "message": "MiSched Backend Online"}


# ---------- AUTHENTICATION ----------
@app.post("/auth/login", response_model=LoginOut)
def login(payload: LoginIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_pw(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_token(user)
    return {"token": token, "user": {"id": user.id, "name": user.name, "email": user.email, "role": user.role}}

@app.get("/me")
def me(user=Depends(get_current_user)):
    return {"id": user.id, "name": user.name, "email": user.email, "role": user.role}


# ---------- ADMIN: DASHBOARD & MANAGEMENT ----------
@app.get("/admin/users", dependencies=[Depends(require_role("admin"))])
def get_all_users(db: Session = Depends(get_db)):
    return db.query(User).filter(User.role != "admin").all()

@app.put("/admin/users/{user_id}/password", dependencies=[Depends(require_role("admin"))])
def update_user_password(user_id: int, payload: PasswordUpdate, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.password_hash = hash_pw(payload.new_password)
    db.commit()
    return {"message": "Password changed successfully"}

@app.delete("/admin/users/{user_id}", dependencies=[Depends(require_role("admin"))])
def remove_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(user)
    db.commit()
    return {"message": "Role removed successfully"}

# ==========================================
# LECTURE MANAGEMENT ROUTES (CREATE, UPDATE, DELETE)
# ==========================================

@app.post("/admin/lectures", dependencies=[Depends(require_role("admin"))])
def create_lecture(payload: LectureCreate, db: Session = Depends(get_db)):
    # .dict() is the safest way to unpack the data for the database
    lec = Lecture(**payload.dict())
    db.add(lec)
    db.commit()
    db.refresh(lec)
    return {"message": "Lecture created successfully", "id": lec.id}

@app.put("/admin/lectures/{lecture_id}", dependencies=[Depends(require_role("admin"))])
def update_lecture(lecture_id: int, payload: LectureUpdate, db: Session = Depends(get_db)):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id).first()
    if not lecture:
        # If the DB can't find it, we send a clear message
        raise HTTPException(status_code=404, detail="Lecture not found in database")
    
    lecture.module_id = payload.module_id
    lecture.room_name = payload.room_name
    lecture.staff_id = payload.staff_id
    lecture.professor_name = payload.professor_name
    lecture.start_time = payload.start_time
    lecture.end_time = payload.end_time
    
    db.commit()
    return {"message": "Lecture updated successfully"}

@app.delete("/admin/lectures/{lecture_id}", dependencies=[Depends(require_role("admin"))])
def delete_lecture(lecture_id: int, db: Session = Depends(get_db)):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found in database")
    db.delete(lecture)
    db.commit()
    return {"message": "Lecture removed"}

@app.post("/admin/enroll", dependencies=[Depends(require_role("admin"))])
def enroll_student(payload: EnrollStudent, db: Session = Depends(get_db)):
    existing = db.query(Enrollment).filter(
        Enrollment.student_id == payload.student_id,
        Enrollment.module_id == payload.module_id
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Student is already enrolled in this module.")
        
    new_enrollment = Enrollment(student_id=payload.student_id, module_id=payload.module_id)
    db.add(new_enrollment)
    db.commit()
    return {"message": "Student enrolled successfully ✅"}


# ---------- ADMIN ANALYTICS & EXPORT ----------
@app.get("/admin/analytics", dependencies=[Depends(require_role("admin"))])
def admin_analytics(db: Session = Depends(get_db)):
    status_counts = db.query(Attendance.status, func.count(Attendance.id)).group_by(Attendance.status).all()
    status_dict = {status: count for status, count in status_counts}
    
    mod_stats = db.query(
        Module.module_code, Module.module_name, Attendance.status, func.count(Attendance.id)
    ).join(Lecture, Module.id == Lecture.module_id).join(Attendance, Lecture.id == Attendance.lecture_id).group_by(Module.module_code, Module.module_name, Attendance.status).all()
    
    modules_data = {}
    for code, name, status, count in mod_stats:
        if code not in modules_data:
            modules_data[code] = {"name": name, "present": 0, "absent": 0, "late": 0, "total": 0}
        modules_data[code][status] += count
        modules_data[code]["total"] += count
        
    return {"overall": {"present": status_dict.get("present", 0), "absent": status_dict.get("absent", 0), "late": status_dict.get("late", 0)}, "by_module": modules_data}

@app.get("/admin/export-attendance", dependencies=[Depends(require_role("admin"))])
def export_attendance(db: Session = Depends(get_db)):
    results = db.query(Attendance, User, Lecture, Module).join(User).join(Lecture).join(Module).all()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Student ID", "Student Name", "Module Code", "Status"])
    for att, student, lec, mod in results:
        writer.writerow([student.id, student.name, mod.module_code, att.status])
    output.seek(0)
    return StreamingResponse(iter([output.getvalue()]), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=report.csv"})


# ---------- GENERAL RESOURCE CREATION ----------
@app.post("/admin/users", dependencies=[Depends(require_role("admin"))])
def create_user(payload: UserCreate, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == payload.email).first():
        raise HTTPException(400, "Email already registered")
    new_user = User(name=payload.name, email=payload.email, password_hash=hash_pw(payload.password), role=payload.role)
    db.add(new_user); db.commit(); db.refresh(new_user)
    return {"message": "User created", "id": new_user.id}

@app.get("/admin/staff", dependencies=[Depends(require_role("admin"))])
def list_staff(db: Session = Depends(get_db)):
    return db.query(User).filter(User.role == "staff").all()

@app.get("/admin/students", dependencies=[Depends(require_role("admin"))])
def list_students(db: Session = Depends(get_db)):
    return db.query(User).filter(User.role == "student").all()

@app.post("/admin/modules", dependencies=[Depends(require_role("admin"))])
def create_module(payload: ModuleCreate, db: Session = Depends(get_db)):
    m = Module(module_name=payload.module_name, module_code=payload.module_code)
    db.add(m); db.commit(); db.refresh(m)
    return {"id": m.id}

@app.get("/modules", dependencies=[Depends(require_role("admin", "staff", "student"))])
def list_modules(db: Session = Depends(get_db)):
    return db.query(Module).all()

@app.post("/admin/rooms", dependencies=[Depends(require_role("admin"))])
def create_room(payload: RoomCreate, db: Session = Depends(get_db)):
    r = Room(building=payload.building, room_number=payload.room_number, floor=payload.floor)
    db.add(r); db.commit(); db.refresh(r)
    return {"id": r.id}

@app.get("/rooms", dependencies=[Depends(require_role("admin", "staff", "student"))])
def list_rooms(db: Session = Depends(get_db)):
    return db.query(Room).all()

@app.post("/admin/lectures", dependencies=[Depends(require_role("admin"))])
def create_lecture(payload: LectureCreate, db: Session = Depends(get_db)):
    lec = Lecture(**payload.model_dump())
    db.add(lec); db.commit(); db.refresh(lec)
    return {"id": lec.id}

@app.get("/lectures", dependencies=[Depends(require_role("admin"))])
def all_lectures(db: Session = Depends(get_db)):
    q = db.query(Lecture, Module).join(Module).all()
    return [{"id": l.id, "module_code": m.module_code, "professor_name": l.professor_name, "start_time": l.start_time} for l, m in q]


# ---------- STAFF OPERATIONS ----------
@app.get("/staff/lectures", dependencies=[Depends(require_role("staff"))])
def staff_lectures(user=Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(Lecture).filter(Lecture.staff_id == user.id).all()

@app.get("/staff/students", dependencies=[Depends(require_role("staff", "admin"))])
def staff_students(db: Session = Depends(get_db)):
    return db.query(User).filter(User.role == "student").all()

@app.post("/attendance/mark", dependencies=[Depends(require_role("staff"))])
def mark_attendance(payload: MarkAttendanceIn, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.query(Attendance).filter(Attendance.lecture_id == payload.lecture_id, Attendance.student_id == payload.student_id).first()
    if not row:
        row = Attendance(lecture_id=payload.lecture_id, student_id=payload.student_id, status=payload.status, marked_by=user.id, marked_at=datetime.utcnow())
        db.add(row)
    else:
        row.status = payload.status
    db.commit()
    return {"message": "Saved"}


# ---------- STUDENT OPERATIONS ----------
@app.get("/student/attendance-summary", dependencies=[Depends(require_role("student"))])
def attendance_summary(user=Depends(get_current_user), db: Session = Depends(get_db)):
    counts = db.query(Attendance.status, func.count(Attendance.id)).filter(Attendance.student_id == user.id).group_by(Attendance.status).all()
    d = {s: c for s, c in counts}
    return {"attended": d.get("present", 0), "missed": d.get("absent", 0), "late": d.get("late", 0)}

@app.get("/student/timetable", dependencies=[Depends(require_role("student"))])
def get_student_timetable(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # 1. Get Enrollments
    enrollments = db.query(Enrollment).filter(Enrollment.student_id == current_user.id).all()
    enrolled_module_ids = [e.module_id for e in enrollments]
    
    # 2. Get the actual Module details 
    enrolled_modules = []
    if enrolled_module_ids:
        modules = db.query(Module).filter(Module.id.in_(enrolled_module_ids)).all()
        enrolled_modules = [{"id": m.id, "code": m.module_code, "name": m.module_name} for m in modules]

    # 3. Get Lectures for those modules
    lectures_data = []
    if enrolled_module_ids:
        lectures = db.query(Lecture).filter(Lecture.module_id.in_(enrolled_module_ids)).all()
        for lec in lectures:
            mod = next((m for m in enrolled_modules if m["id"] == lec.module_id), None)
            lectures_data.append({
                "lecture_id": lec.id,
                "module_code": mod["code"] if mod else "Unknown",
                "module_name": mod["name"] if mod else "Unknown",
                "room_name": getattr(lec, 'room_name', lec.room_id), # Handle missing attributes safely
                "professor_name": lec.professor_name,
                "start_time": lec.start_time,
                "end_time": lec.end_time
            })
            
    lectures_data.sort(key=lambda x: x["start_time"])
    
    return {
        "enrolled_modules": enrolled_modules,
        "lectures": lectures_data
    }

@app.get("/alerts")
def get_upcoming_alerts(db: Session = Depends(get_db)):
    today = datetime.now()
    tomorrow_start = (today + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    tomorrow_end = tomorrow_start + timedelta(days=1)

    upcoming_lectures = db.query(Lecture).filter(
        Lecture.start_time >= tomorrow_start,
        Lecture.start_time < tomorrow_end
    ).all()

    # Format the data cleanly for the frontend banner
    formatted_alerts = [{"id": lec.id, "start_time": lec.start_time} for lec in upcoming_lectures]
    return {"alerts": formatted_alerts}

@app.get("/alerts", dependencies=[Depends(require_role("student", "staff"))])
def get_upcoming_alerts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    today = datetime.now()
    tomorrow_start = (today + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    tomorrow_end = tomorrow_start + timedelta(days=1)

    # Filter lectures for tomorrow
    query = db.query(Lecture).filter(
        Lecture.start_time >= tomorrow_start,
        Lecture.start_time < tomorrow_end
    )

    # If it's a student, only get alerts for modules they are enrolled in
    if user.role == "student":
        enrolled_module_ids = [e.module_id for e in db.query(Enrollment).filter(Enrollment.student_id == user.id).all()]
        upcoming_lectures = query.filter(Lecture.module_id.in_(enrolled_module_ids)).all()
    # If it's staff, only get alerts for lectures they are teaching
    else:
        upcoming_lectures = query.filter(Lecture.staff_id == user.id).all()

    # Include the ROOM NAME (Location) in the alert data
    formatted_alerts = []
    for lec in upcoming_lectures:
        formatted_alerts.append({
            "id": lec.id, 
            "start_time": lec.start_time,
            "room": lec.room_name # <-- Sending the location!
        })
        
    return {"alerts": formatted_alerts}