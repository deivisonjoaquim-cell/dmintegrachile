import React from 'react';
import { Image, StyleSheet, Text, View } from '@react-pdf/renderer';
import type {
  Appointment,
  Case,
  CaseDocument,
  Client,
  Deadline,
  Dependent,
  DiagnosticAnswers,
  EmpresaConfig,
  Lead,
  Task,
  ViabilityAssessment,
} from '../../types/domain';
import type { ThermometerResult } from '../../utils/caseMetrics';
import type { DiagnosticResult } from '../../utils/diagnosticEngine';
import type { TaskProgressOverview } from '../../utils/taskProgressMetrics';
import { resolveDirectorIdentity } from '../../utils/contractSignature';

export interface PdfAiDraftSummary {
  fallback?: boolean;
  origem?: 'principal' | 'reserva' | 'regras';
  origemLabel?: string;
  resumoExecutivo: string;
  riscos?: string[];
  perguntasConsultor?: string[];
  pontosAtencao?: string[];
  fontesCitadas?: string[];
  proximosPassos?: string[];
}

export interface DiagnosticoPdfInput {
  empresa: EmpresaConfig;
  client: Client | null;
  dependents: Dependent[];
  activeCase: Case | null;
  lead: Lead | null;
  assessments: ViabilityAssessment[];
  logoDataUrl?: string;
}

export interface ProgressoPdfInput {
  empresa: EmpresaConfig;
  client: Client | null;
  dependents: Dependent[];
  activeCase: Case | null;
  docs: CaseDocument[];
  deadlines: Deadline[];
  appointments: Appointment[];
  thermo: ThermometerResult;
  assessments: ViabilityAssessment[];
  logoDataUrl?: string;
}

export interface DiagnosticoCompletoPdfInput {
  empresa: EmpresaConfig;
  result: DiagnosticResult;
  answers: DiagnosticAnswers;
  aiDraft?: PdfAiDraftSummary | null;
  hideCosts?: boolean;
  savedLeadId?: string | null;
  logoDataUrl?: string;
}

export interface DossieCasoPdfInput {
  empresa: EmpresaConfig;
  client: Client | null;
  activeCase: Case;
  dependents: Dependent[];
  docs: CaseDocument[];
  deadlines: Deadline[];
  thermo: ThermometerResult;
  assessments?: ViabilityAssessment[];
  filterMode?: 'all' | 'apostila' | 'pacote';
  logoDataUrl?: string;
}

export interface ResumoProcessoClientePdfInput {
  empresa: EmpresaConfig;
  client: Client | null;
  activeCase: Case | null;
  cases?: Case[];
  clients?: Client[];
  tasks: Task[];
  docs: CaseDocument[];
  overview: TaskProgressOverview;
  logoDataUrl?: string;
}

export interface GeneratedOfficialDocPdfInput {
  empresa: EmpresaConfig;
  titulo: string;
  conteudo: string;
  codigoVerificacao?: string;
  versao?: number;
  status?: string;
  clienteNome?: string;
  assinaturaDataUrl?: string;
  assinaturaUrl?: string;
  assinadoEm?: string;
  assinaturaMetodo?: string;
  assinadoPorNome?: string;
  assinadoPorEmail?: string;
  assinadoPorDocumento?: string;
  assinaturaHashSha256?: string;
  requerAssinaturaDiretor?: boolean;
  diretorAssinaturaDataUrl?: string;
  diretorAssinadoEm?: string;
  diretorAssinaturaMetodo?: string;
  diretorAssinadoPorNome?: string;
  diretorAssinadoPorCargo?: string;
  diretorAssinadoPorEmail?: string;
  diretorAssinadoPorDocumento?: string;
  diretorAssinaturaHashSha256?: string;
  confirmadoLeituraEm?: string;
  canceladoMotivo?: string;
  logoDataUrl?: string;
}

export function safeStr(val: unknown, fallback = '—'): string {
  if (val === null || val === undefined) return fallback;
  const s = String(val).trim();
  return s.length > 0 ? s : fallback;
}

export function safeHex(hex?: string, fallback = '#0F2537'): string {
  if (!hex) return fallback;
  return /^#[0-9A-Fa-f]{6}$/.test(hex.trim()) ? hex.trim() : fallback;
}

/**
 * Converte a logo da empresa para PNG Data URL compatível com @react-pdf/renderer Image
 * quando executando no navegador. Em SSR/testes Node retorna undefined sem erro.
 */
