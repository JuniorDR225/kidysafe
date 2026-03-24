const db = require('../db');

/**
 * Get the daily report (statistics) for a school
 */
exports.getDailyReport = async (req, res) => {
    const school_id = 'b1c2d3e4-f5a6-7b8c-9d0e-1f2a3b4c5d6e'; // Dummy ID for now, in production get from req.user

    try {
        // 1. Total Enrolled
        const enrollmentsCount = await db.query(
            'SELECT COUNT(*) FROM school_enrollments WHERE school_id = $1 AND is_active = true',
            [school_id]
        );

        // 2. Count Active presence (scanned C3 today)
        const presentCount = await db.query(
            `SELECT COUNT(DISTINCT enrollment_id) FROM daily_logs 
       WHERE timestamp::date = CURRENT_DATE AND scan_type = 'C3'
       AND enrollment_id IN (SELECT id FROM school_enrollments WHERE school_id = $1)`,
            [school_id]
        );

        // 3. Count currently in Transit (C1 or C2 but not yet C3, or C4 but not yet C6)
        // For simplicity: (C1/C2 today) AND NOT (C3 today)
        const inTransitCount = await db.query(
            `SELECT COUNT(DISTINCT enrollment_id) FROM daily_logs 
       WHERE timestamp::date = CURRENT_DATE 
       AND scan_type IN ('C1', 'C2')
       AND enrollment_id NOT IN (
         SELECT enrollment_id FROM daily_logs WHERE timestamp::date = CURRENT_DATE AND scan_type = 'C3'
       )
       AND enrollment_id IN (SELECT id FROM school_enrollments WHERE school_id = $1)`,
            [school_id]
        );

        // 4. Recent activities
        const recentLogs = await db.query(
            `SELECT l.scan_type, l.timestamp, l.notes, l.time_status, e.class_name, c.name as child_name, c.photo_url
       FROM daily_logs l
       JOIN school_enrollments e ON l.enrollment_id = e.id
       /* In real scenario, we'd need a cross-DB or cached join for children */
       /* JOIN (SELECT id, name, photo_url FROM children) c ON e.child_uuid = c.id */
       /* For demo mock: */
       LEFT JOIN (SELECT 'uuid-1' as id, 'Jean Dupont' as name, null as photo_url) c ON e.child_uuid::text = c.id
       WHERE e.school_id = $1 AND l.timestamp::date = CURRENT_DATE
       ORDER BY l.timestamp DESC LIMIT 10`,
            [school_id]
        );

        const total = parseInt(enrollmentsCount.rows[0].count);
        const present = parseInt(presentCount.rows[0].count);
        const transit = parseInt(inTransitCount.rows[0].count);

        res.json({
            summary: {
                total,
                present,
                absent: total - present - transit,
                in_transit: transit,
                alerts: 2 // Mock alerts for now
            },
            activities: recentLogs.rows.map(row => ({
                name: row.child_name || 'Élève',
                action: row.scan_type,
                time: new Date(row.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                class: row.class_name,
                photo: row.photo_url,
                time_status: row.time_status,
                status: row.time_status === 'LATE' ? 'warning' : (row.notes === 'DEPOSE_PARENT' ? 'info' : 'success')
            }))
        });

    } catch (error) {
        console.error('Report Error:', error);
        res.status(500).json({ status: 'ERROR', message: 'Erreur lors de la génération du rapport' });
    }
};

/**
 * Resolve a child name/photo from a QR Token (Core DB)
 */
exports.resolveChildByToken = async (req, res) => {
    const { qr_token } = req.params;

    try {
        const result = await db.coreQuery(
            'SELECT id, name, photo_url FROM children WHERE qr_token = $1',
            [qr_token]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ status: 'ERROR', message: 'Token invalide ou enfant inexistant' });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error('Resolve Token Error:', error);
        res.status(500).json({ status: 'ERROR', message: 'Erreur lors de la résolution du token' });
    }
};

/**
 * Create a new enrollment in the school module
 */
exports.linkChild = async (req, res) => {
    const { child_uuid, class_name, transport_mode, bus_route_id } = req.body;
    const school_id = req.user.school_id;

    try {
        // Check if already enrolled
        const check = await db.query(
            'SELECT id FROM school_enrollments WHERE child_uuid = $1 AND school_id = $2 AND is_active = true',
            [child_uuid, school_id]
        );

        if (check.rows.length > 0) {
            return res.status(400).json({ status: 'ALERT', message: 'Élève déjà enrôlé' });
        }

        const result = await db.query(
            `INSERT INTO school_enrollments (child_uuid, school_id, class_name, transport_mode, bus_route_id)
             VALUES ($1, $2, $3, $4, $5) RETURNING id`,
            [child_uuid, school_id, class_name, transport_mode, bus_route_id]
        );

        res.json({ status: 'SUCCESS', message: 'Enregistrement réussi', id: result.rows[0].id });
    } catch (error) {
        console.error('Link Child Error:', error);
        res.status(500).json({ status: 'ERROR', message: 'Erreur critique lors de l\'enrôlement' });
    }
};

/**
 * Get all bus routes for the school
 */
exports.getBusRoutes = async (req, res) => {
    const school_id = req.user.school_id;
    try {
        const result = await db.query(
            'SELECT id, name FROM bus_routes WHERE school_id = $1 ORDER BY name',
            [school_id]
        );
        res.json(result.rows);
    } catch (error) {
        console.error('Get Routes Error:', error);
        res.status(500).json({ status: 'ERROR', message: 'Erreur lors du chargement des lignes' });
    }
};

