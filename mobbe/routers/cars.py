from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from database import get_db
import models, schemas, auth

router = APIRouter(prefix="/cars", tags=["cars"])

@router.post("/", response_model=schemas.Car, status_code=status.HTTP_201_CREATED)
def create_car(car: schemas.CarCreate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    if car.parking_spot is not None and not current_user.is_premium:
        raise HTTPException(status_code=403, detail="Only premium users can reserve a parking spot")
    
    db_car = models.Car(**car.model_dump(), user_id=current_user.id)
    db.add(db_car)
    db.commit()
    db.refresh(db_car)
    return db_car

@router.get("/", response_model=List[schemas.Car])
def read_cars(skip: int = 0, limit: int = 100, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    cars = db.query(models.Car).filter(models.Car.user_id == current_user.id).offset(skip).limit(limit).all()
    return cars

@router.put("/{car_id}", response_model=schemas.Car)
def update_car(car_id: int, car_update: schemas.CarUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    db_car = db.query(models.Car).filter(models.Car.id == car_id, models.Car.user_id == current_user.id).first()
    if not db_car:
        raise HTTPException(status_code=404, detail="Car not found")
        
    update_data = car_update.model_dump(exclude_unset=True)
    
    if "parking_spot" in update_data and update_data["parking_spot"] is not None:
        if not current_user.is_premium:
            raise HTTPException(status_code=403, detail="Only premium users can reserve a parking spot")

    for key, value in update_data.items():
        setattr(db_car, key, value)
        
    db.commit()
    db.refresh(db_car)
    return db_car

@router.delete("/{car_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_car(car_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    db_car = db.query(models.Car).filter(models.Car.id == car_id, models.Car.user_id == current_user.id).first()
    if not db_car:
        raise HTTPException(status_code=404, detail="Car not found")
        
    db.delete(db_car)
    db.commit()
    return None
