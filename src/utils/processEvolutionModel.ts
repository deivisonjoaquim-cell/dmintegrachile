import { PIPELINE_STAGES } from '../data/seeds';
import type {
  Case,
  CaseDocument,
  Deadline,
  Lead,
  PaidConsultancyModality,
  ViabilityAssessment,
} from '../types/domain';
import { calcularTermometroDocumentos } from './caseMetrics';
import { formatDateBR, parseFlexibleDate, toIsoDate } from './formatters';
import { mapPipelineStepToOrientativaStep, ORIENTATIVA_STAGES } from './portalAccess';

export type EvolutionMilestoneType =
  | 'diagnostico'
  | 'contrato'
  | 'documento'
  | 'parecer'
  | 'protocolo'
  | 'atual'
  | 'projecao';

export interface ProcessEvolutionPoint {
  id: string;
  dateIso: string;
  label: string;
  fullDateLabel: string;
  progressoProcessoPct: number;
  prontidaoDocumentalPct: number;
  etapaNumero: number;
  documentosAprovados: number;
  documentosEnviados: number;
  evento: string;
  detalhe: string;
  marcoTipo: EvolutionMilestoneType;
  isProjection?: boolean;
}

export interface ProcessEvolutionModel {
  modality: PaidConsultancyModality;
  points: ProcessEvolutionPoint[];
  recentMilestones: ProcessEvolutionPoint[];
  summary: {
    currentProcessPct: number;
    currentReadinessPct: number;
    currentStageNumber: number;
    totalStages: number;
    currentStageName: string;
    deltaProcess30d: number;
    deltaReadiness30d: number;
    approvedDocsCount: number;
    totalMandatoryDocsCount: number;
    nextMilestoneLabel: string;
    nextMilestoneDateBR: string | null;
  };
}

export interface BuildProcessEvolutionParams {
  activeCase: Case | null;
  docs: CaseDocument[];
  assessments?: ViabilityAssessment[];
  lead?: Lead | null;
  deadlines?: Deadline[];
  modality: PaidConsultancyModality;
  currentReadinessPct?: number;
  referenceDate?: Date;
}

interface RawTimelineEvent {
  dateIso: string;
  timestampMs: number;
  marcoTipo: EvolutionMilestoneType;
  evento: string;
  detalhe: string;
  stageFloor?: number;
  docSubmittedDelta?: number;
  docApprovedDelta?: number;
}

function normalizeIsoDay(raw?: string | null): { dateIso: string; ms: number } | null {
  if (!raw || !raw.trim()) return null;
  const parsed = parseFlexibleDate(raw.trim());
  if (!parsed) return null;
  const dateIso = toIsoDate(parsed);
  const dayNoon = parseFlexibleDate(dateIso) ?? parsed;
  return { dateIso, ms: dayNoon.getTime() };
}

function formatShortDayMonth(dateIso: string): string {
  const parts = dateIso.split('-');
  if (parts.length !== 3) return dateIso;
  return `${parts[2]}/${parts[1]}`;
}

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getStageName(stageNumber: number, modality: PaidConsultancyModality): string {
  if (modality === 'orientativa') {
    const found = ORIENTATIVA_STAGES.find((s) => s.numero === stageNumber);
    return found?.nome || ORIENTATIVA_STAGES[0]?.nome || 'Diagnóstico';
  }
  const found = PIPELINE_STAGES.find((s) => s.numero === stageNumber);
  return found?.nome || PIPELINE_STAGES[0]?.nome || 'Diagnóstico';
}

function stageToPct(stageNumber: number, totalStages: number): number {
  if (totalStages <= 0) return 0;
  return clampPct((Math.min(stageNumber, totalStages) / totalStages) * 100);
}

