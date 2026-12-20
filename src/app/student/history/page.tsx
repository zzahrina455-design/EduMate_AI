'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  History as HistoryIcon,
  FileText,
  Clock,
  LogOut,
  Trash2,
  X,
  Bot,
  User,
  MessageSquare,
  ArrowRight,
  Video,
  Printer,
  Trophy,
} from 'lucide-react';

interface RecommendationItem {
  id: string;
  nama_lomba: string;
  kategori: string;
  persyaratan: string;
  tingkatan: string;
  instagram_url: string;
  deadline: string;
  kecocokan_persen: number;
  catatan_kurang_cocok?: string;
  kekurangan_proyek?: string[];
  saran_perbaikan?: string[];
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  time: string;
  file_path?: string | null;
  recommendations?: RecommendationItem[];
}

interface PenilaianRow {
  aspek: string;
  kelebihan: string;
  kekurangan: string;
  catatan_peluang_menang: string;
}

interface PracticeFeedback {
  filename?: string;
  ringkasan?: string;
  tabel_penilaian?: PenilaianRow[];
  catatan_tambahan_menang?: string[];
  metadata?: { file?: string; ext?: string; size_mb?: number };
  ffmpeg_available?: boolean;
  prep_error?: string | null;
}

interface HistoryItem {
  id: string;
  rawId: string;
  type: 'chat' | 'practice';
  source: 'backend' | 'local';
  sessionId: string;
  activity: string;
  timestamp: string;
  sortTime: number;
  status: 'Completed' | 'Pending';
  conversation: ChatMessage[];
  file_path?: string | null;
  recommendations?: RecommendationItem[];
  practiceFeedback?: PracticeFeedback;
}

const STORAGE_KEY_PREFIX = 'edumate_chat_session_';
const PRACTICE_STORAGE_KEY = 'edumate_practice_history';
const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'https://edumate-aibackend.vercel.app'
).replace(/\/$/, '');

const getCookie = (name: string): string | null => {
  if (typeof document === 'undefined') return null;
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop()?.split(';').shift() || null;
  return null;
};

const eraseCookie = (name: string) => {
  if (typeof document !== 'undefined') {
    document.cookie = `${name}=; Max-Age=-99999999; path=/;`;
  }
};

function formatDateParts(rawDate?: string | null) {
  const parsedDate = rawDate ? new Date(rawDate) : null;
  const isValidDate = parsedDate && !Number.isNaN(parsedDate.getTime());
  return {
    timeStr: isValidDate
      ? parsedDate.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      })
      : '--:--',
    dateStr: isValidDate
      ? parsedDate.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
      : 'Tanggal tidak tersedia',
    sortTime: isValidDate ? parsedDate.getTime() : 0,
  };
}

