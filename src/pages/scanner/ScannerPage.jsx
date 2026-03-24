import { useState, useEffect } from 'react';
import { Scanner } from '@yudiel/react-qr-scanner';
import { Shield, Bus, Home, X, CheckCircle2, AlertTriangle, User, Loader2, LogOut } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useNavigate } from 'react-router-dom';
import { scanApi } from '../../api';

function cn(...inputs) { return twMerge(clsx(inputs)); }

// ─── Extract UUID from any QR format ─────────────────────────────────────────
// Handles: URL (.../child/<uuid>), JSON {"uuid":"..."}, bare UUID, JSON {"link":"..."}
function extractUUID(raw) {
    if (!raw) return null;
    // JSON ?
    try {
        const p = JSON.parse(raw);
        if (p.uuid) return p.uuid;
        const src = p.link || p.url || '';
        const m = src.match(/\/child\/([0-9a-f-]{20,})/i);
        if (m) return m[1];
    } catch { /* not JSON */ }
    // URL pattern
    const urlM = raw.match(/\/child\/([0-9a-f-]{20,})/i);
    if (urlM) return urlM[1];
    // bare UUID (8-4-4-4-12)
    const uuidM = raw.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    if (uuidM) return uuidM[0];
    return raw;
}

export default function ScannerPage() {
    const navigate = useNavigate();
    const [mode, setMode] = useState('BUS');
    const [checkpoint, setCheckpoint] = useState('C1');
    const [lastScan, setLastScan] = useState(null);
    const [isScanning, setIsScanning] = useState(true);
    const [showResult, setShowResult] = useState(false);
    const [loading, setLoading] = useState(false);

    const user = (() => { try { return JSON.parse(localStorage.getItem('sc_user')); } catch { return null; } })();

    useEffect(() => {
        if (mode === 'BUS') setCheckpoint('C1');
        else setCheckpoint('C3');
    }, [mode]);

    const handleLogout = () => {
        localStorage.removeItem('sc_token');
        localStorage.removeItem('sc_user');
        navigate('/login');
    };

    const handleScan = async (raw) => {
        if (!raw || !isScanning || loading) return;

        // Extract UUID before sending
        const qr_token = extractUUID(raw);
        if (!qr_token) return;

        setLoading(true);
        setIsScanning(false);

        try {
            let gps = { lat: null, lon: null };
            if (navigator.geolocation) {
                try {
                    const pos = await new Promise((res, rej) =>
                        navigator.geolocation.getCurrentPosition(res, rej, { timeout: 3000 })
                    );
                    gps = { lat: pos.coords.latitude, lon: pos.coords.longitude };
                } catch { /* GPS optional */ }
            }

            const response = await scanApi.postEvent({
                qr_token,
                event_type: checkpoint,
                gps_lat: gps.lat,
                gps_lon: gps.lon
            });

            const { status, message, child, time_status, code } = response.data;

            let scanType = 'ok';
            if (status === 'BLOCKED' || code === 'SCHOOL_CLOSED' || status === 'ERROR') scanType = 'blocked';
            else if (time_status === 'LATE' || time_status === 'EARLY_LEAVE') scanType = 'warning';

            setLastScan({
                name: child?.name || 'Inconnu',
                class: child?.class || 'N/A',
                status: code === 'SCHOOL_CLOSED' ? 'FERMÉ'
                    : status === 'OK' ? 'Validé'
                    : time_status === 'LATE' ? 'Retard'
                    : time_status === 'EARLY_LEAVE' ? 'Départ anticipé'
                    : status,
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                type: scanType,
                message: message || `Événement ${checkpoint} enregistré`,
                photo: child?.photo
            });

            setShowResult(true);
            if (status === 'OK' || status === 'WARNING') setTimeout(handleDismiss, 4000);
        } catch (error) {
            const d = error.response?.data || {};
            setLastScan({
                name: d.child?.name || 'Inconnu',
                class: d.child?.class || 'N/A',
                status: 'ERREUR',
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                type: 'blocked',
                message: d.message || 'QR Code non reconnu ou élève introuvable.',
                photo: null
            });
            setShowResult(true);
        } finally {
            setLoading(false);
        }
    };

    const handleDismiss = () => {
        setShowResult(false);
        setTimeout(() => setIsScanning(true), 300);
    };

    const busCheckpoints = [
        { id: 'C1', label: '🏠 Départ Maison', icon: <Home size={18} /> },
        { id: 'C2', label: '🚌 Montée Bus', icon: <Bus size={18} /> },
        { id: 'C5', label: '🚌 Descente Bus', icon: <Bus size={18} /> },
        { id: 'C6', label: '🏠 Arrivée Maison', icon: <Home size={18} /> },
    ];
    const ecoleCheckpoints = [
        { id: 'C3', label: '🏫 Entrée École', icon: <Shield size={18} /> },
        { id: 'C4', label: '👋 Sortie École', icon: <X size={18} /> },
    ];
    const currentCheckpoints = mode === 'BUS' ? busCheckpoints : ecoleCheckpoints;

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col font-sans overflow-hidden">
            {/* Header */}
            <header className="bg-primary text-white pt-6 pb-4 px-4 shadow-xl z-50">
                <div className="max-w-lg mx-auto space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="bg-white/20 p-1.5 rounded-xl border border-white/20">
                                <Shield size={24} />
                            </div>
                            <div>
                                <h1 className="font-extrabold text-xl tracking-tight">KidySafe <span className="font-light opacity-80">School</span></h1>
                                {user && <p className="text-[9px] font-black opacity-60 uppercase tracking-widest">{user.nom} {user.prenom}</p>}
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <div className="flex bg-white/10 rounded-full p-1 border border-white/10">
                                <button onClick={() => setMode('BUS')} className={cn("flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-all", mode === 'BUS' ? "bg-white text-primary shadow-lg" : "text-white/70 hover:text-white")}>
                                    <Bus size={14} /> BUS
                                </button>
                                <button onClick={() => setMode('ECOLE')} className={cn("flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-all", mode === 'ECOLE' ? "bg-white text-primary shadow-lg" : "text-white/70 hover:text-white")}>
                                    <Shield size={14} /> ÉCOLE
                                </button>
                            </div>
                            <button onClick={handleLogout} className="p-2 bg-white/10 hover:bg-rose-500/20 rounded-xl transition-all text-white/60 hover:text-rose-300" title="Déconnexion">
                                <LogOut size={16} />
                            </button>
                        </div>
                    </div>

                    <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                        {currentCheckpoints.map(cp => (
                            <button key={cp.id} onClick={() => setCheckpoint(cp.id)}
                                className={cn("flex-none flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all border",
                                    checkpoint === cp.id ? "bg-white text-primary border-white" : "bg-white/10 text-white/80 border-white/10 hover:bg-white/20"
                                )}>
                                {cp.icon} {cp.label}
                            </button>
                        ))}
                    </div>
                </div>
            </header>

            <main className="flex-1 flex flex-col items-center justify-center p-6 pb-24">
                {/* Status indicator */}
                <div className="text-center mb-8">
                    <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] mb-1">Scanner Universel</p>
                    <div className="flex items-center justify-center gap-2">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                        </span>
                        <p className="text-xl font-black text-slate-800 uppercase tracking-tighter italic">
                            {currentCheckpoints.find(cp => cp.id === checkpoint)?.label.split(' ').slice(1).join(' ')}
                        </p>
                    </div>
                </div>

                {/* Scanner frame */}
                <div className="relative w-full max-w-[320px] aspect-square">
                    {/* Corner brackets */}
                    {['-top-1 -left-1 border-t-4 border-l-4 rounded-tl-2xl',
                      '-top-1 -right-1 border-t-4 border-r-4 rounded-tr-2xl',
                      '-bottom-1 -left-1 border-b-4 border-l-4 rounded-bl-2xl',
                      '-bottom-1 -right-1 border-b-4 border-r-4 rounded-br-2xl'
                    ].map((c, i) => <div key={i} className={`absolute ${c} w-8 h-8 border-primary z-20`}></div>)}

                    <div className="absolute inset-0 rounded-3xl overflow-hidden shadow-2xl border-4 border-white bg-black">
                        {isScanning ? (
                            <div className="relative w-full h-full">
                                <Scanner
                                    onScan={(results) => results?.[0]?.rawValue && handleScan(results[0].rawValue)}
                                    onError={(err) => console.warn('Scanner error:', err)}
                                    components={{ audio: false, finder: false }}
                                    styles={{ container: { width: '100%', height: '100%' } }}
                                />
                                {loading && (
                                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center text-white z-30">
                                        <Loader2 className="animate-spin size-12 mb-2" />
                                        <p className="text-xs font-black uppercase tracking-[0.2em]">Traitement...</p>
                                    </div>
                                )}
                                <div className="absolute inset-0 bg-primary/10 mix-blend-overlay pointer-events-none"></div>
                            </div>
                        ) : (
                            <div className="w-full h-full bg-white flex items-center justify-center">
                                {lastScan?.type === 'blocked'
                                    ? <AlertTriangle size={64} className="text-rose-500 animate-in zoom-in duration-300" />
                                    : lastScan?.type === 'warning'
                                    ? <AlertTriangle size={64} className="text-orange-500 animate-in zoom-in duration-300" />
                                    : <CheckCircle2 size={64} className="text-emerald-500 animate-in zoom-in duration-300" />
                                }
                            </div>
                        )}
                    </div>
                </div>

                <p className="mt-8 text-[10px] text-slate-400 font-black uppercase tracking-widest">
                    Pointez sur le badge QR de l'élève
                </p>
            </main>

            {/* Result panel */}
            <div className={cn("fixed inset-x-0 bottom-0 z-[60] transition-transform duration-500 ease-out transform translate-y-full", showResult && "translate-y-0")}>
                <div className="mx-auto max-w-lg bg-white rounded-t-[2.5rem] shadow-[0_-20px_40px_rgba(0,0,0,0.1)] p-10 border-t border-slate-100">
                    <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mb-8 cursor-pointer" onClick={handleDismiss}></div>

                    <div className="flex flex-col items-center text-center">
                        {/* Avatar */}
                        <div className="relative mb-8">
                            <div className={cn("w-28 h-28 rounded-full border-4 p-1",
                                lastScan?.type === 'blocked' ? 'border-rose-500'
                                    : lastScan?.type === 'warning' ? 'border-orange-500' : 'border-emerald-500'
                            )}>
                                <div className="w-full h-full rounded-full bg-slate-100 overflow-hidden flex items-center justify-center">
                                    {lastScan?.photo
                                        ? <img src={`https://api.kidysafe.com${lastScan.photo}`} alt={lastScan.name} className="w-full h-full object-cover" />
                                        : <User size={56} className="text-slate-300" />
                                    }
                                </div>
                            </div>
                            <div className={cn("absolute -bottom-1 -right-1 p-2 rounded-full shadow-lg border-4 border-white text-white",
                                lastScan?.type === 'blocked' ? 'bg-rose-500'
                                    : lastScan?.type === 'warning' ? 'bg-orange-500' : 'bg-emerald-500'
                            )}>
                                {lastScan?.type === 'ok' ? <CheckCircle2 size={24} /> : <AlertTriangle size={24} />}
                            </div>
                        </div>

                        {/* Info */}
                        <h2 className="text-3xl font-black text-slate-900 tracking-tighter uppercase mb-1">{lastScan?.name}</h2>
                        <div className="flex items-center justify-center gap-2 mb-8">
                            <span className="px-3 py-1 bg-slate-100 text-slate-500 rounded-lg text-[10px] font-black uppercase">{lastScan?.class}</span>
                            <span className="text-slate-300">•</span>
                            <span className={cn("text-sm font-black italic",
                                lastScan?.type === 'warning' ? 'text-orange-600'
                                    : lastScan?.type === 'blocked' ? 'text-rose-600' : 'text-emerald-600'
                            )}>{lastScan?.status}</span>
                        </div>

                        {/* Time box */}
                        <div className={cn("w-full rounded-3xl p-6 mb-8 flex items-center justify-between border-2",
                            lastScan?.type === 'blocked' ? 'bg-rose-50 border-rose-100'
                                : lastScan?.type === 'warning' ? 'bg-orange-50 border-orange-100' : 'bg-emerald-50 border-emerald-100'
                        )}>
                            <div className="text-left">
                                <p className="text-[10px] font-black uppercase opacity-60 mb-1">{lastScan?.message}</p>
                                <span className="text-3xl font-black text-slate-900">{lastScan?.time}</span>
                            </div>
                            {lastScan?.type === 'ok'
                                ? <CheckCircle2 size={40} className="opacity-20 text-emerald-500" />
                                : <AlertTriangle size={40} className="opacity-20 text-rose-500" />
                            }
                        </div>

                        <button onClick={handleDismiss} className={cn("w-full py-5 text-lg font-black rounded-2xl shadow-2xl transition-all active:scale-95",
                            lastScan?.type === 'blocked' ? 'bg-rose-500 hover:bg-rose-600 text-white'
                                : lastScan?.type === 'warning' ? 'bg-orange-500 hover:bg-orange-600 text-white'
                                : 'bg-primary hover:bg-primary-dark text-white'
                        )}>
                            CONTINUER →
                        </button>
                    </div>
                </div>
                <div className="h-10 bg-white"></div>
            </div>

            {showResult && <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50" onClick={handleDismiss}></div>}
        </div>
    );
}