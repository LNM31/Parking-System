from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from database import get_db
import models, schemas, auth

router = APIRouter(prefix="/admin", tags=["admin"])

@router.get("/reservations", response_model=List[schemas.Reservation])
def get_all_reservations(
    status: Optional[models.ReservationStatus] = None,
    db: Session = Depends(get_db), 
    current_admin: models.User = Depends(auth.get_current_admin)
):
    query = db.query(models.Reservation)
    if status:
        query = query.filter(models.Reservation.status == status)
    return query.all()

@router.put("/reservations/{id}/status", response_model=schemas.Reservation)
def update_reservation_status(
    id: int, 
    res_update: schemas.ReservationUpdate,
    db: Session = Depends(get_db), 
    current_admin: models.User = Depends(auth.get_current_admin)
):
    res = db.query(models.Reservation).filter(models.Reservation.id == id).first()
    if not res:
        raise HTTPException(status_code=404, detail="Reservation not found")
        
    res.status = res_update.status
    db.commit()
    db.refresh(res)
    return res

@router.get("/cars-in-parking", response_model=List[schemas.AccessLog])
def get_cars_in_parking(db: Session = Depends(get_db), current_admin: models.User = Depends(auth.get_current_admin)):
    return db.query(models.AccessLog).filter(models.AccessLog.exit_time == None).all()

@router.post("/parking-spots", status_code=status.HTTP_201_CREATED)
def manage_parking_capacity(
    total_spots: int = Query(..., gt=0), 
    db: Session = Depends(get_db), 
    current_admin: models.User = Depends(auth.get_current_admin)
):
    current_spots = db.query(models.ParkingSpot).count()
    if total_spots > current_spots:
        # Add new spots
        for _ in range(total_spots - current_spots):
            spot = models.ParkingSpot(status=models.ParkingSpotStatus.FREE)
            db.add(spot)
    elif total_spots < current_spots:
        # We need to remove spots. Let's just remove FREE spots that aren't occupied.
        # This is a simplification.
        free_spots = db.query(models.ParkingSpot).filter(models.ParkingSpot.status == models.ParkingSpotStatus.FREE).all()
        to_remove = current_spots - total_spots
        if len(free_spots) < to_remove:
            raise HTTPException(status_code=400, detail="Cannot reduce capacity; not enough free spots")
        
        for spot in free_spots[:to_remove]:
            db.delete(spot)
            
    db.commit()
    return {"message": f"Parking capacity updated to {total_spots} spots"}
