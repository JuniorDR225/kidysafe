-- Migration 005: Global Morning/Afternoon Defaults
UPDATE schools 
SET config = jsonb_set(
    COALESCE(config, '{}'::jsonb), 
    '{schedule}', 
    '{"morning_start": "08:00", "morning_end": "12:00", "afternoon_start": "13:30", "afternoon_end": "17:00"}'::jsonb
);
