import { useState, useEffect } from 'react';
import {
    Shield, LogOut, Plus, Trash2, Eye, Search, Building2,
    Users, CheckCircle2, AlertCircle, Loader2, X, Star,
    RefreshCcw, Globe, Phone, Mail, Key, Calendar
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { superAdminApi } from '../../api';

function cn(...c) { return c.filter(Boolean).join(' '); }

export default function SuperAdminDashboard() {
    const navigate = useNavigate();
    const [etabs, setEtabs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [toast, setToast] = useState(null);

    useEffect(() => { fetchEtabs(); }, []);

    const fetchEtabs = async () => {
        setLoading(true);
        try {
            const res = await superAdminApi.getEtablissements();
            setEtabs(res.data);
            setError(null);
        } catch (err) {
            setError('Impossible de charger les établissements.');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            await superAdminApi.deleteEtablissement(deleteTarget.id);
            setEtabs(prev => prev.filter(e => e.id !== deleteTarget.id));
            showToast('Établissement supprimé avec succès.', 'success');
        } catch (err) {
            showToast(err.response?.data?.message || 'Erreur lors de la suppression.', 'error');
        } finally {
            setDeleting(false);
            setDeleteTarget(null);
        }
    };

    const showToast = (message, type) => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 4000);
    };

    const handleLogout = () => {
        localStorage.removeItem('sc_token');
        localStorage.removeItem('sc_user');
        navigate('/superadmin/login');
    };

    const filtered = etabs.filter(e =>
        e.nom?.toLowerCase().includes(search.toLowerCase()) ||
        e.email?.toLowerCase().includes(search.toLowerCase())
    );

    const stats = [
        { label: 'Établissements', value: etabs.length, icon: <Building2 size={20} />, color: 'from-violet-600 to-violet-400' },
        { label: 'Total Agents', value: etabs.reduce((a, e) => a + (e.nb_agents || 0), 0), icon: <Users size={20} />, color: 'from-blue-600 to-blue-400' },
        { label: 'Actifs', value: etabs.length, icon: <CheckCircle2 size={20} />, color: 'from-emerald-600 to-emerald-400' },
    ];

    return (
        <div className="min-h-screen bg-slate-950 text-white font-sans">
            {/* Sidebar */}
            <aside className="fixed left-0 top-0 h-full w-72 bg-black/40 backdrop-blur-xl border-r border-white/5 flex flex-col z-40">
                <div className="p-8 flex items-center gap-3">
                    <div className="relative">
                        <div className="bg-gradient-to-br from-violet-600 to-blue-600 p-2 rounded-xl shadow-lg">
                            <Shield className="size-6 text-white" />
                        </div>
                        <div className="absolute -top-1 -right-1 bg-amber-400 rounded-full p-0.5">
                            <Star size={8} className="text-amber-900 fill-amber-900" />
                        </div>
                    </div>
                    <div>
                        <h1 className="text-xl font-black tracking-tighter italic text-white">KIDYSAFE</h1>
                        <p className="text-[9px] font-black uppercase tracking-[0.2em] text-white/30">Super Admin</p>
                    </div>
                </div>

                <nav className="flex-1 px-4 space-y-1">
                    <div className="flex items-center gap-3 px-5 py-4 bg-violet-600/20 border border-violet-600/30 rounded-2xl text-violet-300">
                        <Building2 size={18} />
                        <span className="text-[11px] font-black uppercase tracking-widest">Établissements</span>
                    </div>
                </nav>

                <div className="p-6 border-t border-white/5">
                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-3 text-white/30 hover:text-rose-400 transition-all px-4 py-3 w-full hover:bg-rose-500/10 rounded-2xl"
                    >
                        <LogOut size={18} />
                        <span className="text-[11px] font-black uppercase tracking-widest">Déconnexion</span>
                    </button>
                </div>
            </aside>

            {/* Main */}
            <main className="ml-72 p-8 space-y-8">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-3xl font-black tracking-tighter italic text-white">Console Centrale</h2>
                        <p className="text-sm text-white/30 mt-1 font-bold">Gestion globale de tous les établissements partenaires</p>
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={fetchEtabs}
                            className="p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white/50 hover:text-white transition-all"
                        >
                            <RefreshCcw size={18} />
                        </button>
                        <button
                            onClick={() => setShowCreateModal(true)}
                            className="flex items-center gap-3 bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white px-6 py-3 rounded-2xl font-black uppercase tracking-widest text-[11px] shadow-2xl shadow-violet-600/30 transition-all"
                        >
                            <Plus size={16} />
                            Nouvel Établissement
                        </button>
                    </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-6">
                    {stats.map((s, i) => (
                        <div key={i} className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-[2rem] p-6">
                            <div className={cn('inline-flex p-3 rounded-xl bg-gradient-to-br mb-4 text-white', s.color)}>
                                {s.icon}
                            </div>
                            <p className="text-4xl font-black text-white">{s.value}</p>
                            <p className="text-[10px] font-black uppercase tracking-widest text-white/30 mt-1">{s.label}</p>
                        </div>
                    ))}
                </div>

                {/* Search */}
                <div className="relative">
                    <Search size={18} className="absolute left-5 top-1/2 -translate-y-1/2 text-white/20" />
                    <input
                        type="text"
                        placeholder="Rechercher un établissement..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-14 text-sm font-bold text-white placeholder:text-white/20 outline-none focus:bg-white/8 focus:border-violet-500/30 transition-all"
                    />
                </div>

                {/* Table */}
                {loading ? (
                    <div className="flex items-center justify-center py-32">
                        <Loader2 className="animate-spin size-12 text-violet-500" />
                    </div>
                ) : error ? (
                    <div className="bg-rose-500/10 border border-rose-500/20 rounded-[2rem] p-10 text-center">
                        <AlertCircle size={40} className="text-rose-400 mx-auto mb-4" />
                        <p className="text-sm font-black uppercase text-rose-400">{error}</p>
                    </div>
                ) : (
                    <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-[2rem] overflow-hidden">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-white/5">
                                    <th className="px-8 py-5 text-left text-[9px] font-black text-white/30 uppercase tracking-[0.2em]">Établissement</th>
                                    <th className="px-8 py-5 text-left text-[9px] font-black text-white/30 uppercase tracking-[0.2em]">Contact</th>
                                    <th className="px-8 py-5 text-left text-[9px] font-black text-white/30 uppercase tracking-[0.2em]">API Key</th>
                                    <th className="px-8 py-5 text-left text-[9px] font-black text-white/30 uppercase tracking-[0.2em]">Agents</th>
                                    <th className="px-8 py-5 text-left text-[9px] font-black text-white/30 uppercase tracking-[0.2em]">Inscrit le</th>
                                    <th className="px-8 py-5 text-left text-[9px] font-black text-white/30 uppercase tracking-[0.2em]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {filtered.map(etab => (
                                    <EtabRow
                                        key={etab.id}
                                        etab={etab}
                                        onDelete={() => setDeleteTarget(etab)}
                                    />
                                ))}
                                {filtered.length === 0 && (
                                    <tr>
                                        <td colSpan="6" className="py-20 text-center text-white/20 text-sm font-black uppercase tracking-widest">
                                            Aucun établissement trouvé
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </main>

            {/* Create Modal */}
            {showCreateModal && (
                <CreateEtabModal
                    onClose={() => setShowCreateModal(false)}
                    onSuccess={() => {
                        setShowCreateModal(false);
                        fetchEtabs();
                        showToast('Établissement créé avec succès !', 'success');
                    }}
                    onError={(msg) => showToast(msg, 'error')}
                />
            )}

            {/* Delete Confirmation */}
            {deleteTarget && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex items-center justify-center p-6">
                    <div className="bg-slate-900 border border-white/10 rounded-[2rem] p-10 max-w-md w-full">
                        <div className="size-16 bg-rose-500/10 border border-rose-500/20 rounded-2xl flex items-center justify-center mx-auto mb-6">
                            <Trash2 size={28} className="text-rose-400" />
                        </div>
                        <h3 className="text-xl font-black text-white text-center uppercase tracking-tighter mb-2">Supprimer l'établissement</h3>
                        <p className="text-sm text-white/40 text-center mb-8">
                            Vous allez supprimer <strong className="text-white">{deleteTarget.nom}</strong> et tous ses agents. Cette action est irréversible.
                        </p>
                        <div className="flex gap-3">
                            <button onClick={() => setDeleteTarget(null)} className="flex-1 py-4 bg-white/5 hover:bg-white/10 text-white/60 rounded-2xl font-black uppercase tracking-widest text-[11px] transition-all">
                                Annuler
                            </button>
                            <button
                                onClick={handleDelete}
                                disabled={deleting}
                                className="flex-1 py-4 bg-rose-500 hover:bg-rose-600 text-white rounded-2xl font-black uppercase tracking-widest text-[11px] transition-all flex items-center justify-center gap-2"
                            >
                                {deleting ? <Loader2 className="animate-spin size-4" /> : <Trash2 size={14} />}
                                {deleting ? 'Suppression...' : 'Supprimer'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Toast */}
            {toast && (
                <div className={cn(
                    'fixed bottom-8 right-8 z-[200] px-8 py-5 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-5 duration-500 border',
                    toast.type === 'success'
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : 'bg-rose-600 border-rose-500 text-white'
                )}>
                    {toast.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
                    <span className="text-[11px] font-black uppercase tracking-widest">{toast.message}</span>
                </div>
            )}
        </div>
    );
}

function EtabRow({ etab, onDelete }) {
    return (
        <tr className="hover:bg-white/3 transition-colors group">
            <td className="px-8 py-5">
                <div className="flex items-center gap-4">
                    <div className="size-10 bg-gradient-to-br from-violet-600 to-blue-600 rounded-xl flex items-center justify-center text-white font-black text-sm shadow-lg">
                        {etab.nom?.[0] || 'E'}
                    </div>
                    <div>
                        <p className="text-sm font-black text-white uppercase tracking-tighter">{etab.nom}</p>
                        <p className="text-[10px] text-white/30 font-bold">{etab.adresse || '—'}</p>
                    </div>
                </div>
            </td>
            <td className="px-8 py-5">
                <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[10px] text-white/40 font-bold">
                        <Mail size={10} /> {etab.email || '—'}
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-white/40 font-bold">
                        <Phone size={10} /> {etab.telephone || '—'}
                    </div>
                </div>
            </td>
            <td className="px-8 py-5">
                <span className="font-mono text-[10px] bg-white/5 border border-white/10 px-3 py-1.5 rounded-lg text-white/50">
                    {etab.api_key || '—'}
                </span>
            </td>
            <td className="px-8 py-5">
                <div className="flex items-center gap-2">
                    <div className="size-8 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-center justify-center">
                        <Users size={14} className="text-blue-400" />
                    </div>
                    <span className="text-sm font-black text-white">{etab.nb_agents || 0}</span>
                </div>
            </td>
            <td className="px-8 py-5">
                <div className="flex items-center gap-2 text-[10px] text-white/30 font-bold">
                    <Calendar size={12} />
                    {etab.created_at ? new Date(etab.created_at).toLocaleDateString('fr-FR') : '—'}
                </div>
            </td>
            <td className="px-8 py-5">
                <button
                    onClick={onDelete}
                    className="p-2 text-white/20 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                >
                    <Trash2 size={16} />
                </button>
            </td>
        </tr>
    );
}

function CreateEtabModal({ onClose, onSuccess, onError }) {
    const [form, setForm] = useState({
        nom: '', adresse: '', telephone: '', email: '',
        admin_nom: '', admin_prenom: '', admin_email: '',
        admin_password: '', admin_telephone: '',
    });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({});

    const validate = () => {
        const e = {};
        if (!form.nom) e.nom = 'Nom requis';
        if (!form.email) e.email = 'Email requis';
        if (!form.admin_nom) e.admin_nom = 'Nom admin requis';
        if (!form.admin_prenom) e.admin_prenom = 'Prénom admin requis';
        if (!form.admin_email) e.admin_email = 'Email admin requis';
        if (!form.admin_password || form.admin_password.length < 6) e.admin_password = 'Mot de passe min. 6 caractères';
        return e;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const v = validate();
        if (Object.keys(v).length > 0) { setErrors(v); return; }
        setLoading(true);
        try {
            await superAdminApi.createEtablissement(form);
            onSuccess();
        } catch (err) {
            onError(err.response?.data?.message || 'Erreur lors de la création.');
        } finally {
            setLoading(false);
        }
    };

    const f = (key) => ({
        value: form[key],
        onChange: e => { setForm({ ...form, [key]: e.target.value }); setErrors({ ...errors, [key]: '' }); }
    });

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex items-center justify-center p-6 overflow-y-auto">
            <div className="bg-slate-900 border border-white/10 rounded-[2.5rem] p-10 max-w-2xl w-full my-8">
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <h3 className="text-2xl font-black text-white uppercase tracking-tighter italic">Nouvel Établissement</h3>
                        <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest mt-1">Créer un partenaire + son administrateur</p>
                    </div>
                    <button onClick={onClose} className="size-10 bg-white/5 rounded-full flex items-center justify-center text-white/30 hover:text-rose-400 transition-all">
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-8">
                    {/* Section Établissement */}
                    <div className="space-y-4">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="size-8 bg-gradient-to-br from-violet-600 to-blue-600 rounded-xl flex items-center justify-center">
                                <Building2 size={16} className="text-white" />
                            </div>
                            <h4 className="text-[11px] font-black uppercase tracking-widest text-white/60">Informations de l'Établissement</h4>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <Field label="Nom de l'école *" error={errors.nom} {...f('nom')} placeholder="Ex: EPP Les Palmiers" />
                            <Field label="Email école *" error={errors.email} type="email" {...f('email')} placeholder="direction@ecole.ci" />
                            <Field label="Téléphone" {...f('telephone')} placeholder="+225 07 00 00 00 00" />
                            <Field label="Adresse" {...f('adresse')} placeholder="Abidjan, Cocody" />
                        </div>
                    </div>

                    <div className="h-px bg-white/5"></div>

                    {/* Section Admin */}
                    <div className="space-y-4">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="size-8 bg-gradient-to-br from-emerald-600 to-teal-600 rounded-xl flex items-center justify-center">
                                <Users size={16} className="text-white" />
                            </div>
                            <h4 className="text-[11px] font-black uppercase tracking-widest text-white/60">Compte Administrateur</h4>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <Field label="Nom *" error={errors.admin_nom} {...f('admin_nom')} placeholder="DUPONT" />
                            <Field label="Prénom *" error={errors.admin_prenom} {...f('admin_prenom')} placeholder="Jean" />
                            <Field label="Email admin *" error={errors.admin_email} type="email" {...f('admin_email')} placeholder="admin@ecole.ci" />
                            <Field label="Téléphone" {...f('admin_telephone')} placeholder="+225 07 00 00 00 00" />
                            <div className="col-span-2">
                                <Field label="Mot de passe *" error={errors.admin_password} type="password" {...f('admin_password')} placeholder="Minimum 6 caractères" />
                            </div>
                        </div>
                    </div>

                    <div className="flex gap-3 pt-4">
                        <button type="button" onClick={onClose} className="flex-1 py-5 bg-white/5 hover:bg-white/10 text-white/40 rounded-2xl font-black uppercase tracking-widest text-[11px] transition-all">
                            Annuler
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex-[2] py-5 bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white rounded-2xl font-black uppercase tracking-widest text-[11px] shadow-2xl shadow-violet-600/30 transition-all flex items-center justify-center gap-2"
                        >
                            {loading ? <Loader2 className="animate-spin size-4" /> : <CheckCircle2 size={16} />}
                            {loading ? 'Création en cours...' : 'Créer l\'établissement'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

function Field({ label, error, type = 'text', value, onChange, placeholder }) {
    return (
        <div className="space-y-1.5">
            <label className="text-[9px] font-black uppercase tracking-[0.2em] text-white/30 ml-1">{label}</label>
            <input
                type={type}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                className={cn(
                    'w-full bg-white/5 border rounded-2xl p-3.5 text-sm font-bold text-white placeholder:text-white/20 outline-none transition-all',
                    error ? 'border-rose-500/50 focus:border-rose-500' : 'border-white/10 focus:border-violet-500/30 focus:bg-white/8'
                )}
            />
            {error && <p className="text-[9px] text-rose-400 font-black uppercase ml-1">{error}</p>}
        </div>
    );
}