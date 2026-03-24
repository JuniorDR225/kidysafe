import { useState, useEffect } from 'react';
import {
    Shield, LogOut, Plus, Trash2, Search, Building2,
    Users, CheckCircle2, AlertCircle, Loader2, X, Star,
    RefreshCcw, Phone, Mail, Key, Calendar, Menu, ChevronRight,
    TrendingUp, Globe, Copy, Check, MoreVertical, Eye, EyeOff
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { superAdminApi } from '../../api';

function cn(...c) { return c.filter(Boolean).join(' '); }

// ─── Copy to clipboard helper ─────────────────────────────────────────────────
function CopyBadge({ text }) {
    const [copied, setCopied] = useState(false);
    const handleCopy = (e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
    };
    return (
        <button onClick={handleCopy} className="flex items-center gap-1.5 font-mono text-[10px] bg-white/5 hover:bg-white/10 border border-white/10 px-2.5 py-1.5 rounded-lg text-white/40 hover:text-white/70 transition-all group max-w-[140px]">
            <span className="truncate">{text?.substring(0, 12)}…</span>
            {copied ? <Check size={10} className="text-emerald-400 flex-shrink-0" /> : <Copy size={10} className="flex-shrink-0 opacity-0 group-hover:opacity-100" />}
        </button>
    );
}

export default function SuperAdminDashboard() {
    const navigate = useNavigate();
    const [etabs, setEtabs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [detailTarget, setDetailTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [toast, setToast] = useState(null);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [viewMode, setViewMode] = useState('table'); // 'table' | 'cards'

    useEffect(() => { fetchEtabs(); }, []);

    const fetchEtabs = async () => {
        setLoading(true);
        try {
            const res = await superAdminApi.getEtablissements();
            setEtabs(res.data);
            setError(null);
        } catch { setError('Impossible de charger les établissements.'); }
        finally { setLoading(false); }
    };

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            await superAdminApi.deleteEtablissement(deleteTarget.id);
            setEtabs(prev => prev.filter(e => e.id !== deleteTarget.id));
            showToast('Établissement supprimé.', 'success');
        } catch (err) { showToast(err.response?.data?.message || 'Erreur suppression.', 'error'); }
        finally { setDeleting(false); setDeleteTarget(null); }
    };

    const showToast = (message, type) => { setToast({ message, type }); setTimeout(() => setToast(null), 4000); };
    const handleLogout = () => { localStorage.removeItem('sc_token'); localStorage.removeItem('sc_user'); navigate('/superadmin/login'); };

    const filtered = etabs.filter(e =>
        e.nom?.toLowerCase().includes(search.toLowerCase()) ||
        e.email?.toLowerCase().includes(search.toLowerCase()) ||
        e.adresse?.toLowerCase().includes(search.toLowerCase())
    );

    const totalAgents = etabs.reduce((a, e) => a + (e.nb_agents || 0), 0);

    const stats = [
        { label: 'Établissements', value: etabs.length, icon: <Building2 size={22} />, gradient: 'from-violet-600 to-indigo-600', glow: 'shadow-violet-600/30' },
        { label: 'Total Agents', value: totalAgents, icon: <Users size={22} />, gradient: 'from-blue-600 to-cyan-500', glow: 'shadow-blue-600/30' },
        { label: 'Actifs', value: etabs.length, icon: <TrendingUp size={22} />, gradient: 'from-emerald-600 to-teal-500', glow: 'shadow-emerald-600/30' },
    ];

    return (
        <div className="min-h-screen bg-[#08090d] text-white font-sans flex overflow-hidden">

            {/* ── Overlay mobile ── */}
            <div className={cn("fixed inset-0 bg-black/70 backdrop-blur-sm z-[60] lg:hidden transition-opacity duration-300",
                sidebarOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none")}
                onClick={() => setSidebarOpen(false)} />

            {/* ── Sidebar ── */}
            <aside className={cn(
                "w-72 flex flex-col fixed top-0 h-screen z-[70] transition-transform duration-300 lg:translate-x-0",
                "bg-gradient-to-b from-slate-900 to-slate-950 border-r border-white/5",
                sidebarOpen ? "translate-x-0" : "-translate-x-full"
            )}>
                {/* Logo */}
                <div className="p-7 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <div className="bg-gradient-to-br from-violet-600 to-blue-600 p-2.5 rounded-xl shadow-xl shadow-violet-600/40">
                                <Shield className="size-5 text-white" />
                            </div>
                            <div className="absolute -top-1 -right-1 bg-amber-400 rounded-full p-0.5">
                                <Star size={7} className="text-amber-900 fill-amber-900" />
                            </div>
                        </div>
                        <div>
                            <h1 className="text-lg font-black tracking-tighter italic text-white">KIDYSAFE</h1>
                            <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/25">Super Admin</p>
                        </div>
                    </div>
                    <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-white/30 hover:text-white p-1.5 hover:bg-white/10 rounded-lg transition-all"><X size={18} /></button>
                </div>

                {/* Nav */}
                <nav className="flex-1 px-4 pt-2">
                    <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/20 px-4 mb-3">Navigation</p>
                    <div className="flex items-center gap-3 px-4 py-3.5 bg-violet-600/15 border border-violet-500/20 rounded-2xl text-violet-300">
                        <Building2 size={17} />
                        <span className="text-[11px] font-black uppercase tracking-widest">Établissements</span>
                        <div className="ml-auto bg-violet-600/30 text-violet-200 text-[9px] font-black px-2 py-0.5 rounded-full">{etabs.length}</div>
                    </div>
                </nav>

                {/* Footer sidebar */}
                <div className="p-5 border-t border-white/5 space-y-2">
                    <div className="px-4 py-3 rounded-2xl bg-white/3 border border-white/5">
                        <p className="text-[9px] font-black uppercase tracking-widest text-white/25">Session active</p>
                        <p className="text-xs font-bold text-white/50 mt-0.5">Super Administrateur</p>
                    </div>
                    <button onClick={handleLogout} className="flex items-center gap-3 text-white/30 hover:text-rose-400 transition-all px-4 py-3 w-full hover:bg-rose-500/10 rounded-2xl">
                        <LogOut size={16} />
                        <span className="text-[10px] font-black uppercase tracking-widest">Déconnexion</span>
                    </button>
                </div>
            </aside>

            {/* ── Main ── */}
            <main className="flex-1 lg:ml-72 flex flex-col min-h-screen overflow-hidden">

                {/* Top bar */}
                <header className="sticky top-0 z-40 bg-[#08090d]/80 backdrop-blur-xl border-b border-white/5 px-4 lg:px-8 h-16 flex items-center justify-between flex-shrink-0">
                    <div className="flex items-center gap-4">
                        <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 text-white/40 hover:text-white hover:bg-white/10 rounded-xl transition-all">
                            <Menu size={22} />
                        </button>
                        <div>
                            <h2 className="text-base lg:text-lg font-black tracking-tighter text-white">Console <span className="text-violet-400">Centrale</span></h2>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button onClick={fetchEtabs} className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white/40 hover:text-white transition-all">
                            <RefreshCcw size={16} className={loading ? 'animate-spin' : ''} />
                        </button>
                        <button onClick={() => setShowCreateModal(true)}
                            className="flex items-center gap-2 bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white px-4 py-2.5 rounded-xl font-black uppercase tracking-widest text-[10px] shadow-xl shadow-violet-600/25 transition-all">
                            <Plus size={14} />
                            <span className="hidden sm:inline">Nouvel Établissement</span>
                            <span className="sm:hidden">Nouveau</span>
                        </button>
                    </div>
                </header>

                {/* Scrollable content */}
                <div className="flex-1 overflow-y-auto p-4 lg:p-8 space-y-6">

                    {/* Stats */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {stats.map((s, i) => (
                            <div key={i} className="bg-white/4 border border-white/8 rounded-[1.75rem] p-5 hover:bg-white/6 transition-all group">
                                <div className="flex items-center justify-between mb-4">
                                    <div className={cn('p-3 rounded-xl bg-gradient-to-br text-white shadow-xl', s.gradient, s.glow)}>{s.icon}</div>
                                    <ChevronRight size={14} className="text-white/20 group-hover:text-white/50 transition-all group-hover:translate-x-1" />
                                </div>
                                <p className="text-3xl font-black text-white">{s.value}</p>
                                <p className="text-[10px] font-black uppercase tracking-widest text-white/30 mt-1">{s.label}</p>
                            </div>
                        ))}
                    </div>

                    {/* Search + controls */}
                    <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                        <div className="relative flex-1">
                            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/25 pointer-events-none" />
                            <input type="text" placeholder="Rechercher par nom, email, adresse..." value={search} onChange={e => setSearch(e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-11 text-sm font-bold text-white placeholder:text-white/20 outline-none focus:border-violet-500/40 focus:bg-white/7 transition-all" />
                            {search && <button onClick={() => setSearch('')} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60"><X size={14} /></button>}
                        </div>
                        <div className="flex bg-white/5 border border-white/10 rounded-xl overflow-hidden flex-shrink-0">
                            <button onClick={() => setViewMode('table')} className={cn("px-4 py-3 text-[10px] font-black uppercase tracking-widest transition-all", viewMode === 'table' ? "bg-violet-600 text-white" : "text-white/30 hover:text-white/60")}>Tableau</button>
                            <button onClick={() => setViewMode('cards')} className={cn("px-4 py-3 text-[10px] font-black uppercase tracking-widest transition-all", viewMode === 'cards' ? "bg-violet-600 text-white" : "text-white/30 hover:text-white/60")}>Cartes</button>
                        </div>
                        <span className="text-[10px] font-black text-white/25 uppercase flex-shrink-0 self-center hidden sm:block">{filtered.length} résultat{filtered.length !== 1 ? 's' : ''}</span>
                    </div>

                    {/* Content */}
                    {loading ? (
                        <div className="flex items-center justify-center py-32">
                            <div className="text-center space-y-4">
                                <Loader2 className="animate-spin size-12 text-violet-500 mx-auto" />
                                <p className="text-[10px] font-black uppercase tracking-widest text-white/25">Chargement...</p>
                            </div>
                        </div>
                    ) : error ? (
                        <div className="bg-rose-500/8 border border-rose-500/20 rounded-[2rem] p-12 text-center">
                            <AlertCircle size={36} className="text-rose-400 mx-auto mb-4" />
                            <p className="text-sm font-black uppercase text-rose-400 mb-4">{error}</p>
                            <button onClick={fetchEtabs} className="px-6 py-3 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">Réessayer</button>
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="bg-white/3 border border-white/8 rounded-[2rem] p-16 text-center flex flex-col items-center gap-4">
                            <div className="size-16 bg-white/5 rounded-2xl flex items-center justify-center"><Building2 size={32} className="text-white/20" /></div>
                            <p className="text-sm font-black uppercase text-white/25">{search ? 'Aucun résultat pour "' + search + '"' : 'Aucun établissement'}</p>
                            {!search && <button onClick={() => setShowCreateModal(true)} className="flex items-center gap-2 px-6 py-3 bg-violet-600/20 hover:bg-violet-600/30 text-violet-300 border border-violet-500/20 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"><Plus size={14} /> Créer le premier</button>}
                        </div>
                    ) : viewMode === 'cards' ? (
                        /* ── CARDS VIEW ── */
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                            {filtered.map(etab => (
                                <div key={etab.id} className="bg-white/4 border border-white/8 rounded-[1.75rem] overflow-hidden hover:border-violet-500/20 hover:bg-white/6 transition-all group">
                                    <div className="h-1 bg-gradient-to-r from-violet-600 to-blue-500"></div>
                                    <div className="p-5">
                                        <div className="flex items-start justify-between mb-4">
                                            <div className="flex items-center gap-3">
                                                <div className="size-11 bg-gradient-to-br from-violet-600 to-blue-600 rounded-xl flex items-center justify-center text-white font-black text-lg shadow-lg shadow-violet-600/30">{etab.nom?.[0] || 'E'}</div>
                                                <div>
                                                    <p className="text-sm font-black text-white uppercase tracking-tighter leading-tight">{etab.nom}</p>
                                                    <p className="text-[9px] text-white/30 font-bold mt-0.5">{etab.adresse || 'Adresse non définie'}</p>
                                                </div>
                                            </div>
                                            <button onClick={() => setDeleteTarget(etab)} className="p-1.5 text-white/15 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all opacity-0 group-hover:opacity-100">
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                        <div className="space-y-2 mb-4">
                                            <div className="flex items-center gap-2 text-[10px] text-white/35 font-bold"><Mail size={10} className="flex-shrink-0" /><span className="truncate">{etab.email || '—'}</span></div>
                                            {etab.telephone && <div className="flex items-center gap-2 text-[10px] text-white/35 font-bold"><Phone size={10} className="flex-shrink-0" />{etab.telephone}</div>}
                                        </div>
                                        <div className="flex items-center justify-between pt-3 border-t border-white/5">
                                            <div className="flex items-center gap-1.5">
                                                <div className="size-6 bg-blue-500/15 rounded-lg flex items-center justify-center"><Users size={11} className="text-blue-400" /></div>
                                                <span className="text-xs font-black text-white/60">{etab.nb_agents || 0} agent{(etab.nb_agents || 0) !== 1 ? 's' : ''}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 text-[9px] text-white/25 font-bold">
                                                <Calendar size={10} />
                                                {etab.created_at ? new Date(etab.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: '2-digit' }) : '—'}
                                            </div>
                                        </div>
                                        {etab.api_key && (
                                            <div className="mt-3 pt-3 border-t border-white/5">
                                                <CopyBadge text={etab.api_key} />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        /* ── TABLE VIEW (responsive) ── */
                        <div className="bg-white/4 border border-white/8 rounded-[2rem] overflow-hidden">
                            {/* Desktop table */}
                            <div className="hidden md:block overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="border-b border-white/5">
                                            {['Établissement', 'Contact', 'API Key', 'Agents', 'Inscrit le', ''].map(h => (
                                                <th key={h} className="px-6 py-4 text-left text-[9px] font-black text-white/25 uppercase tracking-[0.2em]">{h}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/4">
                                        {filtered.map(etab => (
                                            <tr key={etab.id} className="hover:bg-white/3 transition-colors group">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="size-9 bg-gradient-to-br from-violet-600 to-blue-600 rounded-xl flex items-center justify-center text-white font-black text-sm shadow-md flex-shrink-0">{etab.nom?.[0] || 'E'}</div>
                                                        <div>
                                                            <p className="text-sm font-black text-white uppercase tracking-tighter">{etab.nom}</p>
                                                            <p className="text-[9px] text-white/25 font-bold mt-0.5">{etab.adresse || '—'}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="space-y-1">
                                                        <div className="flex items-center gap-1.5 text-[10px] text-white/35 font-bold"><Mail size={9} /><span className="truncate max-w-[140px]">{etab.email || '—'}</span></div>
                                                        <div className="flex items-center gap-1.5 text-[10px] text-white/35 font-bold"><Phone size={9} />{etab.telephone || '—'}</div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4"><CopyBadge text={etab.api_key || '—'} /></td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <div className="size-7 bg-blue-500/15 rounded-lg flex items-center justify-center"><Users size={12} className="text-blue-400" /></div>
                                                        <span className="text-sm font-black text-white">{etab.nb_agents || 0}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="text-[10px] text-white/25 font-bold">
                                                        {etab.created_at ? new Date(etab.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: '2-digit' }) : '—'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <button onClick={() => setDeleteTarget(etab)} className="p-2 text-white/15 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-all opacity-0 group-hover:opacity-100">
                                                        <Trash2 size={15} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Mobile list */}
                            <div className="md:hidden divide-y divide-white/5">
                                {filtered.map(etab => (
                                    <div key={etab.id} className="p-4 hover:bg-white/3 transition-colors">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3 flex-1 min-w-0">
                                                <div className="size-10 bg-gradient-to-br from-violet-600 to-blue-600 rounded-xl flex items-center justify-center text-white font-black flex-shrink-0">{etab.nom?.[0] || 'E'}</div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-black text-white uppercase tracking-tighter truncate">{etab.nom}</p>
                                                    <p className="text-[10px] text-white/30 font-bold truncate">{etab.email}</p>
                                                    <div className="flex items-center gap-3 mt-1.5">
                                                        <span className="flex items-center gap-1 text-[9px] text-blue-400 font-bold"><Users size={9} />{etab.nb_agents || 0}</span>
                                                        <span className="text-[9px] text-white/25 font-bold">{etab.created_at ? new Date(etab.created_at).toLocaleDateString('fr-FR') : '—'}</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <button onClick={() => setDeleteTarget(etab)} className="p-2 text-white/20 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-all flex-shrink-0">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </main>

            {/* ── Create Modal ── */}
            {showCreateModal && (
                <CreateEtabModal
                    onClose={() => setShowCreateModal(false)}
                    onSuccess={() => { setShowCreateModal(false); fetchEtabs(); showToast('Établissement créé !', 'success'); }}
                    onError={(msg) => showToast(msg, 'error')}
                />
            )}

            {/* ── Delete Confirm ── */}
            {deleteTarget && (
                <div className="fixed inset-0 bg-black/75 backdrop-blur-md z-[100] flex items-center justify-center p-4">
                    <div className="bg-slate-900 border border-white/10 rounded-[2rem] p-8 max-w-sm w-full animate-in zoom-in-95 duration-300">
                        <div className="size-14 bg-rose-500/10 border border-rose-500/20 rounded-2xl flex items-center justify-center mx-auto mb-5">
                            <Trash2 size={24} className="text-rose-400" />
                        </div>
                        <h3 className="text-lg font-black text-white text-center uppercase tracking-tighter mb-2">Supprimer ?</h3>
                        <p className="text-sm text-white/35 text-center mb-6 leading-relaxed">
                            Vous allez supprimer <strong className="text-white">{deleteTarget.nom}</strong> et tous ses agents. Irréversible.
                        </p>
                        <div className="flex gap-3">
                            <button onClick={() => setDeleteTarget(null)} className="flex-1 py-3.5 bg-white/5 hover:bg-white/10 text-white/50 rounded-2xl font-black uppercase tracking-widest text-[11px] transition-all">Annuler</button>
                            <button onClick={handleDelete} disabled={deleting}
                                className="flex-1 py-3.5 bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white rounded-2xl font-black uppercase tracking-widest text-[11px] transition-all flex items-center justify-center gap-2">
                                {deleting ? <Loader2 className="animate-spin size-4" /> : <Trash2 size={14} />}
                                {deleting ? 'Suppression...' : 'Supprimer'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Toast ── */}
            {toast && (
                <div className={cn('fixed bottom-6 right-4 left-4 sm:left-auto sm:right-6 sm:w-auto z-[200] px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-4 duration-500 border',
                    toast.type === 'success' ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-rose-600 border-rose-500 text-white')}>
                    {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                    <span className="text-[11px] font-black uppercase tracking-widest">{toast.message}</span>
                </div>
            )}
        </div>
    );
}

// ─── Create Modal ─────────────────────────────────────────────────────────────
function CreateEtabModal({ onClose, onSuccess, onError }) {
    const [step, setStep] = useState(1); // 2-step form
    const [form, setForm] = useState({
        nom: '', adresse: '', telephone: '', email: '',
        admin_nom: '', admin_prenom: '', admin_email: '',
        admin_password: '', admin_telephone: '',
    });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({});
    const [showPwd, setShowPwd] = useState(false);

    const validateStep1 = () => {
        const e = {};
        if (!form.nom.trim()) e.nom = 'Requis';
        if (!form.email.trim()) e.email = 'Requis';
        return e;
    };
    const validateStep2 = () => {
        const e = {};
        if (!form.admin_nom.trim()) e.admin_nom = 'Requis';
        if (!form.admin_prenom.trim()) e.admin_prenom = 'Requis';
        if (!form.admin_email.trim()) e.admin_email = 'Requis';
        if (!form.admin_password || form.admin_password.length < 6) e.admin_password = 'Min. 6 caractères';
        return e;
    };

    const handleNext = () => {
        const v = validateStep1();
        if (Object.keys(v).length > 0) { setErrors(v); return; }
        setErrors({}); setStep(2);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const v = validateStep2();
        if (Object.keys(v).length > 0) { setErrors(v); return; }
        setLoading(true);
        try {
            await superAdminApi.createEtablissement(form);
            onSuccess();
        } catch (err) { onError(err.response?.data?.message || 'Erreur lors de la création.'); }
        finally { setLoading(false); }
    };

    const f = (key) => ({
        value: form[key],
        onChange: e => { setForm({ ...form, [key]: e.target.value }); setErrors({ ...errors, [key]: '' }); }
    });

    return (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md z-[100] flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-slate-900 border border-white/10 rounded-[2rem] w-full max-w-xl my-4 animate-in zoom-in-95 duration-300">

                {/* Modal header */}
                <div className="px-8 pt-8 pb-0 flex items-center justify-between">
                    <div>
                        <h3 className="text-xl font-black text-white uppercase tracking-tighter italic">Nouvel Établissement</h3>
                        <p className="text-[9px] font-bold text-white/25 uppercase tracking-widest mt-0.5">Étape {step}/2 — {step === 1 ? "Infos établissement" : "Compte administrateur"}</p>
                    </div>
                    <button onClick={onClose} className="size-9 bg-white/5 rounded-full flex items-center justify-center text-white/30 hover:text-rose-400 hover:bg-rose-500/10 transition-all"><X size={18} /></button>
                </div>

                {/* Step indicator */}
                <div className="px-8 pt-5 pb-0">
                    <div className="flex gap-2">
                        <div className={cn("h-1 flex-1 rounded-full transition-all duration-500", step >= 1 ? "bg-violet-500" : "bg-white/10")}></div>
                        <div className={cn("h-1 flex-1 rounded-full transition-all duration-500", step >= 2 ? "bg-violet-500" : "bg-white/10")}></div>
                    </div>
                </div>

                <div className="p-8">
                    {step === 1 ? (
                        /* ── STEP 1: Établissement ── */
                        <div className="space-y-5 animate-in slide-in-from-right-4 duration-300">
                            <div className="flex items-center gap-3 p-4 bg-violet-600/10 border border-violet-500/20 rounded-2xl">
                                <div className="size-8 bg-gradient-to-br from-violet-600 to-blue-600 rounded-xl flex items-center justify-center flex-shrink-0"><Building2 size={15} className="text-white" /></div>
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-widest text-violet-300">Établissement scolaire</p>
                                    <p className="text-[9px] text-white/30 font-bold">Renseignez les coordonnées de l'école</p>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="sm:col-span-2"><DarkField label="Nom de l'école *" error={errors.nom} {...f('nom')} placeholder="EPP Les Palmiers" /></div>
                                <DarkField label="Email officiel *" error={errors.email} type="email" {...f('email')} placeholder="direction@ecole.ci" />
                                <DarkField label="Téléphone" {...f('telephone')} placeholder="+225 07 00 00 00" />
                                <div className="sm:col-span-2"><DarkField label="Adresse" {...f('adresse')} placeholder="Abidjan, Cocody, Riviera..." /></div>
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={onClose} className="flex-1 py-4 bg-white/5 hover:bg-white/8 text-white/40 rounded-2xl font-black uppercase text-[11px] tracking-widest transition-all">Annuler</button>
                                <button type="button" onClick={handleNext} className="flex-[2] py-4 bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white rounded-2xl font-black uppercase text-[11px] tracking-widest shadow-xl shadow-violet-600/25 transition-all flex items-center justify-center gap-2">
                                    Suivant <ChevronRight size={14} />
                                </button>
                            </div>
                        </div>
                    ) : (
                        /* ── STEP 2: Admin ── */
                        <form onSubmit={handleSubmit} className="space-y-5 animate-in slide-in-from-right-4 duration-300">
                            <div className="flex items-center gap-3 p-4 bg-emerald-600/10 border border-emerald-500/20 rounded-2xl">
                                <div className="size-8 bg-gradient-to-br from-emerald-600 to-teal-600 rounded-xl flex items-center justify-center flex-shrink-0"><Users size={15} className="text-white" /></div>
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-300">Compte Administrateur</p>
                                    <p className="text-[9px] text-white/30 font-bold">Ce compte gérera l'école sur KidySafe</p>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <DarkField label="Nom *" error={errors.admin_nom} {...f('admin_nom')} placeholder="DUPONT" />
                                <DarkField label="Prénom *" error={errors.admin_prenom} {...f('admin_prenom')} placeholder="Jean" />
                                <DarkField label="Email admin *" error={errors.admin_email} type="email" {...f('admin_email')} placeholder="admin@ecole.ci" />
                                <DarkField label="Téléphone" {...f('admin_telephone')} placeholder="+225 07 00 00 00" />
                                <div className="sm:col-span-2">
                                    <DarkField label="Mot de passe *" error={errors.admin_password} type={showPwd ? 'text' : 'password'} {...f('admin_password')} placeholder="Minimum 6 caractères"
                                        suffix={<button type="button" onClick={() => setShowPwd(!showPwd)} className="text-white/25 hover:text-white/60 transition-all">{showPwd ? <EyeOff size={15} /> : <Eye size={15} />}</button>} />
                                </div>
                            </div>
                            {/* Summary */}
                            <div className="p-4 bg-white/3 border border-white/8 rounded-2xl space-y-2">
                                <p className="text-[9px] font-black uppercase tracking-widest text-white/25 mb-3">Récapitulatif</p>
                                <div className="flex items-center justify-between"><span className="text-[10px] text-white/30 font-bold">École</span><span className="text-[10px] font-black text-white">{form.nom}</span></div>
                                <div className="flex items-center justify-between"><span className="text-[10px] text-white/30 font-bold">Email école</span><span className="text-[10px] font-black text-white/70">{form.email}</span></div>
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => { setStep(1); setErrors({}); }} className="flex-1 py-4 bg-white/5 hover:bg-white/8 text-white/40 rounded-2xl font-black uppercase text-[11px] tracking-widest transition-all">Retour</button>
                                <button type="submit" disabled={loading}
                                    className="flex-[2] py-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white rounded-2xl font-black uppercase text-[11px] tracking-widest shadow-xl shadow-emerald-600/25 transition-all flex items-center justify-center gap-2">
                                    {loading ? <Loader2 className="animate-spin size-4" /> : <CheckCircle2 size={15} />}
                                    {loading ? 'Création...' : 'Créer'}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}

// ─── Dark field ───────────────────────────────────────────────────────────────
function DarkField({ label, error, type = 'text', value, onChange, placeholder, suffix }) {
    return (
        <div className="space-y-1.5">
            <label className="text-[9px] font-black uppercase tracking-[0.2em] text-white/25 ml-1">{label}</label>
            <div className="relative">
                <input type={type} value={value} onChange={onChange} placeholder={placeholder}
                    className={cn('w-full bg-white/5 border rounded-xl p-3.5 text-sm font-bold text-white placeholder:text-white/15 outline-none transition-all',
                        suffix ? 'pr-10' : '',
                        error ? 'border-rose-500/50 focus:border-rose-500 bg-rose-500/5' : 'border-white/10 focus:border-violet-500/40 focus:bg-white/7')} />
                {suffix && <div className="absolute right-3.5 top-1/2 -translate-y-1/2">{suffix}</div>}
            </div>
            {error && <p className="text-[9px] text-rose-400 font-black uppercase ml-1 flex items-center gap-1"><AlertCircle size={9} />{error}</p>}
        </div>
    );
}