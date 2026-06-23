import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
from routers import users, cars, parking, reservations, access, admin, gate

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Car Parking App")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users.router)
app.include_router(cars.router)
app.include_router(parking.router)
app.include_router(reservations.router)
app.include_router(access.router)
app.include_router(admin.router)
app.include_router(gate.router)

@app.get("/")
def read_root():
    return {"message": "Welcome to the Car Parking App"}

if __name__ == '__main__':
    # "main:app" assumes this file is named main.py. 
    # Using a string instead of the object allows for hot-reloading if you add reload=True later.
    uvicorn.run("main:app", host="0.0.0.0", port=8080)