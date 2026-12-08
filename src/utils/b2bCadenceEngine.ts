import type {
  B2BCampaignTrackingStats,
  B2BFollowUpCampaign,
  B2BFollowUpStep,
  B2BProspect,
  B2BTrackingSummaryResponse,
} from '../types/domain.ts';
import {
  ensureMandatoryB2BSignature,
  hasNamedProspectContact,
  MANDATORY_B2B_SIGNATURE,
} from './b2bProspection.ts';

export interface B2BTemplateVariableDef {
  token: string;
  label: string;
  example: string;
  description: string;
}

export const B2B_TEMPLATE_VARIABLES: readonly B2BTemplateVariableDef[] = [
  {
    token: '{{saudacao}}',
    label: 'Saudação inteligente',
    example: 'Estimado/a Camila Soto',
    description: 'Usa o nome do contato quando disponível, ou "Estimado equipo de <Empresa>".',
  },
  {
    token: '{{nome}}',
    label: 'Nome do prospect',
    example: 'Camila Soto',
    description: 'Nome completo do responsável (ou "equipo de <Empresa>" se genérico).',
  },
  {
    token: '{{primeiro_nome}}',
    label: 'Primeiro nome',
    example: 'Camila',
    description: 'Primeiro nome do contato para um tom mais próximo e humano.',
  },
  {
    token: '{{empresa}}',
    label: 'Empresa',
    example: 'Propiedades Villarrica SpA',
    description: 'Razão social ou nome comercial do parceiro prospectado.',
  },
  {
    token: '{{regiao}}',
    label: 'Região / Cidade',
    example: 'Villarrica, La Araucanía',
    description: 'Região de atuação do parceiro no Chile.',
  },
  {
    token: '{{nicho}}',
    label: 'Nicho / Setor',
    example: 'Corredoras de Propiedades',
    description: 'Segmento de atuação do parceiro.',
  },
] as const;

export interface B2BCadencePreset {
  id: string;
  nome: string;
  descricao: string;
  regiaoAlvo: string;
  nichoAlvo: string;
  anexarPdfInstitucional: boolean;
  intervaloEntreEnviosSeg: number;
  pararAoResponder: boolean;
  etapas: B2BFollowUpStep[];
}

