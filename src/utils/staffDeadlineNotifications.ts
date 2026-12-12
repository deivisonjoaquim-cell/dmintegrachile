import type {
  Case,
  CaseDocument,
  Client,
  Deadline,
  Dependent,
  Lead,
  LegalSource,
  Task,
  VisaRequirement,
} from '../types/domain';
import { formatDateBR, parseFlexibleDate, toIsoDate } from './dateUtils';
import { resolveDocumentExpiration } from './documentExpiration';

export type StaffAlertSeverity = 'critico' | 'urgente' | 'atencao';

export type StaffAlertCategory =
  | 'renovacao_visto'
  | 'prazo_sermig'
  | 'documento'
  | 'operacional'
  | 'legislacao';

export interface StaffAutoNotification {
  id: string;
  /** Deterministic key incorporating severity escalation so read alerts re-surface if they worsen. */
  fingerprint: string;
  category: StaffAlertCategory;
  severity: StaffAlertSeverity;
  titulo: string;
  descricao: string;
  legalBasis: string;
  targetDateIso?: string;
  targetDateBR: string;
  daysRemaining: number | null;
  countdownLabel: string;
  clientId?: string;
  clientName?: string;
  clientEmail?: string;
  clientWhatsapp?: string;
  caseId?: string;
  caseTitle?: string;
  leadId?: string;
  deadlineTypeSuggestion?: Deadline['tipo'];
  hasExistingDeadline?: boolean;
  whatsappMessage?: string;
  portalTitle?: string;
  portalMessage?: string;
}

export interface StaffDeadlineNotificationSummary {
  items: StaffAutoNotification[];
  counts: {
    total: number;
    criticos: number;
    urgentes: number;
    atencao: number;
    renovacoes: number;
    prazosSermig: number;
    documentos: number;
    operacionais: number;
    legislacao: number;
  };
}

export interface StaffNotifPrefs {
  renewalWindowDays: 30 | 60 | 90;
  browserPushEnabled: boolean;
  readFingerprints: string[];
  snoozedUntilByFingerprint: Record<string, number>;
}

export const DEFAULT_STAFF_NOTIF_PREFS: StaffNotifPrefs = {
  renewalWindowDays: 90,
  browserPushEnabled: false,
  readFingerprints: [],
  snoozedUntilByFingerprint: {},
};

function diffDays(targetIso: string, refDate: Date): number | null {
  const parsed = parseFlexibleDate(targetIso);
  if (!parsed) return null;
  const refIso = toIsoDate(refDate);
  const refNoon = parseFlexibleDate(refIso) ?? refDate;
  return Math.round((parsed.getTime() - refNoon.getTime()) / 86400000);
}

export function formatAlertCountdown(daysRemaining: number | null): string {
  if (daysRemaining === null) return 'Verificação pendente';
  if (daysRemaining < -1) return `Vencido há ${Math.abs(daysRemaining)} dias`;
  if (daysRemaining === -1) return 'Vencido ontem';
  if (daysRemaining === 0) return 'Vence hoje';
  if (daysRemaining === 1) return 'Vence amanhã (1 dia)';
  return `Faltam ${daysRemaining} dias`;
}

function severityRank(sev: StaffAlertSeverity): number {
  if (sev === 'critico') return 0;
  if (sev === 'urgente') return 1;
  return 2;
}

function makeFingerprint(id: string, targetIso: string | undefined, severity: StaffAlertSeverity): string {
  return `${id}::${targetIso || 'nodate'}::${severity}`;
}

