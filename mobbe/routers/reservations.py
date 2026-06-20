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
    start_time = res.start_time.astimezone().replace(tzinfo=None) if res.start_time.tzinfo else res.start_time
    end_time = res.end_time.astimezone().replace(tzinfo=None) if res.end_time.tzinfo else res.end_time

    now = datetime.now()
    
    # Allow a 5-minute grace period so users can book "now" without milliseconds failing the check
    if start_time < now - timedelta(minutes=5):
        raise HTTPException(status_code=400, detail="Cannot create a reservation in the past")
        
    if end_time <= start_time:
        raise HTTPException(status_code=400, detail="End time must be after start time")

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
    
    # Availability check for the exact time range
    overlapping_reservations = db.query(models.Reservation).filter(
        models.Reservation.status.in_([models.ReservationStatus.PENDING, models.ReservationStatus.ACTIVE]),
        models.Reservation.end_time > start_time,
        models.Reservation.start_time < end_time
    ).count()
    
    total_spots = db.query(models.ParkingSpot).count()
    if overlapping_reservations >= total_spots:
        raise HTTPException(status_code=400, detail="No parking spots available at the requested time")

    booked_spot_ids = [
        r.spot_id for r in db.query(models.Reservation).filter(
            models.Reservation.status.in_([models.ReservationStatus.PENDING, models.ReservationStatus.ACTIVE]),
            models.Reservation.end_time > start_time,
            models.Reservation.start_time < end_time
        ).all()
    ]
    
    if res.spot_id:
        if res.spot_id in booked_spot_ids:
            raise HTTPException(status_code=400, detail="The selected spot is already booked for this time")
        available_spot_id = res.spot_id
    else:
        available_spot = db.query(models.ParkingSpot).filter(
            ~models.ParkingSpot.id.in_(booked_spot_ids) if booked_spot_ids else True
        ).first()
        
        if not available_spot:
             raise HTTPException(status_code=400, detail="No specific spot could be allocated")
        available_spot_id = available_spot.id

    db_res = models.Reservation(
        user_id=current_user.id,
        vehicle_id=vehicle_id,
        spot_id=available_spot_id,
        name=res.name,
        start_time=start_time,
        end_time=end_time,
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

@router.put("/{id}", response_model=schemas.Reservation)
def edit_reservation(id: int, payload: schemas.ReservationUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    update_reservation_statuses(db, current_user.id)
    res = db.query(models.Reservation).filter(models.Reservation.id == id, models.Reservation.user_id == current_user.id).first()
    
    if not res:
        raise HTTPException(status_code=404, detail="Reservation not found")
        
    if res.status not in [models.ReservationStatus.PENDING, models.ReservationStatus.ACTIVE]:
        raise HTTPException(status_code=400, detail="Only pending or active reservations can be edited")

    new_start = payload.start_time.astimezone().replace(tzinfo=None) if payload.start_time and payload.start_time.tzinfo else (payload.start_time or res.start_time)
    new_end = payload.end_time.astimezone().replace(tzinfo=None) if payload.end_time and payload.end_time.tzinfo else (payload.end_time or res.end_time)

    now = datetime.now()
    if new_start != res.start_time and new_start < now - timedelta(minutes=5):
        raise HTTPException(status_code=400, detail="Cannot reschedule to the past")
    if new_end <= new_start:
        raise HTTPException(status_code=400, detail="End time must be after start time")
        
    if payload.start_time or payload.end_time or payload.spot_id:
        new_spot_id = payload.spot_id or res.spot_id
        
        overlapping = db.query(models.Reservation).filter(
            models.Reservation.id != id,
            models.Reservation.spot_id == new_spot_id,
            models.Reservation.status.in_([models.ReservationStatus.PENDING, models.ReservationStatus.ACTIVE]),
            models.Reservation.end_time > new_start,
            models.Reservation.start_time < new_end
        ).first()
        
        if overlapping:
            raise HTTPException(status_code=400, detail="The selected spot is not available for this time block")
            
        res.start_time = new_start
        res.end_time = new_end
        res.spot_id = new_spot_id
        
    if payload.name is not None:
        res.name = payload.name
    if payload.vehicle_id is not None:
        # Validate vehicle belongs to user
        car = db.query(models.Car).filter(models.Car.id == payload.vehicle_id, models.Car.user_id == current_user.id).first()
        if not car:
            raise HTTPException(status_code=400, detail="Invalid vehicle selected")
        res.vehicle_id = payload.vehicle_id
        
    db.commit()
    db.refresh(res)
    return res
