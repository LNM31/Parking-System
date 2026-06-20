from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from database import get_db
import models, schemas, auth
from decimal import Decimal

router = APIRouter(prefix="/access", tags=["access"])

@router.post("/entry", response_model=schemas.AccessLog, status_code=status.HTTP_201_CREATED)
def entry(access: schemas.AccessLogCreate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    now = datetime.now()
    
    # Check if car belongs to user
    car = db.query(models.Car).filter(models.Car.id == access.vehicle_id, models.Car.user_id == current_user.id).first()
    if not car:
        raise HTTPException(status_code=404, detail="Vehicle not found or does not belong to you")
        
    # Check if car is already inside
    active_session = db.query(models.AccessLog).filter(
        models.AccessLog.vehicle_id == car.id,
        models.AccessLog.exit_time == None
    ).first()
    if active_session:
        raise HTTPException(status_code=400, detail="Vehicle is already inside the parking lot")

    # Look for an ACTIVE reservation for this car
    reservation = db.query(models.Reservation).filter(
        models.Reservation.vehicle_id == car.id,
        models.Reservation.status == models.ReservationStatus.ACTIVE
    ).first()

    # Wait, the spec says CHECKED_IN: "mașina a venit în parcare în intervalul [ora_rezervare - 10 min, ora_rezervare + 15 min]"
    # PENDING becomes ACTIVE with 15 mins before. So ACTIVE means we are within the allowed time.
    if reservation:
        reservation.status = models.ReservationStatus.CHECKED_IN
        reservation_id = reservation.id
    else:
        # Create a dummy reservation for ad-hoc entry to satisfy the NOT NULL constraint in DB schema
        # Let's find an available spot for this dummy reservation
        occupied_spots = [
            log.reservation.spot_id for log in db.query(models.AccessLog).filter(models.AccessLog.exit_time == None).all()
            if log.reservation
        ]
        available_spot = db.query(models.ParkingSpot).filter(
            ~models.ParkingSpot.id.in_(occupied_spots) if occupied_spots else True
        ).first()
        
        if not available_spot:
            raise HTTPException(status_code=400, detail="Parking is completely full")
            
        dummy_res = models.Reservation(
            user_id=current_user.id,
            vehicle_id=car.id,
            spot_id=available_spot.id,
            start_time=now,
            status=models.ReservationStatus.CHECKED_IN
        )
        db.add(dummy_res)
        db.commit()
        db.refresh(dummy_res)
        reservation_id = dummy_res.id
        
    access_log = models.AccessLog(
        vehicle_id=car.id,
        entry_time=now,
        reservation_id=reservation_id
    )
    db.add(access_log)
    db.commit()
    db.refresh(access_log)
    return access_log

@router.post("/exit/{log_id}", response_model=schemas.AccessLog)
def exit(log_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    now = datetime.now()
    
    log = db.query(models.AccessLog).filter(models.AccessLog.id == log_id).first()
    if not log:
        raise HTTPException(status_code=404, detail="Access log not found")
        
    if log.car.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to exit this vehicle")
        
    if log.exit_time is not None:
        raise HTTPException(status_code=400, detail="Vehicle has already exited")
        
    log.exit_time = now
    
    # Estimate amount (e.g. 10 units per hour)
    duration = now - log.entry_time
    hours = duration.total_seconds() / 3600
    log.amount_paid = Decimal(str(round(hours * 10, 2))) # 10 currency per hour
    
    # Update reservation status
    if log.reservation:
        log.reservation.status = models.ReservationStatus.COMPLETED
        
    db.commit()
    db.refresh(log)
    return log

@router.post("/{log_id}/pay", response_model=schemas.MockPaymentResponse)
def mock_payment(log_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    log = db.query(models.AccessLog).filter(models.AccessLog.id == log_id).first()
    if not log:
        raise HTTPException(status_code=404, detail="Access log not found")
        
    if log.car.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    if log.exit_time is None:
        raise HTTPException(status_code=400, detail="You must exit before paying")
        
    return {
        "success": True,
        "amount_paid": log.amount_paid,
        "message": f"Successfully paid {log.amount_paid}"
    }
