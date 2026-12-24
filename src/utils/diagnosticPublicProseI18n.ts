import type { DiagnosticAnswers } from '../types/domain';
import type { SiteLocale } from './i18n';
import type { DiagnosticResult } from './diagnosticEngine';
import type {
  BasicDiagnosticPhase,
  BasicDiagnosticSummary,
  ConsultancyPlanSpec,
} from './portalAccess';
import type { SmartDiagnosticBrief } from './smartDiagnosticInterpreter';
import type { PlainLegalRuleCard } from './diagnosticLegalGuide';
import type { DocumentLegalizationPlanSummary } from './documentLegalizationCatalog';
import {
  localizeLocationLabel,
  localizeSermigRouteName,
  localizeVerdictLabel,
} from './diagnosticoI18n';
import {
  getLocalizedApostilaLabel,
  getLocalizedCatalogItemCopy,
  getLocalizedLegalizationSummary,
  getLocalizedTraducaoLabel,
} from './legalizationGuideI18n';
import { localizeSermigDocumentName } from './sermigDocumentI18n';
import { DEFAULT_AVISO_LEGAL } from '../data/seeds/empresaLegalSeeds';

type NonPtLocale = 'en-US' | 'es-CL';

function isNonPt(locale: SiteLocale): locale is NonPtLocale {
  return locale === 'en-US' || locale === 'es-CL';
}

export function localizeHorizonLabel(raw: string | undefined, locale: SiteLocale): string {
  const val = (raw || '').trim();
  if (!isNonPt(locale) || !val) return val;

  const exact: Record<string, { en: string; es: string }> = {
    'Imediato (até 30 dias)': { en: 'Immediate (up to 30 days)', es: 'Inmediato (hasta 30 días)' },
    '1 a 3 meses': { en: '1 to 3 months', es: '1 a 3 meses' },
    '3 a 6 meses': { en: '3 to 6 months', es: '3 a 6 meses' },
    '6 a 12 meses': { en: '6 to 12 months', es: '6 a 12 meses' },
    'Mais de 6 meses': { en: 'More than 6 months', es: 'Más de 6 meses' },
    'Mais de 12 meses': { en: 'More than 12 months', es: 'Más de 12 meses' },
    'Acima de 6 meses': { en: 'More than 6 months', es: 'Más de 6 meses' },
    'Sem pressa / pesquisando': { en: 'No rush / exploring', es: 'Sin apuro / explorando' },
    'A definir': { en: 'To be defined', es: 'Por definir' },
    'Não informado': { en: 'Not provided', es: 'No informado' },
    'Não informada': { en: 'Not provided', es: 'No informada' },
  };
  const hit = exact[val];
  if (hit) return locale === 'en-US' ? hit.en : hit.es;

  if (locale === 'en-US') {
    return val
      .replace(/(\d+)\s+a\s+(\d+)\s+meses/gi, '$1 to $2 months')
      .replace(/(\d+)\s+a\s+(\d+)\s+dias/gi, '$1 to $2 days')
      .replace(/até\s+(\d+)\s+dias/gi, 'up to $1 days')
      .replace(/Mais de\s+(\d+)\s+meses/gi, 'More than $1 months');
  }
  return val
    .replace(/\bmeses\b/gi, 'meses')
    .replace(/\bdias\b/gi, 'días')
    .replace(/\baté\b/gi, 'hasta')
    .replace(/\bMais de\b/gi, 'Más de');
}

export function localizeFamilySummary(raw: string | undefined, locale: SiteLocale): string {
  const val = (raw || '').trim();
  if (!isNonPt(locale) || !val) return val;

  if (val === 'Aplicação individual (titular)') {
    return locale === 'en-US'
      ? 'Individual application (primary applicant)'
      : 'Solicitud individual (titular)';
  }
  const m = val.match(/^Titular \+ (\d+) dependente\(s\)$/i);
  if (m) {
    const n = Number(m[1]);
    return locale === 'en-US'
      ? `Primary applicant + ${n} dependent${n === 1 ? '' : 's'}`
      : `Titular + ${n} dependiente${n === 1 ? '' : 's'}`;
  }
  return val;
}

export function localizeTimelineRange(raw: string | undefined, locale: SiteLocale): string {
  const val = (raw || '').trim();
  if (!isNonPt(locale) || !val) return val;

  if (val.includes('3 a 8 meses em média')) {
    return locale === 'en-US'
      ? '3 to 8 months on average (SERMIG reference review window: up to 180 days — Art. 27, Law 19.880)'
      : '3 a 8 meses en promedio (plazo referencial de análisis SERMIG: hasta 180 días — Art. 27, Ley 19.880)';
  }
  if (val.includes('30 a 60 dias')) {
    return locale === 'en-US'
      ? '30 to 60 days (includes passport issuance/renewal)'
      : '30 a 60 días (incluye emisión o renovación de pasaporte)';
  }
  if (val.includes('15 a 35 dias')) {
    return locale === 'en-US'
      ? '15 to 35 days (certificates, apostilles, and translations)'
      : '15 a 35 días (emisión de certificados, apostillas y traducciones)';
  }
  if (val === 'Variável conforme fila oficial SERMIG') {
    return locale === 'en-US'
      ? 'Varies by official SERMIG queue'
      : 'Variable según la fila oficial de SERMIG';
  }
  return localizeHorizonLabel(val, locale);
}

export function localizeDimensionObservation(obs: string, locale: SiteLocale): string {
  const val = (obs || '').trim();
  if (!isNonPt(locale) || !val) return val;

  const exact: Record<string, { en: string; es: string }> = {
    'Elegível, porém requer saída do Chile para protocolar do exterior.': {
      en: 'Eligible, but requires departing Chile to file from abroad.',
      es: 'Elegible, pero requiere salir de Chile para postular desde el exterior.',
    },
    'Sem elegibilidade Mercosul ou vínculo/comprovação específica ainda confirmada.': {
      en: 'Mercosur eligibility or specific family/qualifying proof has not yet been confirmed.',
      es: 'Elegibilidad Mercosur o vínculo/respaldo específico aún sin confirmar.',
    },
    'Enquadramento claro nas normas vigentes.': {
      en: 'Clear fit under current immigration rules.',
      es: 'Encuadre claro bajo la normativa vigente.',
    },
    'Base normativa consistente.': {
      en: 'Consistent legal foundation.',
      es: 'Base normativa consistente.',
    },
    'Emissão de passaporte é pré-requisito prioritário antes do protocolo.': {
      en: 'Passport issuance is a priority prerequisite before filing.',
      es: 'La emisión del pasaporte es un requisito prioritario antes de postular.',
    },
    'Passaporte vencido requer renovação prioritária na Polícia Federal.': {
      en: 'Expired passport requires priority renewal with the Federal Police.',
      es: 'El pasaporte vencido requiere renovación prioritaria ante la Policía Federal.',
    },
    'Passaporte com menos de 12 meses de validade — avaliar renovação prévia.': {
      en: 'Passport has less than 12 months of validity — consider renewing first.',
      es: 'Pasaporte con menos de 12 meses de vigencia — evaluar renovación previa.',
    },
    'Passaporte com vigência adequada.': {
      en: 'Passport has adequate validity.',
      es: 'Pasaporte con vigencia adecuada.',
    },
    'Mercosul não exige contrato chileno nem renda mínima — permite trabalhar remotamente para o exterior livremente.': {
      en: 'Mercosur requires neither a Chilean contract nor minimum income — remote work for abroad is freely permitted.',
      es: 'Mercosur no exige contrato chileno ni renta mínima — permite trabajar remotamente para el exterior libremente.',
    },
    'Mercosul não exige renda mínima; reserva financeira informada oferece excelente margem para instalação inicial.': {
      en: 'Mercosur does not require minimum income; your reported reserve provides a strong cushion for initial relocation.',
      es: 'Mercosur no exige renta mínima; la reserva informada ofrece un excelente margen para la instalación inicial.',
    },
    'Subcategoria Mercosul não exige contrato nem comprovação de renda mínima.': {
      en: 'The Mercosur subcategory requires neither a job contract nor proof of minimum income.',
      es: 'La subcategoría Mercosur no exige contrato ni comprobación de renta mínima.',
    },
    'Avaliado conforme exigência de sustento da subcategoria, reforçado por reserva inicial confortável.': {
      en: 'Evaluated against the subcategory financial requirement, supported by a comfortable initial reserve.',
      es: 'Evaluado según el requisito de sustento de la subcategoría, reforzado por una reserva inicial cómoda.',
    },
    'Avaliado conforme exigência de sustento da subcategoria.': {
      en: 'Evaluated against the financial-support requirement of the subcategory.',
      es: 'Evaluado según el requisito de sustento de la subcategoría.',
    },
    'Sem fatores de risco informados.': {
      en: 'No risk factors reported.',
      es: 'Sin factores de riesgo informados.',
    },
    'Prazo de 30 dias é apertado considerando a emissão/renovação prévia de passaporte.': {
      en: 'A 30-day timeline is tight given the prior passport issuance or renewal needed.',
      es: 'El plazo de 30 días es ajustado considerando la emisión o renovación previa del pasaporte.',
    },
    'Prazo imediato exige coordenar saída do Chile e protocolo do exterior.': {
      en: 'An immediate timeline requires coordinating departure from Chile and filing from abroad.',
      es: 'Un plazo inmediato exige coordinar la salida de Chile y la postulación desde el exterior.',
    },
    'Prazo imediato requer agilidade nas apostilas e antecedentes PF (60d).': {
      en: 'An immediate timeline requires fast apostilles and Federal Police background check (60d validity).',
      es: 'Un plazo inmediato requiere agilidad en apostillas y antecedentes de la PF (60d).',
    },
    'Prazo compatível com emissão documental e protocolo.': {
      en: 'Timeline is compatible with document preparation and filing.',
      es: 'Plazo compatible con la preparación documental y la postulación.',
    },
    'Subcategoria temporária sem transição direta automática.': {
      en: 'Temporary subcategory without automatic direct transition to Permanent Residency.',
      es: 'Subcategoría temporal sin transición directa automática a Residencia Definitiva.',
    },
    'Processo individual sem dependentes.': {
      en: 'Individual application with no dependents.',
      es: 'Trámite individual sin dependientes.',
    },
  };

  const hit = exact[val];
  if (hit) return locale === 'en-US' ? hit.en : hit.es;

  const docsMatch = val.match(/^Passaporte com vigência adequada e (\d+) documento\(s\) já sinalizado\(s\)\.$/);
  if (docsMatch) {
    const n = Number(docsMatch[1]);
    return locale === 'en-US'
      ? `Passport has adequate validity and ${n} document${n === 1 ? '' : 's'} already marked ready.`
      : `Pasaporte con vigencia adecuada y ${n} documento${n === 1 ? '' : 's'} ya indicado${n === 1 ? '' : 's'}.`;
  }

  const revMatch = val.match(/^(\d+) ponto\(s\) reservado\(s\) para revisão sigilosa com o consultor\.$/);
  if (revMatch) {
    const n = Number(revMatch[1]);
    return locale === 'en-US'
      ? `${n} item${n === 1 ? '' : 's'} reserved for confidential review with your advisor.`
      : `${n} punto${n === 1 ? '' : 's'} reservado${n === 1 ? '' : 's'} para revisión confidencial con el asesor.`;
  }

  const riskMatch = val.match(/^(\d+) ponto\(s\) de risco requer\(em\) revisão do consultor\.$/);
  if (riskMatch) {
    const n = Number(riskMatch[1]);
    return locale === 'en-US'
      ? `${n} risk item${n === 1 ? '' : 's'} require${n === 1 ? 's' : ''} advisor review.`
      : `${n} punto${n === 1 ? '' : 's'} de riesgo requiere${n === 1 ? '' : 'n'} revisión del asesor.`;
  }

  const defMatch = val.match(/^Leva à Residência Definitiva após (\d+) meses\.$/);
  if (defMatch) {
    const m = defMatch[1];
    return locale === 'en-US'
      ? `Leads to Permanent Residency after ${m} months.`
      : `Conduce a la Residencia Definitiva tras ${m} meses.`;
  }

  const famMatch = val.match(/^Planejamento contempla (\d+) dependente\(s\)\.$/);
  if (famMatch) {
    const n = Number(famMatch[1]);
    return locale === 'en-US'
      ? `Plan includes ${n} dependent${n === 1 ? '' : 's'}.`
      : `La planificación contempla ${n} dependiente${n === 1 ? '' : 's'}.`;
  }

  return val;
}

