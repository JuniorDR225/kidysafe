import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, ArrowRight, Lock, Mail, AlertCircle, Loader2 } from 'lucide-react';
import { authApi } from '../../api';

export default function LoginPage() {
    const navigate = useNavigate();
    const [form, setForm] = useState({ email: '', password: '' });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const res = await authApi.schoolLogin(form);
            const { token, agent } = res.data;
            localStorage.setItem('sc_token', token);
            localStorage.setItem('sc_user', JSON.stringify(agent));

            // Redirect intelligently based on role
            switch (agent.role) {
                case 'super_admin':
                    navigate('/superadmin');
                    break;
                case 'admin_ecole':
                    navigate('/admin');
                    break;
                default:
                    navigate('/scanner');
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Email ou mot de passe incorrect.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 font-sans p-6 overflow-hidden relative">
            <div className="absolute top-0 -left-20 size-[500px] bg-primary/5 rounded-full blur-[100px] pointer-events-none"></div>
            <div className="absolute bottom-0 -right-20 size-[500px] bg-blue-400/5 rounded-full blur-[100px] pointer-events-none"></div>

            <div className="w-full max-w-md relative z-10">
                <div className="flex flex-col items-center mb-12 animate-in fade-in slide-in-from-top-8 duration-700">
                    <div className="bg-primary p-4 rounded-[2rem] shadow-2xl shadow-primary/30 mb-6 rotate-3 hover:rotate-0 transition-transform duration-500 cursor-pointer">
                        <Shield className="text-white size-10" />
                    </div>
                    <h1 className="text-4xl font-black tracking-tighter text-slate-900 italic">KIDYSAFE</h1>
                    <div className="flex items-center gap-2 mt-2">
                        <span className="h-[1px] w-4 bg-slate-200" />
                        <p className="text-[10px] uppercase tracking-[0.4em] text-slate-400 font-black">School Module</p>
                        <span className="h-[1px] w-4 bg-slate-200" />
                    </div>
                </div>

                <div className="bg-white rounded-[2.5rem] p-10 shadow-2xl shadow-slate-200/50 border border-white animate-in zoom-in-95 fade-in duration-700 delay-150">
                    <div className="mb-8">
                        <h2 className="text-2xl font-black tracking-tight text-slate-800 mb-1">Bienvenue</h2>
                        <p className="text-sm font-medium text-slate-400">Accédez à votre espace de travail</p>
                    </div>

                    {error && (
                        <div className="mb-6 p-4 bg-rose-50 border border-rose-100 rounded-2xl flex items-center gap-3 text-rose-600">
                            <AlertCircle size={18} />
                            <p className="text-[11px] font-black uppercase">{error}</p>
                        </div>
                    )}

                    <form className="space-y-6" onSubmit={handleSubmit}>
                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-widest font-black text-slate-500 ml-1">Identifiant</label>
                            <div className="relative group">
                                <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-primary transition-colors" />
                                <input
                                    type="email"
                                    required
                                    value={form.email}
                                    onChange={e => setForm({ ...form, email: e.target.value })}
                                    className="w-full bg-slate-50 border-2 border-slate-50 rounded-2xl pl-12 pr-4 py-4 text-sm font-bold focus:bg-white focus:border-primary/20 focus:ring-4 focus:ring-primary/5 outline-none transition-all placeholder:text-slate-300"
                                    placeholder="admin@ecole.com"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-widest font-black text-slate-500 ml-1">Mot de passe</label>
                            <div className="relative group">
                                <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-primary transition-colors" />
                                <input
                                    type="password"
                                    required
                                    value={form.password}
                                    onChange={e => setForm({ ...form, password: e.target.value })}
                                    className="w-full bg-slate-50 border-2 border-slate-50 rounded-2xl pl-12 pr-4 py-4 text-sm font-bold focus:bg-white focus:border-primary/20 focus:ring-4 focus:ring-primary/5 outline-none transition-all placeholder:text-slate-300"
                                    placeholder="••••••••"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="group w-full bg-primary hover:bg-primary-dark text-white rounded-2xl py-5 text-sm font-black shadow-xl shadow-primary/20 flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-70"
                        >
                            {loading ? <Loader2 className="animate-spin size-5" /> : (
                                <>CONNEXION <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" /></>
                            )}
                        </button>
                    </form>
                </div>

                <div className="mt-10 text-center">
                    <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">Secure B2B infrastructure by KidySafe Core</p>
                </div>
            </div>
        </div>
    );
}