export function collectStaffDeadlineNotifications(params: {
  cases: Case[];
  clients: Client[];
  dependents?: Dependent[];
  docs?: CaseDocument[];
  deadlines?: Deadline[];
  tasks?: Task[];
  leads?: Lead[];
  legalSources?: LegalSource[];
  visaRequirements?: VisaRequirement[];
  renewalWindowDays?: 30 | 60 | 90;
  legalReviewDays?: number;
  now?: Date;
}): StaffDeadlineNotificationSummary {
  const {
    cases,
    clients,
    dependents = [],
    docs = [],
    deadlines = [],
    tasks = [],
    leads = [],
    legalSources = [],
    visaRequirements = [],
    renewalWindowDays = 90,
    legalReviewDays = 60,
    now = new Date(),
  } = params;

  const activeCases = cases.filter((c) => !c.arquivado);
  const caseMap = new Map(activeCases.map((c) => [c.id, c]));
  const clientMap = new Map(clients.map((c) => [c.id, c]));

  const openDeadlinesByCase = new Map<string, Deadline[]>();
  for (const dl of deadlines) {
    if (dl.concluido) continue;
    const key = dl.caseId || dl.clientId || '_global';
    const arr = openDeadlinesByCase.get(key) || [];
    arr.push(dl);
    openDeadlinesByCase.set(key, arr);
  }

  const hasDeadlineMatching = (caseId: string, targetIso: string, tipo?: Deadline['tipo']): boolean => {
    const list = openDeadlinesByCase.get(caseId) || [];
    return list.some(
      (d) =>
        d.dataLimite?.slice(0, 10) === targetIso.slice(0, 10) &&
        (!tipo || d.tipo === tipo),
    );
  };

  const items: StaffAutoNotification[] = [];
  const coveredDeadlineIds = new Set<string>();

  // 1. Processos: Renovações de Visto (90-10d D.S. 296/2022), Estampado (90d), Cédula/RUT (30d Art. 43), Requerimentos e 180d Ley 19.880
  for (const c of activeCases) {
    const client = clientMap.get(c.clientId);
    const clientName = client?.nomeCompleto || 'Cliente';

    // 1A. Vencimento de Residência / Renovação / Definitiva (D.S. 296/2022 + Art. 79 Ley 21.325)
    if (c.dataVencimentoResidencia) {
      const days = diffDays(c.dataVencimentoResidencia, now);
      if (days !== null && days <= renewalWindowDays) {
        const targetBR = formatDateBR(c.dataVencimentoResidencia);
        const severity: StaffAlertSeverity =
          days <= 10 ? 'critico' : days <= 30 ? 'urgente' : 'atencao';
        const isExpired = days <= 0;
        const isLast10 = days > 0 && days <= 10;
        const serviceHint =
          c.tipoServico === 'Residência Definitiva'
            ? 'Residência Definitiva'
            : 'Prorrogação / Residência Definitiva';

        const titulo = isExpired
          ? `Visto / Residência VENCIDO — ${clientName}`
          : isLast10
            ? `Renovação fora da janela preventiva (<10d) — ${clientName}`
            : `Janela de Renovação Aberta (${serviceHint}) — ${clientName}`;

        const descricao = isExpired
          ? `${c.titulo} venceu em ${targetBR}. Verificar regularização imediata e eventual multa administrativa (Art. 107 Ley 21.325).`
          : isLast10
            ? `${c.titulo} vence em ${targetBR} (${formatAlertCountdown(days)}). A janela ordinária do D.S. 296/2022 vai de 90 a 10 dias antes do vencimento — protocolar com urgência.`
            : `${c.titulo} vence em ${targetBR} (${formatAlertCountdown(days)}). Janela legal de 90 a 10 dias ativa para protocolar ${serviceHint} no SERMIG.`;

        const id = `visa_renewal_${c.id}`;
        items.push({
          id,
          fingerprint: makeFingerprint(id, c.dataVencimentoResidencia, severity),
          category: 'renovacao_visto',
          severity,
          titulo,
          descricao,
          legalBasis: 'D.S. Nº 296/2022 · Art. 79 Ley Nº 21.325',
          targetDateIso: c.dataVencimentoResidencia,
          targetDateBR: targetBR,
          daysRemaining: days,
          countdownLabel: formatAlertCountdown(days),
          clientId: client?.id || c.clientId,
          clientName,
          clientEmail: client?.email,
          clientWhatsapp: client?.whatsapp,
          caseId: c.id,
          caseTitle: c.titulo,
          deadlineTypeSuggestion: 'Janela Prorrogação',
          hasExistingDeadline: hasDeadlineMatching(c.id, c.dataVencimentoResidencia),
          whatsappMessage: `Olá, ${clientName}! Aviso preventivo D&M Integra Chile: sua residência no processo "${c.titulo}" tem vencimento em ${targetBR} (${formatAlertCountdown(days)}). A janela legal SERMIG (D.S. 296/2022) para ${serviceHint} ocorre entre 90 e 10 dias antes do vencimento. Vamos alinhar a documentação?`,
          portalTitle: isExpired
            ? 'Alerta Crítico: Vencimento da Residência no Chile'
            : `Janela de Renovação Aberta (${formatAlertCountdown(days)})`,
          portalMessage: `Seu visto/residência (${c.titulo}) vence em ${targetBR}. Nossa equipe está monitorando a janela legal do SERMIG (90 a 10 dias antes) para sua ${serviceHint}.`,
        });

        // Mark matching deadlines as covered to avoid double-counting identical date
        for (const dl of openDeadlinesByCase.get(c.id) || []) {
          if (
            (dl.tipo === 'Janela Prorrogação' || dl.tipo === 'Vencimento Cédula') &&
            dl.dataLimite?.slice(0, 10) === c.dataVencimentoResidencia.slice(0, 10)
          ) {
            coveredDeadlineIds.add(dl.id);
          }
        }
      }
    }

    // 1B. Limite de Entrada no Chile — 90 dias do Estampado Electrónico
    if (c.dataLimiteEntrada && !c.dataEntradaChile) {
      const days = diffDays(c.dataLimiteEntrada, now);
      if (days !== null && days <= 45) {
        const targetBR = formatDateBR(c.dataLimiteEntrada);
        const severity: StaffAlertSeverity =
          days <= 15 ? 'critico' : days <= 30 ? 'urgente' : 'atencao';
        const id = `estampado_entry_${c.id}`;
        items.push({
          id,
          fingerprint: makeFingerprint(id, c.dataLimiteEntrada, severity),
          category: 'prazo_sermig',
          severity,
          titulo:
            days <= 0
              ? `Prazo de 90d do Estampado EXPIRADO — ${clientName}`
              : `Limite de Entrada no Chile (Estampado 90d) — ${clientName}`,
          descricao: `O Estampado Electrónico de "${c.titulo}" exige ingresso no Chile até ${targetBR} (${formatAlertCountdown(days)}).`,
          legalBasis: 'Res. Exenta SERMIG · Estampado Electrónico (90 dias)',
          targetDateIso: c.dataLimiteEntrada,
          targetDateBR: targetBR,
          daysRemaining: days,
          countdownLabel: formatAlertCountdown(days),
          clientId: client?.id || c.clientId,
          clientName,
          clientEmail: client?.email,
          clientWhatsapp: client?.whatsapp,
          caseId: c.id,
          caseTitle: c.titulo,
          deadlineTypeSuggestion: 'Entrada no Chile 90d',
          hasExistingDeadline: hasDeadlineMatching(c.id, c.dataLimiteEntrada, 'Entrada no Chile 90d'),
          whatsappMessage: `Olá, ${clientName}! Lembrete importante D&M Integra Chile: o prazo limite de 90 dias do seu Estampado Electrónico para ingressar no Chile vence em ${targetBR} (${formatAlertCountdown(days)}). Confirme conosco a data da sua viagem.`,
          portalTitle: `Prazo de Entrada no Chile (Estampado) — ${formatAlertCountdown(days)}`,
          portalMessage: `Seu Estampado Electrónico possui data limite de ingresso no Chile em ${targetBR}. Avise a consultoria assim que desembarcar para iniciarmos o prazo de 30 dias da Cédula/RUT.`,
        });
      }
    }

    // 1C. Prazo de 30 dias após entrada no Chile para solicitar Cédula/RUT no Registro Civil (Art. 43 Ley 21.325)
    if (c.dataEntradaChile && c.etapaPipeline < 14) {
      const entryDate = parseFlexibleDate(c.dataEntradaChile);
      if (entryDate) {
        const cedulaLimitIso = toIsoDate(new Date(entryDate.getTime() + 30 * 86400000));
        const days = diffDays(cedulaLimitIso, now);
        if (days !== null && days <= 30) {
          const targetBR = formatDateBR(cedulaLimitIso);
          const severity: StaffAlertSeverity = days <= 10 ? 'critico' : 'urgente';
          const id = `cedula_30d_${c.id}`;
          items.push({
            id,
            fingerprint: makeFingerprint(id, cedulaLimitIso, severity),
            category: 'prazo_sermig',
            severity,
            titulo:
              days <= 0
                ? `Prazo Cédula/RUT (30d Art. 43) EXCEDIDO — ${clientName}`
                : `Solicitar Cédula/RUT no Registro Civil (Art. 43) — ${clientName}`,
            descricao: `Entrada no Chile registrada em ${formatDateBR(c.dataEntradaChile)}. Prazo legal de 30 dias corridos no Registro Civil vence em ${targetBR} (${formatAlertCountdown(days)}).`,
            legalBasis: 'Art. 43 Ley Nº 21.325 · Registro Civil Chile',
            targetDateIso: cedulaLimitIso,
            targetDateBR: targetBR,
            daysRemaining: days,
            countdownLabel: formatAlertCountdown(days),
            clientId: client?.id || c.clientId,
            clientName,
            clientEmail: client?.email,
            clientWhatsapp: client?.whatsapp,
            caseId: c.id,
            caseTitle: c.titulo,
            deadlineTypeSuggestion: 'Vencimento Cédula',
            hasExistingDeadline: hasDeadlineMatching(c.id, cedulaLimitIso, 'Vencimento Cédula'),
            whatsappMessage: `Olá, ${clientName}! Conforme o Art. 43 da Ley chilena Nº 21.325, o prazo de 30 dias após sua entrada no Chile para solicitar a Cédula de Identidade (RUT) no Registro Civil vence em ${targetBR} (${formatAlertCountdown(days)}). Já está com o agendamento confirmado?`,
            portalTitle: `Prazo de 30 dias para Cédula/RUT (${formatAlertCountdown(days)})`,
            portalMessage: `Com base na sua entrada no Chile em ${formatDateBR(c.dataEntradaChile)}, o prazo legal (Art. 43 Ley 21.325) para tramitar a Cédula/RUT no Registro Civil é ${targetBR}.`,
          });
        }
      }
    }

    // 1D. Prazo de Requerimento / Descargos SERMIG (altíssima criticidade — risco de rejeição/abandono)
    if (c.prazoRequerimento) {
      const days = diffDays(c.prazoRequerimento, now);
      if (days !== null && days <= 20) {
        const targetBR = formatDateBR(c.prazoRequerimento);
        const severity: StaffAlertSeverity = days <= 7 ? 'critico' : 'urgente';
        const id = `sermig_req_${c.id}`;
        items.push({
          id,
          fingerprint: makeFingerprint(id, c.prazoRequerimento, severity),
          category: 'prazo_sermig',
          severity,
          titulo:
            days <= 0
              ? `Requerimento SERMIG VENCIDO — ${clientName}`
              : `Responder Requerimento SERMIG — ${clientName}`,
          descricao: `Prazo oficial de resposta/subsanación no SERMIG para "${c.titulo}" vence em ${targetBR} (${formatAlertCountdown(days)}).`,
          legalBasis: 'Ley Nº 21.325 · D.S. Nº 296/2022 (Subsanación)',
          targetDateIso: c.prazoRequerimento,
          targetDateBR: targetBR,
          daysRemaining: days,
          countdownLabel: formatAlertCountdown(days),
          clientId: client?.id || c.clientId,
          clientName,
          clientEmail: client?.email,
          clientWhatsapp: client?.whatsapp,
          caseId: c.id,
          caseTitle: c.titulo,
          deadlineTypeSuggestion: 'Resposta Requerimento/Recurso',
          hasExistingDeadline: hasDeadlineMatching(c.id, c.prazoRequerimento, 'Resposta Requerimento/Recurso'),
          whatsappMessage: `Olá, ${clientName}! Urgente: o prazo do SERMIG para responder ao requerimento do processo "${c.titulo}" vence em ${targetBR} (${formatAlertCountdown(days)}). Precisamos concluir o envio dos documentos pendentes imediatamente.`,
          portalTitle: `Urgente: Prazo de Requerimento SERMIG (${formatAlertCountdown(days)})`,
          portalMessage: `O SERMIG estabeleceu prazo até ${targetBR} para envio da documentação complementar do processo "${c.titulo}". Verifique a aba Documentos no seu portal.`,
        });
      }
    }

    // 1E. Prazo referencial de 180 dias de análise SERMIG (Art. 27 Ley Nº 19.880)
    if (c.dataProtocolo && c.statusSermig === 'Em trâmite') {
      const protoDate = parseFlexibleDate(c.dataProtocolo);
      if (protoDate) {
        const limit180Iso = toIsoDate(new Date(protoDate.getTime() + 180 * 86400000));
        const days = diffDays(limit180Iso, now);
        if (days !== null && days <= 15) {
          const targetBR = formatDateBR(limit180Iso);
          const severity: StaffAlertSeverity = days <= 0 ? 'urgente' : 'atencao';
          const id = `sermig_180d_${c.id}`;
          items.push({
            id,
            fingerprint: makeFingerprint(id, limit180Iso, severity),
            category: 'prazo_sermig',
            severity,
            titulo:
              days <= 0
                ? `Análise SERMIG acima de 180 dias (Ley 19.880) — ${clientName}`
                : `Protocolo próximo do teto de 180 dias SERMIG — ${clientName}`,
            descricao: `Protocolo em ${formatDateBR(c.dataProtocolo)} (${c.numeroPedidoSermig || 'sem nº'}). Marco legal de 180 dias em ${targetBR} (${formatAlertCountdown(days)}): avaliar consulta formal / reclamação administrativa.`,
            legalBasis: 'Art. 27 Ley chilena Nº 19.880',
            targetDateIso: limit180Iso,
            targetDateBR: targetBR,
            daysRemaining: days,
            countdownLabel: formatAlertCountdown(days),
            clientId: client?.id || c.clientId,
            clientName,
            clientEmail: client?.email,
            clientWhatsapp: client?.whatsapp,
            caseId: c.id,
            caseTitle: c.titulo,
            deadlineTypeSuggestion: 'Prazo Legal 6 Meses SERMIG',
            hasExistingDeadline: hasDeadlineMatching(c.id, limit180Iso, 'Prazo Legal 6 Meses SERMIG'),
          });
        }
      }
    }
  }

  // 2. Documentos com validade curta (<= 30 dias ou vencidos)
  for (const doc of docs) {
    const c = caseMap.get(doc.caseId);
    if (!c) continue;
    const client = clientMap.get(doc.clientId || c.clientId);
    const ev = resolveDocumentExpiration({
      doc,
      visaRequirements,
      client,
      dependents,
      hoje: now,
      warningDays: 30,
    });
    if (!ev.isExpiringUnder30Days) continue;
    const severity: StaffAlertSeverity =
      ev.severity === 'vencido' || ev.severity === 'critico' ? 'critico' : 'urgente';
    const clientName = client?.nomeCompleto || 'Cliente';
    const id = `doc_exp_${doc.id}`;
    items.push({
      id,
      fingerprint: makeFingerprint(id, ev.dataValidadeEfetiva, severity),
      category: 'documento',
      severity,
      titulo: `${doc.nomeDocumento} (${doc.pessoa}) — ${clientName}`,
      descricao: `${ev.statusLabel} (validade: ${ev.dataValidadeBR}) no processo "${c.titulo}".`,
      legalBasis:
        doc.validadeDias > 0
          ? `Validade normativa SERMIG: ${doc.validadeDias} dias`
          : 'Requisito documental SERMIG',
      targetDateIso: ev.dataValidadeEfetiva,
      targetDateBR: ev.dataValidadeBR,
      daysRemaining: ev.daysRemaining,
      countdownLabel: formatAlertCountdown(ev.daysRemaining),
      clientId: client?.id || c.clientId,
      clientName,
      clientEmail: client?.email,
      clientWhatsapp: client?.whatsapp,
      caseId: c.id,
      caseTitle: c.titulo,
      deadlineTypeSuggestion: 'Validade Documento',
      hasExistingDeadline: ev.dataValidadeEfetiva
        ? hasDeadlineMatching(c.id, ev.dataValidadeEfetiva, 'Validade Documento')
        : false,
      whatsappMessage: `Olá, ${clientName}! Lembrete D&M Integra Chile: o documento "${doc.nomeDocumento}" (${doc.pessoa}) ${ev.daysRemaining !== null && ev.daysRemaining <= 0 ? 'consta como vencido' : `vence em ${ev.dataValidadeBR} (${formatAlertCountdown(ev.daysRemaining)})`}. Precisamos atualizá-lo para não atrasar seu protocolo SERMIG.`,
      portalTitle: `Validade de documento: ${doc.nomeDocumento}`,
      portalMessage: `O documento "${doc.nomeDocumento}" (${doc.pessoa}) tem validade até ${ev.dataValidadeBR} (${ev.statusLabel}). Envie a versão atualizada na aba Documentos.`,
    });
  }

  // 3. Passaportes de Titulares e Dependentes vencendo em <= 180 dias (6 meses)
  for (const client of clients) {
    if (client.arquivado) continue;
    const clientCase = activeCases.find((c) => c.clientId === client.id);
    if (client.passaporte?.validade) {
      const days = diffDays(client.passaporte.validade, now);
      if (days !== null && days <= 180) {
        const targetBR = formatDateBR(client.passaporte.validade);
        const severity: StaffAlertSeverity =
          days <= 30 ? 'critico' : days <= 90 ? 'urgente' : 'atencao';
        const id = `passport_client_${client.id}`;
        items.push({
          id,
          fingerprint: makeFingerprint(id, client.passaporte.validade, severity),
          category: 'documento',
          severity,
          titulo:
            days <= 0
              ? `Passaporte VENCIDO — ${client.nomeCompleto}`
              : `Passaporte com validade curta (< 6m) — ${client.nomeCompleto}`,
          descricao: `Passaporte do titular vence em ${targetBR} (${formatAlertCountdown(days)}). Renovar antes do protocolo ou renovação no SERMIG.`,
          legalBasis: 'Exigência de documento de viagem vigente (Ley Nº 21.325)',
          targetDateIso: client.passaporte.validade,
          targetDateBR: targetBR,
          daysRemaining: days,
          countdownLabel: formatAlertCountdown(days),
          clientId: client.id,
          clientName: client.nomeCompleto,
          clientEmail: client.email,
          clientWhatsapp: client.whatsapp,
          caseId: clientCase?.id,
          caseTitle: clientCase?.titulo,
          deadlineTypeSuggestion: 'Validade Passaporte',
          hasExistingDeadline: clientCase
            ? hasDeadlineMatching(clientCase.id, client.passaporte.validade, 'Validade Passaporte')
            : false,
          whatsappMessage: `Olá, ${client.nomeCompleto}! Notamos no seu cadastro D&M Integra Chile que seu passaporte vence em ${targetBR} (${formatAlertCountdown(days)}). Recomendamos iniciar a renovação para evitar exigências no SERMIG.`,
          portalTitle: `Validade do Passaporte (${formatAlertCountdown(days)})`,
          portalMessage: `Seu passaporte vence em ${targetBR}. Recomendamos renovar o documento com antecedência para manter seu processo migratório regular.`,
        });
      }
    }
  }

  for (const dep of dependents) {
    if (!dep.passaporteValidade) continue;
    const client = clientMap.get(dep.clientId);
    if (!client || client.arquivado) continue;
    const days = diffDays(dep.passaporteValidade, now);
    if (days !== null && days <= 180) {
      const targetBR = formatDateBR(dep.passaporteValidade);
      const severity: StaffAlertSeverity =
        days <= 30 ? 'critico' : days <= 90 ? 'urgente' : 'atencao';
      const clientCase = activeCases.find((c) => c.clientId === client.id);
      const id = `passport_dep_${dep.id}`;
      items.push({
        id,
        fingerprint: makeFingerprint(id, dep.passaporteValidade, severity),
        category: 'documento',
        severity,
        titulo: `Passaporte do dependente ${dep.nomeCompleto} — ${client.nomeCompleto}`,
        descricao: `Passaporte de ${dep.nomeCompleto} (${dep.parentesco}) vence em ${targetBR} (${formatAlertCountdown(days)}).`,
        legalBasis: 'Art. 74 Ley Nº 21.325 · Documento de viagem do dependente',
        targetDateIso: dep.passaporteValidade,
        targetDateBR: targetBR,
        daysRemaining: days,
        countdownLabel: formatAlertCountdown(days),
        clientId: client.id,
        clientName: client.nomeCompleto,
        clientEmail: client.email,
        clientWhatsapp: client.whatsapp,
        caseId: clientCase?.id,
        caseTitle: clientCase?.titulo,
        deadlineTypeSuggestion: 'Validade Passaporte',
      });
    }
  }

  // 4. Prazos operacionais abertos (`deadlines`) vencidos ou <= 15 dias
  for (const dl of deadlines) {
    if (dl.concluido || coveredDeadlineIds.has(dl.id) || !dl.dataLimite) continue;
    const days = diffDays(dl.dataLimite, now);
    if (days === null || days > 15) continue;
    const c = dl.caseId ? caseMap.get(dl.caseId) : undefined;
    const client = dl.clientId ? clientMap.get(dl.clientId) : c ? clientMap.get(c.clientId) : undefined;
    const targetBR = formatDateBR(dl.dataLimite);
    const severity: StaffAlertSeverity = days <= 3 ? 'critico' : days <= 7 ? 'urgente' : 'atencao';
    const isRenewalType = dl.tipo === 'Janela Prorrogação' || dl.tipo === 'Vencimento Cédula';
    const id = `deadline_${dl.id}`;
    items.push({
      id,
      fingerprint: makeFingerprint(id, dl.dataLimite, severity),
      category: isRenewalType ? 'renovacao_visto' : 'operacional',
      severity,
      titulo: `${dl.tipo}: ${dl.titulo}`,
      descricao: `${client?.nomeCompleto ? `${client.nomeCompleto} · ` : ''}Prazo agendado para ${targetBR} (${formatAlertCountdown(days)}).`,
      legalBasis: 'Controle de Prazos Operacionais',
      targetDateIso: dl.dataLimite,
      targetDateBR: targetBR,
      daysRemaining: days,
      countdownLabel: formatAlertCountdown(days),
      clientId: client?.id || dl.clientId,
      clientName: client?.nomeCompleto,
      clientEmail: client?.email,
      clientWhatsapp: client?.whatsapp,
      caseId: c?.id || dl.caseId,
      caseTitle: c?.titulo,
      hasExistingDeadline: true,
    });
  }

  // 5. Tarefas abertas vencidas ou vencendo em <= 3 dias
  for (const t of tasks) {
    if (t.status === 'Concluída' || !t.prazo) continue;
    const days = diffDays(t.prazo, now);
    if (days === null || days > 3) continue;
    const c = t.caseId ? caseMap.get(t.caseId) : undefined;
    const client = t.clientId ? clientMap.get(t.clientId) : c ? clientMap.get(c.clientId) : undefined;
    const targetBR = formatDateBR(t.prazo);
    const severity: StaffAlertSeverity = days < 0 ? 'critico' : 'urgente';
    const id = `task_${t.id}`;
    items.push({
      id,
      fingerprint: makeFingerprint(id, t.prazo, severity),
      category: 'operacional',
      severity,
      titulo: `Tarefa crítica: ${t.titulo}`,
      descricao: `${client?.nomeCompleto ? `${client.nomeCompleto} · ` : ''}Entrega prevista para ${targetBR} (${formatAlertCountdown(days)}).`,
      legalBasis: 'Agenda da Equipe',
      targetDateIso: t.prazo,
      targetDateBR: targetBR,
      daysRemaining: days,
      countdownLabel: formatAlertCountdown(days),
      clientId: client?.id || t.clientId,
      clientName: client?.nomeCompleto,
      caseId: c?.id || t.caseId,
      caseTitle: c?.titulo,
    });
  }

  // 6. Leads ativos no Chile como turista próximos ou acima dos 90 dias (Art. 50 / Art. 107 Ley 21.325)
  for (const lead of leads) {
    if (lead.statusFunil === 'Fechado' || lead.statusFunil === 'Perdido' || lead.convertedClientId) continue;
    const ans = lead.respostasTriagem;
    if (!ans || ans.localizacao !== 'No Chile como turista') continue;
    const isOver90 =
      ans.diasTuristaNoChile === 'mais_180' ||
      (ans.diasTuristaNoChile === 'entre_91_180' && ans.jaProrrogouTurismo !== true);
    const isWindow75to90 = ans.diasTuristaNoChile === 'entre_75_90';
    if (!isOver90 && !isWindow75to90) continue;

    const severity: StaffAlertSeverity = isOver90 ? 'critico' : 'urgente';
    let targetIso: string | undefined;
    let daysRem: number | null = null;
    if (ans.dataEntradaChileTurista) {
      const entry = parseFlexibleDate(ans.dataEntradaChileTurista);
      if (entry) {
        const limitDays = ans.jaProrrogouTurismo ? 180 : 90;
        targetIso = toIsoDate(new Date(entry.getTime() + limitDays * 86400000));
        daysRem = diffDays(targetIso, now);
      }
    }
    const id = `lead_tourist_${lead.id}`;
    items.push({
      id,
      fingerprint: makeFingerprint(id, targetIso || ans.diasTuristaNoChile, severity),
      category: 'prazo_sermig',
      severity,
      titulo: isOver90
        ? `Lead turista > 90 dias (risco multa Art. 107) — ${lead.nome}`
        : `Lead turista em janela de prorrogação (75–90d) — ${lead.nome}`,
      descricao: isOver90
        ? `Lead diagnosticado no Chile como turista acima do prazo regular sem prorrogação. Priorizar contato imediato.`
        : `Lead está entre 75 e 90 dias no Chile como turista. Orientar prorrogação única (+90d) ou saída planejada antes do vencimento.`,
      legalBasis: 'Art. 50 / Art. 107 Ley Nº 21.325',
      targetDateIso: targetIso,
      targetDateBR: targetIso ? formatDateBR(targetIso) : 'Imediato',
      daysRemaining: daysRem,
      countdownLabel: daysRem !== null ? formatAlertCountdown(daysRem) : isOver90 ? 'Prazo excedido' : 'Janela 75–90d',
      clientName: lead.nome,
      clientEmail: lead.email,
      clientWhatsapp: lead.whatsapp,
      leadId: lead.id,
      whatsappMessage: `Olá, ${lead.nome}! Vimos no seu diagnóstico D&M Integra Chile que você está no Chile como turista próximo ou acima do prazo de 90 dias (Art. 50 Ley 21.325). Podemos orientar imediatamente sobre prorrogação ou estratégia de saída sem multa?`,
    });
  }

  // 7. Fontes Legais com revisão normativa vencida
  for (const src of legalSources) {
    if (!src.ultimaVerificacao) continue;
    const revDate = parseFlexibleDate(src.ultimaVerificacao);
    if (!revDate) continue;
    const nextReviewIso = toIsoDate(new Date(revDate.getTime() + legalReviewDays * 86400000));
    const days = diffDays(nextReviewIso, now);
    if (days !== null && days <= 0) {
      const id = `legal_rev_${src.id}`;
      items.push({
        id,
        fingerprint: makeFingerprint(id, nextReviewIso, 'atencao'),
        category: 'legislacao',
        severity: 'atencao',
        titulo: `Revisão normativa pendente: ${src.titulo}`,
        descricao: `Última verificação em ${formatDateBR(src.ultimaVerificacao)} (${src.orgaoEmissor}). Confirmar vigência oficial no SERMIG / BCN.`,
        legalBasis: `${src.orgaoEmissor}${src.numeroAno ? ` · ${src.numeroAno}` : ''}`,
        targetDateIso: nextReviewIso,
        targetDateBR: formatDateBR(nextReviewIso),
        daysRemaining: days,
        countdownLabel: `Revisão atrasada há ${Math.abs(days)} dia(s)`,
      });
    }
  }

  // Sort strictly by severity first, then closest/most overdue target date
  items.sort((a, b) => {
    const sevDiff = severityRank(a.severity) - severityRank(b.severity);
    if (sevDiff !== 0) return sevDiff;
    const aDays = a.daysRemaining ?? 9999;
    const bDays = b.daysRemaining ?? 9999;
    if (aDays !== bDays) return aDays - bDays;
    return a.titulo.localeCompare(b.titulo);
  });

  return {
    items,
    counts: {
      total: items.length,
      criticos: items.filter((i) => i.severity === 'critico').length,
      urgentes: items.filter((i) => i.severity === 'urgente').length,
      atencao: items.filter((i) => i.severity === 'atencao').length,
      renovacoes: items.filter((i) => i.category === 'renovacao_visto').length,
      prazosSermig: items.filter((i) => i.category === 'prazo_sermig').length,
      documentos: items.filter((i) => i.category === 'documento').length,
      operacionais: items.filter((i) => i.category === 'operacional').length,
      legislacao: items.filter((i) => i.category === 'legislacao').length,
    },
  };
}