export function localizeEngineNote(raw: string, locale: SiteLocale): string {
  const val = (raw || '').trim();
  if (!isNonPt(locale) || !val) return val;

  const exact: Record<string, { en: string; es: string }> = {
    'A subcategoria principal indicada autoriza atividade remunerada regular no Chile.': {
      en: 'The recommended primary subcategory authorizes regular paid work in Chile.',
      es: 'La subcategoría principal indicada autoriza actividad remunerada regular en Chile.',
    },
    'A rota é elegível à transição futura para Residência Definitiva cumprindo os prazos legais.': {
      en: 'This route is eligible for future transition to Permanent Residency once legal timeframes are met.',
      es: 'Esta vía es elegible para transición futura a Residencia Definitiva cumpliendo los plazos legales.',
    },
    'Permite trabalhar licitamente no Chile, leva à Residência Definitiva em 24 meses e não exige contrato prévio nem renda mínima.': {
      en: 'Allows lawful work in Chile, leads to Permanent Residency in 24 months, and requires neither a prior job contract nor minimum income.',
      es: 'Permite trabajar lícitamente en Chile, conduce a Residencia Definitiva en 24 meses y no exige contrato previo ni renta mínima.',
    },
    'Vínculo familiar formalizado habilita protocolo inclusive de dentro do Chile, com caminho acelerado à Residência Definitiva.': {
      en: 'A formalized family tie enables filing even from inside Chile, with an accelerated path to Permanent Residency.',
      es: 'El vínculo familiar formalizado habilita postular incluso desde dentro de Chile, con vía acelerada a la Residencia Definitiva.',
    },
    'Identificamos restrição legal relevante ligada à localização/entrada no Chile como turista (Ley Nº 21.325). A definição da rota segura exige análise individualizada.': {
      en: 'We identified a relevant legal restriction linked to your current location/entry in Chile as a tourist (Law 21.325). Choosing the safest route requires individual review.',
      es: 'Identificamos una restricción legal relevante vinculada a tu ubicación/ingreso a Chile como turista (Ley Nº 21.325). Definir la vía segura requiere análisis individualizado.',
    },
    'Identificamos pontos de atenção no perfil que impactam o enquadramento ou a ordem dos documentos e precisam ser validados em consultoria.': {
      en: 'We identified attention points in your profile that affect eligibility or document sequencing and should be validated in a consultation.',
      es: 'Identificamos puntos de atención en tu perfil que impactan el encuadre o el orden documental y deben validarse en asesoría.',
    },
    'Há dados complementares no questionário que merecem confirmação técnica antes da emissão de certidões.': {
      en: 'There are complementary details in your answers worth confirming technically before issuing certificates.',
      es: 'Hay datos complementarios en el cuestionario que conviene confirmar técnicamente antes de emitir certificados.',
    },
    'Alguns tópicos sensíveis ficaram reservados para conversa sigilosa com o consultor.': {
      en: 'Some sensitive topics were reserved for confidential discussion with your advisor.',
      es: 'Algunos temas sensibles quedaron reservados para conversación confidencial con el asesor.',
    },
    'Identificamos um ponto sensível no histórico que exige checagem detalhada do consultor antes do protocolo.': {
      en: 'We identified a sensitive history item that requires detailed advisor review before filing.',
      es: 'Identificamos un punto sensible en el historial que exige revisión detallada del asesor antes de postular.',
    },
    'Passaporte vencido ou ausente: providencie a emissão ou renovação na Polícia Federal antes do protocolo eletrônico.': {
      en: 'Expired or missing passport: arrange issuance or renewal with the Federal Police before filing online.',
      es: 'Pasaporte vencido o ausente: gestiona su emisión o renovación en la Policía Federal antes de postular en línea.',
    },
    'É necessário renovar ou emitir seu passaporte antes de enviar o pedido ao SERMIG.': {
      en: 'You must renew or obtain your passport before submitting the application to SERMIG.',
      es: 'Es necesario renovar o emitir tu pasaporte antes de enviar la solicitud a SERMIG.',
    },
    'Passaporte vencido ou ausente: regularize o documento de viagem brasileiro junto ao Consulado para evitar pendências no SERMIG.': {
      en: 'Expired or missing passport: regularize your Brazilian travel document at the Consulate to avoid SERMIG delays.',
      es: 'Pasaporte vencido o ausente: regulariza tu documento de viaje brasileño en el Consulado para evitar observaciones en SERMIG.',
    },
    'Passaporte com validade inferior a 12 meses: reduz a pontuação para pedidos feitos do exterior e pode exigir renovação prévia.': {
      en: 'Passport with less than 12 months remaining: lowers readiness for filings from abroad and may require prior renewal.',
      es: 'Pasaporte con vigencia inferior a 12 meses: reduce el puntaje para solicitudes desde el exterior y puede requerir renovación previa.',
    },
    'Seu passaporte vence em menos de 1 ano; recomendamos renovar antes de protocolar.': {
      en: 'Your passport expires in less than 1 year; we recommend renewing it before filing.',
      es: 'Tu pasaporte vence en menos de 1 año; recomendamos renovarlo antes de postular.',
    },
    'Você está exatamente dentro da janela legal do SERMIG (90 a 10 dias antes do vencimento) para protocolar sua renovação ou Definitiva.': {
      en: 'You are right inside SERMIG’s legal filing window (90 to 10 days before expiration) to submit your renewal or Permanent Residency.',
      es: 'Estás exactamente dentro de la ventana legal de SERMIG (90 a 10 días antes del vencimiento) para postular tu prórroga o Definitiva.',
    },
    'Como você já utilizou a prorrogação única de turismo (+90 dias), planeje sua saída e protocolo antes de completar 180 dias no Chile.': {
      en: 'Since you already used the single tourist extension (+90 days), plan your departure and filing before reaching 180 days in Chile.',
      es: 'Como ya utilizaste la prórroga única de turismo (+90 días), planifica tu salida y postulación antes de cumplir 180 días en Chile.',
    },
    'Para exercer sua profissão regulamentada no Chile, além do visto SERMIG será necessário planejar a revalidação do diploma com apostila de Haia e tradução juramentada.': {
      en: 'To practice your regulated profession in Chile, besides the SERMIG visa you will need to plan degree recognition with a Hague Apostille and official translation.',
      es: 'Para ejercer tu profesión regulada en Chile, además de la visa SERMIG deberás planificar la revalidación del título con Apostilla de La Haya y traducción oficial.',
    },
    'Profissão regulamentada no Chile (Medicina, Direito, Engenharia, Odontologia, Psicologia etc.): o visto SERMIG autoriza residência e trabalho geral, mas o exercício profissional legal exige revalidação/reconhecimento do diploma (Universidad de Chile — D.F.L. 3/2006, EUNACOM para Medicina ou convênio MINEDUC).': {
      en: 'Regulated profession in Chile (Medicine, Law, Engineering, Dentistry, Psychology, etc.): the SERMIG visa grants general residency and work rights, but licensed practice requires degree recognition (Universidad de Chile — D.F.L. 3/2006, EUNACOM for Medicine, or MINEDUC agreements).',
      es: 'Profesión regulada en Chile (Medicina, Derecho, Ingeniería, Odontología, Psicología, etc.): la visa SERMIG autoriza residencia y trabajo general, pero el ejercicio profesional exige revalidación del título (Universidad de Chile — D.F.L. 3/2006, EUNACOM para Medicina o convenio MINEDUC).',
    },
    'Menor de 18 anos acompanhado dos pais: exige certidão de nascimento em 2ª via apostilada e autorização bilateral caso apenas um genitor protocole.': {
      en: 'Minor under 18 accompanied by parents: requires a freshly issued apostilled birth certificate and parental authorization if only one parent files.',
      es: 'Menor de 18 años acompañado de sus padres: requiere certificado de nacimiento reciente apostillado y autorización si solo postula uno de los padres.',
    },
    'Para menores de 18 anos acompanhados dos pais, garantimos o checklist de certidão apostilada e autorizações.': {
      en: 'For minors under 18 accompanied by parents, we include the apostilled birth-certificate and authorization checklist.',
      es: 'Para menores de 18 años acompañados de sus padres, incluimos el checklist de certificado apostillado y autorizaciones.',
    },
    'Menor de 18 anos desacompanhado: requer autorização judicial/notarial expressa e responsável legal no Chile.': {
      en: 'Unaccompanied minor under 18: requires express judicial/notarial authorization and a legal guardian in Chile.',
      es: 'Menor de 18 años no acompañado: requiere autorización judicial/notarial expresa y responsable legal en Chile.',
    },
    'Por estar como turista sem vínculo formalizado, o pedido eletrônico deve ser enviado fora do Chile.': {
      en: 'Because you are in Chile as a tourist without a formalized family tie, the online application must be submitted from outside Chile.',
      es: 'Al estar como turista sin vínculo formalizado, la solicitud electrónica debe enviarse desde fuera de Chile.',
    },
    'Com o vínculo familiar formalizado, a Reunificação Familiar pode ser solicitada inclusive de dentro do Chile.': {
      en: 'With a formalized family tie, Family Reunification can even be requested from inside Chile.',
      es: 'Con el vínculo familiar formalizado, la Reunificación Familiar puede solicitarse incluso desde dentro de Chile.',
    },
    'Como seu familiar ainda possui Residência Temporal (e não Definitiva ou cidadania chilena), avaliamos a via de Dependente de Titular ou Mercosul próprio.': {
      en: 'Since your relative still holds Temporary Residency (not Permanent Residency or Chilean citizenship), we evaluate the Dependent or standalone Mercosur route.',
      es: 'Como tu familiar aún posee Residencia Temporal (no Definitiva ni ciudadanía chilena), evaluamos la vía de Dependiente o Mercosur propio.',
    },
    'Familiar com Residência Temporal no Chile: a Subcategoria 01 (Reunificação Familiar) exige vínculo com cidadão chileno ou Residente Definitivo (Decreto 177/2022). Para familiar de Residente Temporal, aplica-se o fluxo de Dependente de Titular (DEP) ou Mercosul próprio (Cód. 15).': {
      en: 'Relative holds Temporary Residency in Chile: Subcategory 01 (Family Reunification) requires a tie to a Chilean citizen or Permanent Resident (Decree 177/2022). Relatives of Temporary Residents use the Dependent (DEP) or standalone Mercosur (Code 15) path.',
      es: 'Familiar con Residencia Temporal en Chile: la Subcategoría 01 (Reunificación Familiar) exige vínculo con ciudadano chileno o Residente Definitivo (Decreto 177/2022). En este caso aplica la vía de Dependiente (DEP) o Mercosur propio (Cód. 15).',
    },
    'Vínculo familiar informado ainda não formalizado: a Reunificação Familiar (Cód. 01) não foi ativada. Sugerimos formalizar o casamento ou Acuerdo de Unión Civil.': {
      en: 'Reported family tie is not yet formalized: Family Reunification (Code 01) was not activated. Consider formalizing marriage or an Acuerdo de Unión Civil.',
      es: 'Vínculo familiar aún no formalizado: Reunificación Familiar (Cód. 01) no fue activada. Sugerimos formalizar el matrimonio o Acuerdo de Unión Civil.',
    },
    'Como a união ainda não está formalizada juridicamente, recomendamos formalizá-la para habilitar a Reunificação Familiar.': {
      en: 'Because the union is not yet legally formalized, we recommend formalizing it to unlock Family Reunification.',
      es: 'Como la unión aún no está formalizada jurídicamente, recomendamos formalizarla para habilitar la Reunificación Familiar.',
    },
    'Com 24 meses ou mais de residência no Chile, avaliamos diretamente seu pedido de Residência Definitiva.': {
      en: 'With 24+ months of residency in Chile, we directly evaluate your Permanent Residency application.',
      es: 'Con 24 meses o más de residencia en Chile, evaluamos directamente tu solicitud de Residencia Definitiva.',
    },
    'Pelo seu vínculo familiar/subcategoria qualificada (Art. 79 da Ley 21.325), você já pode avaliar o pedido de Residência Definitiva a partir de 12 meses de residência.': {
      en: 'Through your qualifying family tie/subcategory (Art. 79, Law 21.325), you may evaluate Permanent Residency after 12 months of residency.',
      es: 'Por tu vínculo familiar o subcategoría calificada (Art. 79, Ley 21.325), ya puedes evaluar la Residencia Definitiva desde los 12 meses de residencia.',
    },
    'Como você ainda não completou o prazo para a Residência Definitiva, estruturamos sua Prorrogação ou Mudança de Subcategoria dentro da janela legal.': {
      en: 'Because you have not yet reached the Permanent Residency window, we structure your Extension or Subcategory Change within the legal window.',
      es: 'Como aún no cumples el plazo para Residencia Definitiva, estructuramos tu Prórroga o Cambio de Subcategoría dentro de la ventana legal.',
    },
    'Residência Definitiva em análise: você informou 24+ meses de residência no Chile — verificar histórico de ausências (Art. 79 Ley 21.325) e subcategoria atual.': {
      en: 'Permanent Residency under review: you reported 24+ months of residency in Chile — verify absence history (Art. 79, Law 21.325) and current subcategory.',
      es: 'Residencia Definitiva en análisis: informaste 24+ meses de residencia en Chile — verificar ausencias (Art. 79, Ley 21.325) y subcategoría actual.',
    },
    'Residência atual vencida: exige regularização urgente junto ao SERMIG (verificar cálculo de multa ou pedido extemporâneo conforme Ley 21.325 / D.S. 296/2022).': {
      en: 'Current residency expired: requires urgent regularization with SERMIG (check fine calculation or late filing under Law 21.325 / D.S. 296/2022).',
      es: 'Residencia actual vencida: requiere regularización urgente ante SERMIG (verificar cálculo de multa o solicitud extemporánea según Ley 21.325 / D.S. 296/2022).',
    },
    'Vencimento em menos de 10 dias: a janela ordinária do SERMIG para Prorrogação ou Definitiva é entre 90 e 10 dias antes do vencimento — protocolo imediato recomendado.': {
      en: 'Expiring in under 10 days: SERMIG’s regular window for Extension or Permanent Residency is 90 to 10 days before expiration — immediate filing recommended.',
      es: 'Vencimiento en menos de 10 días: la ventana ordinaria de SERMIG para Prórroga o Definitiva es de 90 a 10 días antes del vencimiento — se recomienda postulación inmediata.',
    },
    'Permanência como turista acima de 180 dias: excede o limite legal máximo de Permanência Transitória (90d + 1 prorrogação de 90d — Art. 50 Ley 21.325). Regularize eventual multa migratória (Art. 107) antes ou na saída.': {
      en: 'Tourist stay over 180 days: exceeds the legal maximum for Permanencia Transitoria (90d + one 90d extension — Art. 50, Law 21.325). Regularize any immigration fine (Art. 107) before or upon departure.',
      es: 'Permanencia como turista superior a 180 días: excede el límite legal máximo de Permanencia Transitoria (90d + 1 prórroga de 90d — Art. 50, Ley 21.325). Regulariza cualquier multa migratoria (Art. 107) antes o al salir.',
    },
    'Turista entre 91 e 180 dias sem prorrogação confirmada: o prazo padrão de turismo no Chile é de 90 dias (Art. 50 Ley 21.325). Verifique se houve prorrogação formal ou pendência de multa (Art. 107).': {
      en: 'Tourist stay of 91–180 days without confirmed extension: standard tourist stay in Chile is 90 days (Art. 50, Law 21.325). Confirm whether a formal extension was filed or a fine applies (Art. 107).',
      es: 'Turista entre 91 y 180 días sin prórroga confirmada: el plazo estándar es de 90 días (Art. 50, Ley 21.325). Verifica prórroga formal o posible multa (Art. 107).',
    },
    'Permanência como turista próxima do 90º dia: caso precise permanecer no Chile antes de sair para protocolar, solicite a Prórroga de Permanencia Transitoria (+90 dias, taxa USD 100 — Art. 50 Ley 21.325) antes do vencimento.': {
      en: 'Tourist stay nearing day 90: if you need to stay in Chile before departing to apply, request the Permanencia Transitoria extension (+90 days, USD 100 fee — Art. 50, Law 21.325) before it expires.',
      es: 'Permanencia como turista próxima al día 90: si necesitas seguir en Chile antes de salir a postular, solicita la Prórroga de Permanencia Transitoria (+90 días, tasa USD 100 — Art. 50, Ley 21.325) antes de su vencimiento.',
    },
  };

  const hit = exact[val];
  if (hit) return locale === 'en-US' ? hit.en : hit.es;

  if (val.startsWith('Risco Alto — Revisão Obrigatória do Consultor')) {
    const causeMatch = val.match(/\(gerado por:\s*(.*)\)$/);
    const cause = causeMatch ? causeMatch[1] : '';
    return locale === 'en-US'
      ? `High Risk — Mandatory Advisor Review${cause ? ` (triggered by: ${cause})` : ''}`
      : `Riesgo Alto — Revisión Obligatoria del Asesor${cause ? ` (generado por: ${cause})` : ''}`;
  }

  if (val.includes('Permanencia Transitoria') || val.includes('Turista no Chile sem vínculo')) {
    if (val.toLowerCase().includes('saída') || val.toLowerCase().includes('fora do chile')) {
      return locale === 'en-US'
        ? 'Law 21.325 restriction: tourists in Chile without a formalized family tie must apply for their first Temporary Residency from abroad.'
        : 'Restricción de la Ley Nº 21.325: los turistas en Chile sin vínculo familiar formalizado deben solicitar su primera Residencia Temporal desde el exterior.';
    }
  }

  if (val.includes('possui oferta') || val.includes('contrato formal')) {
    return locale === 'en-US'
      ? 'Formal job offer or contract supports employment-based residency eligibility.'
      : 'La oferta o contrato laboral formal respalda la elegibilidad para residencia laboral.';
  }

  if (val.startsWith('Menor de 18 anos ("')) {
    const nameMatch = val.match(/Menor de 18 anos \("([^"]+)"\)/);
    const name = nameMatch ? nameMatch[1] : '';
    return locale === 'en-US'
      ? `Minor under 18 ("${name}") not traveling with both parents: a notarized and Hague-apostilled Travel & Residency Authorization is required.`
      : `Menor de 18 años ("${name}") sin ambos padres viajando: será obligatoria una Autorización de Viaje y Residencia notariada y apostillada.`;
  }

  if (val.startsWith('Residente atual (< ')) {
    const m = val.match(/< (\d+) meses/);
    const months = m ? m[1] : '24';
    return locale === 'en-US'
      ? `Current resident (< ${months} months or temporary subcategory): evaluate a Temporary Residency Extension (90 to 10 days before expiration — D.S. 296/2022) or Subcategory Change.`
      : `Residente actual (< ${months} meses o subcategoría temporal): evaluamos Prórroga de Residencia Temporal (ventana de 90 a 10 días antes del vencimiento — D.S. 296/2022) o Cambio de Subcategoría.`;
  }

  if (val.startsWith('Ausência prolongada informada')) {
    const m = val.match(/\((\d+) meses/);
    const lim = val.match(/rota de (\d+) meses/);
    return locale === 'en-US'
      ? `Extended absence reported (${m?.[1] || ''} months outside Chile in the past year): SERMIG evaluates residency continuity for Permanent Residency (Art. 79, Law 21.325 — reference limit for the ${lim?.[1] || '24'}-month route).`
      : `Ausencia prolongada informada (${m?.[1] || ''} meses fuera de Chile en el último año): SERMIG evalúa la continuidad de residencia para otorgar la Definitiva (Art. 79, Ley 21.325 — límite de referencia para la ruta de ${lim?.[1] || '24'} meses).`;
  }

  if (val.includes('Mercosul') && val.includes('brasileir')) {
    return locale === 'en-US'
      ? 'Brazilian nationals qualify for the streamlined Mercosur Residency pathway (Law 21.325 Art. 70 · Decree 6.975/2009).'
      : 'Los ciudadanos brasileños califican a la vía simplificada de Residencia Mercosur (Ley 21.325 Art. 70 · Decreto 6.975/2009).';
  }

  if (val.includes('não exige') && val.includes('contrato')) {
    return locale === 'en-US'
      ? 'Does not require a prior Chilean employment contract or minimum income proof.'
      : 'No exige contrato de trabajo chileno previo ni comprobación de renta mínima.';
  }

  if (val.includes('Dependente "')) {
    const nameMatch = val.match(/Dependente "([^"]+)":\s*(.*)/);
    if (nameMatch) {
      return locale === 'en-US'
        ? `Dependent "${nameMatch[1]}": ${localizeDependentObservation(nameMatch[2], locale)}`
        : `Dependiente "${nameMatch[1]}": ${localizeDependentObservation(nameMatch[2], locale)}`;
    }
  }

  return localizeDimensionObservation(val, locale);
}

