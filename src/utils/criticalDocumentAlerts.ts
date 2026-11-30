import type {
  CaseDocument,
  Client,
  Dependent,
  UserIdentityDocument,
  VisaRequirement,
} from '../types/domain';
import { resolveDocumentExpiration } from './documentExpiration';
import { formatDateBR, parseFlexibleDate, toIsoDate } from './formatters';

export type CriticalAlertSeverity = 'expired' | 'critical' | 'warning';

export type CriticalAlertSource =
  | 'case_document'
  | 'identity_document'
  | 'client_passport';

export interface CriticalDocumentAlertItem {
  id: string;
  docId: string;
  source: CriticalAlertSource;
  sourceLabel: string;
  titulo: string;
  titular: string;
  categoria: string;
  severity: CriticalAlertSeverity;
  severityLabel: string;
  daysRemaining: number | null;
  countdownLabel: string;
  dataValidadeIso?: string;
  dataValidadeBR: string;
  obrigatorio: boolean;
  validadeDias: number;
  guidance: string;
  recommendedAction: 'upload_case_doc' | 'update_identity_doc' | 'update_profile_passport';
}

export interface CriticalDocumentAlertsSnapshot {
  criticalThresholdDays: number;
  warningThresholdDays: number;
  hasAlerts: boolean;
  highestSeverity: CriticalAlertSeverity | null;
  items: CriticalDocumentAlertItem[];
  counts: {
    total: number;
    expired: number;
    critical: number;
    warning: number;
  };
  notificationFingerprint: string;
}

export interface CriticalAutoNotificationPayload {
  key: string;
  severity: CriticalAlertSeverity;
  title: string;
  body: string;
  affectedCount: number;
}

export const DEFAULT_CRITICAL_ALERT_DAYS = 15;
export const DEFAULT_WARNING_ALERT_DAYS = 30;

function diffDaysUtc(targetIso: string, referenceDate: Date): number | null {
  const parsed = parseFlexibleDate(targetIso);
  if (!parsed) return null;
  const refIso = toIsoDate(referenceDate);
  const refNoon = parseFlexibleDate(refIso) ?? referenceDate;
  return Math.round((parsed.getTime() - refNoon.getTime()) / 86_400_000);
}

function formatCountdown(daysRemaining: number | null): string {
  if (daysRemaining === null) return 'Marcado como vencido';
  if (daysRemaining < 0) {
    const abs = Math.abs(daysRemaining);
    return abs === 1 ? 'Vencido há 1 dia' : `Vencido há ${abs} dias`;
  }
  if (daysRemaining === 0) return 'Vence hoje';
  if (daysRemaining === 1) return 'Expira amanhã (1 dia)';
  return `Expira em ${daysRemaining} dias`;
}

function getSeverityLabel(severity: CriticalAlertSeverity, daysRemaining: number | null): string {
  if (severity === 'expired') {
    return daysRemaining === 0 ? 'Vence hoje' : 'Vencido';
  }
  if (severity === 'critical') return 'Crítico';
  return 'Atenção';
}

function buildDocumentGuidance(params: {
  titulo: string;
  severity: CriticalAlertSeverity;
  daysRemaining: number | null;
  validadeDias: number;
  source: CriticalAlertSource;
}): string {
  const isAntecedentes = /antecedentes|pol[ií]cia federal/i.test(params.titulo);
  const isPassport = /passaporte|pasaporte/i.test(params.titulo);

  if (params.severity === 'expired') {
    if (isAntecedentes) {
      return 'Antecedentes da Polícia Federal têm validade curta (60 dias no SERMIG). Emita nova certidão apostilada imediatamente.';
    }
    if (isPassport) {
      return 'Passaporte vencido impede o protocolo e a emissão do Estampado Electrónico. Renove e atualize no portal.';
    }
    if (params.source === 'identity_document') {
      return 'Documento de identificação vencido no seu cofre. Atualize com a nova via digitalizada.';
    }
    return 'Documento vencido. Providencie nova emissão e envie o arquivo atualizado no checklist documental.';
  }

  if (params.severity === 'critical') {
    if (isAntecedentes) {
      return 'Janela crítica de validade (regra de 60 dias). Alinhe a reemissão com seu consultor antes do protocolo SERMIG.';
    }
    if (isPassport) {
      return 'Validade do passaporte muito curta para trâmites migratórios. Solicite a renovação com urgência.';
    }
    return 'Vencimento iminente. Solicite a atualização agora para não travar a conferência ou o protocolo.';
  }

  if (params.validadeDias > 0 && params.validadeDias <= 60) {
    return `Documento de validade curta (${params.validadeDias} dias). Planeje a atualização para manter o dossiê pronto para protocolo.`;
  }
  return 'Validade se aproximando. Programe a renovação com antecedência para evitar atrasos no processo.';
}

