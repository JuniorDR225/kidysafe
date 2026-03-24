import { useState, useEffect, useCallback } from 'react';
import { Scanner } from '@yudiel/react-qr-scanner';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
    LayoutDashboard, Users, Bus, FileText, Settings,
    LogOut, Bell, Search, Filter, Clock, Shield,
    Loader2, AlertCircle, User, Navigation, Activity,
    Plus, Download, Edit2, Trash2, Calendar, CheckCircle2,
    FilterX, Save, X, Home, QrCode, Eye, MapPin, Smartphone, RefreshCcw
} from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import { useNavigate } from 'react-router-dom';
import { schoolApi } from '../../api';

L.Marker.prototype.options.icon = L.icon({ iconUrl: icon, shadowUrl: iconShadow, iconSize: [25, 41], iconAnchor: [12, 41] });
function cn(...inputs) { return twMerge(clsx(inputs)); }
const API_BASE = 'https://api.kidysafe.com';

const busIcon = new L.DivIcon({
    html: `<div class="bg-blue-600 p-2 rounded-full border-2 border-white shadow-lg text-white"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg></div>`,
    className: '', iconSize: [32, 32], iconAnchor: [16, 16],
});

// ─── Role labels ──────────────────────────────────────────────────────────────
const ROLE_LABELS = {
    admin_ecole:  'Admin',
    surveillant:  'Agent de Sécurité',
    chauffeur:    'Agent de Bus',
    super_admin:  'Super Admin',
};
const ROLE_COLORS = {
    admin_ecole:  'bg-primary/10 text-primary',
    surveillant:  'bg-amber-50 text-amber-700',
    chauffeur:    'bg-blue-50 text-blue-700',
};
function roleLabel(role) { return ROLE_LABELS[role] || role; }
function roleColor(role) { return ROLE_COLORS[role] || 'bg-slate-100 text-slate-500'; }

// ─── UUID extractor ───────────────────────────────────────────────────────────
function extractUUID(raw) {
    if (!raw) return null;
    try {
        const p = JSON.parse(raw);
        if (p.uuid) return p.uuid;
        const src = p.link || p.url || '';
        const m = src.match(/\/child\/([0-9a-f-]{20,})/i);
        if (m) return m[1];
    } catch { /* not JSON */ }
    const urlM = raw.match(/\/child\/([0-9a-f-]{20,})/i);
    if (urlM) return urlM[1];
    const uuidM = raw.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    if (uuidM) return uuidM[0];
    return raw;
}

// ─── Day labels ───────────────────────────────────────────────────────────────
const DAY_LABELS = { 1: 'Lun', 2: 'Mar', 3: 'Mer', 4: 'Jeu', 5: 'Ven', 6: 'Sam', 7: 'Dim' };
const DAYS = [1, 2, 3, 4, 5];

