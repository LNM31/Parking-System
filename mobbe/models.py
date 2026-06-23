from sqlalchemy import Boolean, Column, ForeignKey, Integer, String, TIMESTAMP, text, DateTime, Numeric, Enum
from sqlalchemy.orm import relationship
import enum

from database import Base

class ParkingSpotStatus(str, enum.Enum):
    FREE = 'FREE'
    OCCUPIED = 'OCCUPIED'

class ReservationStatus(str, enum.Enum):
    PENDING = 'PENDING'
    ACTIVE = 'ACTIVE'
    CHECKED_IN = 'CHECKED_IN'
    COMPLETED = 'COMPLETED'
    NO_SHOW = 'NO_SHOW'
    CANCELLED = 'CANCELLED'

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), index=True, nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    phone_nr = Column(String(50), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    tokens = Column(Integer, default=0)
    loyalty_sessions = Column(Integer, default=0)
    created_at = Column(TIMESTAMP, server_default=text("CURRENT_TIMESTAMP"))

    cars = relationship("Car", back_populates="owner")
    reservations = relationship("Reservation", back_populates="user")

class Car(Base):
    __tablename__ = "cars"

    id = Column(Integer, primary_key=True, index=True)
    plate_nr = Column(String(50), index=True, nullable=False)
    is_default = Column(Boolean, default=False)
    mark = Column(String(100), nullable=True)
    nickname = Column(String(100), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    owner = relationship("User", back_populates="cars")
    reservations = relationship("Reservation", back_populates="car")
    access_logs = relationship("AccessLog", back_populates="car")

class ParkingSpot(Base):
    __tablename__ = "parking_spots"

    id = Column(Integer, primary_key=True, index=True)
    status = Column(Enum(ParkingSpotStatus), nullable=False, default=ParkingSpotStatus.FREE)

    reservations = relationship("Reservation", back_populates="spot")

class Reservation(Base):
    __tablename__ = "reservations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    vehicle_id = Column(Integer, ForeignKey("cars.id", ondelete="RESTRICT"), nullable=False)
    spot_id = Column(Integer, ForeignKey("parking_spots.id", ondelete="RESTRICT"), nullable=False)
    name = Column(String(255), nullable=True)
    start_time = Column(DateTime, nullable=False)
    end_time = Column(DateTime, nullable=False)
    status = Column(Enum(ReservationStatus), nullable=False, default=ReservationStatus.PENDING)
    is_recurrent = Column(Boolean, default=False)
    created_at = Column(TIMESTAMP, server_default=text("CURRENT_TIMESTAMP"))

    user = relationship("User", back_populates="reservations")
    car = relationship("Car", back_populates="reservations")
    spot = relationship("ParkingSpot", back_populates="reservations")
    access_logs = relationship("AccessLog", back_populates="reservation")

class AccessLog(Base):
    __tablename__ = "access_logs"

    id = Column(Integer, primary_key=True, index=True)
    vehicle_id = Column(Integer, ForeignKey("cars.id", ondelete="CASCADE"), nullable=False)
    entry_time = Column(DateTime, nullable=False)
    exit_time = Column(DateTime, nullable=True)
    tokens_paid = Column(Integer, default=0)
    reservation_id = Column(Integer, ForeignKey("reservations.id", ondelete="CASCADE"), nullable=False)

    car = relationship("Car", back_populates="access_logs")
    reservation = relationship("Reservation", back_populates="access_logs")
