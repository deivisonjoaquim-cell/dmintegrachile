import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Crop,
  FileCheck2,
  FileText,
  Loader2,
  RefreshCw,
  RotateCw,
  ScanLine,
  ShieldCheck,
  Sparkles,
  SwitchCamera,
  Upload,
  UserSquare2,
  X,
  XCircle,
} from 'lucide-react';
import { BrandRibbon } from './BrandLogo';
import { translateAppError } from '../services/errorService';
import { saveUserIdentityDocument } from '../services/identityDocumentService';
import type { IdentityDocumentType, UserIdentityDocument, UserProfile } from '../types/domain';
import { formatFileSizeBytes } from '../utils/documentUploadMetadata';
import {
  buildIdentityDocumentFileName,
  captureVisualSourceToCompressedScan,
  getIdentityDocTypeMeta,
  IDENTITY_DOC_TYPE_OPTIONS,
  type CompressedScanResult,
} from '../utils/identityDocumentScan';
import {
  detectSermigDocumentProfile,
  getSermigProfileSpec,
  inferIdentityDocTypeFromCaseDoc,
  type SermigComplianceReport,
  type SermigDocumentProfile,
} from '../utils/sermigDocumentStandardizer';
import {
  standardizeSermigDocumentImageToPdf,
  standardizeSermigPhotoFromVisualSource,
  type StandardizedSermigOutput,
} from '../utils/sermigDocumentProcessor';
import { preloadPortraitSegmenter } from '../utils/sermigPortraitSegmenter';

interface CameraDocumentScannerModalProps {
  open: boolean;
  onClose: () => void;
  userProfile: UserProfile;
  initialMode?: 'camera' | 'upload';
  initialDocType?: IdentityDocumentType;
  /** Optional explicit SERMIG standardization profile override */
  initialSermigProfile?: SermigDocumentProfile;
  /** Optional label when launched from a case checklist item so the user can also attach to the case */
  caseDocumentTargetName?: string;
  caseDocumentTargetCategory?: string;
  caseDocumentTargetPerson?: string;
  caseDocumentTargetDateIso?: string;
  /** When true (e.g. staff panel capturing for a client), returns the standardized File directly without saving to the staff user's personal identity vault */
  skipProfileSave?: boolean;
  onSaved?: (
    savedDoc: UserIdentityDocument,
    scannedFile?: File,
    alsoAttachToCase?: boolean,
  ) => void | Promise<void>;
}

type CameraStatus = 'idle' | 'requesting' | 'active' | 'error';

const SERMIG_PROFILE_OPTIONS: Array<{ value: SermigDocumentProfile; label: string }> = [
  { value: 'foto_sermig', label: 'Fotografia SERMIG (Fundo Branco · JPG)' },
  { value: 'passaporte', label: 'Passaporte (PDF A4)' },
  { value: 'cartao_id', label: 'RG / CNH / Cédula RUT (PDF A4)' },
  { value: 'documento_a4', label: 'Certidão / Documento A4 (PDF A4)' },
];

function inferFriendlyCameraError(err: unknown): string {
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return 'A câmera exige uma conexão segura (HTTPS). Você ainda pode enviar a foto diretamente pelo botão abaixo.';
  }
  const name = err instanceof DOMException ? err.name : (err as { name?: string })?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Permissão da câmera bloqueada no navegador. Libere o acesso à câmera nas configurações do site ou envie uma foto do dispositivo.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Nenhuma câmera foi detectada neste dispositivo. Utilize o botão "Selecionar foto do dispositivo" abaixo.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'A câmera está em uso por outro aplicativo ou guia. Feche o outro app e tente novamente.';
  }
  if (name === 'OverconstrainedError') {
    return 'Não foi possível iniciar a câmera com a orientação solicitada. Tente alternar a câmera ou enviar uma foto.';
  }
  return err instanceof Error
    ? err.message
    : 'Não foi possível acessar a câmera. Você pode selecionar uma imagem do dispositivo.';
}

