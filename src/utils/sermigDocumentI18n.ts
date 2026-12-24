import type { SiteLocale } from './i18n';

interface LocalizedDocName {
  en: string;
  es: string;
}

const SERMIG_DOCUMENT_NAME_MAP: Record<string, LocalizedDocName> = {
  'Autorização de Viagem e Residência assinada por ambos os pais (Apostilada)': {
    en: 'Travel & Residency Authorization signed by both parents (Apostilled)',
    es: 'Autorización de Viaje y Residencia firmada por ambos padres (Apostillada)',
  },
  'Autorização de Viagem e Residência para Menor com firma reconhecida (Apostilada)': {
    en: 'Notarized Travel & Residency Authorization for Minor (Apostilled)',
    es: 'Autorización de Viaje y Residencia para Menor con firma notariada (Apostillada)',
  },
  'Autorização de residência/viagem de menor apostilada (ou sentença de guarda unilateral)': {
    en: 'Apostilled minor travel/residency authorization (or sole custody ruling)',
    es: 'Autorización de residencia/viaje de menor apostillada (o sentencia de tuición unilateral)',
  },
  'Carta de convite/vínculo corporativo, prova de cargo executivo e Antecedentes PF apostilados': {
    en: 'Corporate assignment letter, proof of executive role, and apostilled Federal Police clearance',
    es: 'Carta de traslado/vínculo corporativo, prueba de cargo ejecutivo y antecedentes apostillados',
  },
  'Carta de respaldo de entidade religiosa reconhecida no Chile + Antecedentes PF apostilados': {
    en: 'Endorsement letter from recognized religious entity in Chile + apostilled Federal Police clearance',
    es: 'Carta de respaldo de entidad religiosa reconocida en Chile + antecedentes apostillados',
  },
  'Certidão comprobatória de vínculo familiar (Apostilada)': {
    en: 'Family tie certificate (Apostilled)',
    es: 'Certificado acreditativo de vínculo familiar (Apostillado)',
  },
  'Certidão de Casamento ou Nascimento do dependente apostilada': {
    en: 'Dependent marriage or birth certificate (Apostilled)',
    es: 'Certificado de matrimonio o nacimiento del dependiente (Apostillado)',
  },
  'Certidão de Casamento ou União Civil formalizada (Apostilada)': {
    en: 'Marriage or registered civil union certificate (Apostilled)',
    es: 'Certificado de matrimonio o unión civil formalizada (Apostillado)',
  },
  'Certidão de Casamento, União Civil ou Nascimento apostilada': {
    en: 'Marriage, civil union, or birth certificate (Apostilled)',
    es: 'Certificado de matrimonio, unión civil o nacimiento (Apostillado)',
  },
  'Certidão de Nascimento do Titular comprovando filiação (Apostilada)': {
    en: 'Primary applicant birth certificate proving parentage (Apostilled)',
    es: 'Certificado de nacimiento del titular acreditando filiación (Apostillado)',
  },
  'Certidão de Nascimento em 2ª via atualizada (Apostilada)': {
    en: 'Updated certified copy of birth certificate (Apostilled)',
    es: 'Certificado de nacimiento actualizado en segunda copia (Apostillado)',
  },
  'Certidão de Nascimento ou Casamento atualizada (apostilada)': {
    en: 'Updated birth or marriage certificate (Apostilled)',
    es: 'Certificado de nacimiento o matrimonio actualizado (Apostillado)',
  },
  'Certidão de Nascimento': {
    en: 'Birth certificate',
    es: 'Certificado de nacimiento',
  },
  'Certidão de Antecedentes Criminais PF': {
    en: 'Federal Police criminal background certificate',
    es: 'Certificado de antecedentes penales (Policía Federal)',
  },
  'Certificado de Antecedentes Criminais (PF) apostilado': {
    en: 'Federal Police criminal background certificate (Apostilled)',
    es: 'Certificado de antecedentes penales (PF) apostillado',
  },
  'Certificado de Antecedentes Criminais (PF) apostilado — dependente maior de 18 anos': {
    en: 'Apostilled Federal Police background certificate — dependent aged 18+',
    es: 'Certificado de antecedentes penales (PF) apostillado — dependiente mayor de 18 años',
  },
  'Certificado de Antecedentes Criminais (Polícia Federal)': {
    en: 'Federal Police criminal background certificate',
    es: 'Certificado de antecedentes penales (Policía Federal)',
  },
  'Certificado de Antecedentes Criminais (Polícia Federal) Apostilado': {
    en: 'Federal Police criminal background certificate (Apostilled)',
    es: 'Certificado de antecedentes penales (Policía Federal) apostillado',
  },
  'Certificado de Antecedentes Criminais (Polícia Federal) apostilado': {
    en: 'Federal Police criminal background certificate (Apostilled)',
    es: 'Certificado de antecedentes penales (Policía Federal) apostillado',
  },
  'Certificado de Matrícula / Estudos em Instituição Reconhecida + Declaração de Solteiro(a)': {
    en: 'Enrollment certificate at accredited institution + single-status declaration',
    es: 'Certificado de matrícula/estudios en institución reconocida + declaración de soltería',
  },
  'Certificado de Viajes (PDI) — comprovação de permanência no Chile': {
    en: 'PDI Travel Certificate — proof of stay in Chile',
    es: 'Certificado de Viajes (PDI) — acreditación de permanencia en Chile',
  },
  'Certificado de instituição médica acreditada no Chile e comprovação de cobertura de custos': {
    en: 'Certificate from accredited Chilean medical institution and proof of cost coverage',
    es: 'Certificado de institución médica acreditada en Chile y cobertura de costos',
  },
  'Certificado de matrícula ou carta de aceitação oficial': {
    en: 'Official enrollment certificate or acceptance letter',
    es: 'Certificado de matrícula o carta de aceptación oficial',
  },
  'Comprovante de continuidade dos requisitos da subcategoria vigente': {
    en: 'Proof of continued compliance with current subcategory requirements',
    es: 'Acreditación de continuidad de requisitos de la subcategoría vigente',
  },
  'Comprovante de matrícula estudantil e estado civil solteiro (filhos de 18 a 24 anos)': {
    en: 'Student enrollment and single-status proof (children aged 18–24)',
    es: 'Certificado de matrícula estudiantil y estado civil soltero (hijos de 18 a 24 años)',
  },
  'Comprovante de pagamento de direitos migratórios (SERMIG)': {
    en: 'SERMIG immigration fee payment receipt',
    es: 'Comprobante de pago de derechos migratorios (SERMIG)',
  },
  'Comprovante de pagamento de taxa de prorrogação SERMIG': {
    en: 'SERMIG extension fee payment receipt',
    es: 'Comprobante de pago de tasa de prórroga SERMIG',
  },
  'Comprovantes de aposentadoria ou renda passiva recorrente apostilados': {
    en: 'Apostilled pension or recurring passive income statements',
    es: 'Comprobantes de jubilación o renta pasiva recurrente apostillados',
  },
  'Comprovação de atividade lícita e meios de subsistência (AFP / SII / Contrato)': {
    en: 'Proof of lawful activity and livelihood (AFP / SII / Contract)',
    es: 'Acreditación de actividad lícita y medios de subsistencia (AFP / SII / Contrato)',
  },
  'Comprovação de meios econômicos e taxa única de prorrogação (USD 100)': {
    en: 'Proof of financial means and single extension fee (USD 100)',
    es: 'Acreditación de medios económicos y tasa única de prórroga (USD 100)',
  },
  'Comprovação de solvência econômica ou bolsa de estudos': {
    en: 'Proof of financial solvency or scholarship',
    es: 'Acreditación de solvencia económica o beca de estudios',
  },
  'Contrato de trabalho assinado em cartório chileno (Notaría)': {
    en: 'Employment contract signed before a Chilean notary (Notaría)',
    es: 'Contrato de trabajo firmado ante notaría chilena (Notaría)',
  },
  'Declaração Juramentada de Expensas / Sustento Econômico pelo Titular': {
    en: 'Sworn Affidavit of Financial Support by Primary Applicant',
    es: 'Declaración jurada de expensas / sustento económico del titular',
  },
  'Documentação comprobatória da nova subcategoria pleiteada': {
    en: 'Supporting documentation for the requested new subcategory',
    es: 'Documentación acreditativa de la nueva subcategoría solicitada',
  },
  'Documento de identidade/passaporte e comprovantes do enquadramento humanitário': {
    en: 'ID/passport and supporting evidence for humanitarian grounds',
    es: 'Documento de identidad/pasaporte y respaldos humanitarios',
  },
  'Documento de identidade/passaporte e ofício ou resolução da Gendarmería de Chile': {
    en: 'ID/passport and official notice or resolution from Gendarmería de Chile',
    es: 'Documento de identidad/pasaporte y oficio o resolución de Gendarmería de Chile',
  },
  'Documento de identidade/passaporte e resolução ou sentença de Tribunal de Justiça chileno': {
    en: 'ID/passport and Chilean court order or judgment',
    es: 'Documento de identidad/pasaporte y resolución o sentencia judicial chilena',
  },
  'Fotografia digital colorida (fundo branco padrão SERMIG)': {
    en: 'Color digital photo (white background, SERMIG standard)',
    es: 'Fotografía digital a color (fondo blanco, estándar SERMIG)',
  },
  'Fotografia digital recente (fundo branco, padrão SERMIG)': {
    en: 'Recent digital photo (white background, SERMIG standard)',
    es: 'Fotografía digital reciente (fondo blanco, estándar SERMIG)',
  },
  'Laudo / Certificado Oficial de Deficiência (Apostilado)': {
    en: 'Official disability medical certificate (Apostilled)',
    es: 'Certificado médico oficial de discapacidad (Apostillado)',
  },
  'Pagamento de direitos migratórios de Residência Definitiva (USD 100 ref.)': {
    en: 'Permanent Residency fee payment (USD 100 ref.)',
    es: 'Pago de derechos migratorios de Residencia Definitiva (USD 100 ref.)',
  },
  'Passaporte / RG válido e Tarjeta Única Migratoria (PDI)': {
    en: 'Valid passport/ID and PDI Tourist Entry Card (TUM)',
    es: 'Pasaporte / documento válido y Tarjeta Única Migratoria (PDI)',
  },
  'Passaporte do Titular': {
    en: 'Primary applicant passport',
    es: 'Pasaporte del titular',
  },
  'Passaporte vigente e Cédula de Identidade chilena (RUT)': {
    en: 'Valid passport and Chilean National ID (RUT)',
    es: 'Pasaporte vigente y Cédula de Identidad chilena (RUT)',
  },
  'Passaporte vigente, comprovante do protocolo anterior e documento da alteração': {
    en: 'Valid passport, prior filing receipt, and supporting change document',
    es: 'Pasaporte vigente, comprobante del trámite anterior y respaldo del cambio',
  },
  'Passaporte válido': {
    en: 'Valid passport',
    es: 'Pasaporte válido',
  },
  'Passaporte válido (mínimo 1 ano de vigência)': {
    en: 'Valid passport (minimum 1-year validity)',
    es: 'Pasaporte válido (mínimo 1 año de vigencia)',
  },
  'Passaporte válido (mínimo 1 ano)': {
    en: 'Valid passport (minimum 1 year)',
    es: 'Pasaporte válido (mínimo 1 año)',
  },
  'Passaporte válido (página de dados pessoais)': {
    en: 'Valid passport (biographical data page)',
    es: 'Pasaporte válido (página de datos personales)',
  },
  'Passaporte válido (vigência mínima de 1 ano para pedido do exterior)': {
    en: 'Valid passport (minimum 1-year validity for filing from abroad)',
    es: 'Pasaporte válido (vigencia mínima de 1 año para solicitud desde el exterior)',
  },
  'Passaporte válido do dependente': {
    en: 'Dependent valid passport',
    es: 'Pasaporte válido del dependiente',
  },
  'Passaporte válido e Cédula de Identidade chilena (RUT) vigente': {
    en: 'Valid passport and valid Chilean ID (RUT)',
    es: 'Pasaporte válido y Cédula de Identidad chilena (RUT) vigente',
  },
  'Passaporte válido e Estampado / Cédula da Residência Temporal vigente': {
    en: 'Valid passport and current Temporary Residency stamp / ID card',
    es: 'Pasaporte válido y Estampado / Cédula de Residencia Temporal vigente',
  },
  'Passaporte válido, Antecedentes PF apostilados e prova de enquadramento no tratado': {
    en: 'Valid passport, apostilled criminal clearance, and proof of treaty eligibility',
    es: 'Pasaporte válido, antecedentes apostillados y prueba de acogida al tratado',
  },
  'Passaporte válido, comprovante da antiga Residência Definitiva e Antecedentes PF apostilados': {
    en: 'Valid passport, prior Permanent Residency proof, and apostilled criminal clearance',
    es: 'Pasaporte válido, respaldo de antigua Residencia Definitiva y antecedentes apostillados',
  },
  'Passaporte válido, oferta formal de trabalho sazonal e Antecedentes PF apostilados': {
    en: 'Valid passport, formal seasonal job offer, and apostilled criminal clearance',
    es: 'Pasaporte válido, oferta formal de trabajo de temporada y antecedentes apostillados',
  },
  'Prazo Limite de Entrada no Chile (Estampado Electrónico 90d)': {
    en: 'Entry deadline into Chile (Estampado Electrónico 90d)',
    es: 'Plazo límite de ingreso a Chile (Estampado Electrónico 90d)',
  },
  'Projeto de investimento e comprovação de origem lícita do capital': {
    en: 'Investment plan and proof of lawful origin of funds',
    es: 'Proyecto de inversión y acreditación del origen lícito del capital',
  },
  'Sentença de Guarda Exclusiva ou Certidão de Óbito do outro genitor (Apostilada)': {
    en: 'Sole custody court order or other parent death certificate (Apostilled)',
    es: 'Sentencia de tuición exclusiva o certificado de defunción del otro progenitor (Apostillado)',
  },
};

const LOWERCASE_LOOKUP = new Map<string, LocalizedDocName>(
  Object.entries(SERMIG_DOCUMENT_NAME_MAP).map(([k, v]) => [k.trim().toLowerCase(), v]),
);

export function localizeSermigDocumentName(rawName: string, locale: SiteLocale): string {
  if (!rawName || locale === 'pt-BR') return rawName;
  const trimmed = rawName.trim();
  const exact = SERMIG_DOCUMENT_NAME_MAP[trimmed] || LOWERCASE_LOOKUP.get(trimmed.toLowerCase());
  if (exact) {
    return locale === 'en-US' ? exact.en : exact.es;
  }
  return rawName;
}
