const express = require('express');
const router = express.Router();
const scanController = require('../controllers/scanController');
// const { authenticate } = require('../middleware/auth'); 

// For demo purposes, we skip auth for now, or use a dummy user
const dummyUser = (req, res, next) => {
    req.user = { id: 'd0e1f2a3-b4c5-6d7e-8f90-1a2b3c4d5e6f', role: 'CHAUFFEUR', bus_route_id: 'a1b2c3d4-e5f6-7g8h-9i0j-k1l2m3n4o5p6' };
    next();
};

router.post('/event', dummyUser, scanController.processScan);

module.exports = router;
