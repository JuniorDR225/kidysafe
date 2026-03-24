const express = require('express');
const router = express.Router();

router.post('/login', (req, res) => {
    res.json({ token: 'dummy-jwt-token', user: { name: 'Admin', role: 'ADMIN' } });
});

module.exports = router;
