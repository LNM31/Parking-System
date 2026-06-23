CREATE DATABASE IF NOT EXISTS fastapi_db;
USE fastapi_db;

-- 1. USER TABLE
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone_nr VARCHAR(50) UNIQUE NOT NULL, 
    hashed_password VARCHAR(255) NOT NULL,
    tokens INT DEFAULT 0,
    loyalty_sessions INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. VEHICLE TABLE (Cars)
CREATE TABLE IF NOT EXISTS cars (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    plate_nr VARCHAR(50) NOT NULL,
    is_default BOOLEAN DEFAULT FALSE,
    mark VARCHAR(100), 
    nickname VARCHAR(100) DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. PARKING SPOTS TABLE
CREATE TABLE IF NOT EXISTS parking_spots (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status ENUM('FREE', 'OCCUPIED') NOT NULL DEFAULT 'FREE'
);

-- 4. RESERVATION TABLE (Fixed duplicate reference syntax)
CREATE TABLE IF NOT EXISTS reservations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    vehicle_id INT NOT NULL,
    spot_id INT NOT NULL,
    name VARCHAR(255) DEFAULT NULL,
    start_time DATETIME NOT NULL,
    end_time DATETIME NOT NULL,
    status ENUM('PENDING', 'ACTIVE', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    is_recurrent BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
    FOREIGN KEY (vehicle_id) REFERENCES cars(id) ON DELETE RESTRICT,
    FOREIGN KEY (spot_id) REFERENCES parking_spots(id) ON DELETE RESTRICT
);

-- 5. ACCESS LOG TABLE (Will now succeed since 'reservations' exists)
CREATE TABLE IF NOT EXISTS access_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    vehicle_id INT NOT NULL,
    entry_time DATETIME NOT NULL,
    exit_time DATETIME DEFAULT NULL,
    tokens_paid INT DEFAULT 0,
    reservation_id INT NOT NULL,
    FOREIGN KEY (vehicle_id) REFERENCES cars(id) ON DELETE CASCADE,
    FOREIGN KEY (reservation_id) REFERENCES reservations(id) ON DELETE CASCADE
);

INSERT INTO parking_spots (status) VALUES 
('FREE'),
('FREE'),
('FREE'),
('FREE'),
('FREE'),
('FREE');