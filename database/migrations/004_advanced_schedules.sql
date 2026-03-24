-- Migration 005: Advanced Schedules & Holidays
-- Note: In a real environment, you'd run this against the DB.

-- 1. Create school_classes table
CREATE TABLE IF NOT EXISTS school_classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(school_id, name)
);

-- 2. Migrate existing classes from school_enrollments to school_classes
INSERT INTO school_classes (school_id, name)
SELECT DISTINCT school_id, class_name 
FROM school_enrollments 
ON CONFLICT DO NOTHING;

-- 3. Update school_enrollments to reference class_id
ALTER TABLE school_enrollments ADD COLUMN IF NOT EXISTS class_id UUID REFERENCES school_classes(id) ON DELETE SET NULL;

-- Link existing enrollments to their new class entries
UPDATE school_enrollments e
SET class_id = c.id
FROM school_classes c
WHERE e.school_id = c.school_id AND e.class_name = c.name;

-- 4. Create school_holidays table
CREATE TABLE IF NOT EXISTS school_holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  holiday_date DATE NOT NULL,
  description TEXT,
  UNIQUE(school_id, holiday_date)
);

-- 5. Create school_schedules table (one set of times per class)
CREATE TABLE IF NOT EXISTS school_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
    class_id UUID REFERENCES school_classes(id) ON DELETE CASCADE,
    morning_start TIME,
    morning_end TIME,
    afternoon_start TIME,
    afternoon_end TIME,
    UNIQUE(school_id, class_id)
);

-- 6. Add opening_days to schools table
ALTER TABLE schools ADD COLUMN IF NOT EXISTS opening_days INT[] DEFAULT '{1,2,3,4,5}';

-- 7. Seed initial schedules for existing classes based on the old JSON config
INSERT INTO school_schedules (school_id, class_id, morning_start, morning_end, afternoon_start, afternoon_end)
SELECT 
    s.id as school_id, 
    c.id as class_id,
    (s.config->'schedule'->>'morning_start')::TIME,
    (s.config->'schedule'->>'morning_end')::TIME,
    (s.config->'schedule'->>'afternoon_start')::TIME,
    (s.config->'schedule'->>'afternoon_end')::TIME
FROM schools s
JOIN school_classes c ON s.id = c.school_id
WHERE s.config->'schedule' IS NOT NULL
ON CONFLICT DO NOTHING;