export function localizeMacroRoadmap(
  phases: BasicDiagnosticPhase[] | undefined,
  localizacao: string | undefined,
  locale: SiteLocale,
): BasicDiagnosticPhase[] | undefined {
  if (!phases || !isNonPt(locale)) return phases;

  if (localizacao === 'No Chile com residência') {
    return locale === 'en-US'
      ? [
          {
            fase: 1,
            titulo: 'Current Residency Audit',
            foco: 'SERMIG legal window',
            resumo: 'Check your current subcategory, time spent outside Chile, and exact filing window (90 to 10 days before expiration).',
          },
          {
            fase: 2,
            titulo: 'Extension or Permanent Dossier',
            foco: 'Certificates and proof',
            resumo: 'Gather updated certificates, proof of income or ties in Chile, and verify document validity windows.',
          },
          {
            fase: 3,
            titulo: 'Official SERMIG Filing',
            foco: 'Digital submission & receipt',
            resumo: 'Submit online through the official portal and obtain the pending-application receipt to preserve full legal status.',
          },
          {
            fase: 4,
            titulo: 'Decision & ID Card Renewal',
            foco: 'Registro Civil & RUT',
            resumo: 'Download the Estampado Electrónico, update your registration, and renew your Foreigner ID Card (RUT).',
          },
        ]
      : [
          {
            fase: 1,
            titulo: 'Auditoría de la Residencia Actual',
            foco: 'Ventana legal SERMIG',
            resumo: 'Revisión de la subcategoría vigente, historial de ausencias de Chile y plazo exacto de postulación (90 a 10 días antes del vencimiento).',
          },
          {
            fase: 2,
            titulo: 'Carpeta de Prórroga o Definitiva',
            foco: 'Certificados y respaldos',
            resumo: 'Recopilación de certificados actualizados, acreditación de sustento/vínculo en Chile y validación de vigencias.',
          },
          {
            fase: 3,
            titulo: 'Postulación Oficial en SERMIG',
            foco: 'Envío digital y comprobante',
            resumo: 'Envío electrónico en el portal oficial con comprobante de solicitud en trámite para mantener plena regularidad.',
          },
          {
            fase: 4,
            titulo: 'Resolución y Renovación de Cédula',
            foco: 'Registro Civil & RUT',
            resumo: 'Emisión del Estampado Electrónico, actualización registral y renovación de la Cédula de Identidad para Extranjeros.',
          },
        ];
  }

  if (localizacao === 'No Chile como turista') {
    return locale === 'en-US'
      ? [
          {
            fase: 1,
            titulo: 'Safe Strategy Definition',
            foco: 'Permanencia Transitoria rule',
            resumo: 'Legal assessment of whether your case qualifies for an in-country exception or requires filing from abroad under Law 21.325.',
          },
          {
            fase: 2,
            titulo: 'Documents & Apostille Prep',
            foco: 'Validity & translation',
            resumo: 'Issue certificates in the right order, add Hague Apostilles, and prepare official translations so background checks do not expire.',
          },
          {
            fase: 3,
            titulo: 'SERMIG Portal Filing',
            foco: 'Tracking requests',
            resumo: 'Complete online submission of your Temporary Residency application and monitoring of any follow-up requests.',
          },
          {
            fase: 4,
            titulo: 'Estampado & Chilean ID (RUT)',
            foco: 'Full regularization',
            resumo: 'Approval, Estampado Electrónico issuance, and Foreigner ID Card (RUT) application.',
          },
        ]
      : [
          {
            fase: 1,
            titulo: 'Definición Segura de la Estrategia',
            foco: 'Regla de Permanencia Transitoria',
            resumo: 'Evaluación legal para determinar si tu caso aplica a excepción dentro de Chile o requiere postular desde el exterior según la Ley Nº 21.325.',
          },
          {
            fase: 2,
            titulo: 'Preparación Documental y Apostilla',
            foco: 'Vigencia y traducción',
            resumo: 'Emisión de certificados en el orden correcto, Apostilla de La Haya y traducciones oficiales para evitar vencimientos.',
          },
          {
            fase: 3,
            titulo: 'Postulación en el Portal SERMIG',
            foco: 'Seguimiento de observaciones',
            resumo: 'Envío completo de la solicitud de Residencia Temporal y monitoreo de posibles requerimientos complementarios.',
          },
          {
            fase: 4,
            titulo: 'Estampado y Cédula Chilena (RUT)',
            foco: 'Regularización completa',
            resumo: 'Aprobación, emisión del Estampado Electrónico y obtención de la Cédula de Identidad (RUT).',
          },
        ];
  }

  return locale === 'en-US'
    ? [
        {
          fase: 1,
          titulo: 'Eligibility & Strategy',
          foco: 'Ideal route selection',
          resumo: 'Technical confirmation of the primary SERMIG subcategory, applicant/dependent setup, and risk mapping.',
        },
        {
          fase: 2,
          titulo: 'Issuance, Apostille & Translation',
          foco: 'Correct emission order',
          resumo: 'Synchronized issuance of Brazilian certificates (mindful of short validity windows), Hague Apostille, and required translations.',
        },
        {
          fase: 3,
          titulo: 'Official Filing from Abroad',
          foco: 'SERMIG Chile Portal',
          resumo: 'Online dossier submission while still in Brazil/abroad, review tracking, and approval prior to travel.',
        },
        {
          fase: 4,
          titulo: 'Arrival & Chilean ID (RUT)',
          foco: 'Regular settlement',
          resumo: 'Lawful entry with your Estampado Electrónico and issuance of your Chilean ID Card (RUT).',
        },
      ]
    : [
        {
          fase: 1,
          titulo: 'Encuadre y Estrategia',
          foco: 'Elección de la vía ideal',
          resumo: 'Confirmación técnica de la subcategoría principal en SERMIG, definición de titular/dependientes y mapeo de riesgos.',
        },
        {
          fase: 2,
          titulo: 'Emisión, Apostilla y Traducción',
          foco: 'Orden cronológico correcto',
          resumo: 'Emisión sincronizada de certificados brasileños (atención a vigencias cortas), Apostilla de La Haya y traducciones exigidas.',
        },
        {
          fase: 3,
          titulo: 'Postulación Oficial desde el Exterior',
          foco: 'Portal SERMIG Chile',
          resumo: 'Envío electrónico de la carpeta desde Brasil/exterior, seguimiento del análisis y aprobación previa al viaje.',
        },
        {
          fase: 4,
          titulo: 'Llegada y Cédula (RUT)',
          foco: 'Instalación regular en Chile',
          resumo: 'Ingreso regular con Estampado Electrónico y obtención de la Cédula de Identidad (RUT).',
        },
      ];
}

