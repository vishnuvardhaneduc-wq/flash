-- ============================================================================
-- RailGaadi — Hackathon Database Schema & Seed Data
-- Run this in your Supabase project's SQL Editor (Dashboard -> SQL Editor)
-- ============================================================================

-- 1. Enable UUID extension if not enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Trains Master Table
CREATE TABLE IF NOT EXISTS trains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  train_number TEXT UNIQUE NOT NULL,
  train_name TEXT NOT NULL,
  origin_code TEXT NOT NULL,
  destination_code TEXT NOT NULL,
  origin_name TEXT NOT NULL,
  destination_name TEXT NOT NULL,
  total_distance_km INT DEFAULT 0,
  duration_hours FLOAT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Train Stations / Route Schedule
CREATE TABLE IF NOT EXISTS train_stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  train_id UUID REFERENCES trains(id) ON DELETE CASCADE,
  train_number TEXT NOT NULL,
  station_code TEXT NOT NULL,
  station_name TEXT NOT NULL,
  sequence INT NOT NULL,
  scheduled_arrival TEXT,
  scheduled_departure TEXT,
  distance_from_origin_km INT DEFAULT 0,
  lat FLOAT NOT NULL,
  lng FLOAT NOT NULL,
  platform TEXT DEFAULT '1',
  UNIQUE(train_number, sequence)
);

-- 4. Live Train Status Snapshots (Stores operational state)
CREATE TABLE IF NOT EXISTS train_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  train_number TEXT NOT NULL,
  current_station_code TEXT NOT NULL,
  current_station_name TEXT NOT NULL,
  next_station_code TEXT,
  next_station_name TEXT,
  delay_minutes INT DEFAULT 0,
  status TEXT CHECK (status IN ('ON_TIME', 'DELAYED', 'EARLY', 'NOT_STARTED', 'ARRIVED')) DEFAULT 'ON_TIME',
  position_lat FLOAT NOT NULL,
  position_lng FLOAT NOT NULL,
  speed_kmh INT DEFAULT 85,
  progress_percentage INT DEFAULT 45,
  eta_next_station TEXT,
  data_origin TEXT DEFAULT 'MOCK',
  observed_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. User Favourites
CREATE TABLE IF NOT EXISTS favourites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  train_number TEXT NOT NULL,
  train_name TEXT NOT NULL,
  origin_code TEXT,
  destination_code TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, train_number)
);

-- Enable Row Level Security (RLS)
ALTER TABLE trains ENABLE ROW LEVEL SECURITY;
ALTER TABLE train_stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE train_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE favourites ENABLE ROW LEVEL SECURITY;

-- Public read access policies for trains, stations, status
DROP POLICY IF EXISTS "Public can read trains" ON trains;
CREATE POLICY "Public can read trains" ON trains FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public can read stations" ON train_stations;
CREATE POLICY "Public can read stations" ON train_stations FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public can read status" ON train_status;
CREATE POLICY "Public can read status" ON train_status FOR SELECT USING (true);

-- User-scoped policies for favourites
DROP POLICY IF EXISTS "Users can view own favourites" ON favourites;
CREATE POLICY "Users can view own favourites" ON favourites FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own favourites" ON favourites;
CREATE POLICY "Users can insert own favourites" ON favourites FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own favourites" ON favourites;
CREATE POLICY "Users can delete own favourites" ON favourites FOR DELETE USING (auth.uid() = user_id);

-- ============================================================================
-- SEED DATA (5 Core Indian Trains with Realistic Geocoded Stations)
-- ============================================================================

-- Clean existing seed data
TRUNCATE TABLE train_stations, trains, train_status CASCADE;

-- Insert 5 Trains
INSERT INTO trains (train_number, train_name, origin_code, destination_code, origin_name, destination_name, total_distance_km, duration_hours) VALUES
('12951', 'Mumbai Rajdhani Express', 'NDLS', 'MMCT', 'New Delhi', 'Mumbai Central', 1386, 15.5),
('12002', 'Bhopal Shatabdi Express', 'NDLS', 'RKMP', 'New Delhi', 'Rani Kamlapati (Bhopal)', 708, 8.5),
('22436', 'Vande Bharat Express', 'NDLS', 'BSB', 'New Delhi', 'Varanasi Junction', 759, 8.0),
('12627', 'Karnataka Express', 'NDLS', 'SBC', 'New Delhi', 'KSR Bengaluru', 2408, 39.0),
('12301', 'Howrah Rajdhani Express', 'HWH', 'NDLS', 'Howrah Junction', 'New Delhi', 1450, 17.0);