export function buildProcessEvolutionModel(
  params: BuildProcessEvolutionParams,
): ProcessEvolutionModel {
  const {
    activeCase,
    docs,
    assessments = [],
    lead = null,
    deadlines = [],
    modality,
  } = params;

  const referenceDate = params.referenceDate ?? new Date();
  const todayIso = toIsoDate(referenceDate);
  const todayMs = (parseFlexibleDate(todayIso) ?? referenceDate).getTime();

  const totalStages = modality === 'orientativa' ? ORIENTATIVA_STAGES.length : PIPELINE_STAGES.length;
  const rawPipelineStage = Math.max(1, Math.min(15, activeCase?.etapaPipeline || 1));
  const currentStageNumber =
    modality === 'orientativa'
      ? mapPipelineStepToOrientativaStep(rawPipelineStage)
      : rawPipelineStage;
  const currentStageName = getStageName(currentStageNumber, modality);
  const currentProcessPct = stageToPct(currentStageNumber, totalStages);

  const thermo = calcularTermometroDocumentos(docs);
  const currentReadinessPct =
    typeof params.currentReadinessPct === 'number'
      ? clampPct(params.currentReadinessPct)
      : clampPct(thermo.notaGeral);

  const mandatoryDocs = docs.filter((d) => d.obrigatorio);
  const totalDocsForRatio = Math.max(mandatoryDocs.length, docs.length, 1);
  const approvedDocsCount = docs.filter((d) => d.status === 'Aprovado').length;
  const totalMandatoryDocsCount = mandatoryDocs.length;

  const rawEvents: RawTimelineEvent[] = [];

  // 1. Diagnóstico inicial (Lead)
  const leadDay = normalizeIsoDay(lead?.createdAt);
  if (leadDay && leadDay.ms <= todayMs) {
    rawEvents.push({
      dateIso: leadDay.dateIso,
      timestampMs: leadDay.ms,
      marcoTipo: 'diagnostico',
      evento: 'Diagnóstico migratório registrado',
      detalhe: lead?.subcategoriaSugerida
        ? `Rota sugerida: ${lead.subcategoriaSugerida}`
        : 'Triagem inicial de elegibilidade SERMIG concluída.',
      stageFloor: 1,
    });
  }

  // 2. Abertura do processo / Contrato
  const caseStartDay = normalizeIsoDay(activeCase?.dataContrato || activeCase?.createdAt);
  if (caseStartDay && caseStartDay.ms <= todayMs) {
    rawEvents.push({
      dateIso: caseStartDay.dateIso,
      timestampMs: caseStartDay.ms,
      marcoTipo: 'contrato',
      evento: 'Processo aberto na consultoria',
      detalhe: activeCase?.titulo || 'Checklist e plano documental liberados no portal.',
      stageFloor: Math.min(currentStageNumber, modality === 'orientativa' ? 1 : 2),
    });
  }

  // 3. Pareceres técnicos de viabilidade
  const releasedAssessments = assessments
    .filter((a) => a.liberadoAoCliente)
    .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  for (const assessment of releasedAssessments) {
    const day = normalizeIsoDay(assessment.createdAt);
    if (!day || day.ms > todayMs) continue;
    rawEvents.push({
      dateIso: day.dateIso,
      timestampMs: day.ms,
      marcoTipo: 'parecer',
      evento: `Parecer técnico v${assessment.versao} liberado`,
      detalhe: `Nota de viabilidade ${assessment.notaGeral}/100 registrada no dossiê.`,
      stageFloor: Math.min(currentStageNumber, modality === 'orientativa' ? 2 : 3),
    });
  }

  // 4. Envios e aprovações de documentos no Firestore
  for (const doc of docs) {
    const firstVersionDate = doc.historicoVersoes?.[0]?.data;
    const submittedDay = normalizeIsoDay(doc.enviadoEm || firstVersionDate);
    if (submittedDay && submittedDay.ms <= todayMs) {
      rawEvents.push({
        dateIso: submittedDay.dateIso,
        timestampMs: submittedDay.ms,
        marcoTipo: 'documento',
        evento: `Documento enviado: ${doc.nomeDocumento}`,
        detalhe: 'Arquivo recebido para conferência técnica da equipe.',
        stageFloor: Math.min(currentStageNumber, modality === 'orientativa' ? 2 : 3),
        docSubmittedDelta: 1,
      });
    }

    if (doc.status === 'Aprovado') {
      const approvedDay = normalizeIsoDay(doc.analisadoEm || doc.updatedAt || doc.enviadoEm);
      if (approvedDay && approvedDay.ms <= todayMs) {
        rawEvents.push({
          dateIso: approvedDay.dateIso,
          timestampMs: approvedDay.ms,
          marcoTipo: 'documento',
          evento: `Documento aprovado: ${doc.nomeDocumento}`,
          detalhe: 'Validado no padrão exigido para o protocolo SERMIG.',
          stageFloor: Math.min(currentStageNumber, modality === 'orientativa' ? 3 : 4),
          docApprovedDelta: 1,
        });
      }
    }
  }

  // 5. Protocolo SERMIG, histórico oficial e aprovação
  const protocolDay = normalizeIsoDay(activeCase?.dataProtocolo);
  if (protocolDay && protocolDay.ms <= todayMs) {
    rawEvents.push({
      dateIso: protocolDay.dateIso,
      timestampMs: protocolDay.ms,
      marcoTipo: 'protocolo',
      evento: 'Protocolo realizado no SERMIG',
      detalhe: activeCase?.numeroPedidoSermig
        ? `Pedido oficial nº ${activeCase.numeroPedidoSermig} em trâmite.`
        : 'Pedido submetido no portal oficial do governo chileno.',
      stageFloor: Math.min(currentStageNumber, modality === 'orientativa' ? 5 : 7),
    });
  }

  for (const hist of activeCase?.historicoStatusSermig ?? []) {
    const histDay = normalizeIsoDay(hist.data);
    if (!histDay || histDay.ms > todayMs) continue;
    rawEvents.push({
      dateIso: histDay.dateIso,
      timestampMs: histDay.ms,
      marcoTipo: 'protocolo',
      evento: `Status SERMIG: ${hist.status}`,
      detalhe: hist.nota?.trim() || `Atualizado por ${hist.autor || 'Consultoria'}.`,
      stageFloor:
        hist.status === 'Aprovado'
          ? Math.min(currentStageNumber, modality === 'orientativa' ? 6 : 10)
          : Math.min(currentStageNumber, modality === 'orientativa' ? 5 : 8),
    });
  }

  const approvalDay = normalizeIsoDay(activeCase?.dataAprovacao);
  if (approvalDay && approvalDay.ms <= todayMs) {
    rawEvents.push({
      dateIso: approvalDay.dateIso,
      timestampMs: approvalDay.ms,
      marcoTipo: 'protocolo',
      evento: 'Resolução de aprovação emitida',
      detalhe: 'Visto aprovado — preparação para Estampado Electrónico e Cédula (RUT).',
      stageFloor: Math.min(currentStageNumber, modality === 'orientativa' ? 6 : 10),
    });
  }

  rawEvents.sort((a, b) => a.timestampMs - b.timestampMs);

  // Agrupa eventos por dia ISO para manter a curva limpa no gráfico Recharts
  const groupedByDay = new Map<string, RawTimelineEvent[]>();
  for (const ev of rawEvents) {
    const existing = groupedByDay.get(ev.dateIso) ?? [];
    existing.push(ev);
    groupedByDay.set(ev.dateIso, existing);
  }

  const sortedDays = Array.from(groupedByDay.keys()).sort((a, b) => a.localeCompare(b));
  const points: ProcessEvolutionPoint[] = [];

  let runningStage = 1;
  let runningSubmitted = 0;
  let runningApproved = 0;
  let runningProcessPct = Math.min(currentProcessPct, stageToPct(1, totalStages));
  let runningReadinessPct = 0;

  const totalHistoricalDays = sortedDays.length;

  sortedDays.forEach((dateIso, idx) => {
    const dayEvents = groupedByDay.get(dateIso) ?? [];
    let submittedToday = 0;
    let approvedToday = 0;
    let bestStageFloor = runningStage;

    for (const ev of dayEvents) {
      submittedToday += ev.docSubmittedDelta ?? 0;
      approvedToday += ev.docApprovedDelta ?? 0;
      if (ev.stageFloor && ev.stageFloor > bestStageFloor) {
        bestStageFloor = ev.stageFloor;
      }
    }

    runningSubmitted += submittedToday;
    runningApproved += approvedToday;
    runningStage = Math.max(runningStage, Math.min(currentStageNumber, bestStageFloor));

    // Interpola suavemente a evolução da etapa entre os marcos históricos até a etapa atual
    const progressRatio = totalHistoricalDays > 1 ? idx / totalHistoricalDays : 0.6;
    const interpolatedStagePct = clampPct(
      stageToPct(1, totalStages) + (currentProcessPct - stageToPct(1, totalStages)) * progressRatio,
    );
    runningProcessPct = Math.max(
      runningProcessPct,
      Math.min(currentProcessPct, Math.max(stageToPct(runningStage, totalStages), interpolatedStagePct)),
    );

    const estimatedDocReadiness = clampPct(
      ((runningApproved + runningSubmitted * 0.35) / totalDocsForRatio) * 100,
    );
    runningReadinessPct = Math.max(
      runningReadinessPct,
      Math.min(currentReadinessPct, estimatedDocReadiness),
    );

    let evento: string;
    let detalhe: string;
    let marcoTipo: EvolutionMilestoneType = dayEvents[dayEvents.length - 1].marcoTipo;

    if (dayEvents.length === 1) {
      evento = dayEvents[0].evento;
      detalhe = dayEvents[0].detalhe;
    } else if (approvedToday > 0 && approvedToday === dayEvents.length) {
      evento = `${approvedToday} documentos aprovados`;
      detalhe = 'Conferência técnica concluída no checklist documental.';
      marcoTipo = 'documento';
    } else if (submittedToday > 0 && submittedToday === dayEvents.length) {
      evento = `${submittedToday} documentos enviados`;
      detalhe = 'Novos arquivos registrados no cofre documental.';
      marcoTipo = 'documento';
    } else {
      const priorityEvent =
        dayEvents.find((e) => e.marcoTipo === 'protocolo') ||
        dayEvents.find((e) => e.marcoTipo === 'parecer') ||
        dayEvents.find((e) => e.marcoTipo === 'contrato') ||
        dayEvents[dayEvents.length - 1];
      evento = priorityEvent.evento;
      detalhe = `${dayEvents.length} movimentações registradas neste dia.`;
      marcoTipo = priorityEvent.marcoTipo;
    }

    const isToday = dateIso === todayIso;
    points.push({
      id: `pt_${dateIso}`,
      dateIso,
      label: isToday ? 'Hoje' : formatShortDayMonth(dateIso),
      fullDateLabel: formatDateBR(dateIso),
      progressoProcessoPct: isToday ? currentProcessPct : runningProcessPct,
      prontidaoDocumentalPct: isToday ? currentReadinessPct : runningReadinessPct,
      etapaNumero: isToday ? currentStageNumber : runningStage,
      documentosAprovados: isToday ? approvedDocsCount : Math.min(approvedDocsCount, runningApproved),
      documentosEnviados: runningSubmitted,
      evento: isToday ? `Etapa ${currentStageNumber}/${totalStages} · ${currentStageName}` : evento,
      detalhe: isToday
        ? `Prontidão documental atual em ${currentReadinessPct}% (${approvedDocsCount} aprovado(s)).`
        : detalhe,
      marcoTipo: isToday ? 'atual' : marcoTipo,
    });
  });

  // Se não houver nenhum ponto histórico antes de hoje, cria uma âncora inicial 7 dias antes (ou data do caso)
  if (points.length === 0) {
    const fallbackStartDate = new Date(todayMs - 7 * 86_400_000);
    const startIso = toIsoDate(fallbackStartDate);
    points.push({
      id: `pt_start_${startIso}`,
      dateIso: startIso,
      label: formatShortDayMonth(startIso),
      fullDateLabel: formatDateBR(startIso),
      progressoProcessoPct: Math.min(currentProcessPct, stageToPct(1, totalStages)),
      prontidaoDocumentalPct: 0,
      etapaNumero: 1,
      documentosAprovados: 0,
      documentosEnviados: 0,
      evento: 'Início do acompanhamento',
      detalhe: 'Abertura da jornada migratória no Portal do Cliente.',
      marcoTipo: 'diagnostico',
    });
  }

  // Garante o ponto exato de "Hoje" refletindo o estado atual do Firestore
  const lastPoint = points[points.length - 1];
  if (lastPoint.dateIso !== todayIso) {
    points.push({
      id: `pt_today_${todayIso}`,
      dateIso: todayIso,
      label: 'Hoje',
      fullDateLabel: formatDateBR(todayIso),
      progressoProcessoPct: currentProcessPct,
      prontidaoDocumentalPct: currentReadinessPct,
      etapaNumero: currentStageNumber,
      documentosAprovados: approvedDocsCount,
      documentosEnviados: Math.max(runningSubmitted, approvedDocsCount),
      evento: `Etapa ${currentStageNumber}/${totalStages} · ${currentStageName}`,
      detalhe: `Prontidão documental em ${currentReadinessPct}% · ${approvedDocsCount} documento(s) aprovado(s).`,
      marcoTipo: 'atual',
    });
  } else {
    lastPoint.label = 'Hoje';
    lastPoint.progressoProcessoPct = currentProcessPct;
    lastPoint.prontidaoDocumentalPct = currentReadinessPct;
    lastPoint.etapaNumero = currentStageNumber;
    lastPoint.documentosAprovados = approvedDocsCount;
    lastPoint.marcoTipo = 'atual';
  }

  // Próximo marco (prazo aberto mais próximo ou próxima etapa do pipeline)
  const upcomingDeadlines = deadlines
    .filter((d) => !d.concluido && d.dataLimite)
    .map((d) => ({ deadline: d, parsed: normalizeIsoDay(d.dataLimite) }))
    .filter((item): item is { deadline: Deadline; parsed: { dateIso: string; ms: number } } =>
      Boolean(item.parsed && item.parsed.ms >= todayMs),
    )
    .sort((a, b) => a.parsed.ms - b.parsed.ms);

  const nextStageNumber = Math.min(totalStages, currentStageNumber + 1);
  const nextStageName =
    currentStageNumber < totalStages
      ? `Etapa ${nextStageNumber} · ${getStageName(nextStageNumber, modality)}`
      : 'Processo concluído (Visto & RUT)';

  const nextMilestoneLabel =
    upcomingDeadlines[0]?.deadline.titulo || nextStageName;
  const nextMilestoneDateIso =
    upcomingDeadlines[0]?.parsed.dateIso ||
    (currentProcessPct < 100 ? toIsoDate(new Date(todayMs + 15 * 86_400_000)) : null);

  if (currentProcessPct < 100 && nextMilestoneDateIso) {
    const projectedProcessPct = Math.min(100, stageToPct(nextStageNumber, totalStages));
    const projectedReadinessPct = Math.min(100, Math.max(currentReadinessPct, Math.min(100, currentReadinessPct + 15)));
    points.push({
      id: `pt_proj_${nextMilestoneDateIso}`,
      dateIso: nextMilestoneDateIso,
      label: 'Meta',
      fullDateLabel: formatDateBR(nextMilestoneDateIso),
      progressoProcessoPct: projectedProcessPct,
      prontidaoDocumentalPct: projectedReadinessPct,
      etapaNumero: nextStageNumber,
      documentosAprovados: Math.min(totalDocsForRatio, approvedDocsCount + 1),
      documentosEnviados: Math.max(runningSubmitted, approvedDocsCount),
      evento: `Próximo marco: ${nextMilestoneLabel}`,
      detalhe: 'Projeção da próxima entrega prevista no cronograma migratório.',
      marcoTipo: 'projecao',
      isProjection: true,
    });
  }

  // Calcula evolução nos últimos 30 dias
  const cutoff30dMs = todayMs - 30 * 86_400_000;
  const nonProjected = points.filter((p) => !p.isProjection);
  const baselinePoint =
    nonProjected.find((p) => (parseFlexibleDate(p.dateIso)?.getTime() ?? todayMs) >= cutoff30dMs) ||
    nonProjected[0];
  const deltaProcess30d = Math.max(0, currentProcessPct - (baselinePoint?.progressoProcessoPct ?? currentProcessPct));
  const deltaReadiness30d = Math.max(
    0,
    currentReadinessPct - (baselinePoint?.prontidaoDocumentalPct ?? currentReadinessPct),
  );

  const recentMilestones = [...nonProjected].reverse().slice(0, 3);

  return {
    modality,
    points,
    recentMilestones,
    summary: {
      currentProcessPct,
      currentReadinessPct,
      currentStageNumber,
      totalStages,
      currentStageName,
      deltaProcess30d,
      deltaReadiness30d,
      approvedDocsCount,
      totalMandatoryDocsCount,
      nextMilestoneLabel,
      nextMilestoneDateBR: nextMilestoneDateIso ? formatDateBR(nextMilestoneDateIso) : null,
    },
  };
}