function localizeLockedItems(items: string[], locale: SiteLocale): string[] {
  if (!isNonPt(locale)) return items;
  if (locale === 'en-US') {
    return [
      'Detailed action plan with exact emission order so 60-day certificates never expire',
      'Full estimate of official SERMIG fees, CNJ apostilles, and translations (BRL/CLP/USD)',
      'Individualized checklist for each family member (primary applicant, spouse, and children)',
      'Technical comparison matrix between the primary route, Mercosur Agreement, and Plan B',
      'Pre-filing technical review and dedicated specialist guidance',
    ];
  }
  return [
    'Plan de acción detallado con orden exacto de emisión para no perder la vigencia de 60 días',
    'Estimación completa de tasas oficiales SERMIG, apostillas CNJ y traducciones (BRL/CLP/USD)',
    'Checklist individualizado por integrante de la familia (titular, cónyuge e hijos)',
    'Matriz comparativa técnica entre la vía principal, Acuerdo Mercosur y Plan B',
    'Revisión técnica previa a la postulación y acompañamiento especializado',
  ];
}

export function localizeBasicDiagnosticSummary(
  basic: BasicDiagnosticSummary,
  result: DiagnosticResult,
  answers: DiagnosticAnswers,
  locale: SiteLocale,
): BasicDiagnosticSummary {
  if (!isNonPt(locale)) return basic;

  const localizedRouteName = result.recomendada
    ? localizeSermigRouteName(
        result.recomendada.visa.codigo,
        result.recomendada.visa.nomePortugues,
        locale,
      )
    : locale === 'en-US'
      ? 'Subcategory under technical review'
      : 'Subcategoría bajo análisis técnico';

  const resumoBasico = result.recomendada
    ? locale === 'en-US'
      ? `Based on your answers, the preliminary route best aligned with your situation is ${localizedRouteName}. This free dossier presents your initial fit reading, viability pillars, and macro roadmap — it does not replace an individual document audit.`
      : `Según la información proporcionada, la vía preliminar más compatible con tu momento es ${localizedRouteName}. Este dossier gratuito presenta la lectura inicial de adherencia, los pilares de viabilidad y la hoja de ruta macro — sin sustituir la auditoría documental individual.`
    : locale === 'en-US'
      ? 'Based on your answers, your profile requires individual validation to determine the safest immigration subcategory.'
      : 'Según tus respuestas, tu perfil requiere validación individual para definir la subcategoría migratoria más segura.';

  const alertaGeral = basic.alertaGeral
    ? localizeEngineNote(basic.alertaGeral, locale)
    : undefined;

  return {
    ...basic,
    veredito: localizeVerdictLabel(basic.veredito, locale),
    subcategoriaNome: localizedRouteName,
    resumoBasico,
    alertaGeral,
    familiaResumo: localizeFamilySummary(basic.familiaResumo, locale),
    prazoEstimadoResumo: localizeTimelineRange(basic.prazoEstimadoResumo, locale),
    perfilResumo: basic.perfilResumo
      ? {
          ...basic.perfilResumo,
          localizacao: localizeLocationLabel(basic.perfilResumo.localizacao, locale),
          prazo: localizeHorizonLabel(basic.perfilResumo.prazo, locale),
          familia: localizeFamilySummary(basic.perfilResumo.familia, locale),
        }
      : undefined,
    dimensoes: basic.dimensoes?.map((d) => ({
      ...d,
      observacao: localizeDimensionObservation(d.observacao, locale),
    })),
    pontosFortes: basic.pontosFortes?.map((p) => localizeEngineNote(p, locale)),
    pontosAtencao: basic.pontosAtencao?.map((p) => localizeEngineNote(p, locale)),
    roteiroMacro: localizeMacroRoadmap(basic.roteiroMacro, answers.localizacao, locale),
    itensBloqueados: localizeLockedItems(basic.itensBloqueados, locale),
  };
}