function getStorageKey(uid: string): string {
  return `dm_staff_auto_notif_state_v1_${uid || 'anon'}`;
}

export function loadStaffNotifPrefs(uid: string): StaffNotifPrefs {
  if (typeof window === 'undefined' || !uid) {
    return { ...DEFAULT_STAFF_NOTIF_PREFS };
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return { ...DEFAULT_STAFF_NOTIF_PREFS };
    const parsed = JSON.parse(raw) as Partial<StaffNotifPrefs>;
    const rw = parsed.renewalWindowDays;
    return {
      renewalWindowDays: rw === 30 || rw === 60 || rw === 90 ? rw : 90,
      browserPushEnabled: Boolean(parsed.browserPushEnabled),
      readFingerprints: Array.isArray(parsed.readFingerprints)
        ? parsed.readFingerprints.filter((x): x is string => typeof x === 'string').slice(-400)
        : [],
      snoozedUntilByFingerprint:
        parsed.snoozedUntilByFingerprint && typeof parsed.snoozedUntilByFingerprint === 'object'
          ? parsed.snoozedUntilByFingerprint
          : {},
    };
  } catch {
    return { ...DEFAULT_STAFF_NOTIF_PREFS };
  }
}

export function saveStaffNotifPrefs(uid: string, prefs: StaffNotifPrefs): StaffNotifPrefs {
  const cleanedSnooze: Record<string, number> = {};
  const nowMs = Date.now();
  for (const [k, v] of Object.entries(prefs.snoozedUntilByFingerprint || {})) {
    if (typeof v === 'number' && v > nowMs) {
      cleanedSnooze[k] = v;
    }
  }
  const normalized: StaffNotifPrefs = {
    renewalWindowDays:
      prefs.renewalWindowDays === 30 || prefs.renewalWindowDays === 60 || prefs.renewalWindowDays === 90
        ? prefs.renewalWindowDays
        : 90,
    browserPushEnabled: Boolean(prefs.browserPushEnabled),
    readFingerprints: Array.from(new Set(prefs.readFingerprints || [])).slice(-400),
    snoozedUntilByFingerprint: cleanedSnooze,
  };
  if (typeof window !== 'undefined' && uid) {
    try {
      window.localStorage.setItem(getStorageKey(uid), JSON.stringify(normalized));
    } catch {
      // ignore storage errors
    }
  }
  return normalized;
}

export function isStaffNotificationSnoozed(
  notif: StaffAutoNotification,
  prefs: StaffNotifPrefs,
  nowMs = Date.now(),
): boolean {
  const until = prefs.snoozedUntilByFingerprint[notif.fingerprint];
  return typeof until === 'number' && until > nowMs;
}

export function isStaffNotificationRead(
  notif: StaffAutoNotification,
  prefs: StaffNotifPrefs,
): boolean {
  return prefs.readFingerprints.includes(notif.fingerprint);
}

export function getUnreadStaffNotifications(
  items: StaffAutoNotification[],
  prefs: StaffNotifPrefs,
  nowMs = Date.now(),
): StaffAutoNotification[] {
  return items.filter(
    (item) => !isStaffNotificationRead(item, prefs) && !isStaffNotificationSnoozed(item, prefs, nowMs),
  );
}