export const B2B_CADENCE_PRESETS: readonly B2BCadencePreset[] = [
  {
    id: 'preset_alianza_completa',
    nome: 'Aliança Parceiros Chile · 3 Etapas (D+0, D+3, D+7)',
    descricao:
      'Sequência completa: apresentação executiva da ponte Brasil–Chile, reforço de valor após 3 dias e encerramento gentil após 7 dias.',
    regiaoAlvo: 'Todas',
    nichoAlvo: 'Todos',
    anexarPdfInstitucional: true,
    intervaloEntreEnviosSeg: 10,
    pararAoResponder: true,
    etapas: [
      {
        ordem: 1,
        titulo: '1º Contato · Apresentação Institucional',
        diasAposAnterior: 0,
        assuntoTemplate: 'Propuesta de Alianza Estratégica en {{regiao}} · {{empresa}} & D&M Integra Chile',
        corpoTemplate: [
          '{{saudacao}},',
          '',
          'Es un gusto saludarles. Me pongo en contacto en representación de D&M Integra Chile, consultora especializada en regularización migratoria (SERMIG), visas y relocalización de familias e inversionistas brasileños que se establecen en {{regiao}}.',
          '',
          'Nuestro trabajo se enfoca exclusivamente en el área migratoria y documental. Por ello, estructuramos una red de aliados homologados en {{nicho}} para derivar clientes brasileños calificados que llegan a Chile buscando servicios confiables y transparentes.',
          '',
          'La alianza funciona bajo un modelo de puente comercial directo, sin costos de adhesión ni exclusividad, en estricto cumplimiento de la LGPD de Brasil y la Ley 19.628 de Chile:',
          '- Red de aliados: https://dmintegrachile.vercel.app/parceiros',
          '- Registro breve de socios: https://dmintegrachile.vercel.app/seja-parceiro',
          '',
          '¿Tendrían disponibilidad para una breve conversación de 15 minutos esta semana para evaluar cómo conectar nuestros flujos en {{regiao}}?',
          '',
          MANDATORY_B2B_SIGNATURE,
        ].join('\n'),
      },
      {
        ordem: 2,
        titulo: 'Follow-up #1 · Reforço de Valor',
        diasAposAnterior: 3,
        assuntoTemplate: 'Seguimiento · Alianza para clientes brasileños en {{regiao}} ({{empresa}})',
        corpoTemplate: [
          '{{saudacao}},',
          '',
          'Retomo brevemente mi mensaje anterior por si quedó enterrado entre sus correos de la semana. En D&M Integra Chile acompañamos semanalmente a familias y profesionales brasileños que llegan a {{regiao}} con presupuesto definido y proceso migratorio ordenado.',
          '',
          'En {{empresa}} vemos un perfil muy alineado para atender a estos clientes en {{nicho}}, con contratación directa y sin ningún costo fijo para ustedes.',
          '',
          'Si desean revisar cómo funciona nuestra red o conversar 10 minutos por videollamada, basta responder a este correo o completar el registro rápido aquí:',
          'https://dmintegrachile.vercel.app/seja-parceiro',
          '',
          MANDATORY_B2B_SIGNATURE,
        ].join('\n'),
      },
      {
        ordem: 3,
        titulo: 'Follow-up #2 · Encerramento Gentil',
        diasAposAnterior: 4,
        assuntoTemplate: 'Cierre de consulta · Red de Aliados en {{regiao}} ({{empresa}})',
        corpoTemplate: [
          '{{saudacao}},',
          '',
          'Les escribo un último mensaje breve para no saturar su bandeja. Estamos consolidando el grupo de aliados homologados en {{regiao}} para el área de {{nicho}} de este trimestre.',
          '',
          'Si hoy no es el momento adecuado, no hay ningún inconveniente. Dejo a disposición nuestro portal de socios por si en el futuro desean sumarse a la red de derivación sin costo ni exclusividad:',
          'https://dmintegrachile.vercel.app/seja-parceiro',
          '',
          'Muchas gracias por su tiempo y mucho éxito con sus proyectos en {{empresa}}.',
          '',
          MANDATORY_B2B_SIGNATURE,
        ].join('\n'),
      },
    ],
  },
  {
    id: 'preset_reativacao_enviados',
    nome: 'Reativação de Prospects Sem Retorno · 2 Toques',
    descricao:
      'Ideal para empresas que já receberam o 1º e-mail: dispara follow-up consultivo após 4 dias e fechamento educado após mais 5 dias.',
    regiaoAlvo: 'Todas',
    nichoAlvo: 'Todos',
    anexarPdfInstitucional: false,
    intervaloEntreEnviosSeg: 12,
    pararAoResponder: true,
    etapas: [
      {
        ordem: 1,
        titulo: 'Follow-up Consultivo (D+4)',
        diasAposAnterior: 4,
        assuntoTemplate: 'Hola {{primeiro_nome}} · Alianza Brasil–Chile con {{empresa}}',
        corpoTemplate: [
          '{{saudacao}},',
          '',
          'Espero que estén teniendo una excelente semana en {{regiao}}. Solo paso a confirmar si pudieron ver nuestra propuesta de alianza comercial para derivar clientes brasileños interesados en {{nicho}}.',
          '',
          'No tiene costo de suscripción ni exclusividad: nuestro rol es únicamente construir el puente con clientes que ya vienen preparando su residencia en Chile junto a D&M Integra Chile.',
          '',
          '¿Les gustaría que les envíe más detalles o agendemos 10 minutos por Google Meet?',
          '',
          MANDATORY_B2B_SIGNATURE,
        ].join('\n'),
      },
      {
        ordem: 2,
        titulo: 'Último Contato Executivo (D+9)',
        diasAposAnterior: 5,
        assuntoTemplate: 'Último seguimiento · Red de Aliados {{regiao}}',
        corpoTemplate: [
          '{{saudacao}},',
          '',
          'Cierro por ahora este hilo para respetar su tiempo. Si más adelante {{empresa}} desea recibir derivaciones calificadas de familias brasileñas en {{regiao}}, nuestro canal queda abierto en:',
          'https://dmintegrachile.vercel.app/seja-parceiro',
          '',
          'Un saludo cordial y mucho éxito.',
          '',
          MANDATORY_B2B_SIGNATURE,
        ].join('\n'),
      },
    ],
  },
  {
    id: 'preset_imobiliarias_sul',
    nome: 'Imobiliárias & Relocation · Sul do Chile',
    descricao:
      'Cadência focada em corretoras de imóveis que atendem famílias brasileiras buscando moradia e investimento no Sul do Chile.',
    regiaoAlvo: 'Todas',
    nichoAlvo: 'Corredoras de Propiedades',
    anexarPdfInstitucional: true,
    intervaloEntreEnviosSeg: 10,
    pararAoResponder: true,
    etapas: [
      {
        ordem: 1,
        titulo: '1º Contato · Famílias Brasileiras em Busca de Imóvel',
        diasAposAnterior: 0,
        assuntoTemplate: 'Clientes brasileños buscando arriendo y compra en {{regiao}} · {{empresa}}',
        corpoTemplate: [
          '{{saudacao}},',
          '',
          'En D&M Integra Chile asesoramos integralmente a familias e inversionistas brasileños en su visa y llegada a {{regiao}}. Uno de los primeros requerimientos de nuestros clientes es contar con una corredora local seria y transparente.',
          '',
          'Nos gustaría presentarles nuestra Red de Aliados Homologados para conectar a {{empresa}} con clientes brasileños que ya avanzan con su documentación migratoria y respaldo financiero:',
          'https://dmintegrachile.vercel.app/parceiros',
          '',
          '¿Podemos coordinar una breve llamada esta semana?',
          '',
          MANDATORY_B2B_SIGNATURE,
        ].join('\n'),
      },
      {
        ordem: 2,
        titulo: 'Follow-up · Portfólio & Próximo Passo',
        diasAposAnterior: 4,
        assuntoTemplate: 'Re: Clientes brasileños en {{regiao}} · {{empresa}}',
        corpoTemplate: [
          '{{saudacao}},',
          '',
          'Retomo nuestro correo anterior sobre la derivación de familias brasileñas que buscan arriendo anual o inversión inmobiliaria en {{regiao}}.',
          '',
          'El ingreso a la red de aliados no tiene costo fijo y toda contratación ocurre directamente entre el cliente y {{empresa}}. Si desean sumarse, pueden dejar sus datos aquí:',
          'https://dmintegrachile.vercel.app/seja-parceiro',
          '',
          MANDATORY_B2B_SIGNATURE,
        ].join('\n'),
      },
    ],
  },
];

