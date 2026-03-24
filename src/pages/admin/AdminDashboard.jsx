import { useState, useEffect, useCallback, useMemo } from 'react';
import { Scanner } from '@yudiel/react-qr-scanner';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
    LayoutDashboard, Users, Bus, FileText, Settings,
    LogOut, Bell, Search, Filter, Clock, Shield,
    Loader2, AlertCircle, User, Activity,
    Plus, Download, Edit2, Trash2, Calendar, CheckCircle2,
    FilterX, Save, X, Home, QrCode, Eye, MapPin, Smartphone,
    RefreshCcw, BookOpen, UserPlus, ChevronRight, ChevronDown,
    GraduationCap, List, Grid3X3, SortAsc
} from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useNavigate } from 'react-router-dom';
import { schoolApi } from '../../api';

function cn(...inputs) { return twMerge(clsx(inputs)); }
const API_BASE = 'https://api.kidysafe.com';

const ROLE_LABELS = { admin_ecole: 'Admin', surveillant: 'Agent de Sécurité', chauffeur: 'Agent de Bus', super_admin: 'Super Admin' };
const ROLE_COLORS = { admin_ecole: 'bg-primary/10 text-primary', surveillant: 'bg-amber-50 text-amber-700', chauffeur: 'bg-blue-50 text-blue-700' };
const roleLabel = (r) => ROLE_LABELS[r] || r;
const roleColor = (r) => ROLE_COLORS[r] || 'bg-slate-100 text-slate-500';

function extractUUID(raw) {
    if (!raw) return null;
    try {
        const p = JSON.parse(raw);
        if (p.uuid) return p.uuid;
        const src = p.link || p.url || '';
        const m = src.match(/\/child\/([0-9a-f-]{20,})/i);
        if (m) return m[1];
    } catch { }
    const urlM = raw.match(/\/child\/([0-9a-f-]{20,})/i);
    if (urlM) return urlM[1];
    const uuidM = raw.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    if (uuidM) return uuidM[0];
    return raw;
}

const DAY_LABELS = { 1: 'Lundi', 2: 'Mardi', 3: 'Mercredi', 4: 'Jeudi', 5: 'Vendredi' };
const DAYS = [1, 2, 3, 4, 5];

// ─── NativeSelect fix ─────────────────────────────────────────────────────────
function NativeSelect({ value, onChange, children, className = '' }) {
    return (
        <select value={value} onChange={onChange}
            style={{ color: '#0f172a', backgroundColor: '#f8fafc' }}
            className={cn("w-full border border-slate-200 rounded-2xl py-4 px-5 text-sm font-bold outline-none transition-all appearance-none cursor-pointer focus:border-blue-400 focus:bg-white", className)}>
            {children}
        </select>
    );
}

