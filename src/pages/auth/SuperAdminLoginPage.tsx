import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, ArrowRight, Lock, Mail, AlertCircle, Loader2, Star } from 'lucide-react';
import { authApi } from '../../api';

export default function SuperAdminLoginPage() {
    const navigate = useNavigate();
    const [form, setForm] = useState({ email: '', password: '' });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const res = await authApi.superAdminLogin(form);
            const { token, agent } = res.data;
            localStorage.setItem('sc_token', token);
            localStorage.setItem('sc_user', JSON.stringify(agent));
            navigate('/superadmin');
        } catch (err) {
            setError(err.response?.data?.message || 'Identifiants incorrects.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-950 font-sans p-6 overflow-hidden relative">
            {/* Animated background */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-1/4 left-1/4 size-[600px] bg-violet-600/10 rounded-full blur-[120px]"></div>
                <div className="absolute bottom-1/4 right-1/4 size-[400px] bg-blue-600/10 rounded-full blur-[100px]"></div>
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_60%,_rgba(0,0,0,0.6)_100%)]"></div>
            </div>

            <div className="w-full max-w-md relative z-10">
                <div className="flex flex-col items-center mb-10 animate-in fade-in slide-in-from-top-8 duration-700">
                    <div className="relative mb-6">
                        <div className="bg-gradient-to-br from-violet-600 to-blue-600 p-4 rounded-[2rem] shadow-2xl shadow-violet-600/40">
                            <Shield className="text-white size-10" />
                        </div>
                        <div className="absolute -top-1 -right-1 bg-amber-400 rounded-full p-1 shadow-lg">
                            <Star size={12} className="text-amber-900 fill-amber-900" />
                        </div>
                    </div>
                    <h1 className="text-4xl font-black tracking-tighter text-white italic">KIDYSAFE</h1>
                    <div className="flex items-center gap-2 mt-2">
                        <span className="h-[1px] w-4 bg-white/10" />
                        <p className="text-[10px] uppercase tracking-[0.4em] text-white/30 font-black">Super Administration</p>
                        <span className="h-[1px] w-4 bg-white/10" />
                    </div>
                </div>

                <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2.5rem] p-10 shadow-2xl animate-in zoom-in-95 fade-in duration-700 delay-150">
                    <div className="mb-8">
                        <div className="inline-flex items-center gap-2 bg-amber-400/10 border border-amber-400/20 rounded-full px-4 py-2 mb-4">
                            <Star size={12} className="text-amber-400 fill-amber-400" />
                            <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">Accès Restreint</span>
                        </div>
                        <h2 className="text-2xl font-black tracking-tight text-white mb-1">Console Centrale</h2>
                        <p className="text-sm font-medium text-white/40">Gestion globale des établissements partenaires</p>
                    </div>

                    {error && (
                        <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl flex items-center gap-3 text-rose-400">
                            <AlertCircle size={18} />
                            <p className="text-[11px] font-black uppercase">{error}</p>
                        </div>
                    )}

                    <form className="space-y-6" onSubmit={handleSubmit}>
                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-widest font-black text-white/40 ml-1">Email administrateur</label>
                            <div className="relative group">
                                <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20 group-focus-within:text-violet-400 transition-colors" />
                                <input
                                    type="email"
                                    required
                                    value={form.email}
                                    onChange={e => setForm({ ...form, email: e.target.value })}
                                    className="w-full bg-white/5 border-2 border-white/5 rounded-2xl pl-12 pr-4 py-4 text-sm font-bold text-white focus:bg-white/10 focus:border-violet-500/30 focus:ring-4 focus:ring-violet-500/10 outline-none transition-all placeholder:text-white/20"
                                    placeholder="superadmin@kidysafe.com"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-widest font-black text-white/40 ml-1">Mot de passe</label>
                            <div className="relative group">
                                <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20 group-focus-within:text-violet-400 transition-colors" />
                                <input
                                    type="password"
                                    required
                                    value={form.password}
                                    onChange={e => setForm({ ...form, password: e.target.value })}
                                    className="w-full bg-white/5 border-2 border-white/5 rounded-2xl pl-12 pr-4 py-4 text-sm font-bold text-white focus:bg-white/10 focus:border-violet-500/30 focus:ring-4 focus:ring-violet-500/10 outline-none transition-all placeholder:text-white/20"
                                    placeholder="••••••••"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="group w-full bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white rounded-2xl py-5 text-sm font-black shadow-2xl shadow-violet-600/30 flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-70"
                        >
                            {loading ? <Loader2 className="animate-spin size-5" /> : (
                                <>
                                    ACCÉDER À LA CONSOLE
                                    <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                                </>
                            )}
                        </button>
                    </form>

                    <div className="mt-8 text-center">
                        <a href="/login" className="text-[11px] font-bold text-white/30 hover:text-white/60 transition-colors">
                            ← Retour au login établissement
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}