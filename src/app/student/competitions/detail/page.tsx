'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Download, ArrowLeft, ExternalLink, AlertTriangle, Loader2 } from 'lucide-react';
import { jsPDF } from 'jspdf';
import type { RecommendationItem } from '@/app/student/chat/page';

function CompetitionDetailContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const sessionId = searchParams.get('session') || '';
    const [items, setItems] = useState<RecommendationItem[]>([]);
    const [downloading, setDownloading] = useState<boolean>(false);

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
        if (items.length === 0 || downloading) return;
        setDownloading(true);

        try {
            const doc = new jsPDF({ unit: 'pt', format: 'a4' });
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const margin = 40;
            const contentWidth = pageWidth - margin * 2;
            let y = 48;

            const ensureSpace = (neededHeight: number) => {
                if (y + neededHeight > pageHeight - margin) {
                    doc.addPage();
                    y = 48;
                }
            };

            const writeWrapped = (
                text: string,
                fontSize: number,
                style: 'normal' | 'bold' = 'normal',
                color: [number, number, number] = [30, 41, 59],
                lineHeight = 1.4,
                indent = 0
            ) => {
                doc.setFont('helvetica', style);
                doc.setFontSize(fontSize);
                doc.setTextColor(color[0], color[1], color[2]);

                const lines = doc.splitTextToSize(text || '-', contentWidth - indent);
                const step = fontSize * lineHeight;

                for (const line of lines) {
                    ensureSpace(step + 4);
                    doc.text(line, margin + indent, y);
                    y += step;
                }
            };

            // Header dokumen
            writeWrapped('Detail Rekomendasi Lomba & Evaluasi Projek', 16, 'bold', [15, 23, 42]);
            y += 2;
            writeWrapped(
                `Sesi: ${sessionId || '-'}  |  Dicetak: ${new Date().toLocaleString('id-ID')}`,
                9,
                'normal',
                [100, 116, 139]
            );
            y += 12;

            items.forEach((item, idx) => {
                ensureSpace(90);

                // Garis pemisah kartu
                doc.setDrawColor(203, 213, 225);
                doc.line(margin, y, pageWidth - margin, y);
                y += 14;

                writeWrapped(
                    `${idx + 1}. ${item.nama_lomba}  (Kecocokan: ${item.kecocokan_persen}%)`,
                    12,
                    'bold',
                    [8, 145, 178]
                );
                y += 4;

                writeWrapped(`Kategori: ${item.kategori || '-'}`, 10, 'normal', [30, 41, 59]);
                writeWrapped(`Tingkatan: ${item.tingkatan || '-'}`, 10, 'normal', [30, 41, 59]);
                writeWrapped(`Deadline: ${item.deadline || '-'}`, 10, 'normal', [30, 41, 59]);
                writeWrapped(
                    `Link Instagram: ${item.instagram_url || '-'}`,
                    10,
                    'normal',
                    [30, 41, 59]
                );
                writeWrapped(
                    `Persyaratan: ${item.persyaratan || '-'}`,
                    10,
                    'normal',
                    [30, 41, 59]
                );

                if (item.kecocokan_persen < 50) {
                    y += 4;
                    writeWrapped(
                        `Catatan: ${item.catatan_kurang_cocok ||
                        'Tidak disarankan karena tingkat kecocokan di bawah 50%.'
                        }`,
                        10,
                        'bold',
                        [180, 83, 9]
                    );
                }

                y += 6;
                writeWrapped('Kekurangan Projek:', 10, 'bold', [190, 18, 60]);
                const deficiencies =
                    item.kekurangan_proyek && item.kekurangan_proyek.length > 0
                        ? item.kekurangan_proyek
                        : ['Belum ada catatan kekurangan spesifik.'];
                deficiencies.forEach((k) => {
                    writeWrapped(`• ${k}`, 9.5, 'normal', [51, 65, 85], 1.35, 10);
                });

                y += 6;
                writeWrapped('Perbaikan untuk Menambah Peluang Lolos:', 10, 'bold', [4, 120, 87]);
                const improvements =
                    item.saran_perbaikan && item.saran_perbaikan.length > 0
                        ? item.saran_perbaikan
                        : ['Lengkapi bukti uji coba dan kesesuaian rubrik lomba.'];
                improvements.forEach((s) => {
                    writeWrapped(`• ${s}`, 9.5, 'normal', [51, 65, 85], 1.35, 10);
                });

                y += 14;
            });

            const safeSession = (sessionId || 'edumate').replace(/[^a-zA-Z0-9_-]/g, '_');
            doc.save(`detail-rekomendasi-${safeSession}.pdf`);
        } finally {
            setDownloading(false);
        }
    };

    return (
        <div className="max-w-5xl mx-auto p-6 space-y-6">
            <div className="flex items-center justify-between gap-3">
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
                    disabled={items.length === 0 || downloading}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 text-xs font-bold transition"
                >
                    {downloading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                        <Download className="w-4 h-4" />
                    )}
                    <span>{downloading ? 'Mengunduh...' : 'Export PDF'}</span>
                </button>
            </div>

            <div className="space-y-1">
                <h1 className="text-2xl font-bold text-white">
                    Detail Rekomendasi Lomba & Evaluasi Projek
                </h1>
                {sessionId && (
                    <p className="text-xs text-slate-400 font-mono">Sesi: {sessionId}</p>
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
                                className="p-6 rounded-2xl bg-[#0c142b] border border-slate-800 space-y-4"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h2 className="text-lg font-bold text-white">
                                        {idx + 1}. {item.nama_lomba}
                                    </h2>
                                    <span
                                        className={`px-3 py-1 rounded-full text-xs font-semibold ${isLow
                                                ? 'bg-amber-500/15 text-amber-300'
                                                : 'bg-cyan-500/15 text-cyan-300'
                                            }`}
                                    >
                                        Kecocokan: {item.kecocokan_persen}%
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
                                    <div>
                                        <strong className="text-white">Kategori:</strong>{' '}
                                        <span className="capitalize">{item.kategori}</span>
                                    </div>
                                    <div>
                                        <strong className="text-white">Tingkatan:</strong>{' '}
                                        <span className="capitalize">{item.tingkatan}</span>
                                    </div>
                                    <div>
                                        <strong className="text-white">Deadline:</strong> {item.deadline}
                                    </div>
                                    <div>
                                        <strong className="text-white">Link Instagram:</strong>{' '}
                                        {item.instagram_url ? (
                                            <a
                                                href={item.instagram_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-cyan-400 hover:underline inline-flex items-center gap-1"
                                            >
                                                Buka Postingan <ExternalLink className="w-3 h-3" />
                                            </a>
                                        ) : (
                                            '-'
                                        )}
                                    </div>
                                    <div className="sm:col-span-2">
                                        <strong className="text-white">Persyaratan:</strong>{' '}
                                        {item.persyaratan}
                                    </div>
                                </div>

                                {isLow && (
                                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2">
                                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                        <span>
                                            {item.catatan_kurang_cocok ||
                                                'Tidak disarankan karena tingkat kecocokan di bawah 50%.'}
                                        </span>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                    <div className="p-4 rounded-xl bg-[#070b19] border border-slate-800">
                                        <h3 className="font-bold text-rose-300 mb-2">
                                            Kekurangan Projek
                                        </h3>
                                        <ul className="list-disc pl-4 space-y-1 text-slate-300">
                                            {(item.kekurangan_proyek?.length
                                                ? item.kekurangan_proyek
                                                : ['Belum ada catatan kekurangan spesifik.']
                                            ).map((k, i) => (
                                                <li key={i}>{k}</li>
                                            ))}
                                        </ul>
                                    </div>

                                    <div className="p-4 rounded-xl bg-[#070b19] border border-slate-800">
                                        <h3 className="font-bold text-emerald-300 mb-2">
                                            Perbaikan untuk Menambah Peluang Lolos
                                        </h3>
                                        <ul className="list-disc pl-4 space-y-1 text-slate-300">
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