export default function HistoryPage() {
  const router = useRouter();
  const [historyList, setHistoryList] = useState<HistoryItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<HistoryItem | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'chat' | 'practice'>('all');
  const [loading, setLoading] = useState<boolean>(true);

  const getAuthToken = (): string | null => {
    if (typeof window === 'undefined') return null;
    return getCookie('token') || localStorage.getItem('token');
  };

  const getUserId = (): string | null => {
    if (typeof window === 'undefined') return null;
    const direct = localStorage.getItem('user_id');
    if (direct && /^\d+$/.test(direct)) return direct;
    const token = getAuthToken();
    if (!token) return null;
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const decoded = JSON.parse(
        atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))
      );
      const candidate = decoded?.user_id ?? decoded?.id ?? decoded?.sub;
      return candidate && /^\d+$/.test(String(candidate))
        ? String(candidate)
        : null;
    } catch {
      return null;
    }
  };

  const readLocalPracticeItems = (): HistoryItem[] => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(PRACTICE_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.map((entry: any) => {
        const feedback: PracticeFeedback = entry?.payload || {};
        const { timeStr, dateStr, sortTime } = formatDateParts(entry?.created_at);
        const filename =
          feedback.filename || feedback.metadata?.file || 'Video Presentasi';
        return {
          id: String(entry?.id || `local-${Date.now()}`),
          rawId: String(entry?.id || ''),
          type: 'practice',
          source: 'local',
          sessionId: 'Latihan AI',
          activity: `Review Video: ${filename}`,
          timestamp: `${dateStr}, ${timeStr}`,
          sortTime,
          status: 'Completed',
          conversation: [],
          practiceFeedback: feedback,
        };
      });
    } catch {
      return [];
    }
  };

  const fetchHistory = async () => {
    setLoading(true);
    const token = getAuthToken();

    if (!token) {
      setLoading(false);
      router.push('/login');
      return;
    }

    const merged: HistoryItem[] = [];

    try {
      const chatRes = await fetch('/api/student/chat/history', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (chatRes.status === 401) {
        router.push('/login');
        return;
      }

      if (chatRes.ok) {
        const result = await chatRes.json();
        const rawItems = Array.isArray(result.data)
          ? result.data
          : Array.isArray(result)
            ? result
            : [];

        const chatItems: HistoryItem[] = rawItems.map((item: any) => {
          const { timeStr, dateStr, sortTime } = formatDateParts(item.created_at);
          const sessionId = String(item.session_id || `legacy-${item.id}`);
          const recs: RecommendationItem[] = Array.isArray(item.recommendations)
            ? item.recommendations
            : [];

          return {
            id: `chat-${item.id}`,
            rawId: String(item.id),
            type: 'chat',
            source: 'backend',
            sessionId,
            activity: item.prompt || 'Konsultasi Lomba',
            timestamp: `${dateStr}, ${timeStr}`,
            sortTime,
            status: 'Completed',
            file_path: item.file_path ?? null,
            recommendations: recs,
            conversation: [
              {
                id: `u-${item.id}`,
                sender: 'user',
                text: item.prompt || '',
                time: timeStr,
                file_path: item.file_path ?? null,
              },
              {
                id: `ai-${item.id}`,
                sender: 'ai',
                text: item.response || '',
                time: timeStr,
                recommendations: recs,
              },
            ],
          };
        });
        merged.push(...chatItems);
      }
    } catch (err) {
      console.error('Gagal mengambil riwayat Tanya AI:', err);
    }

    const localPractice = readLocalPracticeItems();
    const backendPracticeIds = new Set<string>();

    try {
      const userId = getUserId();
      const url = userId
        ? `${API_BASE}/api/practice/history?user_id=${encodeURIComponent(userId)}`
        : `${API_BASE}/api/practice/history`;

      const practiceRes = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (practiceRes.ok) {
        const pResult = await practiceRes.json();
        const pRows = Array.isArray(pResult.data) ? pResult.data : [];

        const practiceItems: HistoryItem[] = pRows.map((row: any) => {
          backendPracticeIds.add(`practice-${row.id}`);
          const feedback: PracticeFeedback = row.feedback || {};
          const { timeStr, dateStr, sortTime } = formatDateParts(row.created_at);
          const filename =
            row.filename || feedback.filename || 'Video Presentasi';

          return {
            id: `practice-${row.id}`,
            rawId: String(row.id),
            type: 'practice',
            source: 'backend',
            sessionId: 'Latihan AI',
            activity: `Review Video: ${filename}`,
            timestamp: `${dateStr}, ${timeStr}`,
            sortTime,
            status: 'Completed',
            conversation: [],
            practiceFeedback: feedback,
          };
        });
        merged.push(...practiceItems);
      }
    } catch (err) {
      console.error('Gagal mengambil riwayat Latihan AI dari backend:', err);
    }

    for (const localItem of localPractice) {
      if (!backendPracticeIds.has(localItem.id)) {
        merged.push(localItem);
      }
    }

    merged.sort((a, b) => b.sortTime - a.sortTime);
    setHistoryList(merged);
    setLoading(false);
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const filteredList = useMemo(() => {
    if (filterType === 'all') return historyList;
    return historyList.filter((item) => item.type === filterType);
  }, [historyList, filterType]);

  const handleLogout = () => {
    eraseCookie('token');
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
    }
    router.push('/login');
  };

  const handleContinueChat = (e: React.MouseEvent | null, item: HistoryItem) => {
    if (e) e.stopPropagation();
    const sid = item.sessionId || `legacy-${item.rawId}`;

    if (typeof window !== 'undefined') {
      const existingRaw = sessionStorage.getItem(`${STORAGE_KEY_PREFIX}${sid}`);
      let existingMessages: ChatMessage[] = [];
      let existingRecIds: string[] = [];

      if (existingRaw) {
        try {
          const parsed = JSON.parse(existingRaw);
          if (Array.isArray(parsed.messages)) existingMessages = parsed.messages;
          if (Array.isArray(parsed.recommendedIds))
            existingRecIds = parsed.recommendedIds;
        } catch {
          // Abaikan cache rusak
        }
      }

      const mergedMessages =
        existingMessages.length > 0 ? existingMessages : item.conversation;
      const recIdsFromItem = (item.recommendations || [])
        .map((r) => r.id)
        .filter(Boolean);
      const mergedRecIds = Array.from(
        new Set([...existingRecIds, ...recIdsFromItem])
      );

      sessionStorage.setItem(
        `${STORAGE_KEY_PREFIX}${sid}`,
        JSON.stringify({
          messages: mergedMessages,
          recommendedIds: mergedRecIds,
        })
      );
    }

    router.push(`/student/chat?session=${encodeURIComponent(sid)}`);
  };

  const handleDeleteItem = async (e: React.MouseEvent, item: HistoryItem) => {
    e.stopPropagation();
    if (!confirm('Apakah Anda yakin ingin menghapus riwayat ini?')) return;

    const token = getAuthToken();
    if (!token) {
      router.push('/login');
      return;
    }

    try {
      if (item.type === 'chat') {
        const res = await fetch(`/api/student/chat/history/${item.rawId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
      } else {
        if (item.source === 'backend') {
          const userId = getUserId();
          const url = userId
            ? `${API_BASE}/api/practice/history/${item.rawId}?user_id=${encodeURIComponent(userId)}`
            : `${API_BASE}/api/practice/history/${item.rawId}`;
          await fetch(url, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          });
        }
        if (typeof window !== 'undefined') {
          const raw = localStorage.getItem(PRACTICE_STORAGE_KEY);
          const prev = raw ? JSON.parse(raw) : [];
          const next = Array.isArray(prev)
            ? prev.filter((p: any) => String(p?.id) !== item.id)
            : [];
          localStorage.setItem(PRACTICE_STORAGE_KEY, JSON.stringify(next));
        }
      }

      setHistoryList((prev) => prev.filter((h) => h.id !== item.id));
      if (selectedItem?.id === item.id) {
        setSelectedItem(null);
      }
    } catch (err) {
      console.error('Gagal menghapus riwayat:', err);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner & Tombol Keluar */}
      <div className="bg-[#0e162f] border border-slate-800 rounded-3xl p-6 lg:p-8 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center space-x-2">
            <HistoryIcon className="w-6 h-6 text-cyan-400" />
            <span>Riwayat Aktivitas</span>
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Daftar rekam jejak konsultasi Tanya AI dan review video Latihan AI Anda.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-semibold px-4 py-2.5 rounded-2xl transition-all flex items-center space-x-2 shrink-0"
        >
          <LogOut className="w-4 h-4" />
          <span>Keluar</span>
        </button>
      </div>

      {/* Filter Tab */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: 'all', label: 'Semua' },
            { key: 'chat', label: 'Tanya AI' },
            { key: 'practice', label: 'Latihan AI' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilterType(tab.key)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${filterType === tab.key
                ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                : 'bg-[#0c142b] border-slate-800 text-slate-400 hover:text-white'
              }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Daftar Riwayat Aktivitas */}
      <div className="bg-[#0c142b] border border-slate-800 rounded-3xl p-6 shadow-xl">
        {loading ? (
          <div className="text-center py-12 text-slate-400 text-sm">
            Memuat riwayat aktivitas...
          </div>
        ) : filteredList.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-sm">
            Belum ada riwayat aktivitas yang tersimpan.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredList.map((item) => (
              <div
                key={item.id}
                className="w-full flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-[#070b19] border border-slate-800/80 rounded-2xl hover:border-cyan-500/50 transition-all gap-3 group"
              >
                <button
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className="flex items-start space-x-3 text-left flex-1 bg-transparent border-none cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-cyan-500/20 transition-colors">
                    {item.type === 'practice' ? (
                      <Video className="w-5 h-5 text-cyan-400" />
                    ) : (
                      <FileText className="w-5 h-5 text-cyan-400" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-semibold text-white text-sm sm:text-base group-hover:text-cyan-300 transition-colors line-clamp-1">
                        {item.activity}
                      </h4>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${item.type === 'practice'
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                            : 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30'
                          }`}
                      >
                        {item.type === 'practice' ? 'Latihan AI' : 'Tanya AI'}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 flex flex-wrap items-center gap-2 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{item.timestamp}</span>
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {item.sessionId}
                      </span>
                      {item.file_path && (
                        <span className="text-cyan-400">(Berkas Terlampir)</span>
                      )}
                    </span>
                  </div>
                </button>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  {item.type === 'chat' ? (
                    <button
                      type="button"
                      onClick={(e) => handleContinueChat(e, item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 transition-colors"
                    >
                      <span>Lanjutkan</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => router.push('/student/practice')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-colors"
                    >
                      <span>Buka Latihan</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                    {item.status}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => handleDeleteItem(e, item)}
                    className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 transition-colors"
                    title="Hapus Riwayat"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Detail */}
      {selectedItem && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0c142b] border border-slate-800 rounded-3xl max-w-4xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-fadeIn">
            <div className="p-6 bg-[#0e162f] border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                  {selectedItem.type === 'practice' ? (
                    <Video className="w-5 h-5" />
                  ) : (
                    <MessageSquare className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-white line-clamp-1">
                    {selectedItem.activity}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {selectedItem.timestamp} •{' '}
                    <span className="font-mono text-cyan-400">
                      {selectedItem.sessionId}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 flex-1 bg-[#070b19]">
              {selectedItem.type === 'practice' ? (
                <div className="space-y-4">
                  {selectedItem.practiceFeedback?.ringkasan && (
                    <div className="bg-[#0c142b] border border-slate-800 rounded-2xl p-4 text-sm text-slate-200">
                      {selectedItem.practiceFeedback.ringkasan}
                    </div>
                  )}

                  <div className="overflow-x-auto rounded-2xl border border-slate-800">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#0e162f] text-cyan-300 border-b border-slate-800">
                          <th className="p-3 font-semibold">Aspek</th>
                          <th className="p-3 font-semibold">Kelebihan</th>
                          <th className="p-3 font-semibold">Kekurangan</th>
                          <th className="p-3 font-semibold">
                            Catatan Peluang Menang
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80 bg-[#0c142b]">
                        {(
                          selectedItem.practiceFeedback?.tabel_penilaian || []
                        ).map((row, idx) => (
                          <tr key={`${row.aspek}-${idx}`} className="align-top">
                            <td className="p-3 font-semibold text-white whitespace-nowrap">
                              {row.aspek}
                            </td>
                            <td className="p-3 text-emerald-200/90">
                              {row.kelebihan}
                            </td>
                            <td className="p-3 text-rose-200/90">
                              {row.kekurangan}
                            </td>
                            <td className="p-3 text-cyan-100/90">
                              {row.catatan_peluang_menang}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {selectedItem.practiceFeedback?.catatan_tambahan_menang &&
                    selectedItem.practiceFeedback.catatan_tambahan_menang
                      .length > 0 && (
                      <div className="bg-[#0c142b] border border-slate-800 rounded-2xl p-4 space-y-2">
                        <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase">
                          <Trophy className="w-4 h-4" />
                          <span>Catatan Tambahan Peluang Menang</span>
                        </div>
                        <ul className="list-disc list-inside space-y-1 text-sm text-slate-200">
                          {selectedItem.practiceFeedback.catatan_tambahan_menang.map(
                            (note, idx) => (
                              <li key={idx}>{note}</li>
                            )
                          )}
                        </ul>
                      </div>
                    )}
                </div>
              ) : selectedItem.conversation &&
                selectedItem.conversation.length > 0 ? (
                selectedItem.conversation.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex items-start space-x-3 ${msg.sender === 'user'
                        ? 'flex-row-reverse space-x-reverse'
                        : ''
                      }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${msg.sender === 'user'
                          ? 'bg-gradient-to-tr from-blue-600 to-cyan-500 text-white'
                          : 'bg-[#0c142b] border border-cyan-500/40 text-cyan-400'
                        }`}
                    >
                      {msg.sender === 'user' ? (
                        <User className="w-4 h-4" />
                      ) : (
                        <Bot className="w-4 h-4" />
                      )}
                    </div>

                    <div
                      className={`max-w-md rounded-2xl p-3.5 text-xs sm:text-sm leading-relaxed whitespace-pre-line ${msg.sender === 'user'
                          ? 'bg-blue-600 text-white rounded-tr-none'
                          : 'bg-[#0c142b] border border-slate-800 text-slate-200 rounded-tl-none'
                        }`}
                    >
                      <p>{msg.text}</p>
                      <span className="block text-[10px] opacity-60 mt-1 text-right">
                        {msg.time}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center text-xs text-slate-500 py-6">
                  Tidak ada percakapan tercatat untuk aktivitas ini.
                </p>
              )}
            </div>

            <div className="p-4 bg-[#0e162f] border-t border-slate-800 flex items-center justify-end gap-3">
              {selectedItem.type === 'practice' ? (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs px-5 py-2.5 rounded-xl transition-all inline-flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4 text-cyan-400" />
                  <span>Export PDF</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleContinueChat(null, selectedItem)}
                  className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:opacity-95 text-white font-semibold text-xs px-5 py-2.5 rounded-xl transition-all inline-flex items-center gap-1.5"
                >
                  <span>Lanjutkan Percakapan</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs px-5 py-2.5 rounded-xl transition-all"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}