export default function AdminDashboard() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('Dashboard');
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const [report, setReport] = useState(null);
    const [attendance, setAttendance] = useState([]); // per-class chart data
    const [students, setStudents] = useState([]);
    const [classes, setClasses] = useState([]);
    const [agents, setAgents] = useState([]);
    const [alerts, setAlerts] = useState([]);
    const [settings, setSettings] = useState(null);
    const [daySchedules, setDaySchedules] = useState([]); // NEW
    const [holidays, setHolidays] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [toast, setToast] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [classFilter, setClassFilter] = useState('');
    const [alertFilter, setAlertFilter] = useState('Tous');
    const [saveSuccess, setSaveSuccess] = useState(false);
    const [selectedDayClass, setSelectedDayClass] = useState(null); // for day schedule edit

    const [showEnrollModal, setShowEnrollModal] = useState(false);
    const [showAgentModal, setShowAgentModal] = useState(false);
    const [editAgent, setEditAgent] = useState(null);
    const [reportStudent, setReportStudent] = useState(null);
    const [newHoliday, setNewHoliday] = useState({ date: '', desc: '' });

    const user = (() => { try { return JSON.parse(localStorage.getItem('sc_user')); } catch { return null; } })();

    // ── Fetchers ───────────────────────────────────────────────────────────────
    const fetchDashboard = useCallback(async () => {
        try {
            const [repRes, attRes] = await Promise.all([
                schoolApi.getDailyReport(),
                schoolApi.getAttendanceByClass().catch(() => ({ data: [] })),
            ]);
            setReport(repRes.data);
            setAttendance(attRes.data || []);
            setError(null);
        } catch {
            setReport({ summary: { total: 0, present: 0, absent: 0, in_transit: 0, alerts: 0 }, activities: [] });
            setError('Mode démo – backend non atteignable');
        } finally { setLoading(false); }
    }, []);

    const fetchStudents = useCallback(async () => {
        try { setStudents((await schoolApi.getStudents()).data || []); } catch { setStudents([]); }
    }, []);
    const fetchClasses = useCallback(async () => {
        try { setClasses((await schoolApi.getClasses()).data || []); } catch { setClasses([]); }
    }, []);
    const fetchAgents = useCallback(async () => {
        try { setAgents(((await schoolApi.getAgents()).data || []).filter(a => a.role !== 'super_admin')); } catch { setAgents([]); }
    }, []);
    const fetchAlerts = useCallback(async () => {
        try { setAlerts((await schoolApi.getAlerts()).data || []); } catch { setAlerts([]); }
    }, []);
    const fetchSettings = useCallback(async () => {
        try {
            const [sRes, dsRes, hRes] = await Promise.all([
                schoolApi.getSettings(),
                schoolApi.getDaySchedules().catch(() => ({ data: [] })),
                schoolApi.getHolidays(),
            ]);
            setSettings(sRes.data);
            setDaySchedules(dsRes.data || []);
            setHolidays(hRes.data || []);
        } catch (err) { console.error('fetchSettings', err); }
    }, []);

    useEffect(() => {
        fetchDashboard(); fetchClasses();
        const iv = setInterval(fetchDashboard, 30000);
        return () => clearInterval(iv);
    }, []);
    useEffect(() => {
        if (activeTab === 'Eleves')  { fetchStudents(); }
        if (activeTab === 'Agents')  { fetchAgents(); }
        if (activeTab === 'Alertes') { fetchAlerts(); }
        if (activeTab === 'Settings'){ fetchSettings(); }
    }, [activeTab]);

    // ── Handlers ───────────────────────────────────────────────────────────────
    const handleLogout = () => { localStorage.clear(); navigate('/login'); };

    const handleResolveAlert = async (id) => {
        try { await schoolApi.resolveAlert(id); setAlerts(prev => prev.map(a => a.id === id ? { ...a, status: 'Résolu' } : a)); toast_('Alerte résolue.', 'success'); }
        catch { toast_('Erreur résolution.', 'error'); }
    };
    const handleDeleteAgent = async (id) => {
        try { await schoolApi.deleteAgent(id); setAgents(prev => prev.filter(a => a.id !== id)); toast_('Agent supprimé.', 'success'); }
        catch { toast_('Erreur suppression agent.', 'error'); }
    };
    const handleSaveSettings = async () => {
        setSaving(true);
        try {
            await Promise.all([
                schoolApi.updateSettings({
                    schoolName:  settings?.schoolName,
                    address:     settings?.address,
                    apiKey:      settings?.apiKey,
                    schedule:    settings?.schedule,
                    opening_days: settings?.opening_days,
                    geoRadius:   settings?.geoRadius,
                    notifDelay:  settings?.notifDelay,
                    notifBus:    settings?.notifBus,
                    notifReport: settings?.notifReport,
                }),
                daySchedules.length > 0 ? schoolApi.updateDaySchedules(daySchedules) : Promise.resolve(),
            ]);
            setSaveSuccess(true); setTimeout(() => setSaveSuccess(false), 3000);
        } catch { toast_('Erreur sauvegarde.', 'error'); }
        finally { setSaving(false); }
    };
    const handleAddHoliday = async () => {
        if (!newHoliday.date) return;
        try { await schoolApi.addHoliday({ holiday_date: newHoliday.date, description: newHoliday.desc }); setNewHoliday({ date: '', desc: '' }); fetchSettings(); }
        catch { toast_('Erreur ajout fermeture.', 'error'); }
    };
    const handleDeleteHoliday = async (id) => {
        try { await schoolApi.deleteHoliday(id); setHolidays(prev => prev.filter(h => h.id !== id)); }
        catch { toast_('Erreur suppression fermeture.', 'error'); }
    };
    const handleCheckLate = async () => {
        try { await schoolApi.checkLateArrivals(); fetchAlerts(); toast_('Vérification retards effectuée.', 'success'); }
        catch { toast_('Erreur vérification retards.', 'error'); }
    };

    const toast_ = (message, type) => { setToast({ message, type }); setTimeout(() => setToast(null), 4000); };
    const exportToPDF = () => {
        const doc = new jsPDF();
        doc.setFontSize(20); doc.text("KIDYSAFE - Rapport d'Assiduité", 14, 22);
        doc.setFontSize(11); doc.setTextColor(100); doc.text(`Généré le: ${new Date().toLocaleString()}`, 14, 30);
        autoTable(doc, { startY: 40, head: [['Élève', 'Classe', 'Transport', 'Statut']], body: students.map(s => [`${s.first_name} ${s.last_name}`, s.class_name || '—', s.transport_mode || '—', s.status || '—']) });
        doc.save(`Rapport_KidySafe_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    const stats = report ? [
        { label: 'Présents',   value: report.summary.present,    sub: "À l'école",    icon: <Users />,  color: 'bg-emerald-500', trend: 'Live' },
        { label: 'Absents',    value: report.summary.absent,     sub: 'Non détectés', icon: <Clock />,  color: 'bg-rose-500',    trend: 'Auto' },
        { label: 'En Transit', value: report.summary.in_transit, sub: 'Bus en route', icon: <Bus />,    color: 'bg-blue-500',    trend: 'GPS' },
        { label: 'Alertes',    value: report.summary.alerts,     sub: 'Action requise',icon: <Shield />, color: 'bg-amber-500',  trend: 'Critical' },
    ] : [];

    const filteredStudents = students.filter(s => {
        const name = `${s.first_name} ${s.last_name}`.toLowerCase();
        return name.includes(searchQuery.toLowerCase()) && (!classFilter || s.class_name === classFilter);
    });
    const filteredAlerts = alerts.filter(a => {
        if (alertFilter === 'Actives') return a.status === 'En cours';
        if (alertFilter === 'Résolues') return a.status === 'Résolu';
        return true;
    });

    // Day schedules for a given class
    const getDaySchedulesForClass = (classId) =>
        DAYS.map(day => {
            const existing = daySchedules.find(d => d.class_id === classId && d.day_of_week === day);
            return existing || { class_id: classId, day_of_week: day, morning_start: '', morning_end: '', afternoon_start: '', afternoon_end: '', is_open: true };
        });

    const updateDayScheduleField = (classId, day, field, value) => {
        setDaySchedules(prev => {
            const idx = prev.findIndex(d => d.class_id === classId && d.day_of_week === day);
            if (idx >= 0) {
                const next = [...prev]; next[idx] = { ...next[idx], [field]: value }; return next;
            }
            return [...prev, { class_id: classId, day_of_week: day, morning_start: '', morning_end: '', afternoon_start: '', afternoon_end: '', is_open: true, [field]: value }];
        });
    };

    // Sidebar items
    const navItems = [
        { icon: <LayoutDashboard size={20} />, label: 'Dashboard', id: 'Dashboard' },
        { icon: <Users size={20} />, label: 'Élèves', id: 'Eleves' },
        { icon: <Users size={20} />, label: 'Agents', id: 'Agents' },
        { icon: <Shield size={20} className="text-amber-500" />, label: 'Alertes', id: 'Alertes' },
        { icon: <FileText size={20} />, label: 'Rapports', id: 'Rapports' },
        { icon: <Settings size={20} />, label: 'Paramètres', id: 'Settings' },
    ];

    return (
        <div className="min-h-screen bg-slate-50 flex font-sans text-slate-900 overflow-hidden relative">
            {/* Mobile overlay */}
            <div className={cn("fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] xl:hidden transition-opacity duration-300", sidebarOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none")} onClick={() => setSidebarOpen(false)} />

            {/* Sidebar */}
            <aside className={cn("w-72 bg-slate-900 text-white flex flex-col fixed xl:sticky top-0 h-screen shadow-2xl z-[70] transition-transform duration-300 ease-in-out xl:translate-x-0", sidebarOpen ? "translate-x-0" : "-translate-x-full")}>
                <div className="p-8 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="bg-primary p-2 rounded-xl shadow-lg shadow-primary/20"><Shield className="text-white size-6" /></div>
                        <div>
                            <h1 className="text-xl font-black tracking-tighter italic uppercase">KIDYSAFE</h1>
                            {user && <p className="text-[9px] text-white/30 font-black uppercase tracking-widest">{user.nom}</p>}
                        </div>
                    </div>
                    <button onClick={() => setSidebarOpen(false)} className="xl:hidden text-slate-400 hover:text-white"><X size={24} /></button>
                </div>
                <nav className="flex-1 px-4 space-y-1.5 mt-4">
                    {navItems.map(item => (
                        <SidebarItem key={item.id} icon={item.icon} label={item.label} active={activeTab === item.id} onClick={() => { setActiveTab(item.id); setSidebarOpen(false); }} />
                    ))}
                </nav>
                <div className="p-6">
                    <button onClick={handleLogout} className="flex items-center gap-3 text-slate-400 hover:text-rose-400 transition-all px-4 py-3 w-full hover:bg-rose-500/10 rounded-2xl">
                        <LogOut size={20} /><span className="font-bold text-sm">Déconnexion</span>
                    </button>
                </div>
            </aside>

            {/* Main */}
            <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
                <header className="h-20 lg:h-24 bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-40 px-4 lg:px-8 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-4">
                        <button onClick={() => setSidebarOpen(true)} className="xl:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-xl"><Activity size={24} /></button>
                        <h2 className="text-xl lg:text-2xl font-black tracking-tight text-slate-800">Supervision <span className="text-primary font-light">Campus</span></h2>
                    </div>
                    {error && (
                        <div className="hidden md:flex items-center gap-2 bg-amber-50 border border-amber-200 px-4 py-2 rounded-xl">
                            <AlertCircle size={14} className="text-amber-500" />
                            <span className="text-[10px] font-black text-amber-600 uppercase">{error}</span>
                        </div>
                    )}
                    <div className="size-10 lg:size-12 rounded-xl bg-primary flex items-center justify-center text-white font-black italic">{user?.nom?.[0] || 'A'}</div>
                </header>

                <div className="flex-1 p-4 lg:p-8 space-y-6 lg:space-y-8 overflow-y-auto">

                    {/* ── DASHBOARD ── */}
                    {activeTab === 'Dashboard' && (
                        <div className="space-y-8 animate-in fade-in duration-500">
                            {loading ? (
                                <div className="flex items-center justify-center py-32"><Loader2 className="animate-spin size-12 text-primary" /></div>
                            ) : (
                                <>
                                    {/* Stats cards */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                        {stats.map((s, i) => <StatCard key={i} {...s} />)}
                                    </div>

                                    {/* Attendance chart + map */}
                                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                                        <div className="lg:col-span-2 space-y-6">
                                            {/* Attendance by class chart */}
                                            <h3 className="text-xl font-black uppercase italic flex items-center gap-2"><Users className="text-primary size-5" /> Présence par Classe</h3>
                                            <div className="bg-white rounded-[3rem] p-8 shadow-xl border border-white">
                                                {attendance.length > 0 ? (
                                                    <ResponsiveContainer width="100%" height={280}>
                                                        <BarChart data={attendance} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                                                            <XAxis dataKey="class_name" tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }} tickLine={false} axisLine={false} />
                                                            <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                                                            <Tooltip contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 10px 40px rgba(0,0,0,0.1)', fontSize: 12 }} />
                                                            <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
                                                            <Bar dataKey="present" name="Présents" fill="#10b981" radius={[6, 6, 0, 0]} />
                                                            <Bar dataKey="absent" name="Absents" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                                                            <Bar dataKey="in_transit" name="En Transit" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                                                        </BarChart>
                                                    </ResponsiveContainer>
                                                ) : (
                                                    <div className="flex flex-col items-center justify-center h-[280px] text-slate-300 gap-3">
                                                        <Users size={48} />
                                                        <p className="text-xs font-black uppercase">Aucune donnée de présence</p>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Mini map */}
                                            <h3 className="text-xl font-black uppercase italic flex items-center gap-2"><Navigation className="text-primary size-5" /> Géo-suivi</h3>
                                            <div className="bg-white rounded-[3rem] p-3 shadow-xl border border-white" style={{ height: 300 }}>
                                                <MapContainer center={[5.3481, -4.0197]} zoom={13} style={{ height: '100%', width: '100%', borderRadius: '2.5rem' }}>
                                                    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                                                    <Marker position={[5.3481, -4.0197]} icon={busIcon}><Popup>Bus en route</Popup></Marker>
                                                </MapContainer>
                                            </div>
                                        </div>

                                        {/* Recent activities */}
                                        <div className="space-y-6">
                                            <h3 className="text-xl font-black uppercase italic flex items-center gap-2"><Bell className="text-rose-500 size-5" /> Activités Récentes</h3>
                                            <div className="bg-white rounded-[3rem] p-8 shadow-xl border border-white space-y-6 min-h-[400px]">
                                                {report?.activities?.length > 0 ? (
                                                    report.activities.map((act, i) => <ActivityItem key={i} {...act} />)
                                                ) : (
                                                    <div className="flex flex-col items-center justify-center h-full text-slate-300 gap-3 py-12">
                                                        <Activity size={40} /><p className="text-xs font-black uppercase">Aucune activité</p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    )}

                    {/* ── ÉLÈVES ── */}
                    {activeTab === 'Eleves' && (
                        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                                <div>
                                    <h3 className="text-2xl font-black uppercase italic flex items-center gap-3"><Users className="text-primary size-7" /> Gestion des Élèves</h3>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{students.length} élève(s)</p>
                                </div>
                                <button onClick={() => setShowEnrollModal(true)} className="bg-primary hover:bg-primary-dark text-white px-8 py-5 rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-primary/20 transition-all flex items-center gap-3">
                                    <Plus size={18} /> Enrôler un Élève
                                </button>
                            </div>

                            {/* FIX: selects with explicit text-slate-900 */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="md:col-span-2 relative">
                                    <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300 size-5" />
                                    <input type="text" placeholder="Rechercher un élève..." className="w-full bg-white border border-slate-100 rounded-[2rem] py-5 px-16 text-sm font-bold text-slate-900 focus:shadow-xl outline-none transition-all shadow-sm" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
                                </div>
                                <div className="relative">
                                    <Filter className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300 size-4 pointer-events-none z-10" />
                                    <select className="w-full bg-white border border-slate-100 rounded-[2rem] py-5 px-14 text-sm font-bold text-slate-900 outline-none transition-all appearance-none shadow-sm cursor-pointer" value={classFilter} onChange={e => setClassFilter(e.target.value)}>
                                        <option value="">Toutes les Classes</option>
                                        {classes.map(c => <option key={c.id} value={c.nom}>{c.nom}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="bg-white rounded-[3rem] shadow-xl border border-white overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full">
                                        <thead>
                                            <tr className="bg-slate-50/50">
                                                {['Élève', 'Classe', 'Transport', 'Statut', 'Actions'].map(h => (
                                                    <th key={h} className="px-8 py-6 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">{h}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-50">
                                            {filteredStudents.map(s => (
                                                <tr key={s.id} className="hover:bg-slate-50/50 transition-colors group">
                                                    <td className="px-8 py-5">
                                                        <div className="flex items-center gap-4">
                                                            <div className="size-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-black text-xs">{s.first_name?.[0] || '?'}</div>
                                                            <span className="text-sm font-black uppercase tracking-tighter text-slate-700">{s.first_name} {s.last_name}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-8 py-5 text-xs font-bold text-slate-500 uppercase">{s.class_name || '—'}</td>
                                                    <td className="px-8 py-5 text-xs font-bold text-primary italic uppercase">{s.transport_mode || '—'}</td>
                                                    <td className="px-8 py-5">
                                                        <span className={cn("px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 w-fit",
                                                            s.status === 'present' ? 'bg-emerald-50 text-emerald-600' : s.status === 'en_transit' ? 'bg-blue-50 text-blue-600' : 'bg-rose-50 text-rose-600'
                                                        )}>
                                                            <span className={cn("size-1.5 rounded-full", s.status === 'present' ? 'bg-emerald-500' : s.status === 'en_transit' ? 'bg-blue-500' : 'bg-rose-500')}></span>
                                                            {s.status === 'present' ? 'Présent' : s.status === 'en_transit' ? 'En transit' : 'Absent'}
                                                        </span>
                                                    </td>
                                                    <td className="px-8 py-5">
                                                        <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                            <button onClick={() => setReportStudent(s)} className="p-2.5 bg-slate-50 rounded-xl text-slate-400 hover:text-indigo-500 transition-all"><Eye size={12} /></button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                            {filteredStudents.length === 0 && (
                                                <tr><td colSpan="5" className="px-8 py-20 text-center"><div className="flex flex-col items-center gap-3 text-slate-300"><FilterX size={40} /><p className="text-sm font-black uppercase">Aucun élève trouvé</p></div></td></tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── AGENTS ── */}
                    {activeTab === 'Agents' && (
                        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                                <div>
                                    <h3 className="text-2xl font-black uppercase italic flex items-center gap-3"><Users className="text-primary size-7" /> Gestion des Agents</h3>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{agents.length} agent(s)</p>
                                </div>
                                <button onClick={() => { setEditAgent(null); setShowAgentModal(true); }} className="bg-primary hover:bg-primary-dark text-white px-8 py-5 rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-primary/20 transition-all flex items-center gap-3">
                                    <Plus size={18} /> Nouvel Agent
                                </button>
                            </div>
                            <div className="bg-white rounded-[3rem] shadow-xl border border-white overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full">
                                        <thead>
                                            <tr className="bg-slate-50/50">
                                                {['Agent', 'Email', 'Téléphone', 'Rôle', 'Actions'].map(h => (
                                                    <th key={h} className="px-8 py-6 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">{h}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-50">
                                            {agents.map(a => (
                                                <tr key={a.id} className="hover:bg-slate-50/50 transition-colors group">
                                                    <td className="px-8 py-5">
                                                        <div className="flex items-center gap-4">
                                                            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black text-xs">{a.nom?.[0]}</div>
                                                            <span className="text-sm font-black uppercase tracking-tighter text-slate-700">{a.nom} {a.prenom}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-8 py-5 text-xs font-bold text-slate-400">{a.email}</td>
                                                    <td className="px-8 py-5 text-xs font-bold text-slate-400">{a.telephone || '—'}</td>
                                                    <td className="px-8 py-5">
                                                        <span className={cn("px-3 py-1.5 rounded-lg text-[9px] font-black uppercase", roleColor(a.role))}>{roleLabel(a.role)}</span>
                                                    </td>
                                                    <td className="px-8 py-5">
                                                        <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                            <button onClick={() => { setEditAgent(a); setShowAgentModal(true); }} className="p-2.5 bg-slate-50 rounded-xl text-slate-400 hover:text-primary transition-all"><Edit2 size={12} /></button>
                                                            <button onClick={() => handleDeleteAgent(a.id)} className="p-2.5 bg-slate-50 rounded-xl text-slate-400 hover:text-rose-500 transition-all"><Trash2 size={12} /></button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                            {agents.length === 0 && <tr><td colSpan="5" className="px-8 py-20 text-center text-slate-300 text-sm font-black uppercase">Aucun agent</td></tr>}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── ALERTES ── */}
                    {activeTab === 'Alertes' && (
                        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-rose-500 p-8 rounded-[3rem] text-white shadow-xl shadow-rose-500/20">
                                <div>
                                    <h3 className="text-2xl font-black uppercase italic flex items-center gap-3"><Shield className="size-8" /> Centre de Sécurité</h3>
                                    <p className="text-[10px] font-bold opacity-80 uppercase tracking-widest mt-1">{filteredAlerts.filter(a => a.status !== 'Résolu').length} alerte(s) active(s)</p>
                                </div>
                                <button onClick={handleCheckLate} className="flex items-center gap-2 bg-white/20 hover:bg-white/30 text-white px-6 py-3 rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all">
                                    <RefreshCcw size={14} /> Vérifier retards maintenant
                                </button>
                            </div>

                            <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
                                <div className="xl:col-span-3 space-y-4">
                                    {filteredAlerts.map(alert => (
                                        <AlertRow key={alert.id} alert={alert} onResolve={() => handleResolveAlert(alert.id)} />
                                    ))}
                                    {filteredAlerts.length === 0 && (
                                        <div className="bg-white rounded-[2.5rem] p-20 text-center border-2 border-dashed border-slate-100 flex flex-col items-center gap-4">
                                            <div className="size-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center"><CheckCircle2 size={40} /></div>
                                            <p className="text-sm font-black uppercase tracking-widest text-slate-400">Aucune alerte</p>
                                        </div>
                                    )}
                                </div>
                                <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100 space-y-2 h-fit">
                                    <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4">Filtres</h4>
                                    {['Tous', 'Actives', 'Résolues'].map(f => (
                                        <FilterBtn key={f} label={f} active={alertFilter === f} onClick={() => setAlertFilter(f)} />
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── RAPPORTS ── */}
                    {activeTab === 'Rapports' && (
                        <div className="space-y-8 animate-in fade-in duration-500">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-8 rounded-[3rem] shadow-sm border border-slate-100">
                                <div><h3 className="text-2xl font-black uppercase italic flex items-center gap-3"><FileText className="text-primary size-7" /> Rapports</h3></div>
                                <button onClick={exportToPDF} className="bg-primary hover:bg-primary-dark text-white px-6 py-4 rounded-2xl font-black uppercase text-[10px] transition-all flex items-center gap-2 shadow-xl shadow-primary/20">
                                    <Download size={16} /> Exporter PDF
                                </button>
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                                {[
                                    { label: 'Total Élèves', value: students.length },
                                    { label: 'Présents Auj.', value: report?.summary?.present || 0 },
                                    { label: 'Absents Auj.', value: report?.summary?.absent || 0 },
                                    { label: 'Alertes Actives', value: alerts.filter(a => a.status !== 'Résolu').length },
                                ].map((s, i) => (
                                    <div key={i} className="bg-white rounded-[2.5rem] p-6 shadow-sm border border-slate-100">
                                        <p className="text-4xl font-black text-slate-900">{s.value}</p>
                                        <p className="text-[10px] font-black uppercase text-slate-400 mt-2 tracking-widest">{s.label}</p>
                                    </div>
                                ))}
                            </div>
                            {/* Attendance chart in reports too */}
                            {attendance.length > 0 && (
                                <div className="bg-white rounded-[3rem] p-8 shadow-xl border border-white">
                                    <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-6">Présence par classe aujourd'hui</h4>
                                    <ResponsiveContainer width="100%" height={260}>
                                        <BarChart data={attendance}>
                                            <XAxis dataKey="class_name" tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }} tickLine={false} axisLine={false} />
                                            <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                                            <Tooltip contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 10px 40px rgba(0,0,0,0.1)', fontSize: 12 }} />
                                            <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
                                            <Bar dataKey="present" name="Présents" fill="#10b981" radius={[6, 6, 0, 0]} />
                                            <Bar dataKey="absent" name="Absents" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                                            <Bar dataKey="in_transit" name="En Transit" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── SETTINGS ── */}
                    {activeTab === 'Settings' && (
                        <div className="space-y-8 animate-in fade-in duration-500 max-w-5xl">
                            <h3 className="text-2xl font-black uppercase italic flex items-center gap-3"><Settings className="text-slate-400 size-7" /> Configuration</h3>

                            {settings ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    <SettingsSection title="Établissement" icon={<Home size={18} />}>
                                        <SettingField label="Nom de l'école" value={settings.schoolName || ''} onChange={v => setSettings({ ...settings, schoolName: v })} />
                                        <SettingField label="Adresse" value={settings.address || ''} onChange={v => setSettings({ ...settings, address: v })} />
                                    </SettingsSection>

                                    <SettingsSection title="Périmètre GPS" icon={<MapPin size={18} />}>
                                        <p className="text-[10px] text-slate-400 mb-4">Rayon de détection pour C3/C4 (tolérance : 10 min)</p>
                                        <div className="flex items-center gap-4">
                                            <input type="range" min="50" max="1000" step="50" className="flex-1 accent-primary" value={settings.geoRadius || 200} onChange={e => setSettings({ ...settings, geoRadius: parseInt(e.target.value) })} />
                                            <span className="text-sm font-black text-primary w-16 text-right">{settings.geoRadius || 200}m</span>
                                        </div>
                                    </SettingsSection>

                                    <SettingsSection title="Notifications" icon={<Smartphone size={18} />}>
                                        <ToggleSetting label="Alerte Retard automatique (10 min)" isOn={!!settings.notifDelay} onClick={() => setSettings({ ...settings, notifDelay: !settings.notifDelay })} />
                                        <ToggleSetting label="Confirmation Bus" isOn={!!settings.notifBus} onClick={() => setSettings({ ...settings, notifBus: !settings.notifBus })} />
                                        <ToggleSetting label="Rapport Hebdomadaire" isOn={!!settings.notifReport} onClick={() => setSettings({ ...settings, notifReport: !settings.notifReport })} />
                                    </SettingsSection>

                                    <SettingsSection title="Fermetures Exceptionnelles" icon={<Calendar size={18} />}>
                                        <div className="space-y-3 mb-4 max-h-40 overflow-y-auto pr-2">
                                            {holidays.map(h => (
                                                <div key={h.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl">
                                                    <div>
                                                        <p className="text-xs font-black text-slate-800">{new Date(h.holiday_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</p>
                                                        <p className="text-[10px] text-slate-400">{h.description}</p>
                                                    </div>
                                                    <button onClick={() => handleDeleteHoliday(h.id)} className="text-slate-300 hover:text-rose-500 transition-colors"><Trash2 size={14} /></button>
                                                </div>
                                            ))}
                                            {holidays.length === 0 && <p className="text-[10px] text-slate-400 italic text-center py-4">Aucune fermeture</p>}
                                        </div>
                                        <div className="bg-slate-50 p-4 rounded-2xl space-y-3">
                                            <div className="grid grid-cols-2 gap-3">
                                                <input type="date" value={newHoliday.date} onChange={e => setNewHoliday({ ...newHoliday, date: e.target.value })} className="w-full bg-white p-3 rounded-xl border border-slate-100 text-[11px] font-bold text-slate-900 outline-none" />
                                                <input type="text" placeholder="Description" value={newHoliday.desc} onChange={e => setNewHoliday({ ...newHoliday, desc: e.target.value })} className="w-full bg-white p-3 rounded-xl border border-slate-100 text-[11px] font-bold text-slate-900 outline-none" />
                                            </div>
                                            <button onClick={handleAddHoliday} disabled={!newHoliday.date} className="w-full py-3 bg-slate-900 text-white rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-black transition-all disabled:opacity-50">Ajouter</button>
                                        </div>
                                    </SettingsSection>

                                    {/* NEW: Day-based schedules per class */}
                                    <div className="md:col-span-2">
                                        <SettingsSection title="Horaires par Classe × Jour de la Semaine" icon={<Activity size={18} />}>
                                            <div className="p-3 bg-blue-50 rounded-2xl border border-blue-100 mb-4">
                                                <p className="text-[10px] font-black text-blue-700 uppercase tracking-wide">
                                                    💡 Les alertes de retard se basent sur ces horaires. Une alerte est envoyée si l'élève n'est pas détecté 10 min après l'heure configurée.
                                                </p>
                                            </div>

                                            {/* Class selector */}
                                            <div className="mb-4">
                                                <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1 block mb-1">Sélectionner une classe</label>
                                                <select
                                                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 text-sm font-bold text-slate-900 outline-none appearance-none cursor-pointer"
                                                    value={selectedDayClass || ''}
                                                    onChange={e => setSelectedDayClass(e.target.value ? parseInt(e.target.value) : null)}
                                                >
                                                    <option value="">Choisir une classe...</option>
                                                    {classes.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
                                                </select>
                                            </div>

                                            {selectedDayClass && (
                                                <div className="overflow-x-auto">
                                                    <table className="w-full text-sm">
                                                        <thead>
                                                            <tr className="border-b border-slate-100">
                                                                <th className="px-3 py-3 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Jour</th>
                                                                <th className="px-3 py-3 text-center text-[9px] font-black text-slate-400 uppercase tracking-widest">Ouvert</th>
                                                                <th className="px-3 py-3 text-center text-[9px] font-black text-slate-400 uppercase tracking-widest">Matin Début</th>
                                                                <th className="px-3 py-3 text-center text-[9px] font-black text-slate-400 uppercase tracking-widest">Matin Fin</th>
                                                                <th className="px-3 py-3 text-center text-[9px] font-black text-slate-400 uppercase tracking-widest">A-M Début</th>
                                                                <th className="px-3 py-3 text-center text-[9px] font-black text-slate-400 uppercase tracking-widest">A-M Fin</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-50">
                                                            {getDaySchedulesForClass(selectedDayClass).map(sch => (
                                                                <tr key={sch.day_of_week} className={cn("transition-colors", !sch.is_open && "opacity-40")}>
                                                                    <td className="px-3 py-3 font-black text-xs uppercase text-slate-700">{DAY_LABELS[sch.day_of_week]}</td>
                                                                    <td className="px-3 py-3 text-center">
                                                                        <button
                                                                            onClick={() => updateDayScheduleField(selectedDayClass, sch.day_of_week, 'is_open', !sch.is_open)}
                                                                            className={cn("w-10 h-5 rounded-full p-0.5 transition-all duration-300", sch.is_open ? "bg-primary" : "bg-slate-200")}
                                                                        >
                                                                            <div className={cn("size-4 bg-white rounded-full transition-transform duration-300", sch.is_open ? "translate-x-5" : "translate-x-0")}></div>
                                                                        </button>
                                                                    </td>
                                                                    {['morning_start', 'morning_end', 'afternoon_start', 'afternoon_end'].map(f => (
                                                                        <td key={f} className="px-3 py-3">
                                                                            <input
                                                                                type="time"
                                                                                value={sch[f] || ''}
                                                                                disabled={!sch.is_open}
                                                                                onChange={e => updateDayScheduleField(selectedDayClass, sch.day_of_week, f, e.target.value)}
                                                                                className="w-full p-2 bg-slate-50 rounded-lg text-xs font-bold font-mono text-slate-900 outline-none focus:bg-white border border-transparent focus:border-primary/20 disabled:cursor-not-allowed"
                                                                            />
                                                                        </td>
                                                                    ))}
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
                                        </SettingsSection>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin size-10 text-primary" /></div>
                            )}

                            <div className="flex justify-end gap-4 pt-8">
                                <button onClick={handleSaveSettings} disabled={saving} className="px-10 py-5 bg-primary text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-primary/20 hover:bg-primary-dark transition-all flex items-center gap-2">
                                    {saving ? <Loader2 className="animate-spin size-4" /> : <Save size={16} />}
                                    {saving ? 'Enregistrement...' : 'Enregistrer les modifications'}
                                </button>
                            </div>

                            {saveSuccess && (
                                <div className="fixed bottom-10 right-10 bg-emerald-600 text-white px-8 py-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-5 duration-500 z-[100]">
                                    <CheckCircle2 size={20} />
                                    <span className="font-black text-[10px] uppercase tracking-widest">Configuration sauvegardée !</span>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </main>

            {/* ── MODALS ── */}
            {showEnrollModal && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-center justify-center p-4 overflow-y-auto">
                    <EnrollmentModal classes={classes} onClose={() => setShowEnrollModal(false)}
                        onSuccess={() => { setShowEnrollModal(false); fetchStudents(); toast_('Élève enrôlé !', 'success'); }} />
                </div>
            )}
            {showAgentModal && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-center justify-center p-4 overflow-y-auto">
                    <AgentModal agent={editAgent} onClose={() => setShowAgentModal(false)}
                        onSuccess={() => { setShowAgentModal(false); fetchAgents(); toast_(editAgent ? 'Agent mis à jour.' : 'Agent créé.', 'success'); }} />
                </div>
            )}
            {reportStudent && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-center justify-center p-4">
                    <div className="bg-white rounded-[3rem] p-10 max-w-md w-full shadow-2xl">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-xl font-black uppercase tracking-tighter">{reportStudent.first_name} {reportStudent.last_name}</h3>
                            <button onClick={() => setReportStudent(null)} className="size-10 bg-slate-50 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-500"><X size={20} /></button>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            {[
                                { label: 'Classe', value: reportStudent.class_name || '—' },
                                { label: 'Transport', value: reportStudent.transport_mode || '—' },
                            ].map(({ label, value }) => (
                                <div key={label} className="bg-slate-50 p-5 rounded-2xl text-center">
                                    <p className="text-[9px] text-slate-400 font-black uppercase">{label}</p>
                                    <p className="text-lg font-black mt-1">{value}</p>
                                </div>
                            ))}
                            <div className="col-span-2 bg-slate-50 p-5 rounded-2xl text-center">
                                <p className="text-[9px] text-slate-400 font-black uppercase">Statut du jour</p>
                                <p className={cn("text-lg font-black mt-1", reportStudent.status === 'present' ? 'text-emerald-600' : reportStudent.status === 'en_transit' ? 'text-blue-600' : 'text-rose-600')}>
                                    {reportStudent.status === 'present' ? 'Présent' : reportStudent.status === 'en_transit' ? 'En transit' : 'Absent'}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {toast && (
                <div className={cn('fixed bottom-8 right-8 z-[200] px-8 py-5 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-5 duration-500', toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white')}>
                    {toast.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
                    <span className="text-[11px] font-black uppercase tracking-widest">{toast.message}</span>
                </div>
            )}
        </div>
    );
}

// ─── Enrollment Modal ─────────────────────────────────────────────────────────
function EnrollmentModal({ classes, onClose, onSuccess }) {
    const [step, setStep] = useState(1);
    const [childData, setChildData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [form, setForm] = useState({ class_id: '', transport_mode: 'Uniquement privé (pas de bus)' });

    const handleQrScan = async (rawVal) => {
        if (!rawVal || loading) return;
        const uuid = extractUUID(rawVal);
        if (!uuid) { setError('Format de QR non reconnu.'); return; }
        setLoading(true); setError(null);
        try {
            const res = await schoolApi.getChildByToken(uuid);
            setChildData(res.data);
            setStep(2);
        } catch (err) {
            setError(err.response?.data?.message || 'QR Code non reconnu.');
        } finally { setLoading(false); }
    };

    const handleSubmit = async () => {
        if (!form.class_id) { setError('Veuillez sélectionner une classe.'); return; }
        setLoading(true);
        try {
            await schoolApi.linkChild({ child_uuid: childData.uuid, class_id: form.class_id, transport_mode: form.transport_mode });
            onSuccess();
        } catch (err) {
            setError(err.response?.data?.message || "Erreur lors de l'enrôlement.");
        } finally { setLoading(false); }
    };

    return (
        <div className="bg-white rounded-[3rem] p-10 max-w-lg w-full shadow-2xl animate-in zoom-in-95 duration-300 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between mb-8">
                <div><h3 className="text-xl font-black tracking-tighter uppercase italic">Enrôlement Élève</h3><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Étape {step}/2</p></div>
                <button onClick={onClose} className="size-10 bg-slate-50 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-500 flex-shrink-0"><X size={20} /></button>
            </div>
            {error && <div className="mb-6 p-4 bg-rose-50 border border-rose-100 rounded-2xl flex items-center gap-3 text-rose-600"><AlertCircle size={18} /><p className="text-[10px] font-black uppercase">{error}</p></div>}

            {step === 1 ? (
                <div className="space-y-6">
                    <div className="aspect-square bg-slate-900 rounded-[2.5rem] overflow-hidden relative border-4 border-slate-900 shadow-2xl">
                        <Scanner onScan={(results) => results?.[0]?.rawValue && handleQrScan(results[0].rawValue)} components={{ audio: false, finder: false }} styles={{ container: { width: '100%', height: '100%' } }} />
                        {loading && <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-30"><Loader2 className="animate-spin size-12 text-white" /></div>}
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <div className="size-48 border-2 border-primary/50 rounded-3xl animate-pulse flex items-center justify-center"><QrCode className="text-white/20 size-24" /></div>
                        </div>
                    </div>
                    <p className="text-center text-[10px] text-slate-400 font-black uppercase tracking-widest">Scannez le badge KidySafe de l'élève</p>
                </div>
            ) : (
                <div className="space-y-6 animate-in slide-in-from-right-4 duration-500">
                    <div className="flex items-center gap-4 p-4 bg-primary/5 rounded-[2rem] border border-primary/10">
                        <div className="size-16 rounded-2xl bg-white border-2 border-white shadow-xl flex items-center justify-center overflow-hidden flex-shrink-0">
                            {childData?.photo_url ? <img src={`${API_BASE}${childData.photo_url}`} className="size-full object-cover" alt="" /> : <User className="text-slate-200 size-8" />}
                        </div>
                        <div><p className="text-sm font-black uppercase tracking-tighter">{childData?.name}</p><span className="text-[9px] font-black text-primary uppercase">✓ Élève Identifié</span></div>
                    </div>
                    <div className="space-y-4">
                        {/* FIX: explicit text-slate-900 on selects */}
                        <div className="space-y-1.5">
                            <label className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Classe *</label>
                            <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 text-sm font-bold text-slate-900 focus:bg-white focus:border-primary/20 outline-none transition-all appearance-none cursor-pointer"
                                value={form.class_id} onChange={e => setForm({ ...form, class_id: e.target.value })}>
                                <option value="">Sélectionner une classe...</option>
                                {classes.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
                            </select>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Mode de Transport</label>
                            <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 text-sm font-bold text-slate-900 focus:bg-white focus:border-primary/20 outline-none transition-all appearance-none cursor-pointer"
                                value={form.transport_mode} onChange={e => setForm({ ...form, transport_mode: e.target.value })}>
                                <option value="Uniquement privé (pas de bus)">Privé (sans bus)</option>
                                <option value="Bus scolaire">Bus scolaire</option>
                                <option value="Mixte">Mixte</option>
                            </select>
                        </div>
                    </div>
                    <div className="pt-6 flex gap-3">
                        <button onClick={() => setStep(1)} className="flex-1 py-5 bg-slate-100 text-slate-400 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-200 transition-all">Retour</button>
                        <button onClick={handleSubmit} disabled={loading} className="flex-[2] py-5 bg-primary text-white rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-primary/20 hover:bg-primary-dark transition-all flex items-center justify-center gap-2">
                            {loading ? <Loader2 className="animate-spin size-5" /> : <><CheckCircle2 size={18} /> Finaliser</>}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

// ─── Agent Modal ──────────────────────────────────────────────────────────────
function AgentModal({ agent, onClose, onSuccess }) {
    const [form, setForm] = useState({ nom: agent?.nom || '', prenom: agent?.prenom || '', email: agent?.email || '', telephone: agent?.telephone || '', role: agent?.role || 'surveillant', password: '' });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault(); setLoading(true);
        try {
            if (agent) {
                const payload = { ...form }; if (!payload.password) delete payload.password;
                await schoolApi.updateAgent(agent.id, payload);
            } else { await schoolApi.createAgent(form); }
            onSuccess();
        } catch (err) { setError(err.response?.data?.message || 'Erreur.'); }
        finally { setLoading(false); }
    };

    return (
        <div className="bg-white rounded-[3rem] p-10 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-300 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between mb-8">
                <h3 className="text-xl font-black uppercase tracking-tighter italic">{agent ? "Modifier l'agent" : 'Nouvel Agent'}</h3>
                <button onClick={onClose} className="size-10 bg-slate-50 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-500 flex-shrink-0"><X size={20} /></button>
            </div>
            {error && <div className="mb-4 p-3 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-[10px] font-black uppercase flex items-center gap-2"><AlertCircle size={14} /> {error}</div>}
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                    <AF label="Nom" value={form.nom} onChange={v => setForm({ ...form, nom: v })} required />
                    <AF label="Prénom" value={form.prenom} onChange={v => setForm({ ...form, prenom: v })} required />
                </div>
                <AF label="Email" type="email" value={form.email} onChange={v => setForm({ ...form, email: v })} required />
                <AF label="Téléphone" value={form.telephone} onChange={v => setForm({ ...form, telephone: v })} />
                <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Rôle</label>
                    <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 text-sm font-bold text-slate-900 focus:bg-white focus:border-primary/20 outline-none appearance-none cursor-pointer">
                        <option value="surveillant">Agent de Sécurité</option>
                        <option value="admin_ecole">Admin</option>
                        <option value="chauffeur">Agent de Bus</option>
                    </select>
                </div>
                <AF label={agent ? 'Nouveau mot de passe (vide = inchangé)' : 'Mot de passe *'} type="password" value={form.password} onChange={v => setForm({ ...form, password: v })} required={!agent} />
                <div className="flex gap-3 pt-4">
                    <button type="button" onClick={onClose} className="flex-1 py-4 bg-slate-100 rounded-2xl font-black uppercase text-[11px] text-slate-400 hover:bg-slate-200 transition-all">Annuler</button>
                    <button type="submit" disabled={loading} className="flex-[2] py-4 bg-primary text-white rounded-2xl font-black uppercase text-[11px] shadow-xl shadow-primary/20 hover:bg-primary-dark transition-all flex items-center justify-center gap-2">
                        {loading ? <Loader2 className="animate-spin size-4" /> : <CheckCircle2 size={16} />}
                        {loading ? 'Enregistrement...' : (agent ? 'Mettre à jour' : "Créer l'agent")}
                    </button>
                </div>
            </form>
        </div>
    );
}

function AF({ label, type = 'text', value, onChange, required }) {
    return (
        <div className="space-y-1.5">
            <label className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">{label}</label>
            <input type={type} value={value} onChange={e => onChange(e.target.value)} required={required} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-3.5 text-sm font-bold text-slate-900 focus:bg-white focus:border-primary/20 outline-none transition-all" />
        </div>
    );
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function SidebarItem({ icon, label, active = false, onClick }) {
    return (
        <button onClick={onClick} className={cn("flex items-center gap-4 px-6 py-4 rounded-[1.5rem] transition-all w-full group relative mb-1", active ? "bg-primary text-white shadow-2xl scale-[1.02]" : "text-slate-500 hover:text-white hover:bg-white/5")}>
            <div className={cn("transition-transform duration-500 group-hover:scale-125", active ? "text-white" : "text-slate-600 group-hover:text-primary")}>{icon}</div>
            <span className="font-bold text-[11px] tracking-[0.15em] uppercase">{label}</span>
            {active && <div className="absolute right-6 size-1.5 bg-white rounded-full shadow-[0_0_10px_white]"></div>}
        </button>
    );
}

function StatCard({ label, value, sub, icon, color, trend }) {
    return (
        <div className="bg-white rounded-[2.5rem] p-7 shadow-sm border border-slate-100 hover:shadow-2xl transition-all duration-500 group relative overflow-hidden">
            <div className={cn("absolute top-0 right-0 w-32 h-32 -mr-12 -mt-12 rounded-full opacity-10 blur-3xl", color)}></div>
            <div className="flex justify-between items-start mb-6 relative z-10">
                <div className={cn("p-4 rounded-[1.25rem] text-white shadow-xl", color)}>{icon}</div>
                <span className="text-[10px] font-black px-2 py-1 bg-slate-50 rounded-lg text-slate-400 uppercase tracking-tighter">{trend}</span>
            </div>
            <div className="relative z-10">
                <h3 className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mb-1">{label}</h3>
                <div className="flex items-baseline gap-2">
                    <p className="text-4xl font-black text-slate-900 tracking-tighter">{value}</p>
                    <p className="text-xs font-bold text-slate-400">{sub}</p>
                </div>
            </div>
        </div>
    );
}

function ActivityItem({ name, action, time, class: cls, status, time_status }) {
    const isLate = time_status === 'LATE';
    return (
        <div className="flex items-center gap-4 group hover:translate-x-2 transition-transform">
            <div className={cn("size-12 rounded-2xl flex items-center justify-center font-black border-2 border-white shadow-md", isLate ? 'bg-orange-500 text-white' : status === 'success' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600')}>{name?.[0] || '?'}</div>
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                    <p className="text-sm font-black text-slate-900 truncate uppercase tracking-tighter">{name}</p>
                    {isLate && <span className="bg-orange-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full uppercase animate-pulse">Retard</span>}
                </div>
                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{action} • {cls}</p>
            </div>
            <span className="text-[9px] font-black text-slate-300 uppercase shrink-0">{time}</span>
        </div>
    );
}

function AlertRow({ alert, onResolve }) {
    const resolved = alert.status === 'Résolu';
    const isCritical = alert.type_alerte === 'retard_critique';
    return (
        <div className={cn("p-8 rounded-[2.5rem] border-2 transition-all", resolved ? "bg-slate-50 border-slate-100 opacity-60" : isCritical ? "bg-white border-rose-500/30 hover:border-rose-500 shadow-lg" : "bg-white border-amber-500/30 hover:border-amber-500 shadow-md")}>
            <div className="flex items-start justify-between mb-4">
                <div className="flex gap-5">
                    <div className={cn("size-14 rounded-2xl flex items-center justify-center shadow-lg", resolved ? "bg-slate-200 text-slate-400" : isCritical ? "bg-rose-500 text-white" : "bg-amber-500 text-white")}><Shield size={28} /></div>
                    <div>
                        <h4 className="text-lg font-black tracking-tighter uppercase italic">{alert.type_alerte?.replace(/_/g, ' ') || 'Alerte'}</h4>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">
                            {alert.prenom_enfant} {alert.nom_enfant} • {new Date(alert.created_at).toLocaleString('fr-FR')}
                        </p>
                    </div>
                </div>
                {!resolved && <button onClick={onResolve} className="px-6 py-3 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-500 transition-all flex-shrink-0">Résoudre</button>}
            </div>
            {alert.description && <p className="text-xs font-bold text-slate-500 leading-relaxed">{alert.description}</p>}
        </div>
    );
}

function SettingsSection({ title, icon, children }) {
    return (
        <div className="bg-white rounded-[2.5rem] p-8 shadow-xl border border-white space-y-6">
            <h4 className="flex items-center gap-3 text-xs font-black uppercase tracking-[0.2em] text-slate-800">
                <div className="size-8 rounded-xl bg-slate-900 text-white flex items-center justify-center">{icon}</div>{title}
            </h4>
            <div className="space-y-4">{children}</div>
        </div>
    );
}

function SettingField({ label, value, onChange, type = 'text' }) {
    return (
        <div>
            <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1 block mb-1">{label}</label>
            <input type={type} value={value} onChange={e => onChange(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl text-[13px] font-bold text-slate-900 outline-none focus:bg-white focus:border-primary/20 focus:shadow-md transition-all" />
        </div>
    );
}

function ToggleSetting({ label, isOn, onClick }) {
    return (
        <div className="flex items-center justify-between p-1">
            <span className="text-[11px] font-bold text-slate-600">{label}</span>
            <button onClick={onClick} className={cn("w-12 h-6 rounded-full p-1 transition-all duration-300", isOn ? "bg-primary" : "bg-slate-200")}>
                <div className={cn("size-4 bg-white rounded-full transition-transform duration-300", isOn ? "translate-x-6" : "translate-x-0")}></div>
            </button>
        </div>
    );
}

function FilterBtn({ label, active = false, onClick }) {
    return (
        <button onClick={onClick} className={cn("w-full py-4 text-left px-5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all mb-1", active ? "bg-primary text-white shadow-lg" : "bg-slate-50 text-slate-400 hover:bg-slate-100")}>{label}</button>
    );
}