export interface BuildCriticalDocumentAlertsParams {
  docs: CaseDocument[];
  identityDocs?: UserIdentityDocument[];
  client?: Client | null;
  dependents?: Dependent[];
  visaRequirements?: VisaRequirement[];
  referenceDate?: Date;
  criticalThresholdDays?: number;
  warningThresholdDays?: number;
}

export function buildCriticalDocumentAlerts(
  params: BuildCriticalDocumentAlertsParams,
): CriticalDocumentAlertsSnapshot {
  const referenceDate = params.referenceDate ?? new Date();
  const criticalThresholdDays = Math.max(
    1,
    Math.min(30, Math.round(params.criticalThresholdDays ?? DEFAULT_CRITICAL_ALERT_DAYS)),
  );
  const warningThresholdDays = Math.max(
    criticalThresholdDays + 1,
    Math.min(90, Math.round(params.warningThresholdDays ?? DEFAULT_WARNING_ALERT_DAYS)),
  );

  const items: CriticalDocumentAlertItem[] = [];
  let hasCasePassportCovered = false;

  for (const doc of params.docs) {
    if (/passaporte|pasaporte/i.test(doc.nomeDocumento) && (doc.pessoa || 'Titular').trim().toLowerCase() === 'titular') {
      hasCasePassportCovered = true;
    }

    const evaluation = resolveDocumentExpiration({
      doc,
      visaRequirements: params.visaRequirements,
      client: params.client ?? undefined,
      dependents: params.dependents,
      hoje: referenceDate,
      warningDays: warningThresholdDays,
    });

    const isMarkedExpired = doc.status === 'Vencido' || evaluation.severity === 'vencido';
    const days = evaluation.daysRemaining;

    if (!isMarkedExpired && (days === null || days > warningThresholdDays)) {
      continue;
    }

    let severity: CriticalAlertSeverity;
    if (isMarkedExpired || (days !== null && days <= 0)) {
      severity = 'expired';
    } else if (days !== null && days <= criticalThresholdDays) {
      severity = 'critical';
    } else {
      severity = 'warning';
    }

    items.push({
      id: `case_doc:${doc.id}`,
      docId: doc.id,
      source: 'case_document',
      sourceLabel: 'Checklist do Processo',
      titulo: doc.nomeDocumento,
      titular: doc.pessoa || params.client?.nomeCompleto || 'Titular',
      categoria: doc.categoriaDoc || 'Documento',
      severity,
      severityLabel: getSeverityLabel(severity, days),
      daysRemaining: days,
      countdownLabel: formatCountdown(days),
      dataValidadeIso: evaluation.dataValidadeEfetiva,
      dataValidadeBR: evaluation.dataValidadeBR,
      obrigatorio: Boolean(doc.obrigatorio),
      validadeDias: evaluation.validadeDias,
      guidance: buildDocumentGuidance({
        titulo: doc.nomeDocumento,
        severity,
        daysRemaining: days,
        validadeDias: evaluation.validadeDias,
        source: 'case_document',
      }),
      recommendedAction: 'upload_case_doc',
    });
  }

  for (const idDoc of params.identityDocs ?? []) {
    const rawExp = idDoc.expirationDate?.trim();
    if (!rawExp) continue;
    const days = diffDaysUtc(rawExp, referenceDate);
    if (days === null || days > warningThresholdDays) continue;

    const severity: CriticalAlertSeverity =
      days <= 0 ? 'expired' : days <= criticalThresholdDays ? 'critical' : 'warning';

    const titulo = idDoc.title?.trim() || 'Documento de Identificação';
    items.push({
      id: `identity_doc:${idDoc.id}`,
      docId: idDoc.id,
      source: 'identity_document',
      sourceLabel: 'Cofre de Identidade',
      titulo,
      titular: params.client?.nomeCompleto || 'Titular',
      categoria: idDoc.docType.toUpperCase(),
      severity,
      severityLabel: getSeverityLabel(severity, days),
      daysRemaining: days,
      countdownLabel: formatCountdown(days),
      dataValidadeIso: toIsoDate(parseFlexibleDate(rawExp) ?? referenceDate),
      dataValidadeBR: formatDateBR(rawExp),
      obrigatorio: idDoc.docType === 'passaporte',
      validadeDias: 0,
      guidance: buildDocumentGuidance({
        titulo,
        severity,
        daysRemaining: days,
        validadeDias: 0,
        source: 'identity_document',
      }),
      recommendedAction: 'update_identity_doc',
    });
  }

  const rawPassportValidity = params.client?.passaporte?.validade?.trim();
  if (!hasCasePassportCovered && rawPassportValidity && params.client) {
    const days = diffDaysUtc(rawPassportValidity, referenceDate);
    if (days !== null && days <= warningThresholdDays) {
      const severity: CriticalAlertSeverity =
        days <= 0 ? 'expired' : days <= criticalThresholdDays ? 'critical' : 'warning';

      items.push({
        id: `client_passport:${params.client.id}`,
        docId: `passport_${params.client.id}`,
        source: 'client_passport',
        sourceLabel: 'Cadastro do Titular',
        titulo: 'Passaporte do Titular',
        titular: params.client.nomeCompleto || 'Titular',
        categoria: 'Identidade',
        severity,
        severityLabel: getSeverityLabel(severity, days),
        daysRemaining: days,
        countdownLabel: formatCountdown(days),
        dataValidadeIso: toIsoDate(parseFlexibleDate(rawPassportValidity) ?? referenceDate),
        dataValidadeBR: formatDateBR(rawPassportValidity),
        obrigatorio: true,
        validadeDias: 3650,
        guidance: buildDocumentGuidance({
          titulo: 'Passaporte do Titular',
          severity,
          daysRemaining: days,
          validadeDias: 3650,
          source: 'client_passport',
        }),
        recommendedAction: 'update_profile_passport',
      });
    }
  }

  const severityOrder: Record<CriticalAlertSeverity, number> = {
    expired: 0,
    critical: 1,
    warning: 2,
  };

  items.sort((a, b) => {
    const sevDiff = severityOrder[a.severity] - severityOrder[b.severity];
    if (sevDiff !== 0) return sevDiff;
    const daysA = a.daysRemaining ?? -9999;
    const daysB = b.daysRemaining ?? -9999;
    if (daysA !== daysB) return daysA - daysB;
    if (a.obrigatorio !== b.obrigatorio) return a.obrigatorio ? -1 : 1;
    return a.titulo.localeCompare(b.titulo, 'pt-BR');
  });

  const expired = items.filter((item) => item.severity === 'expired').length;
  const critical = items.filter((item) => item.severity === 'critical').length;
  const warning = items.filter((item) => item.severity === 'warning').length;

  const highestSeverity: CriticalAlertSeverity | null =
    expired > 0 ? 'expired' : critical > 0 ? 'critical' : warning > 0 ? 'warning' : null;

  const notificationFingerprint = items
    .map((item) => `${item.id}:${item.severity}:${item.dataValidadeIso || 'none'}`)
    .join('|');

  return {
    criticalThresholdDays,
    warningThresholdDays,
    hasAlerts: items.length > 0,
    highestSeverity,
    items,
    counts: {
      total: items.length,
      expired,
      critical,
      warning,
    },
    notificationFingerprint,
  };
}

