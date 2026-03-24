const { Pool } = require('pg');
require('dotenv').config();

// Pool for the local School Module Database (Read/Write)
const schoolPool = new Pool({
    connectionString: process.env.SCHOOL_DATABASE_URL,
});

// Pool for the Core KidySafe Database (Read-Only)
// In a real scenario, this user would have limited permissions
const corePool = new Pool({
    connectionString: process.env.CORE_DATABASE_URL,
});

module.exports = {
    query: (text, params) => schoolPool.query(text, params),
    coreQuery: (text, params) => corePool.query(text, params),
    schoolPool,
    corePool,
};