export function localizeSmartDiagnosticBrief(
  brief: SmartDiagnosticBrief,
  answers: DiagnosticAnswers,
  result: DiagnosticResult,
  locale: SiteLocale,
): SmartDiagnosticBrief {
  if (!isNonPt(locale)) return brief;

  const score = Math.round(result.viabilidade?.total || 0);
  const verdict = localizeVerdictLabel(result.viabilidade.veredito, locale);
  const leader = result.recomendada;
  const leaderName = leader
    ? localizeSermigRouteName(leader.visa.codigo, leader.visa.nomePortugues, locale)
    : '';
  const locLabel = localizeLocationLabel(answers.localizacao, locale);

  const runnerUp =
    result.top3?.[1] ||
    (result.comparativoMercosul?.segundaOpcao &&
    result.comparativoMercosul.segundaOpcao.visa.codigo !== leader?.visa.codigo &&
    result.comparativoMercosul.segundaOpcao.nota > 0
      ? result.comparativoMercosul.segundaOpcao
      : null) ||
    (result.comparativoMercosul?.terceiraOpcao &&
    result.comparativoMercosul.terceiraOpcao.visa.codigo !== leader?.visa.codigo &&
    result.comparativoMercosul.terceiraOpcao.nota > 0
      ? result.comparativoMercosul.terceiraOpcao
      : null);

  const headline = leader
    ? locale === 'en-US'
      ? `Your profile scored ${score}/100 (${verdict}) led by subcategory ${leader.visa.codigo} — ${leaderName}.`
      : `Tu perfil alcanzó ${score}/100 (${verdict}) liderado por la subcategoría ${leader.visa.codigo} — ${leaderName}.`
    : locale === 'en-US'
      ? `Your profile scored ${score}/100 (${verdict}) and requires additional classification validation.`
      : `Tu perfil alcanzó ${score}/100 (${verdict}) y requiere validación complementaria de encuadre.`;

  let whyLeaderWon =
    locale === 'en-US'
      ? 'Review complementary details with an advisor to break the tie and select the most advantageous subcategory.'
      : 'Revisa los parámetros complementarios con el asesor para definir la subcategoría más conveniente.';

  if (leader && runnerUp) {
    const runnerName = localizeSermigRouteName(runnerUp.visa.codigo, runnerUp.visa.nomePortugues, locale);
    const lScore = Math.round(leader.nota);
    const rScore = Math.round(runnerUp.nota);
    const diff = lScore - rScore;
    if (diff > 0) {
      whyLeaderWon =
        locale === 'en-US'
          ? `${leaderName} (${lScore} pts) outperformed ${runnerName} (${rScore} pts) by ${diff} ${diff === 1 ? 'point' : 'points'} for your current profile (${locLabel}).`
          : `La vía ${leaderName} (${lScore} pts) superó a ${runnerName} (${rScore} pts) por ${diff} ${diff === 1 ? 'punto' : 'puntos'} de adherencia a tu perfil actual (${locLabel}).`;
    } else {
      whyLeaderWon =
        locale === 'en-US'
          ? `${leaderName} (${lScore} pts) takes legal priority over ${runnerName} (${rScore} pts) for your current situation (${locLabel}), offering the safest regulatory filing path.`
          : `La vía ${leaderName} (${lScore} pts) asume prioridad normativa sobre ${runnerName} (${rScore} pts) por tu situación actual (${locLabel}), ofreciendo el encuadre jurídicamente más seguro.`;
    }
  } else if (leader) {
    whyLeaderWon =
      locale === 'en-US'
        ? `${leaderName} best matches the legal requirements reported in your screening.`
        : `La vía ${leaderName} es la más adherente al conjunto de requisitos legales informados en tu evaluación.`;
  }

  const nextMoves: string[] = [];
  if (answers.localizacao === 'No Chile como turista' && !(answers.vinculoFamiliarChile && answers.vinculoFormalizado)) {
    nextMoves.push(
      locale === 'en-US'
        ? 'Plan a lawful departure from Chile to file your Temporary Residency from abroad under Law 21.325.'
        : 'Planifica una salida regular de Chile para postular tu Residencia Temporal desde el exterior conforme a la Ley Nº 21.325.',
    );
  }
  if (answers.passaporteStatus !== 'valido' || (answers.passaporteValidadeMeses ?? 24) < 12) {
    nextMoves.push(
      locale === 'en-US'
        ? 'Prioritize issuing or renewing your Brazilian passport before requesting short-validity certificates.'
        : 'Prioriza la emisión o renovación de tu pasaporte brasileño antes de solicitar certificados de vigencia corta.',
    );
  }
  if (result.flagsRisco.length > 0 || result.flagsRevisaoConsultor.length > 0) {
    nextMoves.push(
      locale === 'en-US'
        ? 'Gather receipts or dates for the flagged items for confidential review before filing with SERMIG.'
        : 'Reúne comprobantes o fechas de los puntos señalados para validación confidencial antes de enviar la solicitud a SERMIG.',
    );
  }
  if (nextMoves.length < 3) {
    nextMoves.push(
      locale === 'en-US'
        ? 'Organize civil certificates and Hague Apostilles first; issue the Federal Police Criminal Record last (60-day validity).'
        : 'Organiza primero certificados civiles y Apostilla de La Haya; emite los Antecedentes Penales de la Policía Federal al final (vigencia de 60 días).',
    );
  }
  if (nextMoves.length < 3) {
    nextMoves.push(
      locale === 'en-US'
        ? 'Use the "What if..." Simulator below to compare the practical impact of each decision on your Radar before your consultation.'
        : 'Usa el Simulador "¿Y si...?" abajo para comparar el impacto práctico de cada decisión en tu Radar antes de la reunión técnica.',
    );
  }
  if (nextMoves.length < 3) {
    nextMoves.push(
      locale === 'en-US'
        ? 'Align your filing window and passport validity with a D&M specialist before issuing certificates or booking flights.'
        : 'Alinea tu ventana de postulación y la vigencia del pasaporte con el especialista de D&M antes de emitir documentos o comprar pasajes.',
    );
  }

  return {
    headline,
    whyLeaderWon,
    topStrength: {
      ...brief.topStrength,
      note: localizeDimensionObservation(brief.topStrength.note, locale),
    },
    primaryBottleneck: brief.primaryBottleneck
      ? {
          ...brief.primaryBottleneck,
          note: localizeDimensionObservation(brief.primaryBottleneck.note, locale),
        }
      : null,
    smartNextMoves: nextMoves.slice(0, 3),
  };
}

function localizeJurisdictionText(j: PlainLegalRuleCard['jurisdicao'], locale: NonPtLocale): string {
  if (j === 'Brasil') return locale === 'en-US' ? 'Brazil' : 'Brasil';
  if (j === 'Mercosul') return locale === 'en-US' ? 'Mercosur' : 'Mercosur';
  if (j === 'Internacional') return locale === 'en-US' ? 'International' : 'Internacional';
  return 'Chile';
}

function localizeNormaText(norma: string, locale: NonPtLocale): string {
  if (locale === 'en-US') {
    return norma
      .replace(/Ley Nº/g, 'Law')
      .replace(/Decreto Nº/g, 'Decree')
      .replace(/Dec\./g, 'Decree')
      .replace(/Res\. CNJ Nº/g, 'CNJ Res.')
      .replace(/Lei Nº/g, 'Law')
      .replace(/Acordo de Previdência Brasil–Chile/g, 'Brazil–Chile Social Security Agreement')
      .replace(/Acordo Mercosul/g, 'Mercosur Agreement')
      .replace(/\(Apostila de Haia\)/g, '(Hague Apostille)')
      .replace(/\bArt\.\s*(\d+)º/g, 'Art. $1');
  }
  return norma
    .replace(/Acordo de Previdência Brasil–Chile/g, 'Acuerdo de Seguridad Social Brasil–Chile')
    .replace(/Acordo Mercosul/g, 'Acuerdo Mercosur')
    .replace(/\(Apostila de Haia\)/g, '(Apostilla de La Haya)')
    .replace(/Lei Nº/g, 'Ley Nº');
}

interface LocalizedPlainRule {
  tituloSimples: string;
  regraNaPratica: string;
  oQueFazer: string;
}

