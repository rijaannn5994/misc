from datetime import datetime, timedelta

from database import engine, SessionLocal
from models import Base, User, Module, Room, Lecture, Enrollment
from auth import hash_pw

def run():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # Clear tables (reset demo)
        db.query(Enrollment).delete()
        db.query(Lecture).delete()
        db.query(Room).delete()
        db.query(Module).delete()
        db.query(User).delete()
        db.commit()

        # Core users
        admin = User(name="Admin", email="admin@misched.com", role="admin", password_hash=hash_pw("admin123"))
        staff = User(name="Staff", email="staff@misched.com", role="staff", password_hash=hash_pw("staff123"))

        # Dummy students
        students = [
            User(name="Student One",   email="student1@misched.com", role="student", password_hash=hash_pw("student123")),
            User(name="Student Two",   email="student2@misched.com", role="student", password_hash=hash_pw("student123")),
            User(name="Student Three", email="student3@misched.com", role="student", password_hash=hash_pw("student123")),
            User(name="Student Four",  email="student4@misched.com", role="student", password_hash=hash_pw("student123")),
        ]

        db.add_all([admin, staff, *students])
        db.commit()
        db.refresh(staff)
        for s in students:
            db.refresh(s)

        # Modules
        m1 = Module(module_name="Software Engineering", module_code="SE101")
        m2 = Module(module_name="Database Systems", module_code="DB102")
        db.add_all([m1, m2])
        db.commit()
        db.refresh(m1)
        db.refresh(m2)

        # Rooms
        r1 = Room(building="Main", room_number="101", floor="1")
        r2 = Room(building="Science", room_number="202", floor="2")
        db.add_all([r1, r2])
        db.commit()
        db.refresh(r1)
        db.refresh(r2)

        # Lectures (assigned to staff)
        now = datetime.utcnow()
        lec1 = Lecture(
            module_id=m1.id, room_id=r1.id, staff_id=staff.id,
            professor_name="Dr. Smith",
            start_time=now + timedelta(hours=2),
            end_time=now + timedelta(hours=3),
        )
        lec2 = Lecture(
            module_id=m2.id, room_id=r2.id, staff_id=staff.id,
            professor_name="Dr. Lee",
            start_time=now + timedelta(days=1, hours=1),
            end_time=now + timedelta(days=1, hours=2),
        )
        db.add_all([lec1, lec2])
        db.commit()

        # Enroll all dummy students into both modules
        enroll_rows = []
        for s in students:
            enroll_rows.append(Enrollment(student_id=s.id, module_id=m1.id))
            enroll_rows.append(Enrollment(student_id=s.id, module_id=m2.id))
        db.add_all(enroll_rows)
        db.commit()

        print("Seeded ✅")
        print("Admin:  admin@misched.com / admin123")
        print("Staff:  staff@misched.com / staff123")
        print("Students (all use password: student123):")
        for s in students:
            print(f" - {s.email} (id={s.id})")

    finally:
        db.close()

if __name__ == "__main__":
    run()