export function resolveProspectTemplateContext(prospect: Pick<
  B2BProspect,
  'empresa' | 'responsavel' | 'regiao' | 'nicho' | 'siteOuRede'
>): {
  nome: string;
  primeiroNome: string;
  saudacao: string;
  empresa: string;
  regiao: string;
  nicho: string;
  site: string;
} {
  const empresa = (prospect.empresa || '').trim() || 'su empresa';
  const regiao = (prospect.regiao || '').trim() || 'Chile';
  const nicho = (prospect.nicho || '').trim() || 'su especialidad';
  const site = (prospect.siteOuRede || '').trim();
  const hasName = hasNamedProspectContact(prospect.responsavel);
  const rawName = (prospect.responsavel || '').trim();
  const nome = hasName ? rawName : `equipo de ${empresa}`;
  const primeiroNome = hasName ? rawName.split(/\s+/)[0] || rawName : 'equipo';
  const saudacao = hasName ? `Estimado/a ${rawName}` : `Estimado equipo de ${empresa}`;

  return {
    nome,
    primeiroNome,
    saudacao,
    empresa,
    regiao,
    nicho,
    site,
  };
}

export function renderB2BCadenceTemplate(
  template: { assuntoTemplate: string; corpoTemplate: string },
  prospect: Pick<B2BProspect, 'empresa' | 'responsavel' | 'regiao' | 'nicho' | 'siteOuRede'>,
): { subject: string; body: string } {
  const ctx = resolveProspectTemplateContext(prospect);

  const replaceVars = (raw: string): string =>
    String(raw || '')
      .replace(/\{\{\s*(?:saudacao|saludo)\s*\}\}/gi, ctx.saudacao)
      .replace(/\{\{\s*(?:primeiro_nome|primer_nombre|first_name)\s*\}\}/gi, ctx.primeiroNome)
      .replace(/\{\{\s*(?:nome|nombre|responsavel|responsable)\s*\}\}/gi, ctx.nome)
      .replace(/\{\{\s*(?:empresa|company)\s*\}\}/gi, ctx.empresa)
      .replace(/\{\{\s*(?:regiao|region|cidade|ciudad)\s*\}\}/gi, ctx.regiao)
      .replace(/\{\{\s*(?:nicho|setor|sector)\s*\}\}/gi, ctx.nicho)
      .replace(/\{\{\s*(?:site|website)\s*\}\}/gi, ctx.site);

  const subject = replaceVars(template.assuntoTemplate)
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 240);

  const body = ensureMandatoryB2BSignature(replaceVars(template.corpoTemplate).trim());

  return { subject, body };
}