export function localizePlainLegalRules(
  rules: PlainLegalRuleCard[],
  answers: DiagnosticAnswers,
  locale: SiteLocale,
): Array<Omit<PlainLegalRuleCard, 'jurisdicao'> & { jurisdicao: string }> {
  if (!isNonPt(locale)) return rules;

  const enRules: Record<string, LocalizedPlainRule> = {
    ley21325_art69_dentro: {
      tituloSimples: 'Legal exception to apply from inside Chile',
      regraNaPratica:
        'Chilean law generally requires filing your first residency from outside Chile, but current residents or applicants with a direct family tie to a Chilean citizen or Permanent Resident may apply from within the country.',
      oQueFazer:
        'Document the family tie with apostilled certificates or keep your current residency valid before submitting.',
    },
    ley21325_art69_turista: {
      tituloSimples: 'Tourists in Chile cannot switch directly to residency',
      regraNaPratica:
        'Anyone entering as a tourist (Permanencia Transitoria, valid up to 90 days, extendable once for 90 days) must generally request their first Temporary Residency while outside Chile.',
      oQueFazer:
        'Do not let your tourist stay expire. Plan to file online on the SERMIG portal from outside Chile (or verify if a formal family-tie exception applies).',
    },
    ley21325_art69_exterior: {
      tituloSimples: '100% online application filed before leaving Brazil',
      regraNaPratica:
        'Chilean law states that the first Temporary Residency must be filed from outside Chile, fully online on the official SERMIG portal — no consulate visit required for initial submission.',
      oQueFazer:
        'Prepare your documents and file while still in Brazil so you can travel with legal certainty as soon as your Estampado Electrónico is approved.',
    },
    mercosul_acordo_residencia: {
      tituloSimples: 'Brazilians qualify for the streamlined Mercosur route',
      regraNaPratica:
        'Brazilian citizens can request Mercosur Residency without a prior job offer or large-asset proof, with the right to work lawfully in Chile upon approval.',
      oQueFazer:
        'Prioritize the Mercosur Subcategory when your goal is to live, work, launch a business, or relocate with family with less red tape.',
    },
    mercosul_dispensa_traducao: {
      tituloSimples: 'Sworn translation waived for Mercosur filings',
      regraNaPratica:
        'Public documents issued in Brazil in Portuguese (such as Federal Police background checks and birth or marriage certificates) are exempt from sworn translation when filing for Mercosur Residency at SERMIG.',
      oQueFazer:
        'You save on translation for the Mercosur visa, but still need the Hague Apostille. Translation remains mandatory for degree recognition, driver’s license exchange, or non-Mercosur subcategories.',
    },
    ds177_antecedentes_60d: {
      tituloSimples: 'Federal Police check expires in 60 days — issue it last',
      regraNaPratica:
        'SERMIG requires a criminal record certificate issued no more than 60 calendar days before filing, authenticated with a Hague Apostille (readable QR Code).',
      oQueFazer: answers.morouOutroPaisUltimos5Anos
        ? 'Since you lived in another country during the last 5 years, also obtain background checks from that country and request the Brazilian Federal Police check right before filing.'
        : 'Gather passport and civil certificates first; only issue the Federal Police check and Hague Apostille when you are ready to submit.',
    },
    ley21655_impedimentos: {
      tituloSimples: 'Irregular history or record requires technical review first',
      regraNaPratica:
        'Entering through an unauthorized border crossing, overstaying, prior refusal, expulsion, or a criminal record can trigger immediate rejection if filed without a prior strategy.',
      oQueFazer:
        'Do not file blindly or pay fees before checking your background certificate and PDI/SERMIG history with our team.',
    },
    ley21325_art40_menores: {
      tituloSimples: 'Minors under 18 are exempt from SERMIG visa fees',
      regraNaPratica:
        'Children under 18 apply as dependents (or linked applicants) legally exempt from SERMIG immigration fees and from criminal background certificates.',
      oQueFazer:
        'Obtain an apostilled full-text birth certificate and, if only one parent travels, a notarized and apostilled travel/residency authorization.',
    },
    ley21325_art74_dependentes: {
      tituloSimples: 'Spouse or partner can join with full work rights',
      regraNaPratica:
        'Under current Chilean law, adult dependents linked to the primary applicant receive residency with permission to work and study in Chile.',
      oQueFazer:
        'Prepare an updated, Hague-apostilled marriage certificate or public civil-union deed.',
    },
    ds296_prazos_pos_aprovacao: {
      tituloSimples: 'Deadlines you cannot miss: 5 business days, 90 days, and 30 days',
      regraNaPratica:
        'If SERMIG requests a document correction (subsanación), you have 5 business days to reply. After approval, you have up to 90 days to enter Chile and 30 days after arrival to request your ID Card (RUT).',
      oQueFazer:
        'Check your email weekly after filing and book your Chilean Registro Civil appointment within your first days after landing.',
    },
    ley21325_definitiva_janela: {
      tituloSimples: 'Mandatory 90-to-10-day window before expiration',
      regraNaPratica:
        'Temporary Residency extensions or Permanent Residency filings must be submitted between 90 and 10 days before the current visa expires. Permanent residents lose status after 2 consecutive years outside Chile.',
      oQueFazer:
        'Set a reminder 100 days before your current visa expires and keep proof of income/social contributions in Chile.',
    },
    dfl3_revalidacao_diploma: {
      tituloSimples: 'Brazilian degrees for regulated professions',
      regraNaPratica:
        'To practice regulated professions in Chile (such as Medicine, Law, Engineering, or Healthcare), you must recognize/revalidate your degree via Universidad de Chile or MINEDUC — with official translation and apostille.',
      oQueFazer:
        'If you plan to practice in a regulated field, bring your degree, academic transcript, and course syllabi apostilled in Brazil.',
    },
    dec6976_previdencia: {
      tituloSimples: 'Your Brazilian INSS years count toward Chile',
      regraNaPratica:
        'The bilateral Brazil–Chile social security treaty lets you combine Brazilian INSS contribution periods with Chile’s pension system (AFP) without losing benefits.',
      oQueFazer:
        'Download your updated CNIS contribution statement from Meu INSS before relocating.',
    },
    dec9313_cnh_chile: {
      tituloSimples: 'Exchange your Brazilian CNH without retaking driving school',
      regraNaPratica:
        'Once you receive your Chilean RUT, you can exchange a valid Brazilian driver’s license (categories A and B) directly at your local Municipalidad by taking only medical/psychotechnical exams.',
      oQueFazer:
        'Before moving, bring your valid physical CNH and an apostilled DETRAN driving record (with official translation if required by the municipality).',
    },
    lgpd_privacidade: {
      tituloSimples: 'Your data is protected and used solely for this diagnostic',
      regraNaPratica:
        'All information entered here is used exclusively to classify your immigration profile and generate your relocation plan, with no unauthorized sharing.',
      oQueFazer:
        'You can export, edit, or clear your local diagnostic at any time.',
    },
  };

  const esRules: Record<string, LocalizedPlainRule> = {
    ley21325_art69_dentro: {
      tituloSimples: 'Excepción legal para postular estando ya en Chile',
      regraNaPratica:
        'La regla general exige pedir la primera residencia fuera de Chile, pero quien ya es residente o tiene vínculo familiar directo con chileno o residente definitivo puede tramitar dentro del país.',
      oQueFazer:
        'Acredita el vínculo familiar con certificados apostillados o mantén tu residencia actual vigente antes de postular.',
    },
    ley21325_art69_turista: {
      tituloSimples: 'Turista en Chile no puede cambiar directo a residencia',
      regraNaPratica:
        'Quien ingresó como turista (Permanencia Transitoria, válida hasta 90 días y prorrogable 1 vez por otros 90) en regla general debe solicitar su primera Residencia Temporal desde fuera de Chile.',
      oQueFazer:
        'No dejes vencer tu plazo de turista. Planifica la postulación en el portal SERMIG desde fuera de Chile (o verifica si existe excepción por vínculo familiar formalizado).',
    },
    ley21325_art69_exterior: {
      tituloSimples: 'Solicitud 100% en línea hecha aún fuera de Chile',
      regraNaPratica:
        'La ley chilena dispone que la primera Residencia Temporal se solicite desde fuera de Chile, totalmente en línea en el portal oficial de SERMIG, sin acudir al consulado para el envío inicial.',
      oQueFazer:
        'Organiza tu documentación y postula aún desde Brasil para viajar con seguridad jurídica apenas se apruebe el Estampado Electrónico.',
    },
    mercosul_acordo_residencia: {
      tituloSimples: 'Brasileños tienen vía simplificada por el Acuerdo Mercosur',
      regraNaPratica:
        'Ciudadanos brasileños pueden solicitar la Residencia Mercosur sin oferta laboral previa ni acreditación de gran patrimonio, con derecho a trabajar legalmente desde su aprobación.',
      oQueFazer:
        'Prioriza la Subcategoría Mercosur cuando tu objetivo sea vivir, trabajar, emprender o mudarte en familia con menos burocracia.',
    },
    mercosul_dispensa_traducao: {
      tituloSimples: 'Exención de traducción jurada en la solicitud Mercosur',
      regraNaPratica:
        'Documentos públicos emitidos en Brasil en portugués (como antecedentes de la PF y certificados de nacimiento o matrimonio) están exentos de traducción jurada ante SERMIG para Residencia Mercosur.',
      oQueFazer:
        'Ahorras en traducción para la visa Mercosur, pero igualmente necesitas la Apostilla de La Haya. La traducción sigue siendo obligatoria para revalidar títulos, canjear CNH u otras subcategorías.',
    },
    ds177_antecedentes_60d: {
      tituloSimples: 'Antecedentes de la PF valen solo 60 días — emítelos al final',
      regraNaPratica:
        'SERMIG exige certificado de antecedentes penales emitido hace máximo 60 días corridos a la fecha de solicitud, autenticado con Apostilla de La Haya (código QR legible).',
      oQueFazer: answers.morouOutroPaisUltimos5Anos
        ? 'Como viviste en otro país en los últimos 5 años, tramita también los antecedentes de ese país y obtén la PF brasileña justo antes de postular.'
        : 'Reúne primero pasaporte y certificados civiles; solicita los antecedentes de la Policía Federal y la Apostilla de La Haya cuando estés listo para enviar.',
    },
    ley21655_impedimentos: {
      tituloSimples: 'Historial irregular o antecedentes exige revisión técnica previa',
      regraNaPratica:
        'Ingreso por paso no habilitado, plazo vencido, rechazo previo, expulsión o antecedentes penales pueden generar rechazo inmediato si se postula sin estrategia.',
      oQueFazer:
        'No postules a ciegas ni pagues tasas antes de revisar tu certificado de antecedentes y tu historial PDI/SERMIG con nuestro equipo.',
    },
    ley21325_art40_menores: {
      tituloSimples: 'Menores de 18 años están exentos de la tasa SERMIG',
      regraNaPratica:
        'Hijos menores de 18 años ingresan como dependientes (o titulares vinculados) con exención legal de las tasas migratorias de SERMIG y sin necesidad de certificado de antecedentes penales.',
      oQueFazer:
        'Prepara el certificado de nacimiento de texto íntegro apostillado y, si solo viaja uno de los padres, la autorización de viaje y residencia notariada y apostillada.',
    },
    ley21325_art74_dependentes: {
      tituloSimples: 'Cónyuge o pareja puede ir junto con derecho a trabajar',
      regraNaPratica:
        'Bajo la ley chilena vigente, dependientes mayores de edad vinculados al titular reciben residencia con permiso para trabajar y estudiar en Chile.',
      oQueFazer:
        'Ten a mano el certificado de matrimonio o escritura pública de unión civil actualizada y con Apostilla de La Haya.',
    },
    ds296_prazos_pos_aprovacao: {
      tituloSimples: 'Plazos clave: 5 días hábiles, 90 días y 30 días',
      regraNaPratica:
        'Si SERMIG solicita corrección documental (subsanación), tienes 5 días hábiles para responder. Tras la aprobación, hay hasta 90 días para entrar a Chile y 30 días desde la llegada para pedir tu Cédula (RUT).',
      oQueFazer:
        'Revisa tu correo todas las semanas tras postular y agenda el Registro Civil chileno apenas desembarques.',
    },
    ley21325_definitiva_janela: {
      tituloSimples: 'Ventana obligatoria de 90 a 10 días antes del vencimiento',
      regraNaPratica:
        'La prórroga de Residencia Temporal o solicitud de Residencia Definitiva debe enviarse entre 90 y 10 días antes del vencimiento actual. Quien tiene Definitiva la pierde tras más de 2 años seguidos fuera de Chile.',
      oQueFazer:
        'Configura una alerta 100 días antes del vencimiento y guarda comprobantes de ingresos/cotizaciones en Chile.',
    },
    dfl3_revalidacao_diploma: {
      tituloSimples: 'Título brasileño para profesiones reguladas',
      regraNaPratica:
        'Para ejercer profesiones reguladas en Chile (Medicina, Derecho, Ingeniería o Salud), es necesario reconocer o revalidar el título en Universidad de Chile o MINEDUC — con traducción oficial y apostilla.',
      oQueFazer:
        'Si trabajarás en un área regulada, trae título, concentración de notas y malla curricular apostillados desde Brasil.',
    },
    dec6976_previdencia: {
      tituloSimples: 'Tu tiempo de INSS en Brasil se suma en Chile',
      regraNaPratica:
        'El acuerdo bilateral Brasil–Chile permite sumar tus cotizaciones del INSS brasileño con el sistema previsional chileno (AFP) sin perder derechos.',
      oQueFazer:
        'Descarga tu extracto CNIS actualizado en Meu INSS antes de mudarte.',
    },
    dec9313_cnh_chile: {
      tituloSimples: 'Canje de la CNH brasileña sin rehacer escuela de conductores',
      regraNaPratica:
        'Después de obtener tu RUT chileno, puedes canjear tu CNH brasileña vigente (categorías A y B) directamente en la Municipalidad de tu comuna, rindiendo solo exámenes médicos/psicotécnicos.',
      oQueFazer:
        'Antes de viajar, lleva tu CNH física vigente y el Certificado de Prontuario de DETRAN apostillado (con traducción oficial si el municipio la exige).',
    },
    lgpd_privacidade: {
      tituloSimples: 'Tus datos están protegidos y se usan solo para este diagnóstico',
      regraNaPratica:
        'Toda la información entregada sirve exclusivamente para encuadrar tu perfil migratorio y generar tu plan de mudanza, sin compartirse indebidamente.',
      oQueFazer:
        'Puedes exportar, editar o borrar tu diagnóstico local en cualquier momento.',
    },
  };

  const map = locale === 'en-US' ? enRules : esRules;
  return rules.map((r) => {
    const t = map[r.id];
    return {
      ...r,
      norma: localizeNormaText(r.norma, locale),
      jurisdicao: localizeJurisdictionText(r.jurisdicao, locale),
      ...(t || {}),
    };
  });
}

