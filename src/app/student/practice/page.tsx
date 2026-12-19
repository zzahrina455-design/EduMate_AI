'use client';

import React, { useState } from 'react';
import {
  Video,
  Upload,
  Loader2,
  AlertTriangle,
  Printer,
  Trophy,
} from 'lucide-react';

interface PenilaianRow {
  aspek: string;
  kelebihan: string;
  kekurangan: string;
  catatan_peluang_menang: string;
}

interface VideoReviewResponse {
  filename?: string;
  ringkasan: string;
  tabel_penilaian: PenilaianRow[];
  catatan_tambahan_menang?: string[];
  metadata?: { file?: string; ext?: string; size_mb?: number };
  prep_error?: string | null;
  ffmpeg_available?: boolean;
}

// Ganti default di bawah ini dengan URL project backend FastAPI kamu di Vercel
const DEFAULT_VERCEL_API = 'https://edumate-ai-backend.vercel.app';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || DEFAULT_VERCEL_API
).replace(/\/$/, '');

const DEFAULT_RUBRIC =
  'Kriteria Penilaian Lomba Inovasi & Pitching (100%): Konten & Demo 40%, Visual & Slide 30%, Penyampaian & Audio 30%. Fokus pada kejelasan masalah, bukti uji coba nyata, dan alur pitch.';