export async function resolvePdfLogoDataUrl(logoUrl?: string): Promise<string | undefined> {
  if (!logoUrl || typeof logoUrl !== 'string') return undefined;
  const trimmed = logoUrl.trim();
  if (!trimmed) return undefined;

  if (/^data:image\/(png|jpeg|jpg);base64,/i.test(trimmed)) {
    return trimmed;
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return undefined;
  }

  return new Promise<string | undefined>((resolve) => {
    let settled = false;
    const done = (val?: string) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const timer = window.setTimeout(() => done(undefined), 2500);

    try {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        window.clearTimeout(timer);
        try {
          const w = Math.min(480, Math.max(64, img.naturalWidth || 240));
          const h = Math.min(200, Math.max(32, img.naturalHeight || 80));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return done(undefined);
          ctx.drawImage(img, 0, 0, w, h);
          done(canvas.toDataURL('image/png'));
        } catch {
          done(undefined);
        }
      };
      img.onerror = () => {
        window.clearTimeout(timer);
        done(undefined);
      };
      img.src = trimmed;
    } catch {
      window.clearTimeout(timer);
      done(undefined);
    }
  });
}

export function createStyles(primaryColor: string, accentColor: string) {
  return StyleSheet.create({
    page: {
      paddingTop: 32,
      paddingBottom: 56,
      paddingHorizontal: 32,
      fontFamily: 'Helvetica',
      fontSize: 9.5,
      color: '#1E293B',
      backgroundColor: '#FFFFFF',
    },
    headerBand: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      borderBottomWidth: 2,
      borderBottomColor: primaryColor,
      paddingBottom: 12,
      marginBottom: 16,
      gap: 12,
    },
    brandWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      maxWidth: '56%',
    },
    headerLogo: {
      height: 30,
      maxWidth: 96,
      objectFit: 'contain',
    },
    brandName: {
      fontSize: 12.5,
      fontFamily: 'Helvetica-Bold',
      color: primaryColor,
    },
    brandSub: {
      fontSize: 8,
      color: '#64748B',
      marginTop: 2,
    },
    docTitleWrap: {
      alignItems: 'flex-end',
      maxWidth: '42%',
    },
    docEyebrow: {
      fontSize: 7.5,
      fontFamily: 'Helvetica-Bold',
      color: accentColor,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
    },
    docTitle: {
      fontSize: 12.5,
      fontFamily: 'Helvetica-Bold',
      color: '#0F172A',
      marginTop: 2,
      textAlign: 'right',
    },
    docDate: {
      fontSize: 8,
      color: '#64748B',
      marginTop: 3,
    },
    section: {
      marginBottom: 14,
    },
    sectionHeading: {
      fontSize: 10.5,
      fontFamily: 'Helvetica-Bold',
      color: primaryColor,
      borderBottomWidth: 1,
      borderBottomColor: '#E2E8F0',
      paddingBottom: 4,
      marginBottom: 8,
    },
    kpiRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 12,
    },
    kpiBox: {
      flex: 1,
      borderWidth: 1,
      borderColor: '#E2E8F0',
      borderRadius: 4,
      padding: 8,
      backgroundColor: '#F8FAFC',
    },
    kpiLabel: {
      fontSize: 7.5,
      color: '#64748B',
      marginBottom: 3,
    },
    kpiValue: {
      fontSize: 11.5,
      fontFamily: 'Helvetica-Bold',
      color: '#0F172A',
    },
    kpiSub: {
      fontSize: 7.5,
      color: '#475569',
      marginTop: 2,
    },
    gridTwo: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    gridCell: {
      width: '48.5%',
      borderWidth: 1,
      borderColor: '#E2E8F0',
      borderRadius: 4,
      padding: 7,
      backgroundColor: '#FFFFFF',
    },
    cellLabel: {
      fontSize: 7.5,
      color: '#64748B',
      marginBottom: 2,
    },
    cellValue: {
      fontSize: 9,
      fontFamily: 'Helvetica-Bold',
      color: '#0F172A',
    },
    cardBlock: {
      borderWidth: 1,
      borderColor: '#E2E8F0',
      borderRadius: 4,
      padding: 9,
      backgroundColor: '#F8FAFC',
      marginBottom: 8,
    },
    alertBlock: {
      borderWidth: 1,
      borderColor: '#FECACA',
      borderRadius: 4,
      padding: 8,
      backgroundColor: '#FEF2F2',
      marginBottom: 6,
    },
    cardTitle: {
      fontSize: 9.5,
      fontFamily: 'Helvetica-Bold',
      color: '#0F172A',
      marginBottom: 4,
    },
    cardMeta: {
      fontSize: 8,
      color: '#64748B',
      marginBottom: 5,
    },
    paragraph: {
      fontSize: 8.8,
      lineHeight: 1.45,
      color: '#334155',
      marginBottom: 4,
    },
    subLabel: {
      fontSize: 8,
      fontFamily: 'Helvetica-Bold',
      color: primaryColor,
      marginTop: 4,
      marginBottom: 2,
    },
    table: {
      borderWidth: 1,
      borderColor: '#E2E8F0',
      borderRadius: 4,
    },
    tableHeader: {
      flexDirection: 'row',
      backgroundColor: '#F1F5F9',
      borderBottomWidth: 1,
      borderBottomColor: '#CBD5E1',
      paddingVertical: 6,
      paddingHorizontal: 6,
    },
    tableHeaderCell: {
      fontSize: 7.5,
      fontFamily: 'Helvetica-Bold',
      color: '#334155',
    },
    tableRow: {
      flexDirection: 'row',
      borderBottomWidth: 1,
      borderBottomColor: '#E2E8F0',
      paddingVertical: 5,
      paddingHorizontal: 6,
      alignItems: 'center',
    },
    tableCell: {
      fontSize: 8,
      color: '#1E293B',
      paddingRight: 4,
    },
    progressTrack: {
      height: 7,
      backgroundColor: '#E2E8F0',
      borderRadius: 4,
      overflow: 'hidden',
      marginTop: 5,
      marginBottom: 4,
    },
    progressFill: {
      height: 7,
      borderRadius: 4,
    },
    footer: {
      position: 'absolute',
      bottom: 18,
      left: 32,
      right: 32,
      borderTopWidth: 1,
      borderTopColor: '#E2E8F0',
      paddingTop: 6,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 12,
    },
    footerLegal: {
      fontSize: 7,
      color: '#64748B',
      flex: 1,
      lineHeight: 1.3,
    },
    footerPage: {
      fontSize: 7.5,
      fontFamily: 'Helvetica-Bold',
      color: '#475569',
    },
  });
}