// ─── Attendance Chart ─────────────────────────────────────────────────────────
function AttendanceChart({ data }) {
    if (!data || data.length === 0) return (
        <div className="flex flex-col items-center justify-center h-48 text-slate-300 gap-3">
            <Users size={40} /><p className="text-xs font-black uppercase tracking-widest">Aucune donnée</p>
        </div>
    );
    const maxVal = Math.max(...data.map(d => Math.max(d.present || 0, d.absent || 0, d.in_transit || 0, 1)));
    const bars = [
        { key: 'present', label: 'Présents', color: 'bg-emerald-500' },
        { key: 'absent', label: 'Absents', color: 'bg-rose-400' },
        { key: 'in_transit', label: 'En Transit', color: 'bg-blue-400' },
    ];
    return (
        <div>
            <div className="flex items-center gap-6 mb-6">
                {bars.map(b => (
                    <div key={b.key} className="flex items-center gap-2">
                        <div className={cn('w-3 h-3 rounded-full', b.color)}></div>
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">{b.label}</span>
                    </div>
                ))}
            </div>
            <div className="flex items-end gap-4 overflow-x-auto pb-2">
                {data.map(d => (
                    <div key={d.class_id || d.class_name} className="flex flex-col items-center gap-2 min-w-[72px] flex-1">
                        <div className="flex items-end gap-1 h-32 w-full">
                            {bars.map(b => {
                                const val = d[b.key] || 0;
                                const pct = maxVal > 0 ? (val / maxVal) * 100 : 0;
                                return (
                                    <div key={b.key} className="flex-1 flex flex-col items-center justify-end gap-1 h-full">
                                        <span className="text-[9px] font-black text-slate-400">{val > 0 ? val : ''}</span>
                                        <div className={cn('w-full rounded-t-lg transition-all duration-700', b.color)}
                                            style={{ height: `${Math.max(pct, val > 0 ? 6 : 0)}%`, minHeight: val > 0 ? '4px' : '0' }}></div>
                                    </div>
                                );
                            })}
                        </div>
                        <span className="text-[10px] font-black text-slate-600 uppercase tracking-tight text-center leading-tight">{d.class_name || '—'}</span>
                        <span className="text-[9px] text-slate-400 font-bold">{d.total || 0} élèves</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

// ─── Avatar initials ──────────────────────────────────────────────────────────
const AVATAR_COLORS = ['bg-violet-600','bg-blue-600','bg-emerald-600','bg-rose-600','bg-amber-600','bg-indigo-600','bg-teal-600','bg-pink-600'];
function avatarColor(name = '') { return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length]; }

export default function AdminDashboard() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('Dashboard');
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const [report, setReport] = useState(null);
    const [attendance, setAttendance] = useState([]);
    const [students, setStudents] = useState([]);
    const [classes, setClasses] = useState([]);
    const [agents, setAgents] = useState([]);
    const [alerts, setAlerts] = useState([]);
    const [settings, setSettings] = useState(null);
    const [daySchedules, setDaySchedules] = useState([]);
    const [holidays, setHolidays] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [toast, setToast] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [classFilter, setClassFilter] = useState('');
    const [alertFilter, setAlertFilter] = useState('Tous');
    const [saveSuccess, setSaveSuccess] = useState(false);
    const [selectedDayClass, setSelectedDayClass] = useState(null);

    // Classes section state
    const [classSearch, setClassSearch] = useState('');
    const [classView, setClassView] = useState('list'); // 'list' | 'grid'
    const [expandedClass, setExpandedClass] = useState(null);
    const [unassignedSearch, setUnassignedSearch] = useState('');
    const [classPage, setClassPage] = useState(1);
    const [unassignedPage, setUnassignedPage] = useState(1);
    const CLASS_PAGE_SIZE = 8;
    const UNASSIGNED_PAGE_SIZE = 10;

    // Modals
    const [showEnrollModal, setShowEnrollModal] = useState(false);
    const [showAssignModal, setShowAssignModal] = useState(false);
    const [assignTarget, setAssignTarget] = useState(null);
    const [showAgentModal, setShowAgentModal] = useState(false);
    const [editAgent, setEditAgent] = useState(null);
    const [reportStudent, setReportStudent] = useState(null);
    const [newHoliday, setNewHoliday] = useState({ date: '', desc: '' });
    const [showClassModal, setShowClassModal] = useState(false);
    const [editClass, setEditClass] = useState(null);

    const user = (() => { try { return JSON.parse(localStorage.getItem('sc_user')); } catch { return null; } })();
    const toast_ = (message, type) => { setToast({ message, type }); setTimeout(() => setToast(null), 4000); };

    // ── Fetchers ───────────────────────────────────────────────────────────────
    const fetchDashboard = useCallback(async () => {
        try {
            const repRes = await schoolApi.getDailyReport();
            setReport(repRes.data); setError(null);
            try { setAttendance((await schoolApi.getAttendanceByClass()).data || []); } catch { setAttendance([]); }
        } catch {
            setReport({ summary: { total: 0, present: 0, absent: 0, in_transit: 0, alerts: 0 }, activities: [] });
            setError('Mode démo – backend non atteignable');
        } finally { setLoading(false); }
    }, []);

    const fetchStudents = useCallback(async () => {
        try { setStudents((await schoolApi.getStudents()).data || []); } catch { setStudents([]); }
    }, []);
    const fetchClasses = useCallback(async () => {
        try {
            const data = (await schoolApi.getClasses()).data || [];
            // Backend returns 'name' alias — normalize to 'nom' for consistent frontend use
            setClasses(data.map(c => ({ ...c, nom: c.nom || c.name })));
        } catch { setClasses([]); }
    }, []);
    const fetchAgents = useCallback(async () => {
        try { setAgents(((await schoolApi.getAgents()).data || []).filter(a => a.role !== 'super_admin')); } catch { setAgents([]); }
    }, []);
    const fetchAlerts = useCallback(async () => {
        try { setAlerts((await schoolApi.getAlerts()).data || []); } catch { setAlerts([]); }
    }, []);
    const fetchSettings = useCallback(async () => {
        try {
            const [sRes, hRes] = await Promise.all([schoolApi.getSettings(), schoolApi.getHolidays()]);
            setSettings(sRes.data); setHolidays(hRes.data || []);
            try { setDaySchedules((await schoolApi.getDaySchedules()).data || []); } catch { setDaySchedules([]); }
        } catch (err) { console.error('fetchSettings', err); }
    }, []);

    useEffect(() => {
        fetchDashboard(); fetchClasses();
        const iv = setInterval(fetchDashboard, 30000);
        return () => clearInterval(iv);
    }, []);
    useEffect(() => {
        if (activeTab === 'Eleves') { fetchStudents(); }
        if (activeTab === 'Classes') { fetchStudents(); fetchClasses(); }
        if (activeTab === 'Agents') { fetchAgents(); }
        if (activeTab === 'Alertes') { fetchAlerts(); }
        if (activeTab === 'Settings') { fetchSettings(); fetchClasses(); }
    }, [activeTab]);

    // ── Handlers ───────────────────────────────────────────────────────────────
    const handleLogout = () => { localStorage.clear(); navigate('/login'); };
    const handleResolveAlert = async (id) => {
        try { await schoolApi.resolveAlert(id); setAlerts(prev => prev.map(a => a.id === id ? { ...a, status: 'Résolu' } : a)); toast_('Alerte résolue.', 'success'); }
        catch { toast_('Erreur résolution.', 'error'); }
    };
    const handleDeleteAgent = async (id) => {
        try { await schoolApi.deleteAgent(id); setAgents(prev => prev.filter(a => a.id !== id)); toast_('Agent supprimé.', 'success'); }
        catch { toast_('Erreur suppression.', 'error'); }
    };
    const handleDeleteClass = async (id) => {
        if (!window.confirm('Supprimer cette classe ? Les élèves seront désassignés.')) return;
        try { await schoolApi.deleteClass(id); setClasses(prev => prev.filter(c => c.id !== id)); toast_('Classe supprimée.', 'success'); }
        catch { toast_('Erreur suppression.', 'error'); }
    };
    const handleSaveSettings = async () => {
        setSaving(true);
        try {
            await schoolApi.updateSettings({ schoolName: settings?.schoolName, address: settings?.address, apiKey: settings?.apiKey, schedule: settings?.schedule, opening_days: settings?.opening_days, geoRadius: settings?.geoRadius, notifDelay: settings?.notifDelay, notifBus: settings?.notifBus, notifReport: settings?.notifReport });
            if (daySchedules.length > 0) { try { await schoolApi.updateDaySchedules(daySchedules); } catch { } }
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
        catch { toast_('Erreur suppression.', 'error'); }
    };
    const handleCheckLate = async () => {
        try { await schoolApi.checkLateArrivals(); fetchAlerts(); toast_('Vérification retards effectuée.', 'success'); }
        catch { toast_('Erreur vérification.', 'error'); }
    };
    const exportToPDF = () => {
        const doc = new jsPDF();
        doc.setFontSize(18); doc.text("KIDYSAFE – Rapport d'Assiduité", 14, 20);
        doc.setFontSize(10); doc.setTextColor(100); doc.text(`Généré le : ${new Date().toLocaleString('fr-FR')}`, 14, 28);
        autoTable(doc, { startY: 36, head: [['Élève', 'Classe', 'Transport', 'Statut']], body: students.map(s => [`${s.first_name} ${s.last_name}`, s.class_name || '—', s.transport_mode || '—', s.status === 'present' ? 'Présent' : s.status === 'en_transit' ? 'En transit' : 'Absent']) });
        doc.save(`Rapport_KidySafe_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    // ── Derived ────────────────────────────────────────────────────────────────
    const stats = report ? [
        { label: 'Présents', value: report.summary.present, sub: "À l'école", icon: <Users />, color: 'bg-emerald-500', trend: 'Live' },
        { label: 'Absents', value: report.summary.absent, sub: 'Non détectés', icon: <Clock />, color: 'bg-rose-500', trend: 'Auto' },
        { label: 'En Transit', value: report.summary.in_transit, sub: 'Bus en route', icon: <Bus />, color: 'bg-blue-500', trend: 'GPS' },
        { label: 'Alertes', value: report.summary.alerts, sub: 'Action requise', icon: <Shield />, color: 'bg-amber-500', trend: 'Critical' },
    ] : [];

    const filteredStudents = students.filter(s => {
        const name = `${s.first_name || ''} ${s.last_name || ''}`.toLowerCase();
        return name.includes(searchQuery.toLowerCase()) && (!classFilter || s.class_name === classFilter);
    });
    const filteredAlerts = alerts.filter(a => {
        if (alertFilter === 'Actives') return a.status === 'En cours';
        if (alertFilter === 'Résolues') return a.status === 'Résolu';
        return true;
    });

    // Classes derived
    const filteredClasses = useMemo(() =>
        classes.filter(c => c.nom?.toLowerCase().includes(classSearch.toLowerCase())),
        [classes, classSearch]
    );
    const pagedClasses = useMemo(() =>
        filteredClasses.slice(0, classPage * CLASS_PAGE_SIZE),
        [filteredClasses, classPage]
    );
    const hasMoreClasses = filteredClasses.length > classPage * CLASS_PAGE_SIZE;

    const unassignedStudents = useMemo(() => students.filter(s => !s.class_name), [students]);
    const filteredUnassigned = useMemo(() =>
        unassignedStudents.filter(s => `${s.first_name} ${s.last_name}`.toLowerCase().includes(unassignedSearch.toLowerCase())),
        [unassignedStudents, unassignedSearch]
    );
    const pagedUnassigned = useMemo(() =>
        filteredUnassigned.slice(0, unassignedPage * UNASSIGNED_PAGE_SIZE),
        [filteredUnassigned, unassignedPage]
    );
    const hasMoreUnassigned = filteredUnassigned.length > unassignedPage * UNASSIGNED_PAGE_SIZE;
    const studentsInClass = (className) => students.filter(s => s.class_name === className);

    const getDaySchedulesForClass = (classId) =>
        DAYS.map(day => {
            const existing = daySchedules.find(d => d.class_id === classId && d.day_of_week === day);
            return existing || { class_id: classId, day_of_week: day, morning_start: '', morning_end: '', afternoon_start: '', afternoon_end: '', is_open: true };
        });
    const updateDayScheduleField = (classId, day, field, value) => {
        setDaySchedules(prev => {
            const idx = prev.findIndex(d => d.class_id === classId && d.day_of_week === day);
            if (idx >= 0) { const n = [...prev]; n[idx] = { ...n[idx], [field]: value }; return n; }
            return [...prev, { class_id: classId, day_of_week: day, morning_start: '', morning_end: '', afternoon_start: '', afternoon_end: '', is_open: true, [field]: value }];
        });
    };

    const statusLabel = (s) => s === 'present' ? 'Présent' : s === 'en_transit' ? 'En transit' : 'Absent';
    const statusClass = (s) => s === 'present' ? 'bg-emerald-50 text-emerald-600' : s === 'en_transit' ? 'bg-blue-50 text-blue-600' : 'bg-rose-50 text-rose-600';
    const dotClass = (s) => s === 'present' ? 'bg-emerald-500' : s === 'en_transit' ? 'bg-blue-500' : 'bg-rose-500';

    const navItems = [
        { icon: <LayoutDashboard size={20} />, label: 'Dashboard', id: 'Dashboard' },
        { icon: <BookOpen size={20} />, label: 'Classes', id: 'Classes' },
        { icon: <Users size={20} />, label: 'Élèves', id: 'Eleves' },
        { icon: <Users size={20} />, label: 'Agents', id: 'Agents' },
        { icon: <Shield size={20} className="text-amber-500" />, label: 'Alertes', id: 'Alertes' },
        { icon: <FileText size={20} />, label: 'Rapports', id: 'Rapports' },
        { icon: <Settings size={20} />, label: 'Paramètres', id: 'Settings' },
    ];

    const openAssign = (target) => { setAssignTarget(target); setShowAssignModal(true); };

    // Reset pagination on search
    useEffect(() => { setClassPage(1); }, [classSearch]);
    useEffect(() => { setUnassignedPage(1); }, [unassignedSearch]);

    return (
        <div className="min-h-screen bg-slate-50 flex font-sans text-slate-900 overflow-hidden relative">
            <div className={cn("fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] xl:hidden transition-opacity duration-300", sidebarOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none")} onClick={() => setSidebarOpen(false)} />

            {/* Sidebar */}
            <aside className={cn("w-72 bg-slate-900 text-white flex flex-col fixed xl:sticky top-0 h-screen shadow-2xl z-[70] transition-transform duration-300 xl:translate-x-0", sidebarOpen ? "translate-x-0" : "-translate-x-full")}>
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
                <nav className="flex-1 px-4 space-y-1 mt-4 overflow-y-auto">
                    {navItems.map(item => <SidebarItem key={item.id} {...item} active={activeTab === item.id} onClick={() => { setActiveTab(item.id); setSidebarOpen(false); }} />)}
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
                    {error && <div className="hidden md:flex items-center gap-2 bg-amber-50 border border-amber-200 px-4 py-2 rounded-xl"><AlertCircle size={14} className="text-amber-500" /><span className="text-[10px] font-black text-amber-600 uppercase">{error}</span></div>}
                    <div className="size-10 lg:size-12 rounded-xl bg-primary flex items-center justify-center text-white font-black italic">{user?.nom?.[0] || 'A'}</div>
                </header>

                <div className="flex-1 p-4 lg:p-8 overflow-y-auto">

                    {/* ── DASHBOARD ── */}
                    {activeTab === 'Dashboard' && (
                        <div className="space-y-8 animate-in fade-in duration-500">
                            {loading ? <div className="flex items-center justify-center py-32"><Loader2 className="animate-spin size-12 text-primary" /></div>
                                : <>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                        {stats.map((s, i) => <StatCard key={i} {...s} />)}
                                    </div>
                                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                                        <div className="lg:col-span-2 space-y-6">
                                            <h3 className="text-xl font-black uppercase italic flex items-center gap-2"><Users className="text-primary size-5" /> Présence par Classe</h3>
                                            <div className="bg-white rounded-[3rem] p-8 shadow-xl border border-white"><AttendanceChart data={attendance} /></div>
                                        </div>
                                        <div className="space-y-6">
                                            <h3 className="text-xl font-black uppercase italic flex items-center gap-2"><Bell className="text-rose-500 size-5" /> Activités Récentes</h3>
                                            <div className="bg-white rounded-[3rem] p-8 shadow-xl border border-white space-y-6 min-h-[400px]">
                                                {report?.activities?.length > 0 ? report.activities.map((act, i) => <ActivityItem key={i} {...act} />)
                                                    : <div className="flex flex-col items-center justify-center h-full text-slate-300 gap-3 py-12"><Activity size={40} /><p className="text-xs font-black uppercase">Aucune activité</p></div>}
                                            </div>
                                        </div>
                                    </div>
                                </>}
                        </div>
                    )}

                    {/* ── CLASSES (redesigned + paginated) ── */}
                    {activeTab === 'Classes' && (
                        <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">

                            {/* Header */}
                            <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-[2rem] p-6">
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                    <div>
                                        <h3 className="text-2xl font-black uppercase italic tracking-tighter flex items-center gap-3">
                                            <div className="size-10 bg-white/10 rounded-xl flex items-center justify-center"><BookOpen size={20} /></div>
                                            Gestion des Classes
                                        </h3>
                                        <div className="flex flex-wrap items-center gap-4 mt-2">
                                            <span className="text-white/50 text-[10px] font-bold uppercase flex items-center gap-1.5"><span className="size-1.5 bg-emerald-400 rounded-full"></span>{classes.length} classes</span>
                                            <span className="text-white/50 text-[10px] font-bold uppercase flex items-center gap-1.5"><span className="size-1.5 bg-blue-400 rounded-full"></span>{students.filter(s => s.class_name).length} assignés</span>
                                            {unassignedStudents.length > 0 && <span className="text-amber-300 text-[10px] font-black uppercase flex items-center gap-1.5"><span className="size-1.5 bg-amber-400 rounded-full animate-pulse"></span>{unassignedStudents.length} sans classe</span>}
                                        </div>
                                    </div>
                                    <button onClick={() => { setEditClass(null); setShowClassModal(true); }}
                                        className="bg-white text-slate-900 px-6 py-3 rounded-xl font-black uppercase tracking-widest text-sm transition-all hover:bg-slate-100 flex items-center gap-2 flex-shrink-0">
                                        <Plus size={16} /> Nouvelle Classe
                                    </button>
                                </div>
                            </div>

                            {/* Search + view toggle */}
                            <div className="flex gap-3 items-center">
                                <div className="relative flex-1">
                                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 size-4 pointer-events-none" />
                                    <input type="text" placeholder="Rechercher une classe..."
                                        style={{ color: '#0f172a' }}
                                        className="w-full bg-white border border-slate-200 rounded-xl py-3.5 px-11 text-sm font-bold shadow-sm outline-none focus:border-primary/30 focus:shadow-md transition-all"
                                        value={classSearch} onChange={e => setClassSearch(e.target.value)} />
                                    {classSearch && <button onClick={() => setClassSearch('')} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500"><X size={14} /></button>}
                                </div>
                                <div className="flex bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm flex-shrink-0">
                                    <button onClick={() => setClassView('list')} className={cn("p-3.5 transition-all", classView === 'list' ? "bg-slate-900 text-white" : "text-slate-400 hover:bg-slate-50")}><List size={16} /></button>
                                    <button onClick={() => setClassView('grid')} className={cn("p-3.5 transition-all", classView === 'grid' ? "bg-slate-900 text-white" : "text-slate-400 hover:bg-slate-50")}><Grid3X3 size={16} /></button>
                                </div>
                                <span className="text-[10px] font-black text-slate-400 uppercase flex-shrink-0 hidden md:block">{filteredClasses.length} résultat{filteredClasses.length !== 1 ? 's' : ''}</span>
                            </div>

                            {/* Classes list/grid */}
                            {classes.length === 0 ? (
                                <div className="bg-white rounded-[2rem] p-16 text-center border-2 border-dashed border-slate-100 flex flex-col items-center gap-3">
                                    <div className="size-16 bg-primary/5 text-primary rounded-full flex items-center justify-center"><BookOpen size={32} /></div>
                                    <p className="text-sm font-black uppercase tracking-widest text-slate-400">Aucune classe — cliquez sur "Nouvelle Classe"</p>
                                </div>
                            ) : classView === 'grid' ? (
                                <>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                                        {pagedClasses.map(cls => {
                                            const cls_students = studentsInClass(cls.nom);
                                            return (
                                                <div key={cls.id} className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden group">
                                                    <div className="h-1.5 bg-gradient-to-r from-primary to-blue-500"></div>
                                                    <div className="p-5">
                                                        <div className="flex items-start justify-between mb-3">
                                                            <div className="flex items-center gap-2.5">
                                                                <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-lg font-black flex-shrink-0">{cls.nom?.[0]}</div>
                                                                <div>
                                                                    <h4 className="text-sm font-black uppercase tracking-tighter text-slate-900 leading-tight">{cls.nom}</h4>
                                                                    {cls.niveau && <p className="text-[9px] text-slate-400 font-bold uppercase">{cls.niveau}</p>}
                                                                </div>
                                                            </div>
                                                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                                                                <button onClick={() => { setEditClass(cls); setShowClassModal(true); }} className="p-1.5 bg-slate-50 rounded-lg text-slate-400 hover:text-primary transition-all"><Edit2 size={12} /></button>
                                                                <button onClick={() => handleDeleteClass(cls.id)} className="p-1.5 bg-slate-50 rounded-lg text-slate-400 hover:text-rose-500 transition-all"><Trash2 size={12} /></button>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center justify-between mb-2">
                                                            <div className="flex -space-x-1.5">
                                                                {cls_students.slice(0, 4).map(s => <div key={s.id} className={cn("size-6 rounded-full border-2 border-white flex items-center justify-center text-white text-[9px] font-black", avatarColor(s.first_name))}>{s.first_name?.[0]}</div>)}
                                                                {cls_students.length > 4 && <div className="size-6 rounded-full border-2 border-white bg-slate-100 flex items-center justify-center text-slate-500 text-[8px] font-black">+{cls_students.length - 4}</div>}
                                                                {cls_students.length === 0 && <span className="text-[10px] text-slate-300 italic">Vide</span>}
                                                            </div>
                                                            <span className="text-xl font-black text-slate-800">{cls_students.length}</span>
                                                        </div>
                                                        <div className="h-1 bg-slate-100 rounded-full mb-3 overflow-hidden">
                                                            <div className="h-full bg-gradient-to-r from-primary to-blue-500 rounded-full transition-all duration-700"
                                                                style={{ width: students.length > 0 ? `${(cls_students.length / students.length) * 100}%` : '0%' }}></div>
                                                        </div>
                                                        <button onClick={() => openAssign({ classId: cls.id, className: cls.nom })}
                                                            className="w-full py-2.5 bg-slate-50 hover:bg-primary/5 text-slate-400 hover:text-primary border border-slate-200 hover:border-primary/30 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5">
                                                            <UserPlus size={11} /> Assigner un élève
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    {hasMoreClasses && (
                                        <div className="text-center">
                                            <button onClick={() => setClassPage(p => p + 1)} className="px-8 py-3 bg-white border border-slate-200 rounded-2xl text-[10px] font-black uppercase tracking-widest text-slate-500 hover:bg-slate-50 transition-all shadow-sm">
                                                Afficher plus ({filteredClasses.length - classPage * CLASS_PAGE_SIZE} restant{filteredClasses.length - classPage * CLASS_PAGE_SIZE > 1 ? 's' : ''})
                                            </button>
                                        </div>
                                    )}
                                </>
                            ) : (
                                /* ── LIST VIEW compact ── */
                                <>
                                    <div className="bg-white rounded-[2rem] shadow-sm border border-slate-100 overflow-hidden">
                                        {/* Table header */}
                                        <div className="grid grid-cols-[auto_1fr_auto_auto] gap-4 px-6 py-3 bg-slate-50 border-b border-slate-100">
                                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest col-span-1">Classe</span>
                                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Élèves</span>
                                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Présents</span>
                                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest text-right pr-2">Actions</span>
                                        </div>
                                        {pagedClasses.map((cls) => {
                                            const cls_students = studentsInClass(cls.nom);
                                            const presentCount = cls_students.filter(s => s.status === 'present').length;
                                            const isExpanded = expandedClass === cls.id;
                                            return (
                                                <div key={cls.id} className={cn("border-b border-slate-50 last:border-0", isExpanded && "bg-blue-50/20")}>
                                                    <div className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50/70 transition-colors group cursor-pointer"
                                                        onClick={() => setExpandedClass(isExpanded ? null : cls.id)}>
                                                        {/* Avatar + name */}
                                                        <div className="size-9 rounded-xl bg-gradient-to-br from-primary to-blue-600 text-white flex items-center justify-center font-black text-xs flex-shrink-0">{cls.nom?.[0]}</div>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-sm font-black uppercase tracking-tighter text-slate-900">{cls.nom}</span>
                                                                {cls.niveau && <span className="text-[8px] font-black text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded-full uppercase hidden sm:inline">{cls.niveau}</span>}
                                                            </div>
                                                            {/* Mini avatar row */}
                                                            <div className="flex items-center gap-1 mt-0.5">
                                                                <div className="flex -space-x-1">
                                                                    {cls_students.slice(0, 5).map(s => <div key={s.id} className={cn("size-4 rounded-full border border-white flex items-center justify-center text-white text-[7px] font-black", avatarColor(s.first_name))}>{s.first_name?.[0]}</div>)}
                                                                    {cls_students.length > 5 && <div className="size-4 rounded-full border border-white bg-slate-100 flex items-center justify-center text-[7px] text-slate-500 font-black">+{cls_students.length - 5}</div>}
                                                                </div>
                                                                <span className="text-[9px] text-slate-400 font-bold">{cls_students.length} élève{cls_students.length !== 1 ? 's' : ''}</span>
                                                            </div>
                                                        </div>
                                                        {/* Present count */}
                                                        <div className="text-right flex-shrink-0 hidden sm:block">
                                                            <span className="text-xs font-black text-emerald-600">{presentCount}</span>
                                                            <span className="text-[9px] text-slate-300 font-bold">/{cls_students.length}</span>
                                                        </div>
                                                        {/* Actions */}
                                                        <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                                                            <button onClick={e => { e.stopPropagation(); openAssign({ classId: cls.id, className: cls.nom }); }}
                                                                className="opacity-0 group-hover:opacity-100 p-1.5 bg-primary/5 hover:bg-primary/10 text-primary rounded-lg text-[8px] font-black uppercase transition-all hidden sm:flex items-center gap-1">
                                                                <UserPlus size={11} />
                                                            </button>
                                                            <button onClick={e => { e.stopPropagation(); setEditClass(cls); setShowClassModal(true); }}
                                                                className="opacity-0 group-hover:opacity-100 p-1.5 bg-slate-100 rounded-lg text-slate-400 hover:text-primary transition-all"><Edit2 size={11} /></button>
                                                            <button onClick={e => { e.stopPropagation(); handleDeleteClass(cls.id); }}
                                                                className="opacity-0 group-hover:opacity-100 p-1.5 bg-slate-100 rounded-lg text-slate-400 hover:text-rose-500 transition-all"><Trash2 size={11} /></button>
                                                            <ChevronDown size={14} className={cn("text-slate-300 transition-transform duration-300 ml-1", isExpanded && "rotate-180")} />
                                                        </div>
                                                    </div>
                                                    {/* Expanded student list */}
                                                    {isExpanded && (
                                                        <div className="px-5 pb-4 animate-in slide-in-from-top-2 duration-200">
                                                            <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
                                                                {cls_students.length === 0 ? (
                                                                    <div className="py-6 text-center flex flex-col items-center gap-2 text-slate-300">
                                                                        <GraduationCap size={24} />
                                                                        <p className="text-[10px] font-black uppercase">Aucun élève dans cette classe</p>
                                                                        <button onClick={() => openAssign({ classId: cls.id, className: cls.nom })} className="text-[9px] font-black text-primary uppercase hover:underline">+ Assigner un élève</button>
                                                                    </div>
                                                                ) : (
                                                                    <>
                                                                        {/* Sub-header */}
                                                                        <div className="grid grid-cols-[1fr_auto_auto] gap-3 px-4 py-2 bg-slate-50 border-b border-slate-100">
                                                                            <span className="text-[8px] font-black text-slate-400 uppercase">Élève</span>
                                                                            <span className="text-[8px] font-black text-slate-400 uppercase">Transport</span>
                                                                            <span className="text-[8px] font-black text-slate-400 uppercase">Statut</span>
                                                                        </div>
                                                                        <div className="divide-y divide-slate-50 max-h-52 overflow-y-auto">
                                                                            {cls_students.map(s => (
                                                                                <div key={s.id} className="grid grid-cols-[1fr_auto_auto] gap-3 items-center px-4 py-2.5 hover:bg-slate-50 transition-colors">
                                                                                    <div className="flex items-center gap-2 min-w-0">
                                                                                        <div className={cn("size-7 rounded-lg flex items-center justify-center text-white text-[9px] font-black flex-shrink-0", avatarColor(s.first_name))}>{s.first_name?.[0]}</div>
                                                                                        <span className="text-xs font-black uppercase text-slate-700 truncate">{s.first_name} {s.last_name}</span>
                                                                                    </div>
                                                                                    <span className="text-[9px] text-slate-400 font-bold truncate max-w-[80px]">{s.transport_mode === 'Bus scolaire' ? '🚌' : s.transport_mode === 'Mixte' ? '🔀' : '🚗'}</span>
                                                                                    <span className={cn("px-2 py-0.5 rounded-full text-[8px] font-black uppercase flex-shrink-0", statusClass(s.status))}>
                                                                                        {statusLabel(s.status)}
                                                                                    </span>
                                                                                </div>
                                                                            ))}
                                                                        </div>
                                                                        <div className="px-4 py-2 border-t border-slate-50 flex justify-end">
                                                                            <button onClick={() => openAssign({ classId: cls.id, className: cls.nom })} className="text-[9px] font-black text-primary uppercase hover:underline flex items-center gap-1">
                                                                                <UserPlus size={10} /> Ajouter un élève
                                                                            </button>
                                                                        </div>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                    {hasMoreClasses && (
                                        <div className="text-center">
                                            <button onClick={() => setClassPage(p => p + 1)} className="px-8 py-3 bg-white border border-slate-200 rounded-2xl text-[10px] font-black uppercase tracking-widest text-slate-500 hover:bg-slate-50 transition-all shadow-sm">
                                                Afficher plus — {filteredClasses.length - classPage * CLASS_PAGE_SIZE} classe{filteredClasses.length - classPage * CLASS_PAGE_SIZE > 1 ? 's' : ''} restante{filteredClasses.length - classPage * CLASS_PAGE_SIZE > 1 ? 's' : ''}
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}

                            {/* Unassigned students — compact with pagination */}
                            {unassignedStudents.length > 0 && (
                                <div className="bg-white rounded-[2rem] border border-amber-200 shadow-sm overflow-hidden">
                                    {/* Header */}
                                    <div className="bg-amber-50 px-6 py-4 flex items-center justify-between border-b border-amber-100 gap-3 flex-wrap">
                                        <div className="flex items-center gap-2.5">
                                            <div className="size-9 bg-amber-200 text-amber-800 rounded-xl flex items-center justify-center flex-shrink-0"><AlertCircle size={18} /></div>
                                            <div>
                                                <h4 className="text-sm font-black uppercase tracking-tighter text-amber-900">Élèves sans classe</h4>
                                                <p className="text-[9px] text-amber-600 font-bold uppercase">{unassignedStudents.length} en attente d'assignation</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="relative">
                                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-400 size-3 pointer-events-none" />
                                                <input type="text" placeholder="Filtrer..." value={unassignedSearch} onChange={e => setUnassignedSearch(e.target.value)}
                                                    style={{ color: '#0f172a' }}
                                                    className="bg-white border border-amber-200 rounded-xl py-2 pl-8 pr-3 text-xs font-bold outline-none w-36 focus:w-48 transition-all" />
                                            </div>
                                        </div>
                                    </div>
                                    {/* Compact grid of unassigned students */}
                                    <div className="p-4">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
                                            {pagedUnassigned.map(s => (
                                                <div key={s.id} className="flex items-center gap-2.5 p-3 bg-slate-50 hover:bg-amber-50/50 rounded-xl transition-colors group">
                                                    <div className={cn("size-8 rounded-lg flex items-center justify-center text-white font-black text-xs flex-shrink-0", avatarColor(s.first_name))}>{s.first_name?.[0]}</div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-xs font-black uppercase text-slate-800 truncate">{s.first_name} {s.last_name}</p>
                                                    </div>
                                                    <button onClick={() => openAssign({ studentId: s.id, studentName: `${s.first_name} ${s.last_name}`, studentUuid: s.uuid })}
                                                        className="p-1.5 bg-primary text-white rounded-lg opacity-0 group-hover:opacity-100 transition-all hover:bg-primary-dark flex-shrink-0">
                                                        <UserPlus size={11} />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                        {filteredUnassigned.length === 0 && unassignedSearch && (
                                            <p className="text-center text-slate-400 text-xs font-black uppercase py-6">Aucun résultat pour "{unassignedSearch}"</p>
                                        )}
                                        {hasMoreUnassigned && (
                                            <div className="text-center mt-3">
                                                <button onClick={() => setUnassignedPage(p => p + 1)} className="px-6 py-2.5 bg-amber-100 hover:bg-amber-200 text-amber-800 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all">
                                                    Voir plus ({filteredUnassigned.length - unassignedPage * UNASSIGNED_PAGE_SIZE} restant{filteredUnassigned.length - unassignedPage * UNASSIGNED_PAGE_SIZE > 1 ? 's' : ''})
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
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
                                <div className="flex gap-3 flex-wrap">
                                    <button onClick={() => openAssign(null)} className="bg-slate-900 hover:bg-black text-white px-6 py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] transition-all flex items-center gap-2">
                                        <UserPlus size={16} /> Assigner Classe
                                    </button>
                                    <button onClick={() => setShowEnrollModal(true)} className="bg-primary hover:bg-primary-dark text-white px-6 py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl shadow-primary/20 transition-all flex items-center gap-2">
                                        <QrCode size={16} /> Enrôler via QR
                                    </button>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="md:col-span-2 relative">
                                    <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400 size-5 pointer-events-none z-10" />
                                    <input type="text" placeholder="Rechercher un élève..." style={{ color: '#0f172a' }}
                                        className="w-full bg-white border border-slate-200 rounded-[2rem] py-5 px-16 text-sm font-bold focus:shadow-xl focus:border-primary/30 outline-none transition-all shadow-sm"
                                        value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
                                </div>
                                <div className="relative">
                                    <Filter className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 size-4 pointer-events-none z-10" />
                                    <NativeSelect value={classFilter} onChange={e => setClassFilter(e.target.value)} className="pl-12 shadow-sm">
                                        <option value="">Toutes les Classes</option>
                                        {classes.map(c => <option key={c.id} value={c.nom}>{c.nom}</option>)}
                                    </NativeSelect>
                                </div>
                            </div>
                            {unassignedStudents.length > 0 && (
                                <div className="bg-amber-50 border border-amber-200 rounded-2xl px-6 py-4 flex items-center gap-3">
                                    <AlertCircle size={16} className="text-amber-500 flex-shrink-0" />
                                    <p className="text-[11px] font-bold text-amber-700">{unassignedStudents.length} élève(s) sans classe.</p>
                                    <button onClick={() => setActiveTab('Classes')} className="ml-auto text-[10px] font-black text-amber-800 underline uppercase tracking-wide flex-shrink-0">Gérer Classes →</button>
                                </div>
                            )}
                            <div className="bg-white rounded-[3rem] shadow-xl border border-white overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full">
                                        <thead>
                                            <tr className="bg-slate-50/50">
                                                {['Élève', 'Classe', 'Transport', 'Statut du jour', 'Actions'].map(h => (
                                                    <th key={h} className="px-8 py-6 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">{h}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-50">
                                            {filteredStudents.map(s => (
                                                <tr key={s.id} className="hover:bg-slate-50/50 transition-colors group">
                                                    <td className="px-8 py-5">
                                                        <div className="flex items-center gap-4">
                                                            <div className={cn("size-10 rounded-xl flex items-center justify-center text-white font-black text-xs", avatarColor(s.first_name))}>{s.first_name?.[0] || '?'}</div>
                                                            <span className="text-sm font-black uppercase tracking-tighter text-slate-700">{s.first_name} {s.last_name}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-8 py-5">
                                                        {s.class_name
                                                            ? <span className="text-xs font-bold text-slate-700 uppercase bg-slate-100 px-3 py-1.5 rounded-lg">{s.class_name}</span>
                                                            : <button onClick={() => openAssign({ studentId: s.id, studentName: `${s.first_name} ${s.last_name}`, studentUuid: s.uuid })}
                                                                className="text-[10px] font-black text-primary/60 italic hover:text-primary hover:underline transition-all">+ Assigner une classe</button>
                                                        }
                                                    </td>
                                                    <td className="px-8 py-5">
                                                        {s.transport_mode ? <span className="text-xs font-bold text-primary italic uppercase">{s.transport_mode}</span>
                                                            : <span className="text-[10px] font-bold text-slate-300 italic">—</span>}
                                                    </td>
                                                    <td className="px-8 py-5">
                                                        <span className={cn("px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 w-fit", statusClass(s.status))}>
                                                            <span className={cn("size-1.5 rounded-full", dotClass(s.status))}></span>
                                                            {statusLabel(s.status)}
                                                        </span>
                                                    </td>
                                                    <td className="px-8 py-5">
                                                        <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                            <button onClick={() => setReportStudent(s)} className="p-2.5 bg-slate-50 rounded-xl text-slate-400 hover:text-indigo-500 transition-all"><Eye size={12} /></button>
                                                            <button onClick={() => openAssign({ studentId: s.id, studentName: `${s.first_name} ${s.last_name}`, studentUuid: s.uuid })}
                                                                className="p-2.5 bg-slate-50 rounded-xl text-slate-400 hover:text-primary transition-all"><UserPlus size={12} /></button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                            {filteredStudents.length === 0 && (
                                                <tr><td colSpan="5" className="px-8 py-20 text-center">
                                                    <div className="flex flex-col items-center gap-3 text-slate-300"><FilterX size={40} /><p className="text-sm font-black uppercase tracking-widest">Aucun élève trouvé</p></div>
                                                </td></tr>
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
                                        <thead><tr className="bg-slate-50/50">{['Agent', 'Email', 'Téléphone', 'Rôle', 'Actions'].map(h => <th key={h} className="px-8 py-6 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">{h}</th>)}</tr></thead>
                                        <tbody className="divide-y divide-slate-50">
                                            {agents.map(a => (
                                                <tr key={a.id} className="hover:bg-slate-50/50 transition-colors group">
                                                    <td className="px-8 py-5"><div className="flex items-center gap-4"><div className={cn("size-10 rounded-xl flex items-center justify-center text-white font-black text-xs", avatarColor(a.nom))}>{a.nom?.[0]}</div><span className="text-sm font-black uppercase tracking-tighter text-slate-700">{a.nom} {a.prenom}</span></div></td>
                                                    <td className="px-8 py-5 text-xs font-bold text-slate-400">{a.email}</td>
                                                    <td className="px-8 py-5 text-xs font-bold text-slate-400">{a.telephone || '—'}</td>
                                                    <td className="px-8 py-5"><span className={cn("px-3 py-1.5 rounded-lg text-[9px] font-black uppercase", roleColor(a.role))}>{roleLabel(a.role)}</span></td>
                                                    <td className="px-8 py-5"><div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <button onClick={() => { setEditAgent(a); setShowAgentModal(true); }} className="p-2.5 bg-slate-50 rounded-xl text-slate-400 hover:text-primary transition-all"><Edit2 size={12} /></button>
                                                        <button onClick={() => handleDeleteAgent(a.id)} className="p-2.5 bg-slate-50 rounded-xl text-slate-400 hover:text-rose-500 transition-all"><Trash2 size={12} /></button>
                                                    </div></td>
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
                                <div><h3 className="text-2xl font-black uppercase italic flex items-center gap-3"><Shield className="size-8" /> Centre de Sécurité</h3><p className="text-[10px] font-bold opacity-80 uppercase tracking-widest mt-1">{filteredAlerts.filter(a => a.status !== 'Résolu').length} alerte(s) active(s)</p></div>
                                <button onClick={handleCheckLate} className="flex items-center gap-2 bg-white/20 hover:bg-white/30 text-white px-6 py-3 rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all"><RefreshCcw size={14} /> Vérifier retards</button>
                            </div>
                            <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
                                <div className="xl:col-span-3 space-y-4">
                                    {filteredAlerts.map(alert => <AlertRow key={alert.id} alert={alert} onResolve={() => handleResolveAlert(alert.id)} />)}
                                    {filteredAlerts.length === 0 && (
                                        <div className="bg-white rounded-[2.5rem] p-20 text-center border-2 border-dashed border-slate-100 flex flex-col items-center gap-4">
                                            <div className="size-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center"><CheckCircle2 size={40} /></div>
                                            <p className="text-sm font-black uppercase tracking-widest text-slate-400">Aucune alerte</p>
                                        </div>
                                    )}
                                </div>
                                <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100 space-y-2 h-fit">
                                    <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4">Filtres</h4>
                                    {['Tous', 'Actives', 'Résolues'].map(f => <FilterBtn key={f} label={f} active={alertFilter === f} onClick={() => setAlertFilter(f)} />)}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── RAPPORTS ── */}
                    {activeTab === 'Rapports' && (
                        <div className="space-y-8 animate-in fade-in duration-500">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-8 rounded-[3rem] shadow-sm border border-slate-100">
                                <h3 className="text-2xl font-black uppercase italic flex items-center gap-3"><FileText className="text-primary size-7" /> Rapports & Analytics</h3>
                                <button onClick={exportToPDF} className="bg-primary hover:bg-primary-dark text-white px-6 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all flex items-center gap-2 shadow-xl shadow-primary/20"><Download size={16} /> Exporter PDF</button>
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                                {[{ label: 'Total Élèves', value: students.length }, { label: 'Présents Auj.', value: report?.summary?.present || 0 }, { label: 'Absents Auj.', value: report?.summary?.absent || 0 }, { label: 'Alertes Act.', value: alerts.filter(a => a.status !== 'Résolu').length }].map((s, i) => (
                                    <div key={i} className="bg-white rounded-[2.5rem] p-6 shadow-sm border border-slate-100"><p className="text-4xl font-black text-slate-900">{s.value}</p><p className="text-[10px] font-black uppercase text-slate-400 mt-2 tracking-widest">{s.label}</p></div>
                                ))}
                            </div>
                            {attendance.length > 0 && <div className="bg-white rounded-[3rem] p-8 shadow-xl border border-white"><h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-6">Présence par classe</h4><AttendanceChart data={attendance} /></div>}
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
                                        <p className="text-[10px] text-slate-400 mb-4">Rayon de détection pour C3/C4</p>
                                        <div className="flex items-center gap-4">
                                            <input type="range" min="50" max="1000" step="50" className="flex-1 accent-primary" value={settings.geoRadius || 200} onChange={e => setSettings({ ...settings, geoRadius: parseInt(e.target.value) })} />
                                            <span className="text-sm font-black text-primary w-16 text-right">{settings.geoRadius || 200}m</span>
                                        </div>
                                    </SettingsSection>
                                    <SettingsSection title="Notifications" icon={<Smartphone size={18} />}>
                                        <ToggleSetting label="Alerte Retard automatique" isOn={!!settings.notifDelay} onClick={() => setSettings({ ...settings, notifDelay: !settings.notifDelay })} />
                                        <ToggleSetting label="Confirmation Bus" isOn={!!settings.notifBus} onClick={() => setSettings({ ...settings, notifBus: !settings.notifBus })} />
                                        <ToggleSetting label="Rapport Hebdomadaire" isOn={!!settings.notifReport} onClick={() => setSettings({ ...settings, notifReport: !settings.notifReport })} />
                                    </SettingsSection>
                                    <SettingsSection title="Fermetures" icon={<Calendar size={18} />}>
                                        <div className="space-y-3 mb-4 max-h-40 overflow-y-auto pr-2">
                                            {holidays.map(h => (
                                                <div key={h.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl">
                                                    <div><p className="text-xs font-black text-slate-800">{new Date(h.holiday_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</p><p className="text-[10px] text-slate-400">{h.description}</p></div>
                                                    <button onClick={() => handleDeleteHoliday(h.id)} className="text-slate-300 hover:text-rose-500 transition-colors"><Trash2 size={14} /></button>
                                                </div>
                                            ))}
                                            {holidays.length === 0 && <p className="text-[10px] text-slate-400 italic text-center py-4">Aucune fermeture</p>}
                                        </div>
                                        <div className="bg-slate-50 p-4 rounded-2xl space-y-3">
                                            <div className="grid grid-cols-2 gap-3">
                                                <input type="date" value={newHoliday.date} onChange={e => setNewHoliday({ ...newHoliday, date: e.target.value })} style={{ color: '#0f172a' }} className="w-full bg-white p-3 rounded-xl border border-slate-200 text-[11px] font-bold outline-none" />
                                                <input type="text" placeholder="Description" value={newHoliday.desc} onChange={e => setNewHoliday({ ...newHoliday, desc: e.target.value })} style={{ color: '#0f172a' }} className="w-full bg-white p-3 rounded-xl border border-slate-200 text-[11px] font-bold outline-none" />
                                            </div>
                                            <button onClick={handleAddHoliday} disabled={!newHoliday.date} className="w-full py-3 bg-slate-900 text-white rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-black transition-all disabled:opacity-50">Ajouter</button>
                                        </div>
                                    </SettingsSection>
                                    <div className="md:col-span-2">
                                        <SettingsSection title="Horaires par Classe et par Jour" icon={<Activity size={18} />}>
                                            {classes.length === 0 ? <p className="text-[10px] text-slate-400 italic text-center py-6">Créez d'abord des classes.</p>
                                                : <>
                                                    <NativeSelect value={selectedDayClass || ''} onChange={e => setSelectedDayClass(e.target.value ? parseInt(e.target.value) : null)}>
                                                        <option value="">Choisir une classe...</option>
                                                        {classes.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
                                                    </NativeSelect>
                                                    {selectedDayClass && (
                                                        <div className="overflow-x-auto mt-4">
                                                            <table className="w-full">
                                                                <thead><tr className="border-b border-slate-100">{['Jour', 'Ouvert', 'Matin Début', 'Matin Fin', 'A-M Début', 'A-M Fin'].map(h => <th key={h} className="px-3 py-3 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">{h}</th>)}</tr></thead>
                                                                <tbody className="divide-y divide-slate-50">
                                                                    {getDaySchedulesForClass(selectedDayClass).map(sch => (
                                                                        <tr key={sch.day_of_week} className={cn(!sch.is_open && "opacity-40")}>
                                                                            <td className="px-3 py-3 text-xs font-black uppercase text-slate-700">{DAY_LABELS[sch.day_of_week]}</td>
                                                                            <td className="px-3 py-3">
                                                                                <button onClick={() => updateDayScheduleField(selectedDayClass, sch.day_of_week, 'is_open', !sch.is_open)} className={cn("w-10 h-5 rounded-full p-0.5 transition-all duration-300", sch.is_open ? "bg-primary" : "bg-slate-200")}>
                                                                                    <div className={cn("size-4 bg-white rounded-full transition-transform duration-300", sch.is_open ? "translate-x-5" : "translate-x-0")}></div>
                                                                                </button>
                                                                            </td>
                                                                            {['morning_start', 'morning_end', 'afternoon_start', 'afternoon_end'].map(f => (
                                                                                <td key={f} className="px-3 py-3"><input type="time" value={sch[f] || ''} disabled={!sch.is_open} style={{ color: '#0f172a' }} onChange={e => updateDayScheduleField(selectedDayClass, sch.day_of_week, f, e.target.value)} className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold font-mono outline-none focus:bg-white disabled:opacity-50 disabled:cursor-not-allowed" /></td>
                                                                            ))}
                                                                        </tr>
                                                                    ))}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    )}
                                                </>}
                                        </SettingsSection>
                                    </div>
                                </div>
                            ) : <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin size-10 text-primary" /></div>}
                            <div className="flex justify-end pt-8">
                                <button onClick={handleSaveSettings} disabled={saving} className="px-10 py-5 bg-primary text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-primary/20 hover:bg-primary-dark transition-all flex items-center gap-2">
                                    {saving ? <Loader2 className="animate-spin size-4" /> : <Save size={16} />}
                                    {saving ? 'Enregistrement...' : 'Enregistrer'}
                                </button>
                            </div>
                            {saveSuccess && <div className="fixed bottom-10 right-10 bg-emerald-600 text-white px-8 py-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-5 duration-500 z-[100]"><CheckCircle2 size={20} /><span className="font-black text-[10px] uppercase tracking-widest">Sauvegardé !</span></div>}
                        </div>
                    )}
                </div>
            </main>

            {/* ── MODALS ── */}
            {showEnrollModal && <Modal><EnrollmentModal classes={classes} onClose={() => setShowEnrollModal(false)} onSuccess={() => { setShowEnrollModal(false); fetchStudents(); fetchClasses(); toast_('Élève enrôlé !', 'success'); }} /></Modal>}
            {showAssignModal && <Modal><AssignClassModal classes={classes} students={students} preSelected={assignTarget} onClose={() => { setShowAssignModal(false); setAssignTarget(null); }} onSuccess={() => { setShowAssignModal(false); setAssignTarget(null); fetchStudents(); fetchClasses(); toast_('Classe assignée !', 'success'); }} /></Modal>}
            {showAgentModal && <Modal><AgentModal agent={editAgent} onClose={() => setShowAgentModal(false)} onSuccess={() => { setShowAgentModal(false); fetchAgents(); toast_(editAgent ? 'Agent mis à jour.' : 'Agent créé.', 'success'); }} /></Modal>}
            {showClassModal && <Modal><ClassModal cls={editClass} onClose={() => setShowClassModal(false)} onSuccess={() => { setShowClassModal(false); fetchClasses(); toast_(editClass ? 'Classe mise à jour.' : 'Classe créée.', 'success'); }} /></Modal>}
            {reportStudent && (
                <Modal>
                    <div className="bg-white rounded-[3rem] p-10 max-w-md w-full shadow-2xl">
                        <div className="flex items-center justify-between mb-6"><h3 className="text-xl font-black uppercase tracking-tighter">{reportStudent.first_name} {reportStudent.last_name}</h3><button onClick={() => setReportStudent(null)} className="size-10 bg-slate-50 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-500"><X size={20} /></button></div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-slate-50 p-5 rounded-2xl text-center"><p className="text-[9px] text-slate-400 font-black uppercase">Classe</p><p className="text-lg font-black mt-1">{reportStudent.class_name || 'Non assigné'}</p></div>
                            <div className="bg-slate-50 p-5 rounded-2xl text-center"><p className="text-[9px] text-slate-400 font-black uppercase">Transport</p><p className="text-lg font-black mt-1">{reportStudent.transport_mode || '—'}</p></div>
                            <div className="col-span-2 bg-slate-50 p-5 rounded-2xl text-center"><p className="text-[9px] text-slate-400 font-black uppercase">Statut du jour</p><p className={cn("text-lg font-black mt-1", reportStudent.status === 'present' ? 'text-emerald-600' : reportStudent.status === 'en_transit' ? 'text-blue-600' : 'text-rose-600')}>{statusLabel(reportStudent.status)}</p></div>
                        </div>
                    </div>
                </Modal>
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

// ─── Modal wrapper ────────────────────────────────────────────────────────────
function Modal({ children }) {
    return <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-center justify-center p-4 overflow-y-auto">{children}</div>;
}

// ─── Class Modal ──────────────────────────────────────────────────────────────
function ClassModal({ cls, onClose, onSuccess }) {
    const [form, setForm] = useState({ nom: cls?.nom || '', niveau: cls?.niveau || '' });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.nom.trim()) { setError('Le nom est requis.'); return; }
        setLoading(true);
        try { if (cls) await schoolApi.updateClass(cls.id, form); else await schoolApi.createClass(form); onSuccess(); }
        catch (err) { setError(err.response?.data?.message || 'Erreur.'); }
        finally { setLoading(false); }
    };
    return (
        <div className="bg-white rounded-[3rem] p-10 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-300">
            <div className="flex items-center justify-between mb-8">
                <h3 className="text-xl font-black uppercase tracking-tighter italic">{cls ? 'Modifier la classe' : 'Nouvelle Classe'}</h3>
                <button onClick={onClose} className="size-10 bg-slate-50 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-500"><X size={20} /></button>
            </div>
            {error && <div className="mb-4 p-3 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-[10px] font-black uppercase flex items-center gap-2"><AlertCircle size={14} /> {error}</div>}
            <form onSubmit={handleSubmit} className="space-y-5">
                <AF label="Nom de la classe *" value={form.nom} onChange={v => setForm({ ...form, nom: v })} required placeholder="Ex: CM2-A, 6ème B..." />
                <AF label="Niveau (optionnel)" value={form.niveau} onChange={v => setForm({ ...form, niveau: v })} placeholder="Ex: Primaire, Collège..." />
                <div className="flex gap-3 pt-4">
                    <button type="button" onClick={onClose} className="flex-1 py-4 bg-slate-100 rounded-2xl font-black uppercase text-[11px] text-slate-400 hover:bg-slate-200 transition-all">Annuler</button>
                    <button type="submit" disabled={loading} className="flex-[2] py-4 bg-primary text-white rounded-2xl font-black uppercase text-[11px] shadow-xl shadow-primary/20 hover:bg-primary-dark transition-all flex items-center justify-center gap-2">
                        {loading ? <Loader2 className="animate-spin size-4" /> : <CheckCircle2 size={16} />}
                        {loading ? 'Enregistrement...' : (cls ? 'Mettre à jour' : 'Créer')}
                    </button>
                </div>
            </form>
        </div>
    );
}

// ─── Assign Class Modal ───────────────────────────────────────────────────────
function AssignClassModal({ classes, students, preSelected, onClose, onSuccess }) {
    const [selectedStudent, setSelectedStudent] = useState(preSelected?.studentId?.toString() || '');
    const [selectedClass, setSelectedClass] = useState(preSelected?.classId?.toString() || '');
    const [transport, setTransport] = useState('Uniquement privé (pas de bus)');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');

    // show all students in search mode, unassigned by default
    const displayStudents = search.trim()
        ? students.filter(s => `${s.first_name} ${s.last_name}`.toLowerCase().includes(search.toLowerCase()))
        : students.filter(s => !s.class_name);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!selectedStudent) { setError('Sélectionnez un élève.'); return; }
        if (!selectedClass) { setError('Sélectionnez une classe.'); return; }
        setLoading(true);
        try {
            const student = students.find(s => s.id === parseInt(selectedStudent));
            if (!student) throw new Error('Élève introuvable');

            // ── FIX: uuid may come from preSelected or from student object ──
            const uuid = student.uuid || preSelected?.studentUuid;
            if (!uuid) throw new Error('UUID de l\'élève introuvable. Rechargez la page et réessayez.');

            await schoolApi.linkChild({
                child_uuid: uuid,
                class_id: parseInt(selectedClass),
                transport_mode: transport,
            });
            onSuccess();
        } catch (err) { setError(err.response?.data?.message || err.message || "Erreur lors de l'assignation."); }
        finally { setLoading(false); }
    };

    const pickedStudent = students.find(s => s.id === parseInt(selectedStudent));
    const pickedClass = classes.find(c => c.id === parseInt(selectedClass));

    return (
        <div className="bg-white rounded-[3rem] p-10 max-w-lg w-full shadow-2xl animate-in zoom-in-95 duration-300 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between mb-8">
                <div><h3 className="text-xl font-black tracking-tighter uppercase italic">Assigner une Classe</h3><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Lier un élève à une classe</p></div>
                <button onClick={onClose} className="size-10 bg-slate-50 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-500 flex-shrink-0"><X size={20} /></button>
            </div>
            {error && <div className="mb-6 p-4 bg-rose-50 border border-rose-100 rounded-2xl flex items-center gap-3 text-rose-600"><AlertCircle size={18} /><p className="text-[10px] font-black uppercase">{error}</p></div>}
            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Student picker */}
                {preSelected?.studentId
                    ? (
                        <div className="flex items-center gap-4 p-4 bg-primary/5 rounded-[2rem] border border-primary/10">
                            <div className="size-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-black">{preSelected.studentName?.[0]}</div>
                            <div><p className="text-sm font-black uppercase tracking-tighter">{preSelected.studentName}</p><span className="text-[9px] font-black text-primary uppercase">Élève sélectionné</span></div>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <label className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1 block">Sélectionner un élève *</label>
                            <div className="relative">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 size-4 pointer-events-none z-10" />
                                <input type="text" placeholder="Chercher parmi tous les élèves..." value={search} onChange={e => setSearch(e.target.value)}
                                    style={{ color: '#0f172a' }} className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 pl-11 text-sm font-bold outline-none focus:bg-white focus:border-primary/30" />
                            </div>
                            {!search && <p className="text-[9px] text-slate-400 font-bold ml-1">Affichage des élèves sans classe — tapez pour chercher tous les élèves</p>}
                            <div className="border border-slate-200 rounded-2xl overflow-hidden max-h-48 overflow-y-auto">
                                {displayStudents.length === 0 && <p className="text-[10px] text-slate-400 italic text-center py-6">Aucun élève trouvé</p>}
                                {displayStudents.map(s => (
                                    <button key={s.id} type="button" onClick={() => setSelectedStudent(s.id.toString())}
                                        className={cn("w-full flex items-center gap-3 px-5 py-3 text-left transition-all hover:bg-slate-50 border-b border-slate-100 last:border-0", selectedStudent === s.id.toString() && "bg-primary/5 border-l-4 border-l-primary")}>
                                        <div className={cn("size-8 rounded-lg flex items-center justify-center text-white font-black text-xs flex-shrink-0", avatarColor(s.first_name))}>{s.first_name?.[0]}</div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-black uppercase tracking-tight text-slate-800 truncate">{s.first_name} {s.last_name}</p>
                                            <p className="text-[9px] text-slate-400 font-bold">{s.class_name ? `Actuel : ${s.class_name}` : 'Sans classe'}</p>
                                        </div>
                                        {selectedStudent === s.id.toString() && <CheckCircle2 size={16} className="text-primary flex-shrink-0" />}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )
                }

                {/* Class picker */}
                {preSelected?.classId
                    ? (
                        <div className="flex items-center gap-4 p-4 bg-blue-50 rounded-[2rem] border border-blue-200">
                            <div className="size-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-black text-xl">{preSelected.className?.[0]}</div>
                            <div><p className="text-sm font-black uppercase tracking-tighter text-blue-900">{preSelected.className}</p><span className="text-[9px] font-black text-blue-600 uppercase">Classe sélectionnée</span></div>
                        </div>
                    ) : (
                        <div className="space-y-1.5">
                            <label className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1 block">Classe de destination *</label>
                            <NativeSelect value={selectedClass} onChange={e => setSelectedClass(e.target.value)}>
                                <option value="">Choisir une classe...</option>
                                {classes.map(c => <option key={c.id} value={c.id}>{c.nom}{c.niveau ? ` (${c.niveau})` : ''}</option>)}
                            </NativeSelect>
                        </div>
                    )
                }

                {/* Transport */}
                <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1 block">Mode de Transport</label>
                    <NativeSelect value={transport} onChange={e => setTransport(e.target.value)}>
                        <option value="Uniquement privé (pas de bus)">Privé (sans bus)</option>
                        <option value="Bus scolaire">Bus scolaire</option>
                        <option value="Mixte">Mixte</option>
                    </NativeSelect>
                </div>

                {/* Preview */}
                {pickedStudent && pickedClass && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3">
                        <CheckCircle2 size={18} className="text-emerald-500 flex-shrink-0" />
                        <p className="text-[11px] font-black text-emerald-700 uppercase">{pickedStudent.first_name} {pickedStudent.last_name} → {pickedClass.nom}</p>
                    </div>
                )}

                <div className="flex gap-3 pt-2">
                    <button type="button" onClick={onClose} className="flex-1 py-5 bg-slate-100 text-slate-400 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-200 transition-all">Annuler</button>
                    <button type="submit" disabled={loading || !selectedStudent || !selectedClass}
                        className="flex-[2] py-5 bg-primary text-white rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-primary/20 hover:bg-primary-dark transition-all flex items-center justify-center gap-2 disabled:opacity-50">
                        {loading ? <Loader2 className="animate-spin size-5" /> : <><CheckCircle2 size={18} /> Assigner</>}
                    </button>
                </div>
            </form>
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
        try { const res = await schoolApi.getChildByToken(uuid); setChildData(res.data); setStep(2); }
        catch (err) { setError(err.response?.data?.message || 'QR Code non reconnu.'); }
        finally { setLoading(false); }
    };
    const handleSubmit = async () => {
        if (!form.class_id) { setError('Veuillez sélectionner une classe.'); return; }
        setLoading(true);
        try { await schoolApi.linkChild({ child_uuid: childData.uuid, class_id: form.class_id, transport_mode: form.transport_mode }); onSuccess(); }
        catch (err) { setError(err.response?.data?.message || "Erreur lors de l'enrôlement."); }
        finally { setLoading(false); }
    };
    return (
        <div className="bg-white rounded-[3rem] p-10 max-w-lg w-full shadow-2xl animate-in zoom-in-95 duration-300 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between mb-8">
                <div><h3 className="text-xl font-black tracking-tighter uppercase italic">Enrôlement via QR</h3><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Étape {step}/2</p></div>
                <button onClick={onClose} className="size-10 bg-slate-50 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-500 flex-shrink-0"><X size={20} /></button>
            </div>
            {error && <div className="mb-6 p-4 bg-rose-50 border border-rose-100 rounded-2xl flex items-center gap-3 text-rose-600"><AlertCircle size={18} /><p className="text-[10px] font-black uppercase">{error}</p></div>}
            {step === 1 ? (
                <div className="space-y-6">
                    <div className="aspect-square bg-slate-900 rounded-[2.5rem] overflow-hidden relative border-4 border-slate-900 shadow-2xl">
                        <Scanner onScan={(results) => results?.[0]?.rawValue && handleQrScan(results[0].rawValue)} components={{ audio: false, finder: false }} styles={{ container: { width: '100%', height: '100%' } }} />
                        {loading && <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-30"><Loader2 className="animate-spin size-12 text-white" /></div>}
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none"><div className="size-48 border-2 border-primary/50 rounded-3xl animate-pulse flex items-center justify-center"><QrCode className="text-white/20 size-24" /></div></div>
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
                    <div className="space-y-1.5"><label className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Classe *</label><NativeSelect value={form.class_id} onChange={e => setForm({ ...form, class_id: e.target.value })}><option value="">Sélectionner...</option>{classes.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</NativeSelect></div>
                    <div className="space-y-1.5"><label className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Transport</label><NativeSelect value={form.transport_mode} onChange={e => setForm({ ...form, transport_mode: e.target.value })}><option value="Uniquement privé (pas de bus)">Privé</option><option value="Bus scolaire">Bus scolaire</option><option value="Mixte">Mixte</option></NativeSelect></div>
                    <div className="flex gap-3 pt-4">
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
            if (agent) { const p = { ...form }; if (!p.password) delete p.password; await schoolApi.updateAgent(agent.id, p); }
            else { await schoolApi.createAgent(form); }
            onSuccess();
        } catch (err) { setError(err.response?.data?.message || 'Erreur.'); }
        finally { setLoading(false); }
    };
    return (
        <div className="bg-white rounded-[3rem] p-10 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-300 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between mb-8"><h3 className="text-xl font-black uppercase tracking-tighter italic">{agent ? "Modifier l'agent" : 'Nouvel Agent'}</h3><button onClick={onClose} className="size-10 bg-slate-50 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-500 flex-shrink-0"><X size={20} /></button></div>
            {error && <div className="mb-4 p-3 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-[10px] font-black uppercase flex items-center gap-2"><AlertCircle size={14} /> {error}</div>}
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4"><AF label="Nom" value={form.nom} onChange={v => setForm({ ...form, nom: v })} required /><AF label="Prénom" value={form.prenom} onChange={v => setForm({ ...form, prenom: v })} required /></div>
                <AF label="Email" type="email" value={form.email} onChange={v => setForm({ ...form, email: v })} required />
                <AF label="Téléphone" value={form.telephone} onChange={v => setForm({ ...form, telephone: v })} />
                <div className="space-y-1.5"><label className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Rôle</label><NativeSelect value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}><option value="surveillant">Agent de Sécurité</option><option value="admin_ecole">Admin</option><option value="chauffeur">Agent de Bus</option></NativeSelect></div>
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

// ─── Small helpers ────────────────────────────────────────────────────────────
function AF({ label, type = 'text', value, onChange, required, placeholder = '' }) {
    return (
        <div className="space-y-1.5">
            <label className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">{label}</label>
            <input type={type} value={value} onChange={e => onChange(e.target.value)} required={required} placeholder={placeholder}
                style={{ color: '#0f172a' }}
                className="w-full bg-slate-50 border-2 border-slate-200 rounded-2xl p-3.5 text-sm font-bold focus:bg-white focus:border-primary/30 outline-none transition-all" />
        </div>
    );
}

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
            <div className="flex justify-between items-start mb-6 relative z-10"><div className={cn("p-4 rounded-[1.25rem] text-white shadow-xl", color)}>{icon}</div><span className="text-[10px] font-black px-2 py-1 bg-slate-50 rounded-lg text-slate-400 uppercase tracking-tighter">{trend}</span></div>
            <div className="relative z-10"><h3 className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mb-1">{label}</h3><div className="flex items-baseline gap-2"><p className="text-4xl font-black text-slate-900 tracking-tighter">{value}</p><p className="text-xs font-bold text-slate-400">{sub}</p></div></div>
        </div>
    );
}
function ActivityItem({ name, action, time, class: cls, status, time_status }) {
    const isLate = time_status === 'LATE';
    return (
        <div className="flex items-center gap-4 group hover:translate-x-2 transition-transform">
            <div className={cn("size-12 rounded-2xl flex items-center justify-center font-black border-2 border-white shadow-md", isLate ? 'bg-orange-500 text-white' : status === 'success' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600')}>{name?.[0] || '?'}</div>
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2"><p className="text-sm font-black text-slate-900 truncate uppercase tracking-tighter">{name}</p>{isLate && <span className="bg-orange-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full uppercase animate-pulse">Retard</span>}</div>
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
                <div className="flex gap-5"><div className={cn("size-14 rounded-2xl flex items-center justify-center shadow-lg", resolved ? "bg-slate-200 text-slate-400" : isCritical ? "bg-rose-500 text-white" : "bg-amber-500 text-white")}><Shield size={28} /></div>
                    <div><h4 className="text-lg font-black tracking-tighter uppercase italic">{alert.type_alerte?.replace(/_/g, ' ') || 'Alerte'}</h4><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">{alert.prenom_enfant} {alert.nom_enfant} • {new Date(alert.created_at).toLocaleString('fr-FR')}</p></div></div>
                {!resolved && <button onClick={onResolve} className="px-6 py-3 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-500 transition-all flex-shrink-0">Résoudre</button>}
            </div>
            {alert.description && <p className="text-xs font-bold text-slate-500 leading-relaxed">{alert.description}</p>}
        </div>
    );
}
function SettingsSection({ title, icon, children }) {
    return (
        <div className="bg-white rounded-[2.5rem] p-8 shadow-xl border border-white space-y-6">
            <h4 className="flex items-center gap-3 text-xs font-black uppercase tracking-[0.2em] text-slate-800"><div className="size-8 rounded-xl bg-slate-900 text-white flex items-center justify-center">{icon}</div>{title}</h4>
            <div className="space-y-4">{children}</div>
        </div>
    );
}
function SettingField({ label, value, onChange, type = 'text' }) {
    return (
        <div><label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1 block mb-1">{label}</label>
            <input type={type} value={value} onChange={e => onChange(e.target.value)} style={{ color: '#0f172a' }}
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-[13px] font-bold outline-none focus:bg-white focus:border-primary/30 focus:shadow-md transition-all" /></div>
    );
}
function ToggleSetting({ label, isOn, onClick }) {
    return (
        <div className="flex items-center justify-between p-1"><span className="text-[11px] font-bold text-slate-600">{label}</span>
            <button onClick={onClick} className={cn("w-12 h-6 rounded-full p-1 transition-all duration-300", isOn ? "bg-primary" : "bg-slate-200")}><div className={cn("size-4 bg-white rounded-full transition-transform duration-300", isOn ? "translate-x-6" : "translate-x-0")}></div></button></div>
    );
}
function FilterBtn({ label, active = false, onClick }) {
    return <button onClick={onClick} className={cn("w-full py-4 text-left px-5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all mb-1", active ? "bg-primary text-white shadow-lg" : "bg-slate-50 text-slate-400 hover:bg-slate-100")}>{label}</button>;
}