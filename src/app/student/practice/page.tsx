'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Brain,
  Mic,
  MicOff,
  Upload,
  Volume2,
  FileText,
  ChevronRight,
  LogOut,
  Video,
  AlertTriangle,
  CheckCircle2,
  Printer,
  Loader2,
  Trophy,
} from 'lucide-react';

interface PenilaianRow {
  aspek: string;
  kelebihan: string;
  kekurangan: string;
  catatan_peluang_menang: string;
}

interface VideoMetadata {
  file?: string;
  ext?: string;
  size_mb?: number;
  ffmpeg_extracted?: boolean;
}

interface VideoReviewResponse {
  filename?: string;
  ringkasan: string;
  tabel_penilaian: PenilaianRow[];
  catatan_tambahan_menang?: string[];
  metadata?: VideoMetadata;
  prep_error?: string | null;
  ffmpeg_available?: boolean;
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '');

const DEFAULT_RUBRIC =
  'Kriteria Penilaian Lomba Inovasi & Pitching (100%): Konten & Demo 40%, Visual & Slide 30%, Penyampaian & Audio 30%. Fokus pada kejelasan masalah, bukti uji coba nyata, dan alur pitch.';

export default function PracticeAIPage() {
  const router = useRouter();

  // State wawancara interaktif
  const [isRecording, setIsRecording] = useState(false);
  const [judgeSpeech, setJudgeSpeech] = useState(
    'Kami mengapresiasi metode yang Anda tawarkan. Bagaimana rancangan infrastruktur dan arsitektur sistem ini menangani konkurensi data pengguna dalam skala besar?'
  );
  const [voiceTone, setVoiceTone] = useState('Hanya Teks');
  const [proposalText, setProposalText] = useState('');

  // State review video presentasi
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [rubricFile, setRubricFile] = useState<File | null>(null);
  const [rubricText, setRubricText] = useState(DEFAULT_RUBRIC);
  const [runTranscribe, setRunTranscribe] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewResult, setReviewResult] = useState<VideoReviewResponse | null>(
    null
  );

  const handleToggleRecord = () => {
    setIsRecording((prev) => !prev);
  };

  const handleNextQuestion = () => {
    setJudgeSpeech(
      'Pertanyaan berikutnya: Apa keunggulan kompetitif utama (Unique Selling Point) dari produk ini dibanding kompetitor yang ada di pasar saat ini?'
    );
  };

  const handleExitSession = () => {
    router.push('/login');
  };

  const handleSaveProposal = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!proposalText.trim()) {
      alert('Silakan masukkan ringkasan proposal atau naskah project Anda.');
      return;
    }
    setRubricText((prev) =>
      prev.includes('Ringkasan Proposal:')
        ? prev
        : `${prev}\nRingkasan Proposal: ${proposalText.trim()}`
    );
    alert(
      'Proposal project berhasil disimpan dan ikut disertakan sebagai konteks rubrik/review!'
    );
  };

  const handleVideoReviewSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setReviewError(null);

    if (!videoFile) {
      setReviewError('Pilih file video presentasi (.mp4, dll.) terlebih dahulu.');
      return;
    }

    setIsReviewing(true);
    try {
      const formData = new FormData();
      formData.append('video', videoFile);
      formData.append('rubric_text', rubricText);
      if (rubricFile) {
        formData.append('rubric_file', rubricFile);
      }
      formData.append('run_transcribe', String(runTranscribe));

      const res = await fetch(`${API_BASE}/api/practice/video-review`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`HTTP ${res.status}: ${errText.slice(0, 240)}`);
      }

      const data: VideoReviewResponse = await res.json();
      setReviewResult(data);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal memproses review video.';
      setReviewError(msg);
    } finally {
      setIsReviewing(false);
    }
  };

  const handleExportPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* 1. Header Judul Halaman Utama & Tombol Keluar */}
      <div className="bg-[#0e162f] border border-slate-800 rounded-3xl p-6 lg:p-8 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center space-x-2">
            <Brain className="w-7 h-7 text-cyan-400" />
            <span>Ruang Latihan Wawancara & Review Video</span>
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Simulasi tanya jawab bersama AI Juri dan evaluasi video presentasi berbasis rubrik lomba.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExitSession}
          className="bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-semibold px-4 py-2.5 rounded-2xl transition-all flex items-center space-x-2 shrink-0"
        >
          <LogOut className="w-4 h-4" />
          <span>Keluar Sesi</span>
        </button>
      </div>

      {/* 2. Grid Bagian Atas (Wawancara Interaktif) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#0c142b] border border-slate-800 rounded-3xl p-6 flex flex-col items-center justify-between text-center space-y-6 shadow-xl">
          <div className="w-full flex flex-col items-center">
            <div className="relative w-36 h-36 lg:w-44 lg:h-44 rounded-3xl bg-gradient-to-tr from-blue-600/30 via-cyan-500/20 to-slate-800 border-2 border-cyan-400/40 p-1 shadow-2xl flex items-center justify-center overflow-hidden">
              <div className="w-full h-full bg-[#070b19] rounded-[22px] flex items-center justify-center">
                <Brain
                  className={`w-20 h-20 text-cyan-400 transition-transform duration-300 ${isRecording ? 'scale-110 animate-pulse' : ''
                    }`}
                />
              </div>
            </div>

            <div className="flex items-center justify-center space-x-1.5 my-6 h-8">
              <span
                className={`w-1.5 bg-cyan-400 rounded-full transition-all duration-300 ${isRecording ? 'h-8 animate-bounce' : 'h-3'
                  }`}
              />
              <span
                className={`w-1.5 bg-blue-500 rounded-full transition-all duration-300 ${isRecording ? 'h-6 animate-bounce delay-75' : 'h-5'
                  }`}
              />
              <span
                className={`w-1.5 bg-cyan-300 rounded-full transition-all duration-300 ${isRecording ? 'h-10 animate-bounce delay-150' : 'h-2'
                  }`}
              />
              <span
                className={`w-1.5 bg-blue-400 rounded-full transition-all duration-300 ${isRecording ? 'h-5 animate-bounce delay-100' : 'h-4'
                  }`}
              />
              <span
                className={`w-1.5 bg-cyan-400 rounded-full transition-all duration-300 ${isRecording ? 'h-7 animate-bounce' : 'h-3'
                  }`}
              />
            </div>

            <button
              type="button"
              onClick={handleToggleRecord}
              className={`w-full max-w-xs py-3.5 rounded-2xl font-bold text-sm transition-all flex items-center justify-center space-x-2 shadow-lg ${isRecording
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse'
                  : 'bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white shadow-cyan-950/50'
                }`}
            >
              {isRecording ? (
                <MicOff className="w-5 h-5" />
              ) : (
                <Mic className="w-5 h-5" />
              )}
              <span>{isRecording ? 'Berhenti Bicara' : 'Mulai Bicara'}</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#0c142b] border border-slate-800 rounded-3xl p-6 lg:p-8 flex flex-col justify-between space-y-6 shadow-xl">
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <Volume2 className="w-5 h-5 text-cyan-400" />
              <h2 className="text-lg font-bold text-white">
                Transkrip Jawaban / Pertanyaan Juri
              </h2>
            </div>

            <div className="bg-[#070b19] border border-slate-800 rounded-2xl p-5 min-h-[160px] text-slate-200 text-sm leading-relaxed relative">
              <p className="italic text-slate-300">&quot;{judgeSpeech}&quot;</p>
            </div>
          </div>

          <div className="space-y-4 pt-4 border-t border-slate-800/80">
            <div>
              <label
                htmlFor="voiceModeSelect"
                className="text-xs font-medium text-slate-400 block mb-2"
              >
                Transkrip Jawaban / Mode Output
              </label>
              <select
                id="voiceModeSelect"
                value={voiceTone}
                onChange={(e) => setVoiceTone(e.target.value)}
                className="w-full bg-[#070b19] border border-slate-700/60 rounded-xl px-4 py-3 text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                <option value="Hanya Teks">Hanya Teks</option>
                <option value="Juri Teknis Kritis">Juri Teknis Kritis</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextQuestion}
              className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-bold text-sm py-3.5 rounded-2xl transition-all shadow-lg shadow-cyan-950/50 flex items-center justify-center space-x-2"
            >
              <span>Pertanyaan Selanjutnya</span>
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* 3. Review Video Presentasi Berdasarkan Rubrik Lomba */}
      <div className="bg-[#0c142b] border border-slate-800 rounded-3xl p-6 lg:p-8 space-y-6 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <Video className="w-5 h-5 text-cyan-400" />
            <h2 className="text-lg font-bold text-white">
              Review Video Presentasi (Tabel Penilaian Rubrik)
            </h2>
          </div>
          <span className="text-[11px] font-mono text-slate-400 bg-[#070b19] border border-slate-800 px-3 py-1 rounded-full">
            POST /api/practice/video-review
          </span>
        </div>

        <form onSubmit={handleVideoReviewSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#070b19] border border-slate-800 rounded-2xl p-4 space-y-2">
              <label
                htmlFor="videoUpload"
                className="text-xs font-semibold text-slate-200 block"
              >
                File Video Presentasi (Wajib)
              </label>
              <input
                id="videoUpload"
                type="file"
                accept="video/*"
                onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-cyan-500/20 file:text-cyan-300 hover:file:bg-cyan-500/30"
              />
              {videoFile && (
                <p className="text-[11px] text-cyan-300">
                  Terpilih: {videoFile.name} (
                  {(videoFile.size / 1e6).toFixed(2)} MB)
                </p>
              )}
            </div>

            <div className="bg-[#070b19] border border-slate-800 rounded-2xl p-4 space-y-2">
              <label
                htmlFor="rubricUpload"
                className="text-xs font-semibold text-slate-200 block"
              >
                File Rubrik Lomba (Opsional)
              </label>
              <input
                id="rubricUpload"
                type="file"
                accept=".pdf,.doc,.docx,.txt,.md"
                onChange={(e) => setRubricFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-slate-700/60 file:text-slate-200 hover:file:bg-slate-700"
              />
              {rubricFile && (
                <p className="text-[11px] text-slate-300">
                  Rubrik: {rubricFile.name}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="rubricText"
              className="text-xs font-medium text-slate-400 block mb-2"
            >
              Parameter / Bobot Rubrik Lomba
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
            <label className="inline-flex items-center space-x-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={runTranscribe}
                onChange={(e) => setRunTranscribe(e.target.checked)}
                className="rounded border-slate-600 bg-[#070b19] text-cyan-500 focus:ring-cyan-500"
              />
              <span>Jalankan transkripsi audio (run_transcribe)</span>
            </label>

            <button
              type="submit"
              disabled={isReviewing}
              className="bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 disabled:opacity-60 text-white font-bold text-xs px-6 py-3 rounded-xl transition-all shadow-lg shadow-cyan-950/50 flex items-center space-x-2"
            >
              {isReviewing ? (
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

        {reviewError && (
          <div className="bg-rose-500/10 border border-rose-500/40 text-rose-200 text-xs rounded-2xl p-4">
            {reviewError}
          </div>
        )}

        {/* Hasil Tabel Penilaian */}
        {reviewResult && (
          <div className="space-y-5 pt-4 border-t border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="font-semibold text-white">
                  {reviewResult.filename ||
                    reviewResult.metadata?.file ||
                    'Hasil Review'}
                </span>
                {typeof reviewResult.metadata?.size_mb === 'number' && (
                  <span className="bg-[#070b19] border border-slate-800 px-2.5 py-0.5 rounded-full text-slate-400">
                    {reviewResult.metadata.size_mb} MB
                  </span>
                )}
                {reviewResult.metadata?.ext && (
                  <span className="bg-[#070b19] border border-slate-800 px-2.5 py-0.5 rounded-full uppercase text-slate-400">
                    {reviewResult.metadata.ext}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleExportPdf}
                className="bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold px-4 py-2 rounded-xl flex items-center space-x-2 print:hidden"
              >
                <Printer className="w-4 h-4 text-cyan-400" />
                <span>Cetak / Export PDF</span>
              </button>
            </div>

            {reviewResult.ffmpeg_available === false && (
              <div className="bg-amber-500/10 border border-amber-500/40 text-amber-200 text-xs rounded-2xl p-4 flex items-start space-x-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    Evaluasi parsial (verifikasi juri manusia dianjurkan)
                  </p>
                  <p className="text-amber-200/90 mt-0.5">
                    {reviewResult.prep_error ||
                      'Ekstraksi frame/audio penuh belum aktif di environment ini.'}
                  </p>
                </div>
              </div>
            )}

            <div className="bg-[#070b19] border border-slate-800 rounded-2xl p-4 text-sm text-slate-200 leading-relaxed">
              <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400 block mb-1">
                Ringkasan Evaluasi
              </span>
              {reviewResult.ringkasan}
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
                  {(reviewResult.tabel_penilaian || []).map((row, idx) => (
                    <tr key={`${row.aspek}-${idx}`} className="align-top">
                      <td className="p-3.5 font-semibold text-white whitespace-nowrap">
                        {row.aspek}
                      </td>
                      <td className="p-3.5 text-emerald-200/90 leading-relaxed">
                        {row.kelebihan}
                      </td>
                      <td className="p-3.5 text-rose-200/90 leading-relaxed">
                        {row.kekurangan}
                      </td>
                      <td className="p-3.5 text-cyan-100/90 leading-relaxed">
                        {row.catatan_peluang_menang}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {reviewResult.catatan_tambahan_menang &&
              reviewResult.catatan_tambahan_menang.length > 0 && (
                <div className="bg-[#070b19] border border-slate-800 rounded-2xl p-5 space-y-2.5">
                  <div className="flex items-center space-x-2 text-cyan-400 text-xs font-bold uppercase tracking-wider">
                    <Trophy className="w-4 h-4" />
                    <span>Catatan Tambahan Peluang Menang</span>
                  </div>
                  <ul className="list-disc list-inside space-y-1.5 text-sm text-slate-200">
                    {reviewResult.catatan_tambahan_menang.map((note, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {note}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
          </div>
        )}
      </div>

      {/* 4. Card Bagian Bawah: Halaman Upload Proposal / Project */}
      <div className="bg-[#0c142b] border border-slate-800 rounded-3xl p-6 lg:p-8 space-y-4 shadow-xl">
        <div className="flex items-center space-x-2">
          <FileText className="w-5 h-5 text-cyan-400" />
          <h2 className="text-lg font-bold text-white">
            Halaman Upload Proposal / Project
          </h2>
        </div>
        <p className="text-xs text-slate-400">
          Masukkan naskah ringkasan atau proposal proyek Anda agar AI Juri dapat menyesuaikan materi wawancara dan konteks review.
        </p>

        <form onSubmit={handleSaveProposal} className="space-y-4">
          <textarea
            rows={4}
            placeholder="Ketik atau tempelkan ringkasan proposal project Anda di sini..."
            value={proposalText}
            onChange={(e) => setProposalText(e.target.value)}
            className="w-full bg-[#070b19] border border-slate-700/60 rounded-2xl p-4 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-all resize-none"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              className="bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-semibold text-xs px-6 py-2.5 rounded-xl transition-all shadow-md shadow-cyan-950/50 flex items-center space-x-2"
            >
              <Upload className="w-4 h-4" />
              <span>Unggah Proposal</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}