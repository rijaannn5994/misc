from database import SessionLocal
from models import User

db = SessionLocal()

print("\n--- MiSched User Database ---")
users = db.query(User).all()

# Show all users so you can see if there are duplicates or typos
for u in users:
    print(f"ID: {u.id} | Name: {u.name} | Email: {u.email} | Current Role: '{u.role}'")

print("\n-----------------------------")
target_email = input("Enter the EXACT email of your Admin account: ").strip()

target_user = db.query(User).filter(User.email == target_email).first()

if target_user:
    # Force the role to be exactly lowercase 'admin' with no spaces
    target_user.role = "admin"
    db.commit()
    print(f"\n✅ SUCCESS! '{target_user.name}' ({target_user.email}) is now officially an 'admin'.")
else:
    print("\n❌ ERROR: Could not find that email. Make sure you typed it exactly as it appears above.")

db.close()