from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timedelta
from database import get_db
import models, schemas, auth

router = APIRouter(prefix="/reservations", tags=["reservations"])

def update_reservation_statuses(db: Session, user_id: int = None):
    """Lazy evaluation to update statuses before reading"""
    now = datetime.now()
    
    query = db.query(models.Reservation).filter(
        models.Reservation.status.in_([models.ReservationStatus.PENDING, models.ReservationStatus.ACTIVE])
    )
    if user_id:
        query = query.filter(models.Reservation.user_id == user_id)
        
    reservations = query.all()
    for res in reservations:
        if res.status == models.ReservationStatus.PENDING and now >= res.start_time - timedelta(minutes=15) and now <= res.start_time + timedelta(minutes=15):
            res.status = models.ReservationStatus.ACTIVE
        elif res.status in [models.ReservationStatus.PENDING, models.ReservationStatus.ACTIVE] and now > res.start_time + timedelta(minutes=15):
            res.status = models.ReservationStatus.NO_SHOW
            
    db.commit()

@router.post("/", response_model=schemas.Reservation, status_code=status.HTTP_201_CREATED)
def create_reservation(res: schemas.ReservationCreate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    now = datetime.now()
    
    if res.start_time < now:
        raise HTTPException(status_code=400, detail="Cannot create a reservation in the past")

    # Handle vehicle logic
    vehicle_id = res.vehicle_id
    user_cars = db.query(models.Car).filter(models.Car.user_id == current_user.id).all()
    if not user_cars:
        raise HTTPException(status_code=400, detail="You must add a car to make a reservation")
        
    if not vehicle_id:
        if len(user_cars) == 1:
            vehicle_id = user_cars[0].id
        else:
            default_car = next((car for car in user_cars if car.is_default), None)
            if default_car:
                vehicle_id = default_car.id
            else:
                raise HTTPException(status_code=400, detail="Please select a vehicle or set a default one")
                
    # Check availability
    update_reservation_statuses(db)
    
    # Simple availability check for the start_time (+/- 30 mins)
    time_threshold_start = res.start_time - timedelta(minutes=30)
    time_threshold_end = res.start_time + timedelta(minutes=30)
    
    overlapping_reservations = db.query(models.Reservation).filter(
        models.Reservation.status.in_([models.ReservationStatus.PENDING, models.ReservationStatus.ACTIVE]),
        models.Reservation.start_time >= time_threshold_start,
        models.Reservation.start_time <= time_threshold_end
    ).count()
    
    total_spots = db.query(models.ParkingSpot).count()
    if overlapping_reservations >= total_spots:
        raise HTTPException(status_code=400, detail="No parking spots available at the requested time")

    # Pick an available spot (simplification: just pick the first one not overlapping)
    # Ideally, we should check which exact spots are free at that time, but since spots don't have distinct features, any spot is fine.
    # For now, just assign spot_id = 1 as a placeholder or grab a random free spot id.
    # Actually, we should assign a spot that isn't booked at that time.
    booked_spot_ids = [
        r.spot_id for r in db.query(models.Reservation).filter(
            models.Reservation.status.in_([models.ReservationStatus.PENDING, models.ReservationStatus.ACTIVE]),
            models.Reservation.start_time >= time_threshold_start,
            models.Reservation.start_time <= time_threshold_end
        ).all()
    ]
    
    available_spot = db.query(models.ParkingSpot).filter(
        ~models.ParkingSpot.id.in_(booked_spot_ids) if booked_spot_ids else True
    ).first()
    
    if not available_spot:
         raise HTTPException(status_code=400, detail="No specific spot could be allocated")

    db_res = models.Reservation(
        user_id=current_user.id,
        vehicle_id=vehicle_id,
        spot_id=available_spot.id,
        start_time=res.start_time,
        is_recurrent=res.is_recurrent
    )
    db.add(db_res)
    db.commit()
    db.refresh(db_res)
    return db_res

@router.get("/", response_model=List[schemas.Reservation])
def get_own_reservations(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    update_reservation_statuses(db, current_user.id)
    return db.query(models.Reservation).filter(models.Reservation.user_id == current_user.id).all()

@router.get("/history", response_model=List[schemas.Reservation])
def get_reservation_history(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    update_reservation_statuses(db, current_user.id)
    return db.query(models.Reservation).filter(
        models.Reservation.user_id == current_user.id,
        models.Reservation.status.in_([models.ReservationStatus.COMPLETED, models.ReservationStatus.CANCELLED, models.ReservationStatus.NO_SHOW])
    ).all()

@router.get("/{id}", response_model=schemas.Reservation)
def get_reservation(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    update_reservation_statuses(db, current_user.id)
    res = db.query(models.Reservation).filter(models.Reservation.id == id, models.Reservation.user_id == current_user.id).first()
    if not res:
        raise HTTPException(status_code=404, detail="Reservation not found")
    return res

@router.put("/{id}/cancel", response_model=schemas.Reservation)
def cancel_reservation(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    update_reservation_statuses(db, current_user.id)
    res = db.query(models.Reservation).filter(models.Reservation.id == id, models.Reservation.user_id == current_user.id).first()
    if not res:
        raise HTTPException(status_code=404, detail="Reservation not found")
        
    if res.status not in [models.ReservationStatus.PENDING, models.ReservationStatus.ACTIVE]:
        raise HTTPException(status_code=400, detail="Only pending or active reservations can be cancelled")
        
    res.status = models.ReservationStatus.CANCELLED
    db.commit()
    db.refresh(res)
    return res