/**
 * Get school settings (schedules & opening days)
 */
exports.getSettings = async (req, res) => {
    const school_id = req.user.school_id;
    try {
        const result = await db.query(
            'SELECT config, opening_days FROM schools WHERE id = $1',
            [school_id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ status: 'ERROR', message: 'École introuvable' });
        }
        res.json({
            schedule: result.rows[0].config.schedule || {},
            opening_days: result.rows[0].opening_days || [1, 2, 3, 4, 5]
        });
    } catch (error) {
        console.error('Get Settings Error:', error);
        res.status(500).json({ status: 'ERROR', message: 'Erreur lors du chargement des paramètres' });
    }
};

/**
 * Update school settings (schedules & opening days)
 */
exports.updateSettings = async (req, res) => {
    const school_id = req.user.school_id;
    const { schedule, opening_days } = req.body;

    try {
        await db.query(
            `UPDATE schools 
             SET config = jsonb_set(COALESCE(config, '{}'::jsonb), '{schedule}', $1::jsonb),
                 opening_days = $2
             WHERE id = $3`,
            [JSON.stringify(schedule), opening_days, school_id]
        );

        res.json({ status: 'SUCCESS', message: 'Paramètres mis à jour avec succès' });
    } catch (error) {
        console.error('Update Settings Error:', error);
        res.status(500).json({ status: 'ERROR', message: 'Erreur lors de la sauvegarde des paramètres' });
    }
};

/**
 * Get all schedules (per class)
 */
exports.getSchedules = async (req, res) => {
    const school_id = req.user.school_id;
    try {
        const result = await db.query(
            `SELECT c.id as class_id, c.name as class_name, 
                    s.morning_start, s.morning_end, s.afternoon_start, s.afternoon_end
             FROM school_classes c
             LEFT JOIN school_schedules s ON c.id = s.class_id
             WHERE c.school_id = $1
             ORDER BY c.name`,
            [school_id]
        );
        res.json(result.rows);
    } catch (error) {
        console.error('Get Schedules Error:', error);
        res.status(500).json({ status: 'ERROR', message: 'Erreur lors du chargement des horaires par classe' });
    }
};

/**
 * Update multiple schedules
 */
exports.updateSchedules = async (req, res) => {
    const school_id = req.user.school_id;
    const { schedules } = req.body; // Array of { class_id, morning_start, morning_end, afternoon_start, afternoon_end }

    try {
        for (const sch of schedules) {
            await db.query(
                `INSERT INTO school_schedules (school_id, class_id, morning_start, morning_end, afternoon_start, afternoon_end)
                 VALUES ($1, $2, $3, $4, $5, $6)
                 ON CONFLICT (school_id, class_id) DO UPDATE SET
                 morning_start = EXCLUDED.morning_start,
                 morning_end = EXCLUDED.morning_end,
                 afternoon_start = EXCLUDED.afternoon_start,
                 afternoon_end = EXCLUDED.afternoon_end`,
                [school_id, sch.class_id, sch.morning_start, sch.morning_end, sch.afternoon_start, sch.afternoon_end]
            );
        }
        res.json({ status: 'SUCCESS', message: 'Horaires des classes mis à jour' });
    } catch (error) {
        console.error('Update Schedules Error:', error);
        res.status(500).json({ status: 'ERROR', message: 'Erreur lors de la sauvegarde des horaires' });
    }
};

/**
 * Get holidays
 */
exports.getHolidays = async (req, res) => {
    const school_id = req.user.school_id;
    try {
        const result = await db.query(
            'SELECT id, holiday_date, description FROM school_holidays WHERE school_id = $1 ORDER BY holiday_date',
            [school_id]
        );
        res.json(result.rows);
    } catch (error) {
        console.error('Get Holidays Error:', error);
        res.status(500).json({ status: 'ERROR', message: 'Erreur lors du chargement des vacances' });
    }
};

/**
 * Add holiday
 */
exports.addHoliday = async (req, res) => {
    const school_id = req.user.school_id;
    const { holiday_date, description } = req.body;
    try {
        await db.query(
            'INSERT INTO school_holidays (school_id, holiday_date, description) VALUES ($1, $2, $3) ON CONFLICT (school_id, holiday_date) DO UPDATE SET description = EXCLUDED.description',
            [school_id, holiday_date, description]
        );
        res.json({ status: 'SUCCESS', message: 'Jour de fermeture ajouté' });
    } catch (error) {
        console.error('Add Holiday Error:', error);
        res.status(500).json({ status: 'ERROR', message: 'Erreur lors de l\'ajout du jour de fermeture' });
    }
};

/**
 * Delete holiday
 */
exports.deleteHoliday = async (req, res) => {
    const { id } = req.params;
    try {
        await db.query('DELETE FROM school_holidays WHERE id = $1', [id]);
        res.json({ status: 'SUCCESS', message: 'Jour de fermeture supprimé' });
    } catch (error) {
        console.error('Delete Holiday Error:', error);
        res.status(500).json({ status: 'ERROR', message: 'Erreur lors de la suppression' });
    }
};

/**
 * Get classes
 */
exports.getClasses = async (req, res) => {
    const school_id = req.user.school_id;
    try {
        const result = await db.query('SELECT id, name FROM school_classes WHERE school_id = $1 ORDER BY name', [school_id]);
        res.json(result.rows);
    } catch (error) {
        console.error('Get Classes Error:', error);
        res.status(500).json({ status: 'ERROR', message: 'Erreur lors du chargement des classes' });
    }
};
