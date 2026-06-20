from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from database import get_db
import models, schemas

router = APIRouter(prefix="/parking", tags=["parking"])

@router.get("/status", response_model=schemas.ParkingStatusResponse)
def get_parking_status(db: Session = Depends(get_db)):
    now = datetime.now()
    total_spots = db.query(models.ParkingSpot).count()
    
    # Occupied spots: Access log without exit_time
    occupied_spots = db.query(models.AccessLog).filter(models.AccessLog.exit_time == None).count()
    
    # Blocked spots: Reservations within 30 minutes that aren't checked in yet, 
    # and haven't been cancelled/no-showed.
    # We consider PENDING (within 30 mins) and ACTIVE as blocking a spot.
    time_threshold = now + timedelta(minutes=30)
    blocked_spots = db.query(models.Reservation).filter(
        models.Reservation.status.in_([models.ReservationStatus.PENDING, models.ReservationStatus.ACTIVE]),
        models.Reservation.start_time <= time_threshold,
        models.Reservation.start_time >= now - timedelta(minutes=15) # to avoid counting very old ones if task failed
    ).count()
    
    available_spots = max(0, total_spots - occupied_spots - blocked_spots)
    
    return {
        "total_spots": total_spots,
        "occupied_spots": occupied_spots,
        "blocked_spots": blocked_spots,
        "available_spots": available_spots
    }