export function localizeConsultancyPlan(
  modality: 'orientativa' | 'completa',
  plan: ConsultancyPlanSpec,
  locale: SiteLocale,
): Pick<ConsultancyPlanSpec, 'badgeLabel' | 'nome' | 'subtitulo' | 'inclui'> {
  if (!isNonPt(locale)) {
    return {
      badgeLabel: plan.badgeLabel,
      nome: plan.nome,
      subtitulo: plan.subtitulo,
      inclui: plan.inclui,
    };
  }
  if (modality === 'orientativa') {
    return locale === 'en-US'
      ? {
          badgeLabel: 'You file with our guidance',
          nome: 'Guided Consultancy',
          subtitulo: 'You lead your own filing with our specialized technical guidance',
          inclui: [
            'Full technical diagnostic and immigration strategy definition',
            'Personalized checklist in the exact order of document validity',
            'Technical review of your documents before you submit',
            'Video guidance sessions and Q&A inside the Client Portal',
            'Step-by-step guide so you can file on the SERMIG portal',
            'Access to the simplified Legal Library and template guides',
          ],
        }
      : {
          badgeLabel: 'Tú postulas con nuestra guía',
          nome: 'Asesoría Orientativa',
          subtitulo: 'Tú lideras tu postulación con nuestra orientación técnica especializada',
          inclui: [
            'Diagnóstico técnico completo y definición de estrategia migratoria',
            'Checklist personalizado en el orden exacto de vigencia documental',
            'Revisión técnica de los documentos antes de que postules',
            'Sesiones de orientación por video y dudas en el Portal del Cliente',
            'Guía paso a paso para realizar la postulación en el portal SERMIG',
            'Acceso a la Biblioteca Legal simplificada y modelos orientativos',
          ],
        };
  }
  return locale === 'en-US'
    ? {
        badgeLabel: 'We handle the entire process',
        nome: 'Full Consultancy',
        subtitulo: 'We manage your entire immigration process end to end',
        inclui: [
          'Everything in Guided Consultancy + full end-to-end execution by our team',
          'Complete dossier assembly for primary applicant and dependents',
          'Official SERMIG portal filing conducted by our specialists',
          'Active monitoring of deadlines, requests, and official notices',
          'Document thermometer, secure file vault, and 15-stage tracking',
          'Post-approval guidance: Estampado Electrónico, ID Card (RUT), and arrival',
        ],
      }
    : {
        badgeLabel: 'Gestionamos todo el proceso',
        nome: 'Asesoría Completa',
        subtitulo: 'Conducimos todo el proceso migratorio de principio a fin por ti',
        inclui: [
          'Todo lo de la Asesoría Orientativa + ejecución integral por nuestro equipo',
          'Armado completo de la carpeta del titular y dependientes',
          'Postulación oficial en SERMIG gestionada por nuestros especialistas',
          'Monitoreo activo de plazos, requerimientos y notificaciones oficiales',
          'Termómetro documental, bóveda de archivos y seguimiento en 15 etapas',
          'Orientación post-aprobación: Estampado Electrónico, Cédula (RUT) y llegada',
        ],
      };
}

export function localizeLegalizationMatrix(
  plan: DocumentLegalizationPlanSummary,
  isMercosulRoute: boolean,
  locale: SiteLocale,
) {
  if (!isNonPt(locale)) return plan;
  return {
    ...plan,
    resumoLegalTraducao: getLocalizedLegalizationSummary(
      isMercosulRoute,
      locale,
      plan.resumoLegalTraducao,
    ),
    itens: plan.itens.map((docItem) => {
      const copy = getLocalizedCatalogItemCopy(docItem, locale);
      return {
        ...docItem,
        nome: copy.nome,
        orgaoEmissor: copy.orgaoEmissor,
        validadeResumo: copy.validadeResumo,
        fundamentoLegal: copy.fundamentoLegal,
        apostilaLabel: getLocalizedApostilaLabel(docItem.exigeApostila, locale, docItem.apostilaLabel),
        traducaoLabel: getLocalizedTraducaoLabel(docItem.exigeTraducao, locale, docItem.traducaoLabel),
      };
    }),
  };
}