export function buildCriticalAlertAutoNotification(
  snapshot: CriticalDocumentAlertsSnapshot,
): CriticalAutoNotificationPayload | null {
  if (!snapshot.hasAlerts || !snapshot.highestSeverity || snapshot.items.length === 0) {
    return null;
  }

  const urgentItems = snapshot.items.filter(
    (item) => item.severity === 'expired' || item.severity === 'critical',
  );
  const top = snapshot.items[0];

  if (snapshot.counts.expired > 0) {
    const extra = snapshot.counts.total - 1;
    return {
      key: `critical_doc_alerts:${snapshot.notificationFingerprint}`,
      severity: 'expired',
      title:
        snapshot.counts.expired === 1
          ? `Documento vencido: ${top.titulo}`
          : `${snapshot.counts.expired} documentos vencidos exigem atenção imediata`,
      body:
        extra > 0
          ? `${top.titulo} (${top.countdownLabel}) e mais ${extra} documento(s) precisam de atualização para não atrasar seu processo.`
          : `${top.titulo} (${top.countdownLabel}). Envie uma nova via atualizada no Portal do Cliente.`,
      affectedCount: snapshot.counts.total,
    };
  }

  if (urgentItems.length > 0) {
    const extra = urgentItems.length - 1;
    return {
      key: `critical_doc_alerts:${snapshot.notificationFingerprint}`,
      severity: 'critical',
      title:
        urgentItems.length === 1
          ? `Documento prestes a expirar: ${top.titulo}`
          : `${urgentItems.length} documentos prestes a expirar`,
      body:
        extra > 0
          ? `${top.titulo} (${top.countdownLabel} · vence em ${top.dataValidadeBR}) e mais ${extra} item(ns) crítico(s).`
          : `${top.titulo} ${top.countdownLabel.toLowerCase()} (validade ${top.dataValidadeBR}). Atualize antes do vencimento.`,
      affectedCount: urgentItems.length,
    };
  }

  return {
    key: `critical_doc_alerts:${snapshot.notificationFingerprint}`,
    severity: 'warning',
    title:
      snapshot.counts.warning === 1
        ? `Validade próxima: ${top.titulo}`
        : `${snapshot.counts.warning} documentos expiram nos próximos ${snapshot.warningThresholdDays} dias`,
    body: `${top.titulo} (${top.countdownLabel} · validade ${top.dataValidadeBR}). Antecipe a renovação para manter seu processo em dia.`,
    affectedCount: snapshot.counts.warning,
  };
}
