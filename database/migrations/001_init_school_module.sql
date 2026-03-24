-- migration_001_school_module.sql
-- Goal: Set up the B2B School Module structure

-- 1. Schools (Entities)
CREATE TABLE schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  address TEXT,
  config JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Staff (Users with Roles)
CREATE TABLE school_staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  role VARCHAR(50) NOT NULL CHECK (role IN ('ADMIN', 'CHAUFFEUR', 'GARDIEN')),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Bus Routes (Management)
CREATE TABLE bus_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  driver_staff_id UUID REFERENCES school_staff(id)
);

-- 4. School Enrollments (The bridge - Zero data duplication)
-- child_uuid is the ID from the Core KidySafe DB
CREATE TABLE school_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  child_uuid UUID NOT NULL, 
  class_name VARCHAR(100),
  transport_mode VARCHAR(20) CHECK (transport_mode IN ('BUS', 'PARENT', 'MIXTE')),
  bus_route_id UUID REFERENCES bus_routes(id),
  is_active BOOLEAN DEFAULT TRUE,
  enrolled_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Daily Logs (The Ledger of Events)
CREATE TABLE daily_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID REFERENCES school_enrollments(id),
  scan_type VARCHAR(5) NOT NULL CHECK (scan_type IN ('C1','C2','C3','C4','C5','C6')),
  scanned_by UUID REFERENCES school_staff(id),
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  gps_lat DECIMAL(10, 8),
  gps_lon DECIMAL(11, 8),
  notes TEXT
);

-- Indexes for performance
CREATE INDEX idx_daily_logs_enrollment_date ON daily_logs(enrollment_id, timestamp::date);
CREATE INDEX idx_enrollments_child ON school_enrollments(child_uuid);
CREATE INDEX idx_enrollments_school ON school_enrollments(school_id);
CREATE INDEX idx_staff_school ON school_staff(school_id);
