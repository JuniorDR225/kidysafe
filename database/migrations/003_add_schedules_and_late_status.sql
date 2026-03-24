-- Migration 003: Configuration des Horaires et Gestion des Retards

-- 1. Ajout du champ time_status à daily_logs
ALTER TABLE daily_logs 
ADD COLUMN time_status VARCHAR(20) DEFAULT 'ON_TIME' 
CHECK (time_status IN ('ON_TIME', 'LATE', 'EARLY_LEAVE'));

-- 2. Initialisation d'une configuration par défaut pour les écoles existantes
-- Les horaires sont au format HH:MM
UPDATE schools 
SET config = jsonb_set(
    COALESCE(config, '{}'::jsonb), 
    '{schedule}', 
    '{"heure_ouverture": "07:00", "debut_cours": "08:00", "fin_cours": "16:00", "heure_fermeture": "18:00"}'::jsonb
)
WHERE config->'schedule' IS NULL;