export default function PracticeVideoPage() {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [rubricFile, setRubricFile] = useState<File | null>(null);
  const [rubricText, setRubricText] = useState(DEFAULT_RUBRIC);
  const [runTranscribe, setRunTranscribe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VideoReviewResponse | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (!videoFile) {
      setError('Pilih file video presentasi terlebih dahulu.');
      return;
    }

    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('video', videoFile);
      fd.append('rubric_text', rubricText);
      if (rubricFile) fd.append('rubric_file', rubricFile);
      fd.append('run_transcribe', String(runTranscribe));

      const res = await fetch(`${API_BASE}/api/practice/video-review`, {
        method: 'POST',
        body: fd,
      });

      if (!res.ok) {
        const rawText = await res.text();
        if (res.status === 413) {
          throw new Error(
            'Ukuran video melebihi batas upload Vercel (413 Payload Too Large). Coba kompres video atau uji lewat backend lokal.'
          );
        }
        throw new Error(`HTTP ${res.status}: ${rawText.slice(0, 220)}`);
      }

      const data: VideoReviewResponse = await res.json();
      setResult(data);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menghubungi backend Vercel.';
      setError(
        msg === 'Failed to fetch'
          ? `Failed to fetch ke ${API_BASE}/api/practice/video-review (cek URL backend Vercel, CORS allow_origins untuk edumateai1.vercel.app, dan batas ukuran/timeout serverless).`
          : msg
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#0c142b] border border-slate-800 rounded-3xl p-6 lg:p-8 space-y-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Video className="w-5 h-5 text-cyan-400" />
            <h1 className="text-xl font-bold text-white">
              Review Video Presentasi (Tabel Penilaian Rubrik)
            </h1>
          </div>
          <span className="text-xs font-mono text-slate-400 bg-[#070b19] border border-slate-800 px-3 py-1 rounded-full">
            {API_BASE}/api/practice/video-review
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#070b19] border border-slate-800 rounded-2xl p-4 space-y-2">
              <label
                htmlFor="video"
                className="text-xs font-semibold text-slate-200 block"
              >
                File Video Presentasi (Wajib)
              </label>
              <input
                id="video"
                type="file"
                accept="video/*"
                onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-cyan-500/20 file:text-cyan-300"
              />
              {videoFile && (
                <p className="text-xs text-cyan-300">
                  Terpilih: {videoFile.name} ({(videoFile.size / 1e6).toFixed(2)}{' '}
                  MB)
                </p>
              )}
            </div>

            <div className="bg-[#070b19] border border-slate-800 rounded-2xl p-4 space-y-2">
              <label
                htmlFor="rubricFile"
                className="text-xs font-semibold text-slate-200 block"
              >
                File Rubrik Lomba (Opsional)
              </label>
              <input
                id="rubricFile"
                type="file"
                accept=".pdf,.doc,.docx,.txt,.md"
                onChange={(e) => setRubricFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-slate-700/60 file:text-slate-200"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="rubricText"
              className="text-xs text-slate-400 block mb-2"
            >
              Parameter / Bobrik Lomba
            </label>
            <textarea
              id="rubricText"
              rows={3}
              value={rubricText}
              onChange={(e) => setRubricText(e.target.value)}
              className="w-full bg-[#070b19] border border-slate-700/60 rounded-2xl p-4 text-sm text-slate-200 focus:outline-none focus:border-cyan-500 resize-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={runTranscribe}
                onChange={(e) => setRunTranscribe(e.target.checked)}
                className="rounded border-slate-600 bg-[#070b19] text-cyan-500"
              />
              <span>Jalankan transkripsi audio (run_transcribe)</span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="bg-gradient-to-r from-blue-600 to-cyan-500 disabled:opacity-60 text-white font-bold text-xs px-6 py-3 rounded-xl flex items-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menganalisis Video...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>Review Video Presentasi</span>
                </>
              )}
            </button>
          </div>
        </form>

        {error && (
          <div className="bg-rose-500/10 border border-rose-500/40 text-rose-200 text-xs rounded-2xl p-4">
            {error}
          </div>
        )}

        {result && (
          <div className="space-y-4 pt-4 border-t border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-300">
                <span className="font-semibold text-white">
                  {result.filename || result.metadata?.file || 'Hasil Review'}
                </span>
                {typeof result.metadata?.size_mb === 'number' && (
                  <span className="ml-2 text-slate-400">
                    ({result.metadata.size_mb} MB)
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold px-4 py-2 rounded-xl flex items-center gap-2 print:hidden"
              >
                <Printer className="w-4 h-4 text-cyan-400" />
                <span>Export PDF</span>
              </button>
            </div>

            {result.ffmpeg_available === false && (
              <div className="bg-amber-500/10 border border-amber-500/40 text-amber-200 text-xs rounded-2xl p-4 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  {result.prep_error ||
                    'Evaluasi parsial; verifikasi manual oleh juri manusia dianjurkan.'}
                </span>
              </div>
            )}

            <div className="bg-[#070b19] border border-slate-800 rounded-2xl p-4 text-sm text-slate-200">
              {result.ringkasan}
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-800">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#070b19] text-cyan-300 border-b border-slate-800">
                    <th className="p-3.5 font-semibold">Aspek</th>
                    <th className="p-3.5 font-semibold">Kelebihan</th>
                    <th className="p-3.5 font-semibold">Kekurangan</th>
                    <th className="p-3.5 font-semibold">
                      Catatan Peluang Menang
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 bg-[#0c142b]">
                  {(result.tabel_penilaian || []).map((row, i) => (
                    <tr key={`${row.aspek}-${i}`} className="align-top">
                      <td className="p-3.5 font-semibold text-white whitespace-nowrap">
                        {row.aspek}
                      </td>
                      <td className="p-3.5 text-emerald-200/90">
                        {row.kelebihan}
                      </td>
                      <td className="p-3.5 text-rose-200/90">
                        {row.kekurangan}
                      </td>
                      <td className="p-3.5 text-cyan-100/90">
                        {row.catatan_peluang_menang}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {result.catatan_tambahan_menang &&
              result.catatan_tambahan_menang.length > 0 && (
                <div className="bg-[#070b19] border border-slate-800 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase">
                    <Trophy className="w-4 h-4" />
                    <span>Catatan Tambahan Peluang Menang</span>
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-sm text-slate-200">
                    {result.catatan_tambahan_menang.map((note, i) => (
                      <li key={i}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}
          </div>
        )}
      </div>
    </div>
  );
}