export type CampaignProspectEligibilityState =
  | 'pronto_agora'
  | 'agendado'
  | 'concluido'
  | 'pausado_resposta';

export interface CampaignProspectQueueEntry {
  prospect: B2BProspect;
  state: CampaignProspectEligibilityState;
  currentCompletedStep: number;
  nextStep: B2BFollowUpStep | null;
  nextSendAt: string | null;
  daysRemaining: number;
  reason: string;
}

export interface CampaignQueueEvaluation {
  matchedTotal: number;
  readyNow: CampaignProspectQueueEntry[];
  scheduled: CampaignProspectQueueEntry[];
  completed: CampaignProspectQueueEntry[];
  pausedByReply: CampaignProspectQueueEntry[];
}

export function evaluateCampaignQueue(
  campaign: B2BFollowUpCampaign,
  prospects: B2BProspect[],
  nowMs: number = Date.now(),
): CampaignQueueEvaluation {
  const steps = [...(campaign.etapas || [])].sort((a, b) => a.ordem - b.ordem);
  const regiaoFilter = (campaign.regiaoAlvo || 'Todas').trim().toLowerCase();
  const nichoFilter = (campaign.nichoAlvo || 'Todos').trim().toLowerCase();

  const readyNow: CampaignProspectQueueEntry[] = [];
  const scheduled: CampaignProspectQueueEntry[] = [];
  const completed: CampaignProspectQueueEntry[] = [];
  const pausedByReply: CampaignProspectQueueEntry[] = [];

  for (const p of prospects) {
    if (p.status === 'Pulado') continue;

    if (
      regiaoFilter &&
      regiaoFilter !== 'todas' &&
      !p.regiao.toLowerCase().includes(regiaoFilter)
    ) {
      continue;
    }

    if (
      nichoFilter &&
      nichoFilter !== 'todos' &&
      !p.nicho.toLowerCase().includes(nichoFilter)
    ) {
      continue;
    }

    if (campaign.pararAoResponder && (p.status === 'Respondeu' || Boolean(p.partnerIdConvertido))) {
      pausedByReply.push({
        prospect: p,
        state: 'pausado_resposta',
        currentCompletedStep: p.campaignId === campaign.id ? p.cadenceStep || 0 : 0,
        nextStep: null,
        nextSendAt: null,
        daysRemaining: 0,
        reason: p.partnerIdConvertido
          ? 'Convertido em Parceiro Oficial'
          : 'Respondeu — cadência encerrada automaticamente',
      });
      continue;
    }

    // Determine which step the prospect has completed in this campaign
    const completedStep =
      p.campaignId === campaign.id && typeof p.cadenceStep === 'number'
        ? p.cadenceStep
        : 0;

    // If this campaign starts with diasAposAnterior > 0 on step 1, it is a follow-up-only cadence
    // designed for prospects who already received an initial email (`enviadoEm`).
    const firstStep = steps[0];
    if (!firstStep) continue;

    if (completedStep === 0 && firstStep.diasAposAnterior > 0 && !p.enviadoEm) {
      // Wait until initial email is sent before follow-up-only cadence kicks in
      continue;
    }

    const nextStep = steps.find((s) => s.ordem > completedStep) || null;
    if (!nextStep) {
      completed.push({
        prospect: p,
        state: 'concluido',
        currentCompletedStep: completedStep,
        nextStep: null,
        nextSendAt: null,
        daysRemaining: 0,
        reason: `Todas as ${steps.length} etapas enviadas`,
      });
      continue;
    }

    const waitDays = Math.max(0, Number(nextStep.diasAposAnterior) || 0);
    if (waitDays === 0) {
      readyNow.push({
        prospect: p,
        state: 'pronto_agora',
        currentCompletedStep: completedStep,
        nextStep,
        nextSendAt: new Date(nowMs).toISOString(),
        daysRemaining: 0,
        reason: `Pronto para Etapa ${nextStep.ordem}: ${nextStep.titulo}`,
      });
      continue;
    }

    const referenceIso = p.enviadoEm || p.updatedAt || p.createdAt;
    const referenceMs = Date.parse(referenceIso);
    if (!Number.isFinite(referenceMs)) {
      readyNow.push({
        prospect: p,
        state: 'pronto_agora',
        currentCompletedStep: completedStep,
        nextStep,
        nextSendAt: new Date(nowMs).toISOString(),
        daysRemaining: 0,
        reason: `Pronto para Etapa ${nextStep.ordem}: ${nextStep.titulo}`,
      });
      continue;
    }

    const dueMs = referenceMs + waitDays * 24 * 60 * 60 * 1000;
    if (nowMs >= dueMs) {
      const overdueDays = Math.floor((nowMs - dueMs) / (24 * 60 * 60 * 1000));
      readyNow.push({
        prospect: p,
        state: 'pronto_agora',
        currentCompletedStep: completedStep,
        nextStep,
        nextSendAt: new Date(dueMs).toISOString(),
        daysRemaining: 0,
        reason:
          overdueDays > 0
            ? `Pronto há ${overdueDays}d · Etapa ${nextStep.ordem} (${nextStep.titulo})`
            : `Pronto hoje · Etapa ${nextStep.ordem} (${nextStep.titulo})`,
      });
    } else {
      const daysRemaining = Math.max(1, Math.ceil((dueMs - nowMs) / (24 * 60 * 60 * 1000)));
      scheduled.push({
        prospect: p,
        state: 'agendado',
        currentCompletedStep: completedStep,
        nextStep,
        nextSendAt: new Date(dueMs).toISOString(),
        daysRemaining,
        reason: `Agendado em ${daysRemaining} dia(s) · Etapa ${nextStep.ordem}`,
      });
    }
  }

  scheduled.sort((a, b) => a.daysRemaining - b.daysRemaining);

  return {
    matchedTotal:
      readyNow.length + scheduled.length + completed.length + pausedByReply.length,
    readyNow,
    scheduled,
    completed,
    pausedByReply,
  };
}

