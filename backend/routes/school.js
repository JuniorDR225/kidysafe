const express = require('express');
const router = express.Router();
const schoolController = require('../controllers/schoolController');

// For demo purposes, we skip auth for now
const dummyUser = (req, res, next) => {
    req.user = { id: 'admin-uuid', school_id: 'b1c2d3e4-f5a6-7b8c-9d0e-1f2a3b4c5d6e', role: 'ADMIN' };
    next();
};

router.get('/daily-report', dummyUser, schoolController.getDailyReport);
router.get('/child/:qr_token', dummyUser, schoolController.resolveChildByToken);
router.get('/bus-routes', dummyUser, schoolController.getBusRoutes);
router.get('/settings', dummyUser, schoolController.getSettings);
router.put('/settings', dummyUser, schoolController.updateSettings);
router.post('/link-child', dummyUser, schoolController.linkChild);

// New Advanced Schedule Routes
router.get('/schedules', dummyUser, schoolController.getSchedules);
router.post('/schedules', dummyUser, schoolController.updateSchedules);
router.get('/holidays', dummyUser, schoolController.getHolidays);
router.post('/holidays', dummyUser, schoolController.addHoliday);
router.delete('/holidays/:id', dummyUser, schoolController.deleteHoliday);
router.get('/classes', dummyUser, schoolController.getClasses);

module.exports = router;