export const CameraDocumentScannerModal: React.FC<CameraDocumentScannerModalProps> = ({
  open,
  onClose,
  userProfile,
  initialMode = 'camera',
  initialDocType,
  initialSermigProfile,
  caseDocumentTargetName,
  caseDocumentTargetCategory,
  caseDocumentTargetPerson,
  caseDocumentTargetDateIso,
  skipProfileSave = false,
  onSaved,
}) => {
  const resolvedInitialProfile = useMemo<SermigDocumentProfile>(() => {
    if (initialSermigProfile) return initialSermigProfile;
    if (caseDocumentTargetName || caseDocumentTargetCategory) {
      return detectSermigDocumentProfile({
        nomeDocumento: caseDocumentTargetName,
        categoriaDoc: caseDocumentTargetCategory,
      });
    }
    if (initialDocType === 'passaporte') return 'passaporte';
    if (initialDocType === 'rg_cin' || initialDocType === 'cnh' || initialDocType === 'cedula_chile' || initialDocType === 'cpf') {
      return 'cartao_id';
    }
    return 'documento_a4';
  }, [initialSermigProfile, caseDocumentTargetName, caseDocumentTargetCategory, initialDocType]);

  const resolvedInitialDocType = useMemo<IdentityDocumentType>(() => {
    if (initialDocType) return initialDocType;
    if (caseDocumentTargetName || caseDocumentTargetCategory) {
      return inferIdentityDocTypeFromCaseDoc({
        nomeDocumento: caseDocumentTargetName,
        categoriaDoc: caseDocumentTargetCategory,
      });
    }
    return getSermigProfileSpec(resolvedInitialProfile).defaultIdentityDocType;
  }, [initialDocType, caseDocumentTargetName, caseDocumentTargetCategory, resolvedInitialProfile]);

  const [step, setStep] = useState<'capture' | 'review'>('capture');
  const [sermigProfile, setSermigProfile] = useState<SermigDocumentProfile>(resolvedInitialProfile);
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(
    getSermigProfileSpec(resolvedInitialProfile).defaultFacingMode,
  );
  const [videoDims, setVideoDims] = useState<{ w: number; h: number } | null>(null);
  const [captureMethod, setCaptureMethod] = useState<'camera' | 'upload'>('camera');

  // Raw lossless snapshot for crisp non-destructive adjustments
  const [rawSourceDataUrl, setRawSourceDataUrl] = useState<string | null>(null);
  const [rotationDeg, setRotationDeg] = useState<0 | 90 | 180 | 270>(0);
  const [enhancedScan, setEnhancedScan] = useState<boolean>(true);
  const [cropToGuide, setCropToGuide] = useState<boolean>(true);
  const [whitenBackground, setWhitenBackground] = useState<boolean>(true);
  const [whitenStrengthPct, setWhitenStrengthPct] = useState<number>(92);
  const [photoZoom, setPhotoZoom] = useState<number>(1.0);
  const [photoOffsetY, setPhotoOffsetY] = useState<number>(0);

  const [standardizedOutput, setStandardizedOutput] = useState<StandardizedSermigOutput | null>(null);
  const [profileVaultScan, setProfileVaultScan] = useState<CompressedScanResult | null>(null);
  const [processingScan, setProcessingScan] = useState(false);
  const [showOriginalPreview, setShowOriginalPreview] = useState(false);

  // Form metadata
  const [docType, setDocType] = useState<IdentityDocumentType>(resolvedInitialDocType);
  const [title, setTitle] = useState<string>(
    caseDocumentTargetName || getIdentityDocTypeMeta(resolvedInitialDocType).defaultTitle,
  );
  const [titleManuallyEdited, setTitleManuallyEdited] = useState(false);
  const [documentNumber, setDocumentNumber] = useState('');
  const [issuingCountry, setIssuingCountry] = useState(
    getIdentityDocTypeMeta(resolvedInitialDocType).defaultCountry,
  );
  const [expirationDate, setExpirationDate] = useState('');
  const [notes, setNotes] = useState('');
  const [alsoAttachToCase, setAlsoAttachToCase] = useState<boolean>(Boolean(caseDocumentTargetName));

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const profileSpec = getSermigProfileSpec(sermigProfile);
  const isPhotoMode = sermigProfile === 'foto_sermig';

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setVideoDims(null);
  }, []);

  const startCameraStream = useCallback(
    async (preferredFacing: 'environment' | 'user') => {
      stopCameraStream();
      setCameraError(null);
      setCameraStatus('requesting');

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraStatus('error');
        setCameraError(
          'Este navegador não suporta captura direta por câmera (getUserMedia). Utilize o botão para enviar uma foto do dispositivo.',
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: preferredFacing },
              width: { ideal: preferredFacing === 'user' ? 1280 : 1600 },
              height: { ideal: preferredFacing === 'user' ? 960 : 1200 },
            },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraStatus('active');
      } catch (err) {
        stopCameraStream();
        setCameraStatus('error');
        setCameraError(inferFriendlyCameraError(err));
      }
    },
    [stopCameraStream],
  );

  // Reset modal state on open and clean up camera tracks on close/unmount
  useEffect(() => {
    if (!open) {
      stopCameraStream();
      return;
    }
    const spec = getSermigProfileSpec(resolvedInitialProfile);
    const meta = getIdentityDocTypeMeta(resolvedInitialDocType);

    setStep('capture');
    setSermigProfile(resolvedInitialProfile);
    setFacingMode(spec.defaultFacingMode);
    setRawSourceDataUrl(null);
    setStandardizedOutput(null);
    setProfileVaultScan(null);
    setRotationDeg(0);
    setEnhancedScan(true);
    setCropToGuide(true);
    setWhitenBackground(true);
    setWhitenStrengthPct(92);
    setPhotoZoom(1.0);
    setPhotoOffsetY(0);
    setDocType(resolvedInitialDocType);
    setTitle(caseDocumentTargetName || meta.defaultTitle);
    setTitleManuallyEdited(false);
    setDocumentNumber('');
    setIssuingCountry(meta.defaultCountry);
    setExpirationDate('');
    setNotes('');
    setAlsoAttachToCase(Boolean(caseDocumentTargetName));
    setSaveError(null);
    setCameraError(null);

    if (resolvedInitialProfile === 'foto_sermig') {
      void preloadPortraitSegmenter();
    }

    if (initialMode === 'camera') {
      void startCameraStream(spec.defaultFacingMode);
    } else {
      setCameraStatus('idle');
    }

    return () => {
      stopCameraStream();
    };
  }, [
    open,
    initialMode,
    resolvedInitialProfile,
    resolvedInitialDocType,
    caseDocumentTargetName,
    startCameraStream,
    stopCameraStream,
  ]);

  // Re-process captured image whenever SERMIG standardization controls change
  useEffect(() => {
    if (step !== 'review' || !rawSourceDataUrl) return;
    let cancelled = false;
    setProcessingScan(true);
    setSaveError(null);

    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      void (async () => {
        try {
          if (sermigProfile === 'foto_sermig') {
            const photoRes = await standardizeSermigPhotoFromVisualSource(img, {
              rotationDeg,
              whitenBackground,
              whitenStrength: whitenStrengthPct / 100,
              zoom: photoZoom,
              offsetY: photoOffsetY,
              person: caseDocumentTargetPerson,
              docName: caseDocumentTargetName || title,
              dateIso: caseDocumentTargetDateIso,
            });
            if (!cancelled) {
              setStandardizedOutput(photoRes);
              setProfileVaultScan({
                imageDataUrl: photoRes.previewDataUrl,
                mimeType: 'image/jpeg',
                sizeBytes: photoRes.sizeBytes,
                width: photoRes.width,
                height: photoRes.height,
              });
            }
          } else {
            const docRes = standardizeSermigDocumentImageToPdf(img, sermigProfile, {
              rotationDeg,
              enhancedScan,
              cropToGuide: captureMethod === 'camera' && cropToGuide,
              person: caseDocumentTargetPerson,
              docName: caseDocumentTargetName || title,
              dateIso: caseDocumentTargetDateIso,
            });
            const vaultScan = captureVisualSourceToCompressedScan(img, {
              rotationDeg,
              enhancedScan,
            });
            if (!cancelled) {
              setStandardizedOutput(docRes);
              setProfileVaultScan(vaultScan);
            }
          }
        } catch (err) {
          if (!cancelled) {
            setSaveError(
              err instanceof Error ? err.message : 'Erro ao padronizar o arquivo para o padrão SERMIG.',
            );
          }
        } finally {
          if (!cancelled) {
            setProcessingScan(false);
          }
        }
      })();
    };
    img.onerror = () => {
      if (!cancelled) {
        setProcessingScan(false);
        setSaveError('Não foi possível reprocessar a imagem capturada.');
      }
    };
    img.src = rawSourceDataUrl;

    return () => {
      cancelled = true;
    };
  }, [
    step,
    rawSourceDataUrl,
    sermigProfile,
    rotationDeg,
    enhancedScan,
    cropToGuide,
    captureMethod,
    whitenBackground,
    whitenStrengthPct,
    photoZoom,
    photoOffsetY,
    caseDocumentTargetPerson,
    caseDocumentTargetName,
    caseDocumentTargetDateIso,
    title,
  ]);

  // Keyboard Escape close
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        stopCameraStream();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, stopCameraStream, onClose]);

  if (!open) return null;

  const handleSelectProfile = (nextProfile: SermigDocumentProfile) => {
    setSermigProfile(nextProfile);
    if (nextProfile === 'foto_sermig') {
      void preloadPortraitSegmenter();
    }
    const nextSpec = getSermigProfileSpec(nextProfile);
    setDocType(nextSpec.defaultIdentityDocType);
    if (!titleManuallyEdited && !caseDocumentTargetName) {
      setTitle(nextSpec.label);
    }
    if (step === 'capture' && cameraStatus === 'active' && nextSpec.defaultFacingMode !== facingMode) {
      setFacingMode(nextSpec.defaultFacingMode);
      void startCameraStream(nextSpec.defaultFacingMode);
    } else {
      setFacingMode(nextSpec.defaultFacingMode);
    }
  };

  const handleSelectDocType = (nextType: IdentityDocumentType) => {
    setDocType(nextType);
    const meta = getIdentityDocTypeMeta(nextType);
    if (!titleManuallyEdited) {
      setTitle(meta.defaultTitle);
    }
    setIssuingCountry(meta.defaultCountry);
  };

  const handleSwitchCamera = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    void startCameraStream(nextFacing);
  };

  const handleCaptureFromVideo = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError(
        'A câmera ainda está inicializando. Aguarde um instante e tente capturar novamente.',
      );
      return;
    }

    try {
      const snapCanvas = document.createElement('canvas');
      snapCanvas.width = video.videoWidth;
      snapCanvas.height = video.videoHeight;
      const ctx = snapCanvas.getContext('2d');
      if (!ctx) {
        throw new Error('Falha ao inicializar captura da câmera.');
      }
      ctx.drawImage(video, 0, 0, snapCanvas.width, snapCanvas.height);
      const rawUrl = snapCanvas.toDataURL('image/png');
      stopCameraStream();
      setCaptureMethod('camera');
      setRotationDeg(0);
      setEnhancedScan(true);
      setCropToGuide(true);
      setPhotoZoom(1.0);
      setPhotoOffsetY(0);
      setShowOriginalPreview(false);
      setRawSourceDataUrl(rawUrl);
      setStep('review');
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Erro ao capturar quadro da câmera.');
    }
  };

  const handlePickDeviceFile = async (file: File) => {
    setCameraError(null);
    setSaveError(null);
    setShowOriginalPreview(false);
    setShowOriginalPreview(false);
    if (!file.type || !['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type.toLowerCase())) {
      setCameraError('Selecione uma imagem válida nos formatos JPG, PNG ou WEBP.');
      return;
    }
    if (file.size <= 0 || file.size > 15 * 1024 * 1024) {
      setCameraError('Selecione uma imagem de até 15 MB.');
      return;
    }
    setProcessingScan(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
        reader.readAsDataURL(file);
      });
      stopCameraStream();
      setCaptureMethod('upload');
      setRotationDeg(0);
      setEnhancedScan(true);
      setCropToGuide(false);
      setPhotoZoom(1.0);
      setPhotoOffsetY(0);
      setShowOriginalPreview(false);
      setRawSourceDataUrl(dataUrl);
      setStep('review');
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Não foi possível ler a imagem selecionada.');
      setProcessingScan(false);
    }
  };

  const handleRetake = () => {
    setRawSourceDataUrl(null);
    setStandardizedOutput(null);
    setProfileVaultScan(null);
    setSaveError(null);
    setShowOriginalPreview(false);
    setStep('capture');
    void startCameraStream(facingMode);
  };

  const handleSaveAndFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!standardizedOutput || saving || processingScan) return;

    setSaving(true);
    setSaveError(null);

    try {
      const finalFile = standardizedOutput.file;
      let savedDoc: UserIdentityDocument;

      const fallbackLocalDoc = (): UserIdentityDocument => {
        const nowIso = new Date().toISOString();
        return {
          id: `sermig_${Date.now()}`,
          ownerUid: userProfile.uid,
          docType,
          title: title.trim() || profileSpec.label,
          fileName: finalFile.name,
          mimeType: profileVaultScan?.mimeType || 'image/jpeg',
          sizeBytes: finalFile.size,
          width: standardizedOutput.width,
          height: standardizedOutput.height,
          imageDataUrl: standardizedOutput.previewDataUrl,
          storageBackend: 'firestore_profile',
          captureMethod,
          enhancedScan,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      };

      if (skipProfileSave || !profileVaultScan) {
        savedDoc = fallbackLocalDoc();
      } else {
        const fileName = buildIdentityDocumentFileName(docType, title, profileVaultScan.mimeType);
        try {
          savedDoc = await saveUserIdentityDocument(
            userProfile.uid,
            {
              docType,
              title: title.trim() || profileSpec.label,
              documentNumber: documentNumber.trim() || undefined,
              issuingCountry: issuingCountry.trim() || undefined,
              expirationDate: expirationDate.trim() || undefined,
              notes: notes.trim() || undefined,
              fileName,
              mimeType: profileVaultScan.mimeType,
              sizeBytes: profileVaultScan.sizeBytes,
              width: profileVaultScan.width,
              height: profileVaultScan.height,
              imageDataUrl: profileVaultScan.imageDataUrl,
              captureMethod,
              enhancedScan,
            },
            userProfile.role,
          );
        } catch (vaultErr) {
          if (caseDocumentTargetName && alsoAttachToCase && onSaved) {
            console.warn('[Scanner] Cópia no perfil pessoal ignorada; prosseguindo com anexo ao processo:', vaultErr);
            savedDoc = fallbackLocalDoc();
          } else {
            throw vaultErr;
          }
        }
      }

      if (onSaved) {
        await onSaved(savedDoc, finalFile, alsoAttachToCase || skipProfileSave);
      }
      stopCameraStream();
      onClose();
    } catch (err) {
      const translated = translateAppError(err, {
        source: 'identity-document-save',
        path: `users/${userProfile.uid}/identityDocuments`,
      });
      setSaveError(`${translated.title}: ${translated.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleCloseModal = () => {
    if (saving) return;
    stopCameraStream();
    onClose();
  };

  const compliance: SermigComplianceReport | null = standardizedOutput?.compliance || null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#071422]/80 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-scanner-modal-title"
    >
      <div className="bg-white dark:bg-[#0D1E31] border border-[#E5DFD2] dark:border-[#1C324B] rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl my-auto">
        <BrandRibbon className="h-[3px] w-full shrink-0" />

        {/* Header */}
        <div className="bg-[#0B1F33] text-white px-5 sm:px-6 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#E5C76B] flex items-center gap-1.5">
              {isPhotoMode ? (
                <UserSquare2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ScanLine className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {isPhotoMode
                ? 'Estúdio Foto Padrão SERMIG · Fundo Branco 4:5 (JPG)'
                : 'Scanner Padrão SERMIG · Conversão Automática para PDF A4'}
            </p>
            <h2
              id="camera-scanner-modal-title"
              className="font-display text-lg sm:text-xl font-bold text-white mt-0.5 leading-snug"
            >
              {step === 'capture'
                ? isPhotoMode
                  ? 'Tirar Fotografia no Padrão SERMIG'
                  : caseDocumentTargetName
                    ? `Digitalizar: ${caseDocumentTargetName}`
                    : 'Digitalizar Documento no Padrão SERMIG'
                : isPhotoMode
                  ? 'Conferir Foto Padrão SERMIG (Fundo Branco)'
                  : 'Conferir Documento Padronizado (PDF A4 SERMIG)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            disabled={saving}
            aria-label="Fechar scanner de documento"
            className="p-2 rounded-lg text-slate-300 hover:bg-white/10 dark:hover:bg-[#162238] hover:text-white transition-colors disabled:opacity-50 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {step === 'capture' ? (
            <>
              {/* SERMIG Profile Selector + Requirement Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label
                    htmlFor="scanner-sermig-profile"
                    className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1"
                  >
                    Padrão SERMIG de captura
                  </label>
                  <select
                    id="scanner-sermig-profile"
                    value={sermigProfile}
                    onChange={(e) => handleSelectProfile(e.target.value as SermigDocumentProfile)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#DDD6C7] dark:border-[#243E5C] bg-[#FAF9F6] dark:bg-[#11263D] text-sm text-[#0B1F33] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#C8A236]"
                  >
                    {SERMIG_PROFILE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="rounded-lg bg-[#FAF9F6] dark:bg-[#11263D] border border-[#E5DFD2] dark:border-[#1C324B] px-3.5 py-2.5 text-xs text-[#4A5A6D] dark:text-slate-300 leading-relaxed">
                  <span className="font-semibold text-[#0B1F33] dark:text-white block">
                    Saída automática: {profileSpec.requiredFormatLabel}
                  </span>
                  {profileSpec.cameraInstruction}
                </div>
              </div>

              {/* Camera Viewport with Profile-Specific SERMIG Guide Overlay */}
              <div
                className={`relative rounded-2xl overflow-hidden bg-[#071422] border border-[#1C324B] flex items-center justify-center ${
                  isPhotoMode ? 'aspect-[4/5] max-h-[440px] mx-auto w-full max-w-[360px]' : 'aspect-[16/10] sm:aspect-[16/9]'
                }`}
              >
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    if (v.videoWidth && v.videoHeight) {
                      setVideoDims({ w: v.videoWidth, h: v.videoHeight });
                    }
                  }}
                  className={`w-full h-full object-cover ${
                    facingMode === 'user' ? 'scale-x-[-1]' : ''
                  } ${cameraStatus === 'active' ? 'opacity-100' : 'opacity-0'}`}
                />

                {/* Active Camera Framing Guides */}
                {cameraStatus === 'active' && (
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-4 sm:p-6">
                    {isPhotoMode ? (
                      /* SERMIG Biometric Portrait 4:5 Head + Shoulders Guide */
                      <div className="relative w-full h-full flex items-center justify-center">
                        <svg
                          viewBox="0 0 400 500"
                          className="w-full h-full max-h-full"
                          aria-hidden="true"
                        >
                          <defs>
                            <mask id="sermig-portrait-mask">
                              <rect x="0" y="0" width="400" height="500" fill="white" />
                              <rect x="20" y="16" width="360" height="468" rx="14" fill="black" />
                            </mask>
                          </defs>
                          <rect
                            x="0"
                            y="0"
                            width="400"
                            height="500"
                            fill="rgba(7,20,34,0.45)"
                            mask="url(#sermig-portrait-mask)"
                          />
                          {/* Outer 4:5 portrait border */}
                          <rect
                            x="20"
                            y="16"
                            width="360"
                            height="468"
                            rx="14"
                            fill="none"
                            stroke="#E5C76B"
                            strokeWidth="2.5"
                            strokeDasharray="8 6"
                          />
                          {/* Eye-level horizontal line (~42% from top) */}
                          <line
                            x1="78"
                            y1="210"
                            x2="322"
                            y2="210"
                            stroke="rgba(229,199,107,0.6)"
                            strokeWidth="1.5"
                            strokeDasharray="5 5"
                          />
                          {/* Head oval */}
                          <ellipse
                            cx="200"
                            cy="212"
                            rx="88"
                            ry="114"
                            fill="none"
                            stroke="#E5C76B"
                            strokeWidth="2.5"
                          />
                          {/* Shoulders contour */}
                          <path
                            d="M 62 480 C 66 392 128 358 200 358 C 272 358 334 392 338 480"
                            fill="none"
                            stroke="rgba(229,199,107,0.85)"
                            strokeWidth="2.5"
                            strokeDasharray="6 5"
                          />
                        </svg>
                        <p className="absolute bottom-3 inset-x-4 px-3 py-1 rounded-md bg-[#071422]/85 text-[11px] font-medium text-slate-100 text-center">
                          Centralize o rosto no oval · Olhos na linha guia · Fundo branco automático
                        </p>
                      </div>
                    ) : sermigProfile === 'documento_a4' ? (
                      /* A4 Vertical Document Guide */
                      <>
                        <div className="relative h-[84%] aspect-[210/297] border-2 border-dashed border-[#E5C76B]/85 rounded-xl shadow-[0_0_0_9999px_rgba(7,20,34,0.42)]">
                          <span className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-[#E5C76B] rounded-tl-lg" />
                          <span className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-[#E5C76B] rounded-tr-lg" />
                          <span className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-[#E5C76B] rounded-bl-lg" />
                          <span className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-[#E5C76B] rounded-br-lg" />
                        </div>
                        <p className="mt-2.5 px-3 py-1 rounded-md bg-[#071422]/85 text-[11px] font-medium text-slate-100 text-center">
                          Enquadre a folha A4 inteira com selos e QR Code · Conversão automática para PDF A4
                        </p>
                      </>
                    ) : (
                      /* Passaporte (1.42:1 with MRZ guide) or Cartão ID (1.58:1) */
                      <>
                        <div
                          className={`relative w-full max-w-[440px] ${
                            sermigProfile === 'passaporte' ? 'aspect-[1.42/1]' : 'aspect-[1.58/1]'
                          } border-2 border-dashed border-[#E5C76B]/85 rounded-xl shadow-[0_0_0_9999px_rgba(7,20,34,0.42)]`}
                        >
                          <span className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-[#E5C76B] rounded-tl-lg" />
                          <span className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-[#E5C76B] rounded-tr-lg" />
                          <span className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-[#E5C76B] rounded-bl-lg" />
                          <span className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-[#E5C76B] rounded-br-lg" />
                          {sermigProfile === 'passaporte' && (
                            <div className="absolute bottom-2.5 inset-x-3 py-1 rounded border border-[#E5C76B]/60 bg-[#071422]/45 text-center text-[10px] font-mono text-[#E5C76B] tracking-widest">
                              P&lt;BRA&lt;&lt;&lt;&lt;&lt;&lt; ZONA MRZ LEGÍVEL &lt;&lt;&lt;&lt;&lt;&lt;
                            </div>
                          )}
                        </div>
                        <p className="mt-3 px-3 py-1 rounded-md bg-[#071422]/85 text-[11px] font-medium text-slate-100 text-center">
                          {sermigProfile === 'passaporte'
                            ? 'Enquadre a página da foto e o código MRZ · Conversão automática para PDF A4'
                            : 'Posicione todo o documento dentro da moldura · Conversão automática para PDF A4'}
                        </p>
                      </>
                    )}
                  </div>
                )}

                {/* Live resolution readout */}
                {cameraStatus === 'active' && videoDims && (
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#071422]/80 border border-white/15 text-[11px] font-mono text-slate-200 tabular-nums">
                    Câmera ativa · {videoDims.w}×{videoDims.h}
                  </div>
                )}

                {/* Requesting camera state */}
                {cameraStatus === 'requesting' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
                    <Loader2 className="w-8 h-8 animate-spin text-[#E5C76B]" />
                    <div className="space-y-1 max-w-sm">
                      <p className="text-sm font-semibold">Solicitando acesso à câmera...</p>
                      <p className="text-xs text-slate-300">
                        {isPhotoMode
                          ? 'Confirme a permissão para tirar sua fotografia digital no padrão SERMIG.'
                          : 'Confirme a permissão de câmera exibida pelo navegador para escanear seu documento.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Idle or Error state */}
                {(cameraStatus === 'idle' || cameraStatus === 'error') && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
                    <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-[#E5C76B]">
                      {cameraStatus === 'error' ? (
                        <AlertTriangle className="w-6 h-6 text-amber-400" />
                      ) : isPhotoMode ? (
                        <UserSquare2 className="w-6 h-6" />
                      ) : (
                        <Camera className="w-6 h-6" />
                      )}
                    </div>
                    <div className="space-y-1.5 max-w-md">
                      <p className="text-sm font-bold text-white">
                        {cameraStatus === 'error'
                          ? 'Câmera indisponível neste momento'
                          : isPhotoMode
                            ? 'Capture ou envie sua foto para padronizar no formato SERMIG'
                            : 'Capture ou envie uma imagem para gerar PDF A4 padrão SERMIG'}
                      </p>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {cameraError ||
                          (isPhotoMode
                            ? 'A foto é enquadrada automaticamente em 4:5 (600×750 px JPG) com ajuste de fundo branco uniforme.'
                            : 'A imagem é aprimorada e convertida automaticamente em PDF A4 colorido pronto para protocolo SERMIG.')}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => void startCameraStream(facingMode)}
                        className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-lg bg-[#C8A236] hover:bg-[#B89228] text-xs font-bold text-[#0B1523] transition-colors"
                      >
                        <Camera className="w-4 h-4" />
                        {cameraStatus === 'error' ? 'Tentar câmera novamente' : 'Ativar câmera agora'}
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-lg border border-white/25 bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors"
                      >
                        <Upload className="w-4 h-4" />
                        Selecionar foto do dispositivo
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Quick SERMIG standard checklist hint */}
              <div className="rounded-xl bg-[#FAF9F6] dark:bg-[#11263D] border border-[#E5DFD2] dark:border-[#1C324B] px-4 py-3 text-xs text-[#4A5A6D] dark:text-slate-300">
                <p className="font-semibold text-[#0B1F33] dark:text-white mb-1">
                  Padronização automática aplicada ao capturar:
                </p>
                <p className="leading-relaxed">
                  {profileSpec.requirementsSummary.join(' · ')}
                </p>
              </div>

              {/* Camera Controls Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  {cameraStatus === 'active' && (
                    <button
                      type="button"
                      onClick={handleSwitchCamera}
                      className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-lg border border-[#DDD6C7] dark:border-[#243E5C] bg-white dark:bg-[#11263D] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#16304C]"
                    >
                      <SwitchCamera className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C76B]" />
                      Alternar câmera
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={processingScan}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-lg border border-[#DDD6C7] dark:border-[#243E5C] bg-white dark:bg-[#11263D] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#16304C] disabled:opacity-50"
                  >
                    <Upload className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C76B]" />
                    {processingScan ? 'Padronizando...' : 'Selecionar foto do dispositivo'}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture={isPhotoMode ? 'user' : 'environment'}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handlePickDeviceFile(f);
                      e.target.value = '';
                    }}
                  />
                </div>

                {cameraStatus === 'active' && (
                  <button
                    type="button"
                    onClick={handleCaptureFromVideo}
                    className="inline-flex items-center gap-2 px-5 min-h-[46px] rounded-lg bg-[#C8A236] hover:bg-[#B89228] text-sm font-bold text-[#0B1523] shadow-md transition-colors"
                  >
                    <Camera className="w-4 h-4" />
                    {isPhotoMode ? 'Tirar Foto SERMIG' : 'Capturar e Padronizar'}
                  </button>
                )}
              </div>

              {cameraError && cameraStatus === 'active' && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/50 text-xs text-amber-950 dark:text-amber-100 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>{cameraError}</span>
                </div>
              )}
            </>
          ) : (
            <form onSubmit={handleSaveAndFinish} className="space-y-5">
              {/* Standardized Preview + SERMIG Fine-Tuning Controls */}
              <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#081524] overflow-hidden">
                <div className="p-4 flex items-center justify-center bg-[#071422]/90 min-h-[240px] max-h-[360px]">
                  {processingScan ? (
                    <div className="flex flex-col items-center gap-2 text-slate-200 text-xs py-10">
                      <Loader2 className="w-6 h-6 animate-spin text-[#E5C76B]" />
                      <span>
                        {isPhotoMode
                          ? 'Removendo fundo por IA e aplicando branco puro SERMIG (#FFFFFF)...'
                          : 'Aprimorando legibilidade e gerando PDF A4 padrão SERMIG...'}
                      </span>
                    </div>
                  ) : standardizedOutput ? (
                    isPhotoMode ? (
                      <div className="flex flex-col items-center gap-2.5">
                        <div className="relative bg-white p-1.5 rounded-lg shadow-xl border border-white/25">
                          <img
                            src={
                              showOriginalPreview && rawSourceDataUrl
                                ? rawSourceDataUrl
                                : standardizedOutput.previewDataUrl
                            }
                            alt={
                              showOriginalPreview
                                ? 'Fotografia original antes da remoção de fundo'
                                : 'Prévia da fotografia padronizada SERMIG'
                            }
                            data-sermig-preview={showOriginalPreview ? 'original' : 'standardized'}
                            data-bg-mode={
                              standardizedOutput.profile === 'foto_sermig'
                                ? standardizedOutput.backgroundRemovalMode
                                : 'original'
                            }
                            className="h-[260px] w-[208px] object-cover rounded"
                          />
                          <span
                            data-bg-mode={
                              standardizedOutput.profile === 'foto_sermig'
                                ? standardizedOutput.backgroundRemovalMode
                                : 'original'
                            }
                            className="absolute bottom-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-[#071422]/85 text-[10px] font-mono text-white whitespace-nowrap"
                          >
                            {showOriginalPreview
                              ? 'Original (antes do recorte)'
                              : standardizedOutput.profile === 'foto_sermig' &&
                                  standardizedOutput.backgroundRemovalMode === 'studio_ai'
                                ? 'IA Estúdio (#FFFFFF) · 600×750'
                                : standardizedOutput.profile === 'foto_sermig' &&
                                    standardizedOutput.backgroundRemovalMode === 'ai_person_cutout'
                                  ? 'Fundo Removido por IA (#FFFFFF) · 600×750'
                                  : standardizedOutput.profile === 'foto_sermig' &&
                                      standardizedOutput.backgroundRemovalMode === 'wall_whitening'
                                    ? 'Ajuste Fundo Claro · 600×750'
                                    : '600×750 px · JPG SERMIG'}
                          </span>
                        </div>
                        {rawSourceDataUrl && (
                          <button
                            type="button"
                            onClick={() => setShowOriginalPreview((v) => !v)}
                            className="px-3 py-1 rounded-md bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-semibold text-white transition-colors"
                          >
                            {showOriginalPreview ? 'Ver Fundo Branco (#FFFFFF)' : 'Comparar Original'}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="relative bg-white p-2 rounded-lg shadow-xl border border-white/25">
                        <img
                          src={standardizedOutput.previewDataUrl}
                          alt="Prévia do documento padronizado em PDF A4 SERMIG"
                          className="max-h-[290px] w-auto object-contain rounded"
                        />
                        <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0B1F33]/90 text-[10px] font-mono font-semibold text-[#E5C76B]">
                          <FileText className="w-3 h-3" aria-hidden="true" />
                          PDF A4
                        </span>
                      </div>
                    )
                  ) : null}
                </div>

                {/* Adjustment Toolbar */}
                <div className="px-4 py-3 border-t border-[#E5DFD2] dark:border-[#1C324B] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={processingScan || saving}
                        onClick={() =>
                          setRotationDeg((prev) => (((prev + 90) % 360) as 0 | 90 | 180 | 270))
                        }
                        className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg border border-[#DDD6C7] dark:border-[#243E5C] bg-white dark:bg-[#11263D] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#16304C] disabled:opacity-50"
                      >
                        <RotateCw className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B]" />
                        Girar 90°
                      </button>

                      {isPhotoMode ? (
                        <button
                          type="button"
                          disabled={processingScan || saving}
                          aria-pressed={whitenBackground}
                          onClick={() => setWhitenBackground((prev) => !prev)}
                          className={`inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 ${
                            whitenBackground
                              ? 'bg-[#0B1F33] dark:bg-[#C8A236] text-white dark:text-[#0B1523] border-[#0B1F33] dark:border-[#C8A236]'
                              : 'bg-white dark:bg-[#11263D] text-[#0B1F33] dark:text-slate-100 border-[#DDD6C7] dark:border-[#243E5C]'
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {whitenBackground ? 'Remover Fundo (#FFFFFF): Ativo' : 'Ativar Remoção de Fundo'}
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={processingScan || saving}
                            aria-pressed={enhancedScan}
                            onClick={() => setEnhancedScan((prev) => !prev)}
                            className={`inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 ${
                              enhancedScan
                                ? 'bg-[#0B1F33] dark:bg-[#C8A236] text-white dark:text-[#0B1523] border-[#0B1F33] dark:border-[#C8A236]'
                                : 'bg-white dark:bg-[#11263D] text-[#0B1F33] dark:text-slate-100 border-[#DDD6C7] dark:border-[#243E5C]'
                            }`}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            {enhancedScan ? 'Nitidez Papel SERMIG: Ativa' : 'Aplicar Nitidez Papel'}
                          </button>
                          {captureMethod === 'camera' && (
                            <button
                              type="button"
                              disabled={processingScan || saving}
                              aria-pressed={cropToGuide}
                              onClick={() => setCropToGuide((prev) => !prev)}
                              className={`inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 ${
                                cropToGuide
                                  ? 'bg-[#0B1F33] dark:bg-[#C8A236] text-white dark:text-[#0B1523] border-[#0B1F33] dark:border-[#C8A236]'
                                  : 'bg-white dark:bg-[#11263D] text-[#0B1F33] dark:text-slate-100 border-[#DDD6C7] dark:border-[#243E5C]'
                              }`}
                            >
                              <Crop className="w-3.5 h-3.5" />
                              {cropToGuide ? 'Recorte Moldura: Ativo' : 'Usar Quadro Inteiro'}
                            </button>
                          )}
                        </>
                      )}

                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleRetake}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg border border-[#DDD6C7] dark:border-[#243E5C] bg-white dark:bg-[#11263D] text-xs font-semibold text-[#4A5A6D] dark:text-slate-300 hover:text-[#0B1F33] dark:hover:text-white disabled:opacity-50"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Refazer
                      </button>
                    </div>

                    {standardizedOutput && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#146B43] dark:text-emerald-400 tabular-nums">
                        <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                        {isPhotoMode
                          ? `JPG ${standardizedOutput.width}×${standardizedOutput.height} · ${formatFileSizeBytes(standardizedOutput.sizeBytes)}`
                          : `PDF A4 · ${formatFileSizeBytes(standardizedOutput.sizeBytes)}`}
                      </span>
                    )}
                  </div>

                  {/* Photo Fine-Tuning Sliders (White Background Strength, Zoom, Vertical Centering) */}
                  {isPhotoMode && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#ECE6DA] dark:border-[#1C324B] text-xs">
                      <label className="space-y-1">
                        <span className="flex justify-between font-semibold text-[#0B1F33] dark:text-slate-200">
                          <span>Fundo branco</span>
                          <span className="font-mono tabular-nums">
                            {whitenBackground ? `${whitenStrengthPct}%` : 'Desligado'}
                          </span>
                        </span>
                        <input
                          type="range"
                          min={50}
                          max={100}
                          step={5}
                          disabled={!whitenBackground || saving}
                          value={whitenStrengthPct}
                          onChange={(e) => setWhitenStrengthPct(Number(e.target.value))}
                          className="w-full accent-[#0F3D91] dark:accent-[#C8A236]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="flex justify-between font-semibold text-[#0B1F33] dark:text-slate-200">
                          <span>Zoom enquadramento</span>
                          <span className="font-mono tabular-nums">{photoZoom.toFixed(2)}×</span>
                        </span>
                        <input
                          type="range"
                          min={1}
                          max={1.8}
                          step={0.05}
                          disabled={saving}
                          value={photoZoom}
                          onChange={(e) => setPhotoZoom(Number(e.target.value))}
                          className="w-full accent-[#0F3D91] dark:accent-[#C8A236]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="flex justify-between font-semibold text-[#0B1F33] dark:text-slate-200">
                          <span>Altura do rosto</span>
                          <span className="font-mono tabular-nums">
                            {photoOffsetY === 0 ? 'Centro' : `${photoOffsetY > 0 ? '+' : ''}${Math.round(photoOffsetY * 100)}%`}
                          </span>
                        </span>
                        <input
                          type="range"
                          min={-0.4}
                          max={0.4}
                          step={0.05}
                          disabled={saving}
                          value={photoOffsetY}
                          onChange={(e) => setPhotoOffsetY(Number(e.target.value))}
                          className="w-full accent-[#0F3D91] dark:accent-[#C8A236]"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>

              {/* Live SERMIG Compliance Checklist */}
              {compliance && (
                <div
                  role="region"
                  aria-label="Verificação automática de padrão SERMIG"
                  className={`rounded-xl border p-3.5 space-y-2 ${
                    compliance.severity === 'blocker'
                      ? 'border-red-300 dark:border-red-800/70 bg-red-50/70 dark:bg-red-950/35'
                      : compliance.severity === 'warning'
                        ? 'border-amber-300 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30'
                        : 'border-emerald-300 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30'
                  }`}
                >
                  <p className="text-xs font-bold text-[#0B1F33] dark:text-slate-100">
                    {compliance.severity === 'ok'
                      ? 'Padrão SERMIG verificado — arquivo pronto para protocolo'
                      : compliance.severity === 'warning'
                        ? 'Arquivo padronizado com recomendações de conferência'
                        : 'Ajuste necessário antes de enviar ao SERMIG'}
                  </p>
                  <ul className="space-y-1">
                    {compliance.checks.map((item) => (
                      <li key={item.id} className="flex items-start gap-2 text-xs">
                        {item.status === 'ok' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        ) : item.status === 'warning' ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                        )}
                        <span className="text-slate-700 dark:text-slate-200">
                          <strong className="text-[#0B1F33] dark:text-white">{item.label}:</strong> {item.detail}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Metadata fields (shown when saving to personal identity vault) */}
              {!skipProfileSave && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="scanner-doc-type-review"
                      className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1"
                    >
                      Categoria no perfil *
                    </label>
                    <select
                      id="scanner-doc-type-review"
                      value={docType}
                      onChange={(e) => handleSelectDocType(e.target.value as IdentityDocumentType)}
                      disabled={saving}
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#DDD6C7] dark:border-[#243E5C] bg-[#FAF9F6] dark:bg-[#11263D] text-sm text-[#0B1F33] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#C8A236]"
                    >
                      {IDENTITY_DOC_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="scanner-doc-title"
                      className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1"
                    >
                      Título / Identificação *
                    </label>
                    <input
                      id="scanner-doc-title"
                      type="text"
                      required
                      minLength={2}
                      maxLength={140}
                      value={title}
                      onChange={(e) => {
                        setTitle(e.target.value);
                        setTitleManuallyEdited(true);
                      }}
                      disabled={saving}
                      placeholder="Ex.: Fotografia Padrão SERMIG - Titular"
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#DDD6C7] dark:border-[#243E5C] bg-[#FAF9F6] dark:bg-[#11263D] text-sm text-[#0B1F33] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#C8A236]"
                    />
                  </div>

                  {!isPhotoMode && (
                    <>
                      <div>
                        <label
                          htmlFor="scanner-doc-number"
                          className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1"
                        >
                          Número do documento (opcional)
                        </label>
                        <input
                          id="scanner-doc-number"
                          type="text"
                          maxLength={60}
                          value={documentNumber}
                          onChange={(e) => setDocumentNumber(e.target.value)}
                          disabled={saving}
                          placeholder="Ex.: FS123456 ou 12.345.678-9"
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#DDD6C7] dark:border-[#243E5C] bg-[#FAF9F6] dark:bg-[#11263D] text-sm font-mono text-[#0B1F33] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#C8A236]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label
                            htmlFor="scanner-doc-country"
                            className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1"
                          >
                            País emissor
                          </label>
                          <input
                            id="scanner-doc-country"
                            type="text"
                            maxLength={60}
                            value={issuingCountry}
                            onChange={(e) => setIssuingCountry(e.target.value)}
                            disabled={saving}
                            placeholder="Brasil / Chile"
                            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#DDD6C7] dark:border-[#243E5C] bg-[#FAF9F6] dark:bg-[#11263D] text-sm text-[#0B1F33] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#C8A236]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="scanner-doc-exp"
                            className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1"
                          >
                            Validade (opcional)
                          </label>
                          <input
                            id="scanner-doc-exp"
                            type="date"
                            value={expirationDate}
                            onChange={(e) => setExpirationDate(e.target.value)}
                            disabled={saving}
                            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#DDD6C7] dark:border-[#243E5C] bg-[#FAF9F6] dark:bg-[#11263D] text-sm font-mono tabular-nums text-[#0B1F33] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#C8A236]"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {caseDocumentTargetName && !skipProfileSave && (
                <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FAF9F6] dark:bg-[#11263D] border border-[#E5DFD2] dark:border-[#1C324B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoAttachToCase}
                    onChange={(e) => setAlsoAttachToCase(e.target.checked)}
                    disabled={saving}
                    className="mt-0.5 rounded border-slate-300 dark:border-[#2C3F5E]"
                  />
                  <span className="text-xs text-[#0B1F33] dark:text-slate-200 leading-relaxed">
                    Anexar automaticamente este arquivo padronizado ({isPhotoMode ? 'JPG 600×750' : 'PDF A4'}) ao item{' '}
                    <strong>{caseDocumentTargetName}</strong>.
                  </span>
                </label>
              )}

              {!skipProfileSave && (
                <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 px-3.5 py-2.5 text-xs text-emerald-950 dark:text-emerald-200 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#146B43] dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    Armazenamento privado vinculado à sua conta (<span className="font-mono">{userProfile.email}</span>) já padronizado para envio ao SERMIG.
                  </span>
                </div>
              )}

              {saveError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-800/60 text-xs text-[#A61C2B] dark:text-red-200 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{saveError}</span>
                </div>
              )}

              {/* Sticky Submit footer */}
              <div className="sticky bottom-0 -mx-5 sm:-mx-6 px-5 sm:px-6 py-3.5 bg-white/95 dark:bg-[#0D1E31]/95 backdrop-blur border-t border-[#E5DFD2] dark:border-[#1C324B] flex flex-wrap items-center justify-end gap-2.5 z-10">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={saving}
                  className="px-4 min-h-[44px] rounded-lg border border-[#DDD6C7] dark:border-[#243E5C] text-xs font-semibold text-[#4A5A6D] dark:text-slate-300 hover:bg-[#FAF9F6] dark:hover:bg-[#11263D]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving || processingScan || !standardizedOutput || (compliance !== null && !compliance.ready)}
                  className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-lg bg-[#0B1F33] dark:bg-[#C8A236] text-white dark:text-[#0B1523] text-xs font-bold hover:opacity-95 transition-opacity disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Enviando arquivo padronizado...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#E5C76B] dark:text-[#0B1523]" />
                      {skipProfileSave
                        ? isPhotoMode
                          ? 'Anexar Foto Padrão SERMIG (JPG)'
                          : 'Anexar PDF A4 Padrão SERMIG'
                        : caseDocumentTargetName && alsoAttachToCase
                          ? isPhotoMode
                            ? 'Salvar e enviar Foto SERMIG (JPG)'
                            : 'Salvar e enviar PDF A4 SERMIG'
                          : 'Salvar documento no meu perfil'}
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