export function buildCampaignFromPreset(
  preset: B2BCadencePreset,
  id: string,
  createdBy: string,
  nowIso: string = new Date().toISOString(),
): B2BFollowUpCampaign {
  return {
    id,
    nome: preset.nome,
    descricao: preset.descricao,
    status: 'ativa',
    regiaoAlvo: preset.regiaoAlvo,
    nichoAlvo: preset.nichoAlvo,
    anexarPdfInstitucional: preset.anexarPdfInstitucional,
    intervaloEntreEnviosSeg: preset.intervaloEntreEnviosSeg,
    pararAoResponder: preset.pararAoResponder,
    etapas: preset.etapas.map((step, idx) => ({
      ...step,
      ordem: idx + 1,
    })),
    totalEnviados: 0,
    totalAberturasUnicas: 0,
    totalAberturas: 0,
    createdBy: createdBy.slice(0, 200),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function computeOpenRatePercentage(uniqueOpens: number, sentCount: number): number {
  if (!Number.isFinite(sentCount) || sentCount <= 0) return 0;
  const clampedUnique = Math.max(0, Math.min(sentCount, Number(uniqueOpens) || 0));
  return Math.round((clampedUnique / sentCount) * 1000) / 10;
}

export function resolveCampaignLiveStats(
  campaign: B2BFollowUpCampaign,
  trackingSummary: B2BTrackingSummaryResponse | null,
): B2BCampaignTrackingStats {
  const serverStats = trackingSummary?.campaigns?.[campaign.id];
  if (serverStats) {
    return {
      ...serverStats,
      campaignName: campaign.nome,
    };
  }

  const sentCount = Math.max(0, campaign.totalEnviados || 0);
  const uniqueOpens = Math.max(0, Math.min(sentCount, campaign.totalAberturasUnicas || 0));
  const totalOpens = Math.max(uniqueOpens, campaign.totalAberturas || 0);
  return {
    campaignId: campaign.id,
    campaignName: campaign.nome,
    sentCount,
    uniqueOpens,
    totalOpens,
    openRatePct: computeOpenRatePercentage(uniqueOpens, sentCount),
    lastSentAt: campaign.ultimoDisparoEm,
    byStep: campaign.etapas.map((step) => ({
      stepOrder: step.ordem,
      stepTitle: step.titulo,
      sentCount: 0,
      uniqueOpens: 0,
      totalOpens: 0,
      openRatePct: 0,
    })),
  };
}
