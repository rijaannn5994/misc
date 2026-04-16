from pydantic import BaseModel, EmailStr
from datetime import datetime
from typing import Optional

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class LoginOut(BaseModel):
    token: str
    user: dict

class ModuleCreate(BaseModel):
    module_name: str
    module_code: str

class RoomCreate(BaseModel):
    building: str
    room_number: str
    floor: Optional[str] = None # Matches database where floor is optional

class LectureCreate(BaseModel):
    module_id: int
    room_id: int
    staff_id: int
    professor_name: str
    start_time: datetime
    end_time: datetime

# --- ADDED TO FIX IMPORT ERROR ---
class LectureUpdate(BaseModel):
    module_id: Optional[int] = None
    room_id: Optional[int] = None
    staff_id: Optional[int] = None
    professor_name: Optional[str] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None

class NextLectureOut(BaseModel):
    module_code: str
    room_number: str
    floor: Optional[str]
    start_time: datetime
# ---------------------------------

class EnrollIn(BaseModel):
    student_id: int
    module_id: int

class MarkAttendanceIn(BaseModel):
    lecture_id: int
    student_id: int
    status: str