export function renderBrandHeader(
  s: ReturnType<typeof createStyles>,
  empresa: EmpresaConfig,
  eyebrow: string,
  title: string,
  dateLine: string,
  logoDataUrl?: string,
) {
  return (
    <View style={s.headerBand} fixed>
      <View style={s.brandWrap}>
        {logoDataUrl ? <Image src={logoDataUrl} style={s.headerLogo} /> : null}
        <View>
          <Text style={s.brandName}>{safeStr(empresa.nome_empresa)}</Text>
          <Text style={s.brandSub}>{safeStr(empresa.razao_social_cnpj_rut)}</Text>
          <Text style={s.brandSub}>
            {safeStr(empresa.email)} · {safeStr(empresa.whatsapp)}
          </Text>
        </View>
      </View>
      <View style={s.docTitleWrap}>
        <Text style={s.docEyebrow}>{eyebrow}</Text>
        <Text style={s.docTitle}>{title}</Text>
        <Text style={s.docDate}>{dateLine}</Text>
      </View>
    </View>
  );
}

export function buildDiagnosticAnswersRows(lead: Lead | null): { label: string; value: string }[] {
  const ans = lead?.respostasTriagem;
  if (!ans) return [];
  const rows: { label: string; value: string }[] = [];
  if (ans.objetivo) rows.push({ label: 'Objetivo principal', value: ans.objetivo.replace(/_/g, ' ') });
  if (ans.prazoPretendido) rows.push({ label: 'Horizonte de mudança', value: ans.prazoPretendido });
  if (ans.localizacao) rows.push({ label: 'Localização informada', value: ans.localizacao });
  if (typeof ans.mesesResidenciaChile === 'number' && ans.mesesResidenciaChile > 0) {
    rows.push({ label: 'Meses de residência no Chile', value: `${ans.mesesResidenciaChile} mês(es)` });
  }
  if (ans.nacionalidadeBrasileira !== null && ans.nacionalidadeBrasileira !== undefined) {
    rows.push({
      label: 'Nacionalidade brasileira',
      value: ans.nacionalidadeBrasileira ? 'Sim' : ans.segundaNacionalidadeQual || 'Não',
    });
  }
  if (ans.passaporteStatus) {
    rows.push({
      label: 'Situação do passaporte',
      value: `${ans.passaporteStatus.replace(/_/g, ' ')}${ans.passaporteValidadeMeses ? ` (${ans.passaporteValidadeMeses} meses)` : ''}`,
    });
  }
  if (ans.vinculoFamiliarChile) {
    rows.push({
      label: 'Vínculo familiar no Chile',
      value: ans.vinculoTipo || (ans.vinculoFormalizado ? 'Formalizado' : 'Informado'),
    });
  }
  if (ans.faixaRendaMensalUsd) {
    const rendaLabel: Record<string, string> = {
      abaixo_1000: 'Abaixo de US$ 1.000/mês',
      '1000_2500': 'US$ 1.000 a US$ 2.500/mês',
      acima_2500: 'Acima de US$ 2.500/mês',
    };
    rows.push({ label: 'Faixa de renda mensal', value: rendaLabel[ans.faixaRendaMensalUsd] || ans.faixaRendaMensalUsd });
  }
  if (ans.familiaAcompanhante !== null && ans.familiaAcompanhante !== undefined) {
    rows.push({
      label: 'Acompanhamento familiar',
      value: ans.familiaAcompanhante ? `Sim (${ans.quantidadeDependentes || 1} dependente(s))` : 'Individual',
    });
  }
  const riscos = [
    ans.overstay ? 'Permanência excedida (overstay)' : null,
    ans.ordenAbandono ? 'Ordem de abandono' : null,
    ans.rejeicaoAnterior ? 'Rejeição anterior' : null,
    ans.antecedentesCriminais ? 'Antecedentes declarados' : null,
  ].filter(Boolean);
  rows.push({
    label: 'Alertas de risco declarados',
    value: riscos.length > 0 ? riscos.join('; ') : 'Sem ocorrências declaradas',
  });
  return rows;
}

