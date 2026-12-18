'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Printer, ArrowLeft, ExternalLink, AlertTriangle } from 'lucide-react';
import type { RecommendationItem } from '@/app/student/chat/page';

function CompetitionDetailContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const sessionId = searchParams.get('session') || '';
    const [items, setItems] = useState<RecommendationItem[]>([]);

    useEffect(() => {
        if (!sessionId || typeof window === 'undefined') return;

        try {
            const directRaw = sessionStorage.getItem(`edumate_detail_${sessionId}`);
            if (directRaw) {
                const parsed = JSON.parse(directRaw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    setItems(parsed);
                    return;
                }
            }

            // Fallback: ambil rekomendasi terakhir dari cache sesi chat jika tersedia
            const sessionRaw = sessionStorage.getItem(`edumate_chat_session_${sessionId}`);
            if (sessionRaw) {
                const sessionParsed = JSON.parse(sessionRaw);
                const msgs = Array.isArray(sessionParsed?.messages)
                    ? sessionParsed.messages
                    : [];
                for (let i = msgs.length - 1; i >= 0; i -= 1) {
                    const recs = msgs[i]?.recommendations;
                    if (Array.isArray(recs) && recs.length > 0) {
                        setItems(recs);
                        return;
                    }
                }
            }
        } catch {
            // Abaikan data cache yang tidak valid
        }
    }, [sessionId]);

    const handleExportPdf = () => {
        if (typeof window !== 'undefined') {
            window.print();
        }
    };

    return (
        <div className="max-w-5xl mx-auto p-6 space-y-6 print:max-w-none print:p-0 print:bg-white print:text-slate-900">
            <div className="flex items-center justify-between gap-3 print:hidden">
                <button
                    type="button"
                    onClick={() =>
                        router.push(
                            sessionId
                                ? `/student/chat?session=${encodeURIComponent(sessionId)}`
                                : '/student/chat'
                        )
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
                >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Kembali ke Chat</span>
                </button>

                <button
                    type="button"
                    onClick={handleExportPdf}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition"
                >
                    <Printer className="w-4 h-4" />
                    <span>Export PDF</span>
                </button>
            </div>

            <div className="space-y-1">
                <h1 className="text-2xl font-bold text-white print:text-slate-900">
                    Detail Rekomendasi Lomba & Evaluasi Projek
                </h1>
                {sessionId && (
                    <p className="text-xs text-slate-400 font-mono print:text-slate-600">
                        Sesi: {sessionId}
                    </p>
                )}
            </div>

            {items.length === 0 ? (
                <div className="p-6 rounded-2xl bg-[#0c142b] border border-slate-800 text-slate-400 text-sm">
                    Data detail tidak ditemukan untuk sesi ini. Silakan kembali ke Chat AI dan
                    minta rekomendasi lomba terlebih dahulu.
                </div>
            ) : (
                <div className="space-y-6">
                    {items.map((item, idx) => {
                        const isLow = item.kecocokan_persen < 50;
                        return (
                            <article
                                key={item.id || `${idx}`}
                                className="p-6 rounded-2xl bg-[#0c142b] border border-slate-800 space-y-4 break-inside-avoid print:bg-white print:border-slate-300 print:text-slate-900"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h2 className="text-lg font-bold text-white print:text-slate-900">
                                        {idx + 1}. {item.nama_lomba}
                                    </h2>
                                    <span
                                        className={`px-3 py-1 rounded-full text-xs font-semibold ${isLow
                                                ? 'bg-amber-500/15 text-amber-300 print:bg-amber-100 print:text-amber-900'
                                                : 'bg-cyan-500/15 text-cyan-300 print:bg-cyan-100 print:text-cyan-900'
                                            }`}
                                    >
                                        Kecocokan: {item.kecocokan_persen}%
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300 print:text-slate-800">
                                    <div>
                                        <strong className="text-white print:text-slate-900">Kategori:</strong>{' '}
                                        <span className="capitalize">{item.kategori}</span>
                                    </div>
                                    <div>
                                        <strong className="text-white print:text-slate-900">Tingkatan:</strong>{' '}
                                        <span className="capitalize">{item.tingkatan}</span>
                                    </div>
                                    <div>
                                        <strong className="text-white print:text-slate-900">Deadline:</strong>{' '}
                                        {item.deadline}
                                    </div>
                                    <div>
                                        <strong className="text-white print:text-slate-900">Link Instagram:</strong>{' '}
                                        {item.instagram_url ? (
                                            <a
                                                href={item.instagram_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-cyan-400 hover:underline inline-flex items-center gap-1 print:text-blue-700"
                                            >
                                                Buka Postingan <ExternalLink className="w-3 h-3 print:hidden" />
                                            </a>
                                        ) : (
                                            '-'
                                        )}
                                    </div>
                                    <div className="sm:col-span-2">
                                        <strong className="text-white print:text-slate-900">Persyaratan:</strong>{' '}
                                        {item.persyaratan}
                                    </div>
                                </div>

                                {isLow && (
                                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2 print:bg-amber-50 print:border-amber-300 print:text-amber-900">
                                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                        <span>
                                            {item.catatan_kurang_cocok ||
                                                'Tidak disarankan karena tingkat kecocokan di bawah 50%.'}
                                        </span>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                    <div className="p-4 rounded-xl bg-[#070b19] border border-slate-800 print:bg-slate-50 print:border-slate-300">
                                        <h3 className="font-bold text-rose-300 mb-2 print:text-rose-800">
                                            Kekurangan Projek
                                        </h3>
                                        <ul className="list-disc pl-4 space-y-1 text-slate-300 print:text-slate-800">
                                            {(item.kekurangan_proyek?.length
                                                ? item.kekurangan_proyek
                                                : ['Belum ada catatan kekurangan spesifik.']
                                            ).map((k, i) => (
                                                <li key={i}>{k}</li>
                                            ))}
                                        </ul>
                                    </div>

                                    <div className="p-4 rounded-xl bg-[#070b19] border border-slate-800 print:bg-slate-50 print:border-slate-300">
                                        <h3 className="font-bold text-emerald-300 mb-2 print:text-emerald-800">
                                            Perbaikan untuk Menambah Peluang Lolos
                                        </h3>
                                        <ul className="list-disc pl-4 space-y-1 text-slate-300 print:text-slate-800">
                                            {(item.saran_perbaikan?.length
                                                ? item.saran_perbaikan
                                                : ['Lengkapi bukti uji coba dan kesesuaian rubrik lomba.']
                                            ).map((s, i) => (
                                                <li key={i}>{s}</li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default function CompetitionDetailPage() {
    return (
        <Suspense
            fallback={
                <div className="max-w-5xl mx-auto p-6 text-sm text-slate-400">
                    Memuat detail perlombaan...
                </div>
            }
        >
            <CompetitionDetailContent />
        </Suspense>
    );
}