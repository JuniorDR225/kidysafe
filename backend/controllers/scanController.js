const db = require('../db');
const notificationService = require('../services/notificationService');

/**
 * Handle a QR scan event (C1-C6)
 */
exports.processScan = async (req, res) => {
    const { qr_token, event_type, gps_lat, gps_lon } = req.body;
    const staff_id = req.user.id; // From auth middleware

    try {
        // 1. Resolve Child from Core DB
        const coreResult = await db.coreQuery(
            'SELECT id, name, photo_url FROM children WHERE qr_token = $1',
            [qr_token]
        );

        if (coreResult.rows.length === 0) {
            return res.status(404).json({ status: 'ERROR', message: 'Enfant non reconnu' });
        }

        const child = coreResult.rows[0];

        // 2. Find Enrollment and School/Schedule Config
        const enrollmentResult = await db.query(
            `SELECT e.id, e.school_id, e.class_id, e.transport_mode, e.bus_route_id, 
                    s.opening_days, sch.morning_start, sch.morning_end, sch.afternoon_start, sch.afternoon_end,
                    c.name as class_name
             FROM school_enrollments e 
             JOIN schools s ON e.school_id = s.id
             LEFT JOIN school_classes c ON e.class_id = c.id
             LEFT JOIN school_schedules sch ON e.class_id = sch.class_id
             WHERE e.child_uuid = $1 AND e.is_active = true`,
            [child.id]
        );

        if (enrollmentResult.rows.length === 0) {
            return res.status(403).json({ status: 'ALERT', message: 'Élève non enrôlé dans cette école', child });
        }

        const enrollment = enrollmentResult.rows[0];
        const globalSchedule = enrollment.config?.schedule || {};

        // 3. Check for School Closure (Weekends & Holidays)
        const now = new Date();
        const dayOfWeek = now.getDay(); // 0 (Sun) to 6 (Sat)
        const openingDays = enrollment.opening_days || [1, 2, 3, 4, 5];

        const holidayCheck = await db.query(
            'SELECT id FROM school_holidays WHERE school_id = $1 AND holiday_date = CURRENT_DATE',
            [enrollment.school_id]
        );

        if (!openingDays.includes(dayOfWeek) || holidayCheck.rows.length > 0) {
            return res.status(400).json({
                status: 'WARNING',
                code: 'SCHOOL_CLOSED',
                message: 'École fermée aujourd\'hui',
                child: { name: child.name, photo: child.photo_url }
            });
        }

        // 4. Business Logic Rules
        let status = 'OK';
        let message = 'Scan validé';
        let notes = '';
        let time_status = 'ON_TIME';

        // --- RULE: Advanced Schedule & Session Management ---
        const currentTimeStr = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', hour12: false });

        let session = 'Matin';
        // Fallback: Class Schedule -> Global School Defaults
        let targetStart = enrollment.morning_start || globalSchedule.morning_start;
        let targetEnd = enrollment.morning_end || globalSchedule.morning_end;

        // Determine session: if it's after 13:00, we consider it afternoon session
        if (currentTimeStr >= "13:00") {
            session = 'Après-midi';
            targetStart = enrollment.afternoon_start || globalSchedule.afternoon_start;
            targetEnd = enrollment.afternoon_end || globalSchedule.afternoon_end;
        }

        if (event_type === 'C3' && targetStart) {
            if (currentTimeStr > targetStart) {
                time_status = 'LATE';
                message = `Entrée Validée (En Retard - ${session})`;
            } else {
                message = `Entrée Validée (À l'heure - ${session})`;
            }
        } else if (event_type === 'C4' && targetEnd) {
            if (currentTimeStr < targetEnd) {
                time_status = 'EARLY_LEAVE';
                message = `Sortie Validée (Départ Anticipé - ${session})`;
            } else {
                message = `Sortie Validée (Session ${session} terminée)`;
            }
        }

        // --- RULE: Dépose Parent (C3 Entry without C1/C2 Bus) ---
        if (event_type === 'C3' && enrollment.transport_mode === 'BUS') {
            const todayLogs = await db.query(
                "SELECT scan_type FROM daily_logs WHERE enrollment_id = $1 AND timestamp::date = CURRENT_DATE AND scan_type IN ('C1', 'C2')",
                [enrollment.id]
            );

            if (todayLogs.rows.length === 0) {
                notes = 'DEPOSE_PARENT';
                if (!message.includes('Retard')) message = 'Arrivée École (Déposé par parent)';
            }
        }

        // --- RULE: Sécurité Sortie (No C4/C6 without C3/C5) ---
        if (['C4', 'C6'].includes(event_type)) {
            const requiredEntry = event_type === 'C4' ? 'C3' : 'C5';
            const entryCheck = await db.query(
                "SELECT id FROM daily_logs WHERE enrollment_id = $1 AND timestamp::date = CURRENT_DATE AND scan_type = $2",
                [enrollment.id, requiredEntry]
            );

            if (entryCheck.rows.length === 0) {
                return res.status(400).json({
                    status: 'BLOCKED',
                    message: 'Entrée manquante - Sortie impossible',
                    child
                });
            }
        }

        // --- RULE: Route Check for Bus ---
        if (['C1', 'C2', 'C5', 'C6'].includes(event_type)) {
            const driverRouteId = req.user.bus_route_id;
            if (enrollment.bus_route_id !== driverRouteId) {
                status = 'ALERT';
                message = '⚠️ Élève non inscrit sur cette ligne de bus';
            }
        }

        // 4. Save Log
        const logResult = await db.query(
            `INSERT INTO daily_logs (enrollment_id, scan_type, scanned_by, gps_lat, gps_lon, notes, time_status)
        VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, timestamp`,
            [enrollment.id, event_type, staff_id, gps_lat, gps_lon, notes, time_status]
        );

        // 5. Trigger Notification
        const parentResult = await db.coreQuery(
            `SELECT p.push_token 
        FROM parents p 
        JOIN children_parents cp ON p.id = cp.parent_id 
        WHERE cp.child_id = $1 LIMIT 1`,
            [child.id]
        );

        if (parentResult.rows.length > 0 && parentResult.rows[0].push_token) {
            await notificationService.sendPushNotification(
                child.name,
                event_type,
                notes,
                parentResult.rows[0].push_token,
                time_status // Pass time_status to service
            );
        }

        return res.json({
            status: time_status === 'LATE' ? 'WARNING' : status, // Use WARNING for late scans
            message,
            time_status,
            child: {
                name: child.name,
                photo: child.photo_url,
                class: enrollment.class_name
            },
            event_id: logResult.rows[0].id,
            timestamp: logResult.rows[0].timestamp
        });

    } catch (error) {
        console.error('Scan Error:', error);
        res.status(500).json({ status: 'ERROR', message: 'Erreur interne du serveur' });
    }
};