export function isSafePdfImageDataUrl(url?: string | null): url is string {
  return Boolean(url && /^data:image\/(png|jpeg|jpg);base64,/i.test(url.trim()));
}

export function renderTechnicalDirectorPdfSignOff(empresa: EmpresaConfig, primary: string, generatedAt: string) {
  const director = resolveDirectorIdentity(empresa);
  const sigImg = isSafePdfImageDataUrl(director.signatureDataUrl) ? director.signatureDataUrl : undefined;
  return (
    <View
      style={{
        marginTop: 10,
        borderWidth: 1,
        borderColor: '#E5DFD2',
        borderRadius: 5,
        backgroundColor: '#FAF8F3',
        padding: 10,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
      }}
      wrap={false}
    >
      <View style={{ flex: 1.3 }}>
        <Text style={{ fontSize: 7, fontFamily: 'Helvetica-Bold', color: '#8C6D14', marginBottom: 3 }}>
          VALIDAÇÃO E ASSINATURA DO CONTRATADO (PF)
        </Text>
        {sigImg ? (
          <Image src={sigImg} style={{ height: 28, width: 135, objectFit: 'contain', marginBottom: 3 }} />
        ) : (
          <Text style={{ fontSize: 11, fontFamily: 'Times-Italic', color: primary, marginBottom: 3 }}>
            {safeStr(director.nome, empresa.nome_empresa)}
          </Text>
        )}
        <View style={{ borderTopWidth: 0.8, borderTopColor: '#94A3B8', paddingTop: 3 }}>
          <Text style={{ fontSize: 8.3, fontFamily: 'Helvetica-Bold', color: '#0B1F33' }}>
            {safeStr(director.nome, empresa.nome_empresa)}
          </Text>
          <Text style={{ fontSize: 7.3, color: '#475569', marginTop: 1 }}>
            {safeStr(director.cargo, 'Bacharel em Direito · Representante da D&M Integra Chile')}
            {director.documento ? ` · ${director.documento}` : ''}
          </Text>
        </View>
      </View>
      <View style={{ flex: 0.9, alignItems: 'flex-end' }}>
        <Text style={{ fontSize: 7, fontFamily: 'Helvetica-Bold', color: primary, textAlign: 'right' }}>
          REGISTRO INSTITUCIONAL
        </Text>
        <Text style={{ fontSize: 7.3, color: '#475569', textAlign: 'right', marginTop: 2 }}>
          Emitido em {generatedAt}
        </Text>
        <Text style={{ fontSize: 7, color: '#64748B', textAlign: 'right', marginTop: 2 }}>
          Assessoria Exclusiva · Visto (SERMIG) &amp; RUT
        </Text>
      </View>
    </View>
  );
}

export function triggerPdfBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
