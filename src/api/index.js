import axios from 'axios';

const BASE = 'https://api.kidysafe.com';

const http = axios.create({ baseURL: BASE });

http.interceptors.request.use((config) => {
    const token = localStorage.getItem('sc_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

http.interceptors.response.use(
    (res) => res,
    (err) => {
        if (err.response?.status === 401) {
            localStorage.removeItem('sc_token');
            localStorage.removeItem('sc_user');
            window.location.href = '/login';
        }
        return Promise.reject(err);
    }
);

export const authApi = {
    schoolLogin:      (data) => http.post('/school/login', data),
    superAdminLogin:  (data) => http.post('/superadmin/login', data),
};

export const scanApi = {
    postEvent: (data) => http.post('/scan/event', data),
};

export const schoolApi = {
    // Dashboard
    getDailyReport:       ()      => http.get('/school/daily-report'),
    getAttendanceByClass: ()      => http.get('/school/attendance-by-class'),
    // Enrollment
    getChildByToken:      (token) => http.get(`/school/child/${token}`),
    linkChild:            (data)  => http.post('/school/link-child', data),
    // Students
    getStudents:          ()      => http.get('/school/students'),
    // Classes
    getClasses:           ()      => http.get('/school/classes'),
    createClass:          (data)  => http.post('/school/classes', data),
    updateClass:          (id, d) => http.put(`/school/classes/${id}`, d),
    deleteClass:          (id)    => http.delete(`/school/classes/${id}`),
    // Agents
    getAgents:            ()      => http.get('/school/agents'),
    createAgent:          (data)  => http.post('/school/agents', data),
    updateAgent:          (id, d) => http.put(`/school/agents/${id}`, d),
    deleteAgent:          (id)    => http.delete(`/school/agents/${id}`),
    // Alerts
    getAlerts:            ()      => http.get('/school/alerts'),
    resolveAlert:         (id)    => http.put(`/school/alerts/${id}/resolve`),
    checkLateArrivals:    ()      => http.post('/school/check-late-arrivals'),
    // Settings
    getSettings:          ()      => http.get('/school/settings'),
    updateSettings:       (data)  => http.put('/school/settings', data),
    // Schedules (legacy per-class)
    getSchedules:         ()      => http.get('/school/schedules'),
    updateSchedules:      (s)     => http.post('/school/schedules', { schedules: s }),
    // NEW: schedules per class per day
    getDaySchedules:      ()      => http.get('/school/class-day-schedules'),
    updateDaySchedules:   (s)     => http.put('/school/class-day-schedules', { schedules: s }),
    // Holidays
    getHolidays:          ()      => http.get('/school/holidays'),
    addHoliday:           (data)  => http.post('/school/holidays', data),
    deleteHoliday:        (id)    => http.delete(`/school/holidays/${id}`),
};

export const superAdminApi = {
    getEtablissements:   ()      => http.get('/superadmin/etablissements'),
    deleteEtablissement: (id)    => http.delete(`/superadmin/etablissements/${id}`),
    createEtablissement: (data)  => http.post('/school/register', data),
};

export default http;