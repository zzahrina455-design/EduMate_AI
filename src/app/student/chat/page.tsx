'use client';

import React, { useState, useEffect, useCallback, Suspense, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Send,
  Paperclip,
  Bot,
  User,
  FileText,
  Loader2,
  PlusSquare,
  ExternalLink,
  AlertTriangle,
  GitBranch,
} from 'lucide-react';

export interface RecommendationItem {
  id: string;
  nama_lomba: string;
  kategori: 'pendanaan' | 'kompetisi' | string;
  persyaratan: string;
  tingkatan: 'nasional' | 'internasional' | string;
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
  github_url?: string | null;
  recommendations?: RecommendationItem[];
  awaitingLowMatchConfirmation?: boolean;
}

const STORAGE_KEY_PREFIX = 'edumate_chat_session_';
const MAX_FILE_MB = 4;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;

function TanyaAIContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const querySessionId = searchParams.get('session');
  const fileInputRef = useRef < HTMLInputElement null |> (null);

  const [sessionId, setSessionId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [promptInput, setPromptInput] = useState<string>('');
  const [githubUrl, setGithubUrl] = useState<string>('');
  const [showGithubInput, setShowGithubInput] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState < File null |> (null);
  const [loading, setLoading] = useState<boolean>(false);
  const [recommendedIds, setRecommendedIds] = useState<string[]>([]);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState<boolean>(false);

  const getAuthToken = (): string | null => {
    if (typeof window === 'undefined') return null;
    const cookieValue = `; ${document.cookie}`;
    const parts = cookieValue.split('; token=');
    if (parts.length === 2) return parts.pop()?.split(';').shift() || null;
    return localStorage.getItem('token');
  };

  const persistSessionCache = (
    sid: string,
    msgs: ChatMessage[],
    recIds: string[],
    awaiting: boolean
  ) => {
    if (typeof window === 'undefined' || !sid) return;
    sessionStorage.setItem(
      `${STORAGE_KEY_PREFIX}${sid}`,
      JSON.stringify({
        messages: msgs,
        recommendedIds: recIds,
        awaitingLowMatchConfirmation: awaiting,
      })
    );
  };

  const createWelcomeMessage = (): ChatMessage => ({
    id: 'welcome-1',
    sender: 'ai',
    text: 'Halo! Saya EduMate AI. Kirim ide proyek, berkas PDF/Word (maks. 4 MB), foto (JPG/PNG), atau link repositori GitHub agar saya rekomendasikan 3 lomba (prioritas kecocokan >= 50%).',
    time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
  });

  const clearSelectedFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      alert(
        `Ukuran berkas ${sizeMb} MB melebihi batas server (${MAX_FILE_MB} MB). Silakan kompres PDF/dokumen terlebih dahulu.`
      );
      e.target.value = '';
      return;
    }

    setSelectedFile(file);
  };

  const loadSession = useCallback(
    async (targetSessionId: string) => {
      const token = getAuthToken();
      if (!token) {
        alert('Sesi login telah habis. Silakan login ulang.');
        router.push('/login');
        return;
      }

      const cachedRaw =
        typeof window !== 'undefined'
          ? sessionStorage.getItem(`${STORAGE_KEY_PREFIX}${targetSessionId}`)
          : null;
      if (cachedRaw) {
        try {
          const cached = JSON.parse(cachedRaw);
          if (Array.isArray(cached.messages) && cached.messages.length > 0) {
            setMessages(cached.messages);
            setRecommendedIds(Array.isArray(cached.recommendedIds) ? cached.recommendedIds : []);
            setAwaitingConfirmation(Boolean(cached.awaitingLowMatchConfirmation));
            return;
          }
        } catch {
          // Abaikan cache rusak
        }
      }

      try {
        const res = await fetch(
          `/api/student/chat/history?session_id=${encodeURIComponent(targetSessionId)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        if (res.status === 401) {
          alert('Sesi login telah habis. Silakan login ulang.');
          router.push('/login');
          return;
        }

        if (res.ok) {
          const result = await res.json();
          const historyItems = Array.isArray(result.data)
            ? result.data
            : Array.isArray(result)
              ? result
              : [];

          const filtered = historyItems.filter((chat: any) =>
            chat.session_id
              ? String(chat.session_id) === String(targetSessionId)
              : !querySessionId
          );

          if (filtered.length === 0) {
            setMessages([createWelcomeMessage()]);
            setRecommendedIds([]);
            setAwaitingConfirmation(false);
            return;
          }

          const formatted: ChatMessage[] = [];
          const collectedIds: string[] = [];
          let lastAwaiting = false;

          filtered.forEach((chat: any) => {
            const chatTime = chat.created_at
              ? new Date(chat.created_at).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              })
              : '';

            formatted.push({
              id: `user-${chat.id}`,
              sender: 'user',
              text: chat.prompt || '',
              time: chatTime,
              file_path: chat.file_path,
              github_url: chat.github_url,
            });

            const recs: RecommendationItem[] = Array.isArray(chat.recommendations)
              ? chat.recommendations
              : [];
            recs.forEach((r) => {
              if (r.id && !collectedIds.includes(r.id)) collectedIds.push(r.id);
            });

            const isAwaiting = Boolean(chat.awaiting_low_match_confirmation);
            lastAwaiting = isAwaiting;

            formatted.push({
              id: `ai-${chat.id}`,
              sender: 'ai',
              text: chat.response || '',
              time: chatTime,
              recommendations: recs,
              awaitingLowMatchConfirmation: isAwaiting,
            });
          });

          setMessages(formatted);
          setRecommendedIds(collectedIds);
          setAwaitingConfirmation(lastAwaiting);
          persistSessionCache(targetSessionId, formatted, collectedIds, lastAwaiting);
        } else {
          setMessages([createWelcomeMessage()]);
        }
      } catch (error) {
        console.error('Gagal mengambil riwayat chat:', error);
        setMessages([createWelcomeMessage()]);
      }
    },
    [querySessionId, router]
  );

  useEffect(() => {
    const activeId = querySessionId || `sess-${Date.now()}`;
    setSessionId(activeId);
    if (!querySessionId) {
      router.replace(`/student/chat?session=${activeId}`);
    }
    loadSession(activeId);
  }, [querySessionId, loadSession, router]);

  const handleNewChat = () => {
    if (loading) return;
    const newSessionId = `sess-${Date.now()}`;
    const welcome = [createWelcomeMessage()];
    setSessionId(newSessionId);
    setMessages(welcome);
    setRecommendedIds([]);
    setAwaitingConfirmation(false);
    setPromptInput('');
    setGithubUrl('');
    clearSelectedFile();
    persistSessionCache(newSessionId, welcome, [], false);
    router.push(`/student/chat?session=${newSessionId}`);
  };

  const parseRecommendations = (result: any): RecommendationItem[] => {
    if (Array.isArray(result?.recommendations)) {
      return result.recommendations.slice(0, 3);
    }
    if (typeof result?.response === 'string') {
      try {
        const parsed = JSON.parse(result.response);
        if (Array.isArray(parsed?.recommendations)) {
          return parsed.recommendations.slice(0, 3);
        }
      } catch {
        // Bukan JSON
      }
    }
    return [];
  };

  const sendMessageText = async (overrideText?: string) => {
    const rawText = (overrideText ?? promptInput).trim();
    if (!rawText && !selectedFile && !githubUrl.trim()) return;

    if (selectedFile && selectedFile.size > MAX_FILE_BYTES) {
      const sizeMb = (selectedFile.size / (1024 * 1024)).toFixed(1);
      alert(
        `Ukuran berkas ${sizeMb} MB melebihi batas server (${MAX_FILE_MB} MB). Silakan kompres berkas terlebih dahulu.`
      );
      return;
    }

    const token = getAuthToken();
    if (!token) {
      alert('Sesi login telah habis. Silakan login ulang.');
      router.push('/login');
      return;
    }

    const userTime = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const activeGithub = githubUrl.trim() || null;
    const activeFile = selectedFile;
    const userMsgId = `temp-user-${Date.now()}`;

    const userMsg: ChatMessage = {
      id: userMsgId,
      sender: 'user',
      text:
        rawText ||
        (activeGithub ? `Analisis repositori: ${activeGithub}` : 'Analisis berkas proyek'),
      time: userTime,
      file_path: activeFile ? activeFile.name : null,
      github_url: activeGithub,
    };

    const nextMessagesWithUser = [...messages, userMsg];
    setMessages(nextMessagesWithUser);
    persistSessionCache(
      sessionId,
      nextMessagesWithUser,
      recommendedIds,
      awaitingConfirmation
    );

    if (overrideText === undefined) {
      setPromptInput('');
    }
    setLoading(true);

    const formData = new FormData();
    formData.append('session_id', sessionId);
    formData.append('prompt', rawText);
    formData.append('excluded_ids', JSON.stringify(recommendedIds));
    formData.append('min_match_score', '50');
    formData.append('limit', '3');
    if (activeGithub) formData.append('github_url', activeGithub);
    if (activeFile) formData.append('file', activeFile);

    try {
      const res = await fetch('/api/student/chat', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (res.status === 401) {
        alert('Sesi login telah habis. Silakan login ulang.');
        router.push('/login');
        return;
      }

      if (res.status === 413) {
        setMessages(messages);
        persistSessionCache(sessionId, messages, recommendedIds, awaitingConfirmation);
        alert(
          `Ukuran permintaan terlalu besar (HTTP 413). Batas upload server sekitar ${MAX_FILE_MB} MB; kompres PDF/dokumen lalu coba lagi.`
        );
        return;
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        console.error('Backend chat error:', res.status, errText);
        alert(`Gagal mendapatkan respon dari EduMate AI (HTTP ${res.status}).`);
        return;
      }

      const result = await res.json();
      const recs = parseRecommendations(result);
      const isAwaiting = Boolean(result?.awaiting_low_match_confirmation);
      const updatedIds = Array.from(
        new Set([...recommendedIds, ...recs.map((r) => r.id).filter(Boolean)])
      );

      const aiMsg: ChatMessage = {
        id: `ai-${result.id || Date.now()}`,
        sender: 'ai',
        text:
          typeof result.response === 'string'
            ? result.response
            : result.summary || 'Berikut rekomendasi lomba yang paling sesuai:',
        time: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        recommendations: recs,
        awaitingLowMatchConfirmation: isAwaiting,
      };

      const finalMessages = [...nextMessagesWithUser, aiMsg];
      setMessages(finalMessages);
      setRecommendedIds(updatedIds);
      setAwaitingConfirmation(isAwaiting);
      persistSessionCache(sessionId, finalMessages, updatedIds, isAwaiting);
      clearSelectedFile();
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Terjadi kesalahan koneksi ke server.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendMessageText();
  };

  const openDetailPage = (recs: RecommendationItem[]) => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(`edumate_detail_${sessionId}`, JSON.stringify(recs));
    }
    router.push(`/student/competitions/detail?session=${encodeURIComponent(sessionId)}`);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-100px)] max-w-6xl mx-auto p-4">
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="text-xs text-slate-400">
          Sesi aktif: <span className="text-cyan-400 font-mono">{sessionId}</span>
        </div>
        <button
          type="button"
          onClick={handleNewChat}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs font-semibold transition"
        >
          <PlusSquare className="w-4 h-4" />
          <span>Catatan Baru</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 p-4 bg-[#070b19] border border-slate-800 rounded-3xl mb-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-start space-x-3 ${msg.sender === 'user' ? 'flex-row-reverse space-x-reverse' : ''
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
              className={`max-w-4xl w-fit rounded-2xl p-4 text-sm leading-relaxed ${msg.sender === 'user'
                ? 'bg-blue-600 text-white rounded-tr-none whitespace-pre-line'
                : 'bg-[#0c142b] border border-slate-800 text-slate-200 rounded-tl-none space-y-3'
                }`}
            >
              {msg.text && <p className="whitespace-pre-line">{msg.text}</p>}

              {msg.sender === 'ai' && msg.awaitingLowMatchConfirmation && (
                <div className="pt-1">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => sendMessageText('rekomendasikan')}
                    className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-semibold transition disabled:opacity-50"
                  >
                    Tampilkan Lomba (&lt; 50%) — Kirim &quot;rekomendasikan&quot;
                  </button>
                </div>
              )}

              {msg.file_path && (
                <div className="mt-2 text-xs text-cyan-200 flex items-center space-x-1">
                  <FileText className="w-3.5 h-3.5" />
                  <span>{msg.file_path.split('/').pop()}</span>
                </div>
              )}

              {msg.github_url && (
                <div className="mt-1 text-xs text-cyan-200 flex items-center space-x-1">
                  <GitBranch className="w-3.5 h-3.5" />
                  <span className="truncate">{msg.github_url}</span>
                </div>
              )}

              {msg.sender === 'ai' &&
                msg.recommendations &&
                msg.recommendations.length > 0 && (
                  <div className="space-y-3 pt-1">
                    <div className="overflow-x-auto rounded-xl border border-slate-700/80">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-900/90 text-cyan-300">
                          <tr>
                            <th className="p-2.5 border-b border-slate-700">Nama Lomba</th>
                            <th className="p-2.5 border-b border-slate-700">Kategori</th>
                            <th className="p-2.5 border-b border-slate-700">Persyaratan</th>
                            <th className="p-2.5 border-b border-slate-700">Tingkatan Lomba</th>
                            <th className="p-2.5 border-b border-slate-700">Link Instagram</th>
                            <th className="p-2.5 border-b border-slate-700">Deadline</th>
                            <th className="p-2.5 border-b border-slate-700">Tingkat Kecocokan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800 bg-[#070b19]/70">
                          {msg.recommendations.map((item) => {
                            const isWarning = item.kecocokan_persen <= 50;
                            return (
                              <tr key={item.id} className="align-top">
                                <td className="p-2.5 font-semibold text-white">
                                  {item.nama_lomba}
                                </td>
                                <td className="p-2.5 capitalize">{item.kategori}</td>
                                <td className="p-2.5 text-slate-300">{item.persyaratan}</td>
                                <td className="p-2.5 capitalize">{item.tingkatan}</td>
                                <td className="p-2.5">
                                  {item.instagram_url ? (
                                    <a
                                      href={item.instagram_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-cyan-400 hover:underline"
                                    >
                                      <span>Instagram</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  ) : (
                                    <span className="text-slate-500">-</span>
                                  )}
                                </td>
                                <td className="p-2.5 whitespace-nowrap">{item.deadline}</td>
                                <td className="p-2.5 whitespace-nowrap">
                                  <span
                                    className={`px-2 py-0.5 rounded-full font-semibold ${isWarning
                                      ? 'bg-amber-500/20 text-amber-300'
                                      : 'bg-emerald-500/20 text-emerald-300'
                                      }`}
                                  >
                                    {item.kecocokan_persen}%
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {msg.recommendations.some((r) => r.kecocokan_persen <= 50) && (
                      <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>Catatan Kecocokan (&le; 50%)</span>
                        </div>
                        {msg.recommendations
                          .filter((r) => r.kecocokan_persen <= 50)
                          .map((r) => (
                            <p key={r.id}>
                              - <strong>{r.nama_lomba}</strong> ({r.kecocokan_persen}%):{' '}
                              {r.catatan_kurang_cocok ||
                                'Perlu penyesuaian cakupan proyek agar memenuhi kriteria utama lomba.'}
                            </p>
                          ))}
                      </div>
                    )}

                    {msg.recommendations.some(
                      (r) => r.kecocokan_persen > 50 && r.catatan_kurang_cocok
                    ) && (
                        <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-200 text-xs space-y-1">
                          <div className="font-semibold">Catatan Penyesuaian (&gt; 50%)</div>
                          {msg.recommendations
                            .filter((r) => r.kecocokan_persen > 50 && r.catatan_kurang_cocok)
                            .map((r) => (
                              <p key={r.id}>
                                - <strong>{r.nama_lomba}</strong> ({r.kecocokan_persen}%):{' '}
                                {r.catatan_kurang_cocok}
                              </p>
                            ))}
                        </div>
                      )}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => openDetailPage(msg.recommendations!)}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-xs font-semibold hover:opacity-95 transition"
                      >
                        Lihat Detail
                      </button>
                    </div>
                  </div>
                )}

              <span className="block text-[10px] opacity-60 mt-1 text-right">
                {msg.time}
              </span>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center space-x-2 text-cyan-400 text-xs p-3 bg-[#0c142b] border border-slate-800 rounded-2xl w-fit">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>EduMate AI sedang menganalisis dokumen & merumuskan jawaban...</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        {showGithubInput && (
          <div className="flex items-center gap-2 bg-[#0c142b] border border-slate-800 px-3 py-2 rounded-xl text-xs">
            <GitBranch className="w-4 h-4 text-cyan-400 shrink-0" />
            <input
              type="url"
              placeholder="[https://github.com/username/repo-projek](https://github.com/username/repo-projek)"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              className="flex-1 bg-transparent text-white focus:outline-none"
            />
          </div>
        )}

        {selectedFile && (
          <div className="text-xs text-cyan-400 bg-cyan-950/40 border border-cyan-800/50 p-2 rounded-xl flex items-center justify-between w-fit">
            <span>
              Berkas dipilih: {selectedFile.name} (
              {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
            </span>
            <button
              type="button"
              onClick={clearSelectedFile}
              className="ml-2 text-rose-400 hover:underline"
            >
              Batal
            </button>
          </div>
        )}

        <div className="flex items-center space-x-2 bg-[#0c142b] border border-slate-800 p-2 rounded-2xl">
          <label
            title={`Unggah PDF, Word, JPG, atau PNG (maks. ${MAX_FILE_MB} MB)`}
            className="cursor-pointer p-2 hover:bg-slate-800 rounded-xl transition-colors text-slate-400 hover:text-cyan-400"
          >
            <Paperclip className="w-5 h-5" />
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
              className="hidden"
              onChange={handleFileChange}
            />
          </label>

          <button
            type="button"
            title="Tambah link GitHub"
            onClick={() => setShowGithubInput((v) => !v)}
            className={`p-2 rounded-xl transition-colors ${showGithubInput
              ? 'bg-cyan-500/20 text-cyan-300'
              : 'hover:bg-slate-800 text-slate-400 hover:text-cyan-400'
              }`}
          >
            <GitBranch className="w-5 h-5" />
          </button>

          <input
            type="text"
            placeholder="Ketik ide proyek, ketik 'rekomendasikan' jika diminta, atau unggah berkas..."
            className="flex-1 bg-transparent text-white text-sm focus:outline-none px-2"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
          />

          <button
            type="submit"
            disabled={loading}
            className="p-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-xl transition-all disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}

export default function TanyaAIPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-[calc(100vh-100px)] text-sm text-slate-400">
          Memuat ruang chat EduMate AI...
        </div>
      }
    >
      <TanyaAIContent />
    </Suspense>
  );
}