function localizeDependentObservation(raw: string, locale: NonPtLocale): string {
  let out = raw;
  if (locale === 'en-US') {
    out = out
      .replace(/(\d+)\s+anos\s+\(Menor de 18 anos \((\d+)\s+anos?\)\)\./g, '$1 years old (Minor under 18).')
      .replace(/(\d+)\s+anos\s+\(Data de nascimento pendente\)\./g, '$1 years old (Birth date pending).')
      .replace(/(\d+)\s+anos\s+\(Filho\(a\) com deficiência — elegível sem limite etário \((\d+) anos\)\)\./g, '$1 years old (Child with disability — eligible without age limit).')
      .replace(/(\d+)\s+anos\s+\(Filho\(a\) estudante 18–24 anos \((\d+) anos\)\)\./g, '$1 years old (Student child 18–24).')
      .replace(/(\d+)\s+anos\s+\(Filho\(a\) 25\+ anos — Rota Titular \((\d+) anos\)\)\./g, '$1 years old (Child 25+ — Primary Applicant route).')
      .replace(/(\d+)\s+anos\s+\(Filho\(a\) 18–24 não estudante \((\d+) anos\)\)\./g, '$1 years old (Non-student child 18–24).')
      .replace(/(\d+)\s+anos\s+\(Cônjuge \/ Companheiro\(a\) \((\d+) anos\)\)\./g, '$1 years old (Spouse / Partner).')
      .replace(/(\d+)\s+anos\s+\(Pai \/ Mãe dependente \((\d+) anos\)\)\./g, '$1 years old (Dependent parent).')
      .replace(/(\d+)\s+anos\s+\(Adulto dependente \((\d+) anos\)\)\./g, '$1 years old (Adult dependent).')
      .replace('Responsável pelo protocolo principal e comprovação de vínculo familiar.', 'Responsible for the main filing and proving family ties.')
      .replace('Postulante principal do processo familiar consolidado.', 'Primary applicant for the consolidated family filing.')
      .replace(
        'Avaliar pedido conjunto vinculado ao titular com certidões apostiladas (informe a data de nascimento de cada dependente para regras etárias exatas).',
        'Evaluate a linked joint filing with apostilled certificates (provide each dependent’s birth date for exact age rules).',
      )
      .replace(
        'Informe a data de nascimento para definir automaticamente se há isenção de antecedentes criminais (< 18 anos), exigência de autorização parental ou comprovação estudantil (18 a 24 anos — Art. 74, Ley Nº 21.325).',
        'Provide birth date to automatically check background-check exemption (< 18), parental authorization, or student proof (ages 18–24 — Art. 74, Law 21.325).',
      )
      .replace(
        'Menor de 18 anos é isento de Certificado de Antecedentes Criminais da Polícia Federal no SERMIG. Exige certidão de nascimento apostilada (60 dias) e documentação de poder familiar / autorização de viagem e residência quando aplicável.',
        'Minors under 18 are exempt from Federal Police criminal background checks at SERMIG. Requires an apostilled birth certificate (60 days) and custody/travel-residency authorization when applicable.',
      )
      .replace(
        'Pelo Art. 74 da Ley Nº 21.325, filhos com deficiência devidamente certificada podem ser enquadrados como dependentes sem limite de idade. Exige laudo/certificado oficial de deficiência apostilado, certidão de nascimento apostilada e Antecedentes Criminais PF (60 dias).',
        'Under Art. 74 of Law 21.325, children with certified disabilities may qualify as dependents with no age limit. Requires an apostilled disability certificate, apostilled birth certificate, and Federal Police background check (60 days).',
      )
      .replace(
        'Pelo Art. 74 da Ley Nº 21.325, filhos solteiros entre 18 e 24 anos podem ser enquadrados como dependentes desde que comprovem vínculo estudantil em instituição reconhecida e dependência econômica (habilitados a trabalhar conforme Art. 74). Exige Antecedentes Criminais PF apostilados (validade 60 dias).',
        'Under Art. 74 of Law 21.325, unmarried children ages 18–24 qualify as dependents with proof of enrollment at a recognized institution and financial dependence (permitted to work under Art. 74). Requires apostilled Federal Police background check (60-day validity).',
      )
      .replace(
        'Dependente adulto (≥ 18 anos): exige Antecedentes Criminais da Polícia Federal apostilados (validade 60 dias), certidão de casamento ou união civil formalizada apostilada e declaração juramentada de expensas pelo titular.',
        'Adult dependent (18+): requires apostilled Federal Police background check (60-day validity), apostilled marriage or civil-union certificate, and notarized affidavit of support by the primary applicant.',
      )
      .replace(
        'Ascendente (Pai/Mãe ≥ 18 anos): exige Antecedentes Criminais da PF apostilados (60 dias), certidão de nascimento do titular comprovando filiação apostilada e comprovação de dependência econômica / declaração de expensas (Art. 74, Ley Nº 21.325).',
        'Dependent parent (18+): requires apostilled Federal Police background check (60 days), primary applicant’s apostilled birth certificate proving lineage, and proof of financial dependence / affidavit of support (Art. 74, Law 21.325).',
      )
      .replace(
        'Adulto (≥ 18 anos): exige Antecedentes Criminais da PF apostilados (validade 60 dias) e comprovação documental do vínculo e dependência perante o SERMIG.',
        'Adult (18+): requires apostilled Federal Police background check (60-day validity) and documentary proof of family tie and dependence for SERMIG.',
      )
      .replace(/Atenção:/g, 'Note:');
  } else {
    out = out
      .replace(/(\d+)\s+anos\s+\(Menor de 18 anos \((\d+)\s+anos?\)\)\./g, '$1 años (Menor de 18 años).')
      .replace(/(\d+)\s+anos\s+\(Data de nascimento pendente\)\./g, '$1 años (Fecha de nacimiento pendiente).')
      .replace(/(\d+)\s+anos\s+\(Filho\(a\) com deficiência — elegível sem limite etário \((\d+) anos\)\)\./g, '$1 años (Hijo/a con discapacidad — elegible sin límite de edad).')
      .replace(/(\d+)\s+anos\s+\(Filho\(a\) estudante 18–24 anos \((\d+) anos\)\)\./g, '$1 años (Hijo/a estudiante 18–24 años).')
      .replace(/(\d+)\s+anos\s+\(Filho\(a\) 25\+ anos — Rota Titular \((\d+) anos\)\)\./g, '$1 años (Hijo/a 25+ — Vía Titular).')
      .replace(/(\d+)\s+anos\s+\(Filho\(a\) 18–24 não estudante \((\d+) anos\)\)\./g, '$1 años (Hijo/a 18–24 no estudiante).')
      .replace(/(\d+)\s+anos\s+\(Cônjuge \/ Companheiro\(a\) \((\d+) anos\)\)\./g, '$1 años (Cónyuge / Pareja).')
      .replace(/(\d+)\s+anos\s+\(Pai \/ Mãe dependente \((\d+) anos\)\)\./g, '$1 años (Padre / Madre dependiente).')
      .replace(/(\d+)\s+anos\s+\(Adulto dependente \((\d+) anos\)\)\./g, '$1 años (Adulto dependiente).')
      .replace('Responsável pelo protocolo principal e comprovação de vínculo familiar.', 'Responsable de la postulación principal y acreditación del vínculo familiar.')
      .replace('Postulante principal do processo familiar consolidado.', 'Postulante principal del proceso familiar consolidado.')
      .replace(
        'Avaliar pedido conjunto vinculado ao titular com certidões apostiladas (informe a data de nascimento de cada dependente para regras etárias exatas).',
        'Evaluar solicitud conjunta vinculada al titular con certificados apostillados (indica la fecha de nacimiento de cada dependiente para reglas etarias exactas).',
      )
      .replace(
        'Informe a data de nascimento para definir automaticamente se há isenção de antecedentes criminais (< 18 anos), exigência de autorização parental ou comprovação estudantil (18 a 24 anos — Art. 74, Ley Nº 21.325).',
        'Indica la fecha de nacimiento para definir automáticamente la exención de antecedentes (< 18 años), autorización parental o acreditación estudiantil (18 a 24 años — Art. 74, Ley Nº 21.325).',
      )
      .replace(
        'Menor de 18 anos é isento de Certificado de Antecedentes Criminais da Polícia Federal no SERMIG. Exige certidão de nascimento apostilada (60 dias) e documentação de poder familiar / autorização de viagem e residência quando aplicável.',
        'Los menores de 18 años están exentos de Antecedentes Penales de la Policía Federal en SERMIG. Exige certificado de nacimiento apostillado (60 días) y autorización de viaje y residencia cuando corresponda.',
      )
      .replace(
        'Pelo Art. 74 da Ley Nº 21.325, filhos com deficiência devidamente certificada podem ser enquadrados como dependentes sem limite de idade. Exige laudo/certificado oficial de deficiência apostilado, certidão de nascimento apostilada e Antecedentes Criminais PF (60 dias).',
        'Según el Art. 74 de la Ley Nº 21.325, hijos con discapacidad certificada califican como dependientes sin límite de edad. Exige certificado oficial de discapacidad apostillado, nacimiento apostillado y Antecedentes PF (60 días).',
      )
      .replace(
        'Pelo Art. 74 da Ley Nº 21.325, filhos solteiros entre 18 e 24 anos podem ser enquadrados como dependentes desde que comprovem vínculo estudantil em instituição reconhecida e dependência econômica (habilitados a trabalhar conforme Art. 74). Exige Antecedentes Criminais PF apostilados (validade 60 dias).',
        'Según el Art. 74 de la Ley Nº 21.325, hijos solteros de 18 a 24 años califican como dependientes acreditando estudios en institución reconocida y dependencia económica (habilitados a trabajar). Exige Antecedentes PF apostillados (60 días).',
      )
      .replace(
        'Dependente adulto (≥ 18 anos): exige Antecedentes Criminais da Polícia Federal apostilados (validade 60 dias), certidão de casamento ou união civil formalizada apostilada e declaração juramentada de expensas pelo titular.',
        'Dependiente adulto (≥ 18 años): exige Antecedentes Penales de la Policía Federal apostillados (60 días), certificado de matrimonio o unión civil formalizada apostillado y declaración jurada de expensas.',
      )
      .replace(
        'Ascendente (Pai/Mãe ≥ 18 anos): exige Antecedentes Criminais da PF apostilados (60 dias), certidão de nascimento do titular comprovando filiação apostilada e comprovação de dependência econômica / declaração de expensas (Art. 74, Ley Nº 21.325).',
        'Ascendiente (Padre/Madre ≥ 18 años): exige Antecedentes PF apostillados (60 días), certificado de nacimiento del titular apostillado y acreditación de dependencia económica / expensas (Art. 74, Ley Nº 21.325).',
      )
      .replace(
        'Adulto (≥ 18 anos): exige Antecedentes Criminais da PF apostilados (validade 60 dias) e comprovação documental do vínculo e dependência perante o SERMIG.',
        'Adulto (≥ 18 años): exige Antecedentes PF apostillados (60 días) y respaldo documental del vínculo y dependencia ante SERMIG.',
      )
      .replace(/Atenção:/g, 'Atención:');
  }
  return out;
}

export function localizeFamilyMemberDiagnosis(
  member: NonNullable<DiagnosticResult['diagnosticoPorPessoa']>[number],
  locale: SiteLocale,
) {
  if (!isNonPt(locale)) return member;

  const roleMap: Record<string, { en: string; es: string }> = {
    Titular: { en: 'Primary Applicant', es: 'Titular' },
    Dependente: { en: 'Dependent', es: 'Dependiente' },
    'Cônjuge': { en: 'Spouse', es: 'Cónyuge' },
    'Companheiro(a)': { en: 'Partner', es: 'Pareja' },
    'Filho(a)': { en: 'Child', es: 'Hijo/a' },
    'Enteado(a)': { en: 'Stepchild', es: 'Hijastro/a' },
    'Pai/Mãe': { en: 'Parent', es: 'Padre/Madre' },
    'Dependente familiar': { en: 'Family dependent', es: 'Dependiente familiar' },
    Familiar: { en: 'Relative', es: 'Familiar' },
    Outro: { en: 'Other', es: 'Otro' },
  };

  const mapRole = (v: string) => {
    const hit = roleMap[v];
    return hit ? (locale === 'en-US' ? hit.en : hit.es) : v;
  };

  let subcat = member.subcategoriaIndicada;
  const codeMatch = subcat.match(/^([A-Z0-9]+)\s+[–-]\s+(.*)$/);
  if (subcat === 'DEP (Dependente do Titular) ou 15 – Mercosul próprio' || subcat === 'DEP (Dependente) ou 15 – Mercosul próprio') {
    subcat =
      locale === 'en-US'
        ? 'DEP (Primary Applicant Dependent) or 15 – Own Mercosur'
        : 'DEP (Dependiente del Titular) o 15 – Mercosur propio';
  } else if (subcat === 'DEP – Dependente vinculado ao Titular') {
    subcat =
      locale === 'en-US'
        ? 'DEP – Dependent linked to Primary Applicant'
        : 'DEP – Dependiente vinculado al Titular';
  } else if (subcat === '15 – Mercosul próprio (Titular independente)') {
    subcat =
      locale === 'en-US'
        ? '15 – Own Mercosur (Independent primary applicant)'
        : '15 – Mercosur propio (Titular independiente)';
  } else if (subcat.startsWith('Protocolo próprio')) {
    subcat =
      locale === 'en-US'
        ? 'Own filing (Independent applicant — not eligible as dependent)'
        : 'Postulación propia (Titular independiente — no elegible como dependiente)';
  } else if (codeMatch) {
    subcat = `${codeMatch[1]} – ${localizeSermigRouteName(codeMatch[1], codeMatch[2], locale)}`;
  }

  return {
    ...member,
    papel: mapRole(member.papel) as typeof member.papel,
    parentesco: mapRole(member.parentesco),
    subcategoriaIndicada: subcat,
    observacao: localizeDependentObservation(member.observacao, locale),
    documentosEspecificos: member.documentosEspecificos.map((doc) => {
      if (doc === 'Passaporte vigente') return locale === 'en-US' ? 'Valid passport' : 'Pasaporte vigente';
      if (doc === 'Certidão Nascimento/Casamento') {
        return locale === 'en-US' ? 'Birth/Marriage Certificate' : 'Certificado de Nacimiento/Matrimonio';
      }
      if (doc === 'Antecedentes PF (60d)') {
        return locale === 'en-US' ? 'Federal Police Background Check (60d)' : 'Antecedentes PF (60d)';
      }
      if (doc === 'Certidão de parentesco apostilada e traduzida') {
        return locale === 'en-US'
          ? 'Apostilled and translated family-tie certificate'
          : 'Certificado de parentesco apostillado y traducido';
      }
      return localizeSermigDocumentName(doc, locale);
    }),
  };
}

export function localizeLegalDisclaimer(raw: string | undefined, locale: SiteLocale): string {
  const val = (raw || '').trim();
  if (!isNonPt(locale) || !val) return val;

  if (val === DEFAULT_AVISO_LEGAL) {
    return locale === 'en-US'
      ? 'The information and tools on this platform support immigration-process tracking and do not replace an individualized case assessment. Rules and timelines are subject to updates by SERMIG.'
      : 'La información y las herramientas de esta plataforma apoyan el seguimiento del proceso migratorio y no sustituyen el análisis individualizado de cada caso. Normas y plazos están sujetos a actualizaciones por parte de SERMIG.';
  }
  return val;
}