-- Station routes for 12951 (Mumbai Rajdhani)
WITH t AS (SELECT id FROM trains WHERE train_number = '12951')
INSERT INTO train_stations (train_id, train_number, station_code, station_name, sequence, scheduled_arrival, scheduled_departure, distance_from_origin_km, lat, lng, platform) VALUES
((SELECT id FROM t), '12951', 'NDLS', 'New Delhi', 1, '16:55', '16:55', 0, 28.6143, 77.2185, '1'),
((SELECT id FROM t), '12951', 'KOTA', 'Kota Junction', 2, '21:30', '21:40', 465, 25.1852, 75.8643, '1'),
((SELECT id FROM t), '12951', 'RTM', 'Ratlam Junction', 3, '00:35', '00:38', 731, 23.3340, 75.0375, '4'),
((SELECT id FROM t), '12951', 'BRC', 'Vadodara Junction', 4, '03:45', '03:55', 992, 22.3106, 73.1812, '2'),
((SELECT id FROM t), '12951', 'ST', 'Surat', 5, '05:13', '05:18', 1122, 21.2049, 72.8406, '1'),
((SELECT id FROM t), '12951', 'BVI', 'Borivali', 6, '07:57', '07:59', 1356, 19.2290, 72.8573, '7'),
((SELECT id FROM t), '12951', 'MMCT', 'Mumbai Central', 7, '08:35', '08:35', 1386, 18.9696, 72.8193, '1');

-- Station routes for 12002 (Bhopal Shatabdi)
WITH t AS (SELECT id FROM trains WHERE train_number = '12002')
INSERT INTO train_stations (train_id, train_number, station_code, station_name, sequence, scheduled_arrival, scheduled_departure, distance_from_origin_km, lat, lng, platform) VALUES
((SELECT id FROM t), '12002', 'NDLS', 'New Delhi', 1, '06:00', '06:00', 0, 28.6143, 77.2185, '1'),
((SELECT id FROM t), '12002', 'AGC', 'Agra Cantt', 2, '07:50', '07:55', 188, 27.1592, 77.9942, '1'),
((SELECT id FROM t), '12002', 'GWL', 'Gwalior Junction', 3, '09:23', '09:28', 306, 26.2183, 78.1828, '1'),
((SELECT id FROM t), '12002', 'VGLJ', 'VGL Jhansi', 4, '10:45', '10:50', 403, 25.4484, 78.5685, '1'),
((SELECT id FROM t), '12002', 'BPL', 'Bhopal Junction', 5, '14:07', '14:12', 701, 23.2662, 77.4080, '1'),
((SELECT id FROM t), '12002', 'RKMP', 'Rani Kamlapati', 6, '14:40', '14:40', 708, 23.2100, 77.4390, '1');

-- Station routes for 22436 (Vande Bharat Express)
WITH t AS (SELECT id FROM trains WHERE train_number = '22436')
INSERT INTO train_stations (train_id, train_number, station_code, station_name, sequence, scheduled_arrival, scheduled_departure, distance_from_origin_km, lat, lng, platform) VALUES
((SELECT id FROM t), '22436', 'NDLS', 'New Delhi', 1, '06:00', '06:00', 0, 28.6143, 77.2185, '16'),
((SELECT id FROM t), '22436', 'CNB', 'Kanpur Central', 2, '10:08', '10:10', 440, 26.4547, 80.3507, '5'),
((SELECT id FROM t), '22436', 'PRYJ', 'Prayagraj Junction', 3, '12:08', '12:10', 635, 25.4497, 81.8282, '6'),
((SELECT id FROM t), '22436', 'BSB', 'Varanasi Junction', 4, '14:00', '14:00', 759, 25.3276, 82.9863, '1');

-- Initial live status for 12951
INSERT INTO train_status (
  train_number, current_station_code, current_station_name, next_station_code, next_station_name,
  delay_minutes, status, position_lat, position_lng, speed_kmh, progress_percentage, eta_next_station, data_origin
) VALUES
('12951', 'RTM', 'Ratlam Junction', 'BRC', 'Vadodara Junction', 14, 'DELAYED', 23.1200, 74.6500, 110, 56, '03:59', 'MOCK'),
('12002', 'GWL', 'Gwalior Junction', 'VGLJ', 'VGL Jhansi', 0, 'ON_TIME', 25.8300, 78.3700, 125, 48, '10:45', 'MOCK'),
('22436', 'CNB', 'Kanpur Central', 'PRYJ', 'Prayagraj Junction', 5, 'ON_TIME', 25.9500, 81.0800, 130, 68, '12:15', 'MOCK');
