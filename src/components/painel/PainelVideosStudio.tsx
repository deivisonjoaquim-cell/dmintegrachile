import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Film,
  Plus,
  Save,
  Square,
  Trash2,
  UploadCloud,
  Video,
} from 'lucide-react';
import { auth } from '../../firebase';
import { saveDocumentAudited } from '../../services/firestoreService';
import type { SiteContent, UserProfile } from '../../types/domain';
import {
  buildExplainerVideosSiteContent,
  estimateTeleprompterSeconds,
  EXPLAINER_CATEGORY_META,
  EXPLAINER_VIDEOS_SITE_CONTENT_ID,
  formatDurationLabel,
  hasPlayableVideo,
  isSafeExplainerMediaUrl,
  MASTER_REFERENCE_POSTER_URL,
  MASTER_REFERENCE_VIDEO_URL,
  resolveExplainerVideos,
  sanitizeExplainerSlug,
  type ExplainerVideoCategory,
  type ExplainerVideoEpisode,
  type ExplainerVideoStatus,
} from '../../utils/explainerVideos';

interface PainelVideosStudioProps {
  siteContent: SiteContent[];
  userProfile: UserProfile;
  onRefresh: () => Promise<void>;
  onRefreshPublic: () => Promise<void>;
}

export const PainelVideosStudio: React.FC<PainelVideosStudioProps> = ({
  siteContent,
  userProfile,
  onRefresh,
  onRefreshPublic,
}) => {
  const existingRecord = useMemo(
    () =>
      siteContent.find(
        (s) => s.id === EXPLAINER_VIDEOS_SITE_CONTENT_ID || s.secao === 'videos',
      ),
    [siteContent],
  );

  const [episodes, setEpisodes] = useState<ExplainerVideoEpisode[]>(() =>
    resolveExplainerVideos(siteContent, { includeDrafts: true }),
  );
  const [selectedId, setSelectedId] = useState<string>(() => episodes[0]?.id || '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);

  // Webcam + Teleprompter recording state
  const [recorderOpen, setRecorderOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const hydrated = resolveExplainerVideos(siteContent, { includeDrafts: true });
    setEpisodes(hydrated);
    setSelectedId((prev) => (hydrated.some((ep) => ep.id === prev) ? prev : hydrated[0]?.id || ''));
  }, [siteContent]);

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  const selectedEpisode = useMemo(
    () => episodes.find((ep) => ep.id === selectedId) || episodes[0] || null,
    [episodes, selectedId],
  );

  const stopCameraStream = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore stop race
      }
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setIsRecording(false);
  };

  const updateSelected = (updater: (ep: ExplainerVideoEpisode) => ExplainerVideoEpisode) => {
    if (!selectedEpisode) return;
    setEpisodes((prev) => prev.map((ep) => (ep.id === selectedEpisode.id ? updater(ep) : ep)));
  };

  const handleAddEpisode = () => {
    const nextOrder = episodes.length + 1;
    const newId = `ep-${String(nextOrder).padStart(2, '0')}-${Date.now().toString(36)}`;
    const newEpisode: ExplainerVideoEpisode = {
      id: newId,
      slug: sanitizeExplainerSlug(`guia-explicativo-${nextOrder}`),
      ordem: nextOrder,
      categoria: 'vistos',
      status: 'roteiro_pronto',
      duracaoSegundos: 18,
      videoUrl: '',
      posterUrl: MASTER_REFERENCE_POSTER_URL,
      ctaDestino: '/diagnostico',
      speakerName: userProfile.nome || 'Deivison Joaquim',
      speakerRolePt: 'Especialista em Imigração Brasil–Chile · D&M Integra Chile',
      speakerRoleEs: 'Especialista en Inmigración Brasil–Chile · D&M Integra Chile',
      pt: {
        titulo: `Novo guia explicativo #${nextOrder}`,
        subtitulo: 'Resumo objetivo sobre o tema para clientes brasileiros.',
        resumo: 'Descreva aqui o contexto prático e o impacto legal para quem está planejando a mudança ao Chile.',
        transcricao:
          'Escreva aqui o roteiro direto (15 a 30 segundos) no mesmo tom claro e objetivo do seu vídeo padrão.',
        pontosChave: [
          'Ponto prático 1 para o cliente.',
          'Ponto prático 2 com base legal.',
        ],
        referenciaLegal: 'Lei Nº 21.325 · SERMIG Chile',
        ctaTexto: 'Iniciar Diagnóstico Gratuito',
      },
      es: {
        titulo: `Nueva guía explicativa #${nextOrder}`,
        subtitulo: 'Resumen claro sobre el tema migratorio en Chile.',
        resumo: 'Describe aquí el contexto práctico y el impacto legal para quienes planean mudarse a Chile.',
        transcricao:
          'Escribe aquí el guión directo (15 a 30 segundos) con el mismo tono claro del video de referencia.',
        pontosChave: [
          'Punto práctico 1 para el cliente.',
          'Punto práctico 2 con respaldo normativo.',
        ],
        referenciaLegal: 'Ley Nº 21.325 · SERMIG Chile',
        ctaTexto: 'Iniciar Diagnóstico Gratuito',
      },
    };
    setEpisodes((prev) => [...prev, newEpisode]);
    setSelectedId(newId);
    setFeedback(null);
    setErrorMsg(null);
  };

  const handleRemoveEpisode = (id: string) => {
    if (episodes.length <= 1) {
      setErrorMsg('Mantenha ao menos um episódio na videoteca.');
      return;
    }
    const next = episodes.filter((ep) => ep.id !== id).map((ep, idx) => ({ ...ep, ordem: idx + 1 }));
    setEpisodes(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.id || '');
    }
  };

  const uploadVideoBlobToServer = async (fileOrBlob: Blob, filename: string, mimeType: string) => {
    if (!selectedEpisode) return;
    setUploading(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        throw new Error('Sessão expirada. Faça login novamente para enviar vídeos.');
      }
      const formData = new FormData();
      formData.append('video', fileOrBlob, filename);

      const resp = await fetch('/api/explainer-videos/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = (await resp.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
        size?: number;
      };
      if (!resp.ok || !data.url) {
        throw new Error(data.error || `Falha no envio do vídeo (HTTP ${resp.status}).`);
      }

      const estimatedSecs =
        recordSeconds > 0
          ? recordSeconds
          : estimateTeleprompterSeconds(selectedEpisode.pt.transcricao) || 15;

      updateSelected((ep) => ({
        ...ep,
        videoUrl: data.url!,
        status: 'publicado',
        duracaoSegundos: estimatedSecs,
        updatedAt: new Date().toISOString(),
      }));
      setFeedback(
        `Vídeo enviado com sucesso (${mimeType || 'MP4/WebM'}). Clique em "Salvar e Publicar Videoteca" para atualizar o site.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao enviar arquivo de vídeo.');
    } finally {
      setUploading(false);
    }
  };

  const handleFileInputChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await uploadVideoBlobToServer(file, file.name, file.type);
  };

  const handleOpenRecorder = async () => {
    setErrorMsg(null);
    setFeedback(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Seu navegador não permite acesso à câmera neste ambiente. Use o botão "Enviar MP4 / WebM".');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: true,
      });
      mediaStreamRef.current = stream;
      setRecorderOpen(true);
      setRecordSeconds(0);
      window.setTimeout(() => {
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = stream;
          void previewVideoRef.current.play().catch(() => undefined);
        }
      }, 60);
    } catch {
      setErrorMsg('Não foi possível acessar câmera e microfone. Verifique as permissões ou envie um arquivo MP4/WebM.');
    }
  };

  const handleStartRecording = () => {
    if (!mediaStreamRef.current) return;
    recordedChunksRef.current = [];
    const preferredMime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : 'video/mp4';

    const recorder = new MediaRecorder(mediaStreamRef.current, {
      mimeType: preferredMime,
    });
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        recordedChunksRef.current.push(ev.data);
      }
    };
    recorder.onstop = () => {
      const blob = new Blob(recordedChunksRef.current, {
        type: preferredMime.split(';')[0] || 'video/webm',
      });
      const ext = preferredMime.includes('mp4') ? 'mp4' : 'webm';
      stopCameraStream();
      setRecorderOpen(false);
      if (blob.size > 0) {
        void uploadVideoBlobToServer(blob, `gravacao_${Date.now()}.${ext}`, blob.type);
      }
    };

    recorder.start();
    setIsRecording(true);
    setRecordSeconds(0);
    timerRef.current = window.setInterval(() => {
      setRecordSeconds((prev) => prev + 1);
    }, 1000);
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleSaveCatalog = async () => {
    setSaving(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const payload = buildExplainerVideosSiteContent(episodes, existingRecord);
      await saveDocumentAudited(
        'siteContent',
        EXPLAINER_VIDEOS_SITE_CONTENT_ID,
        payload as unknown as Record<string, unknown>,
        !existingRecord,
        userProfile.role,
        'videoteca_guias_video',
        existingRecord,
      );
      await Promise.all([onRefresh(), onRefreshPublic()]);
      setFeedback('Videoteca salva e publicada no site (Home e página /videos).');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar videoteca no Firestore.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyScript = () => {
    if (!selectedEpisode) return;
    try {
      void navigator.clipboard?.writeText(selectedEpisode.pt.transcricao);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const estimatedSecs = selectedEpisode
    ? estimateTeleprompterSeconds(selectedEpisode.pt.transcricao)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header & Save Action */}
      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
            Estúdio de Vídeos Explicativos · Home &amp; /videos
          </p>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Gerenciar Série Guias em Vídeo com o Especialista
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
            O Episódio 01 já utiliza o seu vídeo padrão enviado como referência. Para os demais episódios, grave direto com teleprompter integrado ou envie novos arquivos MP4/WebM para publicar no site.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleAddEpisode}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] hover:bg-slate-50 dark:hover:bg-[#162238] text-xs font-semibold text-slate-800 dark:text-slate-100"
          >
            <Plus className="w-3.5 h-3.5" />
            Novo episódio
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveCatalog()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#0B1628] hover:bg-[#16233B] disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Salvando...' : 'Salvar e Publicar Videoteca'}
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-300 font-medium">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs text-red-900 dark:text-red-300 font-medium">
          {errorMsg}
        </div>
      )}

      {/* 12-Col Studio Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Episode Selector List */}
        <div className="lg:col-span-4 bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1E2E47] flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Episódios ({episodes.length})
            </span>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {episodes.filter(hasPlayableVideo).length} publicado(s)
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-[#1E2E47]">
            {episodes.map((ep) => {
              const isSelected = ep.id === selectedEpisode?.id;
              const playable = hasPlayableVideo(ep);
              return (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => setSelectedId(ep.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors space-y-1 ${
                    isSelected ? 'bg-blue-50/70 dark:bg-blue-950/40' : 'hover:bg-slate-50 dark:hover:bg-[#162238]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>
                      EP. {String(ep.ordem).padStart(2, '0')} · {EXPLAINER_CATEGORY_META[ep.categoria].pt}
                    </span>
                    <span className={playable ? 'text-emerald-700 dark:text-emerald-300 font-semibold' : 'text-amber-700 dark:text-amber-300'}>
                      {playable ? 'Vídeo ativo' : ep.status === 'rascunho' ? 'Rascunho' : 'Roteiro'}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                    {ep.pt.titulo}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Episode Editor + Teleprompter + Uploader */}
        {selectedEpisode && (
          <div className="lg:col-span-8 bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-5 sm:p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-[#1E2E47]">
              <div>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  EP. {String(selectedEpisode.ordem).padStart(2, '0')} · {selectedEpisode.slug}
                </p>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{selectedEpisode.pt.titulo}</h3>
              </div>

              <button
                type="button"
                onClick={() => handleRemoveEpisode(selectedEpisode.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-red-200 dark:border-red-800/60 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remover
              </button>
            </div>

            {/* Video Preview / Webcam Teleprompter Recorder / Upload Controls */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                <div className="md:col-span-7">
                  <div className="aspect-video rounded-lg overflow-hidden bg-[#070E1C] border border-slate-200 dark:border-[#1E2E47] relative">
                    {recorderOpen ? (
                      <>
                        <video
                          ref={previewVideoRef}
                          muted
                          playsInline
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-3 top-3 p-3 rounded-lg bg-black/75 text-white text-xs leading-relaxed">
                          <p className="text-[10px] font-mono uppercase text-[#E5C77B] mb-1">
                            Teleprompter · {formatDurationLabel(recordSeconds)}
                          </p>
                          <p>{selectedEpisode.pt.transcricao}</p>
                        </div>
                      </>
                    ) : isSafeExplainerMediaUrl(selectedEpisode.videoUrl) ? (
                      <video
                        key={selectedEpisode.videoUrl}
                        src={selectedEpisode.videoUrl}
                        poster={selectedEpisode.posterUrl}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-slate-300 space-y-2">
                        <Film className="w-7 h-7 text-[#E5C77B]" />
                        <p className="text-xs font-semibold text-white">
                          Nenhum arquivo de vídeo anexado ainda
                        </p>
                        <p className="text-[11px] text-slate-400 max-w-xs">
                          Grave agora com o teleprompter ou envie um MP4/WebM (até 25 MB) mantendo o enquadramento padrão do Episódio 01.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="md:col-span-5 space-y-3">
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] space-y-2.5">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">Arquivo do Episódio</p>

                    {!recorderOpen ? (
                      <div className="flex flex-col gap-2">
                        <label className="w-full cursor-pointer inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#0B1628] hover:bg-[#16233B] text-white text-xs font-semibold">
                          <UploadCloud className="w-3.5 h-3.5" />
                          {uploading ? 'Enviando vídeo...' : 'Enviar vídeo MP4 / WebM'}
                          <input
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime"
                            disabled={uploading}
                            onChange={(e) => void handleFileInputChange(e)}
                            className="sr-only"
                          />
                        </label>

                        <button
                          type="button"
                          disabled={uploading}
                          onClick={() => void handleOpenRecorder()}
                          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] hover:bg-slate-100 dark:hover:bg-[#1E2E47] text-xs font-semibold text-slate-800 dark:text-slate-100"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          Gravar com Teleprompter
                        </button>

                        {selectedEpisode.videoUrl &&
                          selectedEpisode.videoUrl !== MASTER_REFERENCE_VIDEO_URL && (
                            <button
                              type="button"
                              onClick={() =>
                                updateSelected((ep) => ({
                                  ...ep,
                                  videoUrl: '',
                                  status: 'roteiro_pronto',
                                }))
                              }
                              className="text-[11px] font-medium text-red-700 dark:text-red-300 hover:underline text-left pt-1"
                            >
                              Desvincular vídeo atual
                            </button>
                          )}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {!isRecording ? (
                          <button
                            type="button"
                            onClick={handleStartRecording}
                            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                          >
                            <Video className="w-3.5 h-3.5" />
                            Iniciar Gravação
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleStopRecording}
                            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                          >
                            <Square className="w-3.5 h-3.5 fill-current" />
                            Parar e Enviar ({formatDurationLabel(recordSeconds)})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            stopCameraStream();
                            setRecorderOpen(false);
                          }}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          Cancelar câmera
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="studio-video-url"
                      className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Ou URL direta do vídeo (HTTPS ou /uploads/...)
                    </label>
                    <input
                      id="studio-video-url"
                      type="text"
                      value={selectedEpisode.videoUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateSelected((ep) => ({
                          ...ep,
                          videoUrl: val,
                          status: isSafeExplainerMediaUrl(val) ? 'publicado' : ep.status,
                        }));
                      }}
                      placeholder="/uploads/explainers/... ou https://..."
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Metadata Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="studio-ep-category"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Categoria
                </label>
                <select
                  id="studio-ep-category"
                  value={selectedEpisode.categoria}
                  onChange={(e) =>
                    updateSelected((ep) => ({
                      ...ep,
                      categoria: e.target.value as ExplainerVideoCategory,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                >
                  {(Object.keys(EXPLAINER_CATEGORY_META) as ExplainerVideoCategory[]).map((catKey) => (
                    <option key={catKey} value={catKey}>
                      {EXPLAINER_CATEGORY_META[catKey].pt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="studio-ep-status"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Status público
                </label>
                <select
                  id="studio-ep-status"
                  value={selectedEpisode.status}
                  onChange={(e) =>
                    updateSelected((ep) => ({
                      ...ep,
                      status: e.target.value as ExplainerVideoStatus,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                >
                  <option value="publicado">Publicado (exige vídeo válido)</option>
                  <option value="roteiro_pronto">Guia escrito + Roteiro pronto</option>
                  <option value="rascunho">Rascunho interno (oculto no site)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="studio-ep-duration"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Duração (segundos)
                </label>
                <input
                  id="studio-ep-duration"
                  type="number"
                  min={5}
                  max={600}
                  value={selectedEpisode.duracaoSegundos}
                  onChange={(e) =>
                    updateSelected((ep) => ({
                      ...ep,
                      duracaoSegundos: Math.max(5, Number(e.target.value) || 10),
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="studio-ep-title"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Título do episódio (PT-BR)
                </label>
                <input
                  id="studio-ep-title"
                  type="text"
                  value={selectedEpisode.pt.titulo}
                  onChange={(e) => {
                    const titulo = e.target.value;
                    updateSelected((ep) => ({
                      ...ep,
                      pt: { ...ep.pt, titulo },
                    }));
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="studio-ep-summary"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Resumo exibido abaixo do player
                </label>
                <textarea
                  id="studio-ep-summary"
                  rows={2}
                  value={selectedEpisode.pt.resumo}
                  onChange={(e) =>
                    updateSelected((ep) => ({
                      ...ep,
                      pt: { ...ep.pt, resumo: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label
                    htmlFor="studio-ep-script"
                    className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Roteiro de fala / Teleprompter (estimativa: ~{estimatedSecs}s)
                  </label>
                  <button
                    type="button"
                    onClick={handleCopyScript}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                  >
                    {copiedScript ? (
                      <>
                        <Check className="w-3 h-3" /> Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Copiar roteiro
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  id="studio-ep-script"
                  rows={4}
                  value={selectedEpisode.pt.transcricao}
                  onChange={(e) =>
                    updateSelected((ep) => ({
                      ...ep,
                      pt: { ...ep.pt, transcricao: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 leading-relaxed"
                />
              </div>

              <div>
                <label
                  htmlFor="studio-ep-points"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Pontos-chave (um por linha)
                </label>
                <textarea
                  id="studio-ep-points"
                  rows={4}
                  value={selectedEpisode.pt.pontosChave.join('\n')}
                  onChange={(e) => {
                    const lines = e.target.value
                      .split('\n')
                      .map((l) => l.trim())
                      .filter(Boolean);
                    updateSelected((ep) => ({
                      ...ep,
                      pt: { ...ep.pt, pontosChave: lines },
                    }));
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 leading-relaxed"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
