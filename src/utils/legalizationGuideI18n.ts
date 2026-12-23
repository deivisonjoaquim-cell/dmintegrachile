import type { SiteLocale } from './i18n';
import type { EvaluatedDocumentLegalizationItem } from './documentLegalizationCatalog';

export interface LocalizedCatalogItemCopy {
  nome: string;
  orgaoEmissor: string;
  validadeResumo: string;
  observacaoPratica: string;
  fundamentoLegal: string;
}

const DOC_TRANSLATIONS_EN: Record<string, LocalizedCatalogItemCopy> = {
  doc_diploma_universitario: {
    nome: 'University Degree (Bachelor’s, Postgraduate, Master’s, or Doctorate)',
    orgaoEmissor: 'University / Higher Education Institution (MEC Brazil)',
    validadeResumo: 'No fixed expiration',
    observacaoPratica: 'The Decree 5.852/2006 translation waiver applies to SERMIG immigration filings, NOT academic recognition at Universidad de Chile/MINEDUC. Apostille it in Brazil before departing.',
    fundamentoLegal: 'Hague Convention (CNJ Res. 228; Chile CPC Arts. 345/345 bis) · DFL 3/2006 Art. 6 · Decree 5.518/2005 (Mercosur)',
  },
  doc_historico_ementa_superior: {
    nome: 'University Transcript & Course Syllabus (Malla Curricular)',
    orgaoEmissor: 'University Academic Registrar',
    validadeResumo: 'No fixed expiration',
    observacaoPratica: 'Required alongside the degree to revalidate regulated professions (Medicine/EUNACOM, Law, Engineering, Psychology, Nursing, Dentistry) or enroll in graduate school in Chile.',
    fundamentoLegal: 'Universidad de Chile Revalidation Regulation (DFL 3/2006) · CNJ Res. 228/2016 · Chile CPC Art. 345 bis',
  },
  doc_certificado_tecnico_curso: {
    nome: 'Technical Certificates, Specializations & Vocational Courses',
    orgaoEmissor: 'Technical Institution (SENAI, IF, MEC) or Certifier',
    validadeResumo: 'No fixed expiration',
    observacaoPratica: 'For accredited technical programs (SISTEC/MEC) tied to your career in Chile, apostilling in Brazil avoids having to return or issue a power of attorney later.',
    fundamentoLegal: 'Hague Convention (CNJ Res. 228/2016) · Chile CPC Arts. 345 and 345 bis',
  },
  doc_historico_escolar_basico: {
    nome: 'School Transcript & Transfer Certificate (Elementary / High School)',
    orgaoEmissor: 'School + State Department of Education (SEDUC)',
    validadeResumo: 'Issue upon completing the last school year',
    observacaoPratica: 'Essential to enroll minor children in Chile, request the IPE (Provisional School ID), and validate grade levels through Ayuda MINEDUC.',
    fundamentoLegal: 'Mercosur Educational Integration Protocol (Decree 2.726/1998) · MINEDUC Chile · CNJ Res. 228',
  },
  doc_conselho_classe: {
    nome: 'Professional License & Good-Standing Certificate (CRM, OAB, CREA, COREN, CRP, CRC)',
    orgaoEmissor: 'Regional/Federal Professional Council (Brazil)',
    validadeResumo: 'Usually 90 days for good-standing certificates',
    observacaoPratica: 'For healthcare and regulated professions in Chile, an apostilled and officially translated license good-standing certificate is commonly requested.',
    fundamentoLegal: 'Hague Convention (CNJ Res. 228/2016) · Superintendencia de Salud / Professional Associations (Chile)',
  },
  doc_carta_experiencia_contrato: {
    nome: 'Employment Reference Letters / Labor or Service Contract',
    orgaoEmissor: 'Employer (notarized signature or Chilean Notaría)',
    validadeResumo: '60 days if filed with SERMIG (Subcategory 02)',
    observacaoPratica: 'The Mercosur Visa (15) does not require a prior job offer. For a Work Visa (02), a contract with a Chilean employer must include immigration clauses and be signed at a Chilean Notaría.',
    fundamentoLegal: 'Supreme Decree 177/2022 (Subcategory 02) · Chile CPC Arts. 345 and 345 bis',
  },
  doc_certidao_nascimento: {
    nome: 'Birth Certificate (Recent 2nd Copy / Full-Text)',
    orgaoEmissor: 'Civil Registry Notary (Brazil)',
    validadeResumo: 'Up to 60 days for SERMIG filing (family tie)',
    observacaoPratica: 'Mandatory for dependent children (all ages), minors under 18, and civil registrations in Chile. Request a freshly issued copy to avoid rejection for age.',
    fundamentoLegal: 'Decree 5.852/2006 (Mercosur Translation Waiver) · D.S. 177/2022 · CNJ Res. 228/2016 · Chile CPC Art. 345 bis',
  },
  doc_certidao_casamento_auc: {
    nome: 'Marriage Certificate or Public Civil-Union Deed',
    orgaoEmissor: 'Civil Registry or Notary Public (Brazil)',
    validadeResumo: 'Up to 60 days on SERMIG filing date',
    observacaoPratica: 'Note: Chile recognizes civil unions formalized by public deed or civil registry equivalent to the Acuerdo de Unión Civil (AUC); informal private declarations are not accepted by SERMIG.',
    fundamentoLegal: 'Law 21.325 Art. 74 · D.S. 177/2022 · Decree 5.852/2006 · CNJ Res. 228/2016',
  },
  doc_sentenca_divorcio: {
    nome: 'Divorce Annotation on Marriage Certificate / Court Decree',
    orgaoEmissor: 'Civil Registry / State Court (Brazil)',
    validadeResumo: 'Updated certificate (ideally up to 90 days)',
    observacaoPratica: 'Important if your surname changed across IDs/degrees or if you plan to marry or register an AUC in Chile.',
    fundamentoLegal: 'Chile CPC Arts. 242–245 (Exequatur) and 345 bis · CNJ Res. 228/2016',
  },
  doc_autorizacao_menor_guarda: {
    nome: 'Minor Travel & Residency Authorization / Sole Custody Order',
    orgaoEmissor: 'Notary Public (Public Deed / Authenticated Signature) or Family Court',
    validadeResumo: 'Per stated validity window (issue recently)',
    observacaoPratica: 'Required whenever a child under 18 travels or applies for Chilean residency accompanied by only one parent (must expressly authorize permanent residency in Chile).',
    fundamentoLegal: 'Law 21.325 Arts. 28 and 74 · D.S. 177/2022 · Brazil ECA Arts. 83–85 · CNJ Res. 228/2016',
  },
  doc_procuracao_publica: {
    nome: 'Public Power of Attorney (for Brazilian banks, property, or notaries)',
    orgaoEmissor: 'Notary Public in Brazil (or Brazilian Consulate in Chile)',
    validadeResumo: 'Per term defined in the deed',
    observacaoPratica: 'Granting power of attorney to a trusted person in Brazil makes it far easier to pull fresh certificates and handle banking, tax, or notary errands remotely.',
    fundamentoLegal: 'Brazilian Civil Code Arts. 653–691 · Chile CPC Art. 345 bis (when used in Chile)',
  },
  doc_irpf_receita: {
    nome: 'Income Tax Return (IRPF) & Filing Receipt (Receita Federal)',
    orgaoEmissor: 'Brazilian Federal Revenue (e-CAC / Gov.br)',
    validadeResumo: 'Last 1 to 2 fiscal years',
    observacaoPratica: 'Even though the Mercosur Visa does not require income proof, bringing your IRPF supports lease applications (arriendo) and bank onboarding in Chile.',
    fundamentoLegal: 'D.S. 177/2022 (Subcategories 11 & 13) · UAF / SII Chile source-of-funds rules',
  },
  doc_extratos_origem_capital: {
    nome: 'Bank Statements / Proof of Solvency or Source of Funds',
    orgaoEmissor: 'Bank / Brokerage / Accountant (DECORE)',
    validadeResumo: 'Last 3 to 6 months (up to 60 days for SERMIG)',
    observacaoPratica: 'Not required for Mercosur residency, yet very useful to prove financial capacity for rental agreements in Chile.',
    fundamentoLegal: 'D.S. 177/2022 (Subcategories 03, 11 & 13) · Hague Convention (CNJ Res. 228/2016)',
  },
  doc_aposentadoria_inss: {
    nome: 'Pension Grant Letter / INSS Benefit Statement',
    orgaoEmissor: 'INSS (Meu INSS) or Public Pension Regime (RPPS)',
    validadeResumo: 'Up to 60 days for SERMIG filing (Subcategory 11)',
    observacaoPratica: 'Brazil and Chile maintain a Bilateral Social Security Agreement. The apostilled letter also supports Retiree Visa (11) applications and local income verification.',
    fundamentoLegal: 'D.S. 177/2022 (Subcategory 11) · Brazil–Chile Social Security Agreement (Decree 6.976/2009) · CNJ Res. 228',
  },
  doc_contrato_social_cnpj: {
    nome: 'Articles of Association / CNPJ Card / Balance Sheet',
    orgaoEmissor: 'Commercial Registry / Federal Revenue (Brazil)',
    validadeResumo: 'Simplified registry extract issued within 90 days',
    observacaoPratica: 'Needed only if investing Brazilian corporate capital, opening a Chilean branch/SpA with a Brazilian corporate shareholder, or proving profit distributions.',
    fundamentoLegal: 'D.S. 177/2022 (Subcategory 13) · SII Chile / Corporate Registry · CNJ Res. 228',
  },
  doc_cnh_canje: {
    nome: 'Valid Brazilian Driver’s License (CNH) + DETRAN Driving Record',
    orgaoEmissor: 'State DETRAN / SENATRAN',
    validadeResumo: 'Valid CNH + recent driving record (up to 90 days)',
    observacaoPratica: 'Exchanging your Brazilian CNH for a Chilean Licencia de Conducir is requested after obtaining your Chilean ID (RUT) and requires a full (non-provisional) CNH plus an apostilled record.',
    fundamentoLegal: 'Brazil–Chile Driver’s License Exchange Agreement (Decree 9.313/2018 · D.S. 192/2017 Chile) · CNJ Res. 228/2016',
  },
  doc_vacinacao_saude: {
    nome: 'Vaccination Card / Medical Summary or Ongoing Prescriptions',
    orgaoEmissor: 'Health Clinic / Conecte SUS / Attending Physician',
    validadeResumo: 'Updated before travel (prescriptions: up to 30 days)',
    observacaoPratica: 'Essential for school-age children (immunization record checked in Chile) and anyone taking ongoing medication (carry generic-name prescriptions).',
    fundamentoLegal: 'MINSAL Chile guidelines · D.S. 177/2022 (Subcategory 10 for medical treatment)',
  },
  doc_antecedentes_terceiro_pais: {
    nome: 'Third-Country Criminal Record Certificate (stays > 1 year in last 5 years)',
    orgaoEmissor: 'Police / Ministry of Justice of the country of residence',
    validadeResumo: 'Max 60 days on SERMIG filing date (or shorter if stated)',
    observacaoPratica: 'Most time-critical certificate: background checks from the US (FBI), Portugal, Spain, or UK can take 30–90 days to issue and apostille — start this first.',
    fundamentoLegal: 'Law 21.325 · Supreme Decree 177/2022 · Chile CPC Arts. 345 and 345 bis',
  },
  doc_saida_definitiva_fiscal: {
    nome: 'Final Tax Departure Notice / Fiscal Residency Certificate',
    orgaoEmissor: 'Brazilian Federal Revenue (Receita Federal)',
    validadeResumo: 'Deadline: last day of February following the year of departure',
    observacaoPratica: 'Brazil and Chile have a double-taxation treaty. Consult a vetted accountant before filing final tax departure, as it impacts Brazilian bank accounts and investments.',
    fundamentoLegal: 'IN RFB 208/2002 · Brazil–Chile Double Taxation Convention (Decree 4.852/2003)',
  },
};

const DOC_TRANSLATIONS_ES: Record<string, LocalizedCatalogItemCopy> = {
  doc_diploma_universitario: {
    nome: 'Título Universitario (Grado, Posgrado, Magíster o Doctorado)',
    orgaoEmissor: 'Universidad / Institución de Educación Superior (MEC Brasil)',
    validadeResumo: 'Sin vencimiento fijo',
    observacaoPratica: 'La exención de traducción del Decreto 5.852/2006 aplica al trámite migratorio en SERMIG, NO a la revalidación académica en Universidad de Chile/MINEDUC. Apostíllalo en Brasil antes de viajar.',
    fundamentoLegal: 'Convenio de La Haya (Res. CNJ 228; CPC Chile Arts. 345/345 bis) · DFL 3/2006 Art. 6 · Decreto 5.518/2005 (Mercosur)',
  },
  doc_historico_ementa_superior: {
    nome: 'Concentración de Notas Universitarias y Malla Curricular',
    orgaoEmissor: 'Secretaría Académica de la Universidad',
    validadeResumo: 'Sin vencimiento fijo',
    observacaoPratica: 'Indispensable junto al título para revalidar carreras reguladas (Medicina/EUNACOM, Derecho, Ingeniería, Psicología, Enfermería, Odontología) o cursar posgrados en Chile.',
    fundamentoLegal: 'Reglamento de Revalidación Universidad de Chile (DFL 3/2006) · Res. CNJ 228/2016 · CPC Chile Art. 345 bis',
  },
  doc_certificado_tecnico_curso: {
    nome: 'Certificados Técnicos, Especializaciones o Cursos Profesionales',
    orgaoEmissor: 'Institución Técnica (SENAI, IF, MEC) o Certificadora',
    validadeResumo: 'Sin vencimiento fijo',
    observacaoPratica: 'Si el curso técnico está registrado en SISTEC/MEC y trabajarás en el área en Chile, apostillarlo en Brasil evita volver o otorgar un poder.',
    fundamentoLegal: 'Convenio de La Haya (Res. CNJ 228/2016) · CPC Chile Arts. 345 y 345 bis',
  },
  doc_historico_escolar_basico: {
    nome: 'Certificado de Estudios y Traslado Escolar (Básica / Media)',
    orgaoEmissor: 'Colegio + Secretaría Estadual de Educación (SEDUC)',
    validadeResumo: 'Emitir al concluir el último año escolar',
    observacaoPratica: 'Esencial para matricular hijos menores en Chile, pedir el IPE (Identificador Provisorio Escolar) y reconocer cursos en Ayuda MINEDUC.',
    fundamentoLegal: 'Protocolo Educativo Mercosur (Decreto 2.726/1998) · Norma MINEDUC Chile · Res. CNJ 228',
  },
  doc_conselho_classe: {
    nome: 'Registro Profesional y Certificado de Vigencia (CRM, OAB, CREA, COREN, CRP, CRC)',
    orgaoEmissor: 'Colegio / Consejo Profesional Regional o Federal (Brasil)',
    validadeResumo: 'Habitualmente 90 días para certificados de vigencia',
    observacaoPratica: 'Para profesiones de salud y áreas reguladas en Chile, suele exigirse el certificado de habilitación profesional apostillado y traducido oficialmente.',
    fundamentoLegal: 'Convenio de La Haya (Res. CNJ 228/2016) · Superintendencia de Salud / Colegios Profesionales (Chile)',
  },
  doc_carta_experiencia_contrato: {
    nome: 'Cartas de Experiencia Laboral / Contrato de Trabajo o Servicios',
    orgaoEmissor: 'Empleador (firma notarial o Notaría en Chile)',
    validadeResumo: '60 días si se adjunta en SERMIG (Subcat. 02)',
    observacaoPratica: 'La Visa Mercosur (15) no exige contrato previo. Para Visa de Trabajo (02), el contrato con empresa chilena debe incluir cláusulas migratorias y firma en Notaría chilena.',
    fundamentoLegal: 'Decreto Supremo 177/2022 (Subcategoría 02) · CPC Chile Arts. 345 y 345 bis',
  },
  doc_certidao_nascimento: {
    nome: 'Certificado de Nacimiento (Copia reciente / Texto íntegro)',
    orgaoEmissor: 'Registro Civil de Brasil (Cartório)',
    validadeResumo: 'Hasta 60 días al postular en SERMIG (vínculo familiar)',
    observacaoPratica: 'Obligatorio para hijos dependientes de todas las edades, menores de 18 años e inscripciones civiles en Chile. Solicita copia reciente para evitar observaciones.',
    fundamentoLegal: 'Decreto 5.852/2006 (Exención Mercosur) · D.S. 177/2022 · Res. CNJ 228/2016 · CPC Chile Art. 345 bis',
  },
  doc_certidao_casamento_auc: {
    nome: 'Certificado de Matrimonio o Escritura Pública de Unión Civil',
    orgaoEmissor: 'Registro Civil o Notaría (Cartório) en Brasil',
    validadeResumo: 'Hasta 60 días a la fecha de solicitud SERMIG',
    observacaoPratica: 'Importante: Chile exige unión civil formalizada por escritura pública o registro equivalente al Acuerdo de Unión Civil (AUC); declaraciones privadas simples no sirven ante SERMIG.',
    fundamentoLegal: 'Ley 21.325 Art. 74 · D.S. 177/2022 · Decreto 5.852/2006 · Res. CNJ 228/2016',
  },
  doc_sentenca_divorcio: {
    nome: 'Certificado de Matrimonio con Subinscripción de Divorcio / Sentencia',
    orgaoEmissor: 'Registro Civil / Tribunal de Justicia (Brasil)',
    validadeResumo: 'Certificado actualizado (ideal hasta 90 días)',
    observacaoPratica: 'Relevante si hubo cambio de apellidos en documentos o diplomas, o si deseas casarte o suscribir un AUC en Chile.',
    fundamentoLegal: 'CPC Chile Arts. 242–245 (Exequátur) y 345 bis · Res. CNJ 228/2016',
  },
  doc_autorizacao_menor_guarda: {
    nome: 'Autorización de Viaje y Residencia para Menor / Tuición Unilateral',
    orgaoEmissor: 'Notaría (Escritura Pública / Firma Autenticada) o Tribunal de Familia',
    validadeResumo: 'Según vigencia indicada (emisión reciente)',
    observacaoPratica: 'Obligatoria cuando un menor de 18 años viaja o solicita residencia acompañado de un solo progenitor (debe autorizar expresamente residencia en Chile).',
    fundamentoLegal: 'Ley 21.325 Arts. 28 y 74 · D.S. 177/2022 · ECA Brasil Arts. 83–85 · Res. CNJ 228/2016',
  },
  doc_procuracao_publica: {
    nome: 'Poder Público (para bancos, inmuebles o trámites en Brasil)',
    orgaoEmissor: 'Notaría en Brasil (o Consulado de Brasil en Chile)',
    validadeResumo: 'Según plazo definido en la escritura',
    observacaoPratica: 'Dejar un poder a una persona de confianza en Brasil facilita emitir certificados, resolver trámites bancarios y gestiones fiscales a distancia.',
    fundamentoLegal: 'Código Civil brasileño Arts. 653–691 · CPC Chile Art. 345 bis (si se usa en Chile)',
  },
  doc_irpf_receita: {
    nome: 'Declaración de Renta (IRPF) y Comprobante (Receita Federal)',
    orgaoEmissor: 'Receita Federal de Brasil (e-CAC / Gov.br)',
    validadeResumo: 'Últimos 1 a 2 ejercicios fiscales',
    observacaoPratica: 'Aunque la Visa Mercosur no exige acreditar renta, contar con el IRPF ayuda al arrendar vivienda y abrir cuenta bancaria en Chile.',
    fundamentoLegal: 'D.S. 177/2022 (Subcats. 11 y 13) · Normas UAF / SII Chile',
  },
  doc_extratos_origem_capital: {
    nome: 'Extractos Bancarios / Solvencia u Origen de Fondos',
    orgaoEmissor: 'Banco / Corredora / Contador (DECORE)',
    validadeResumo: 'Últimos 3 a 6 meses (máximo 60 días en SERMIG)',
    observacaoPratica: 'No es requisito para Visa Mercosur, pero resulta muy útil para acreditar ingresos en contratos de arriendo en Chile.',
    fundamentoLegal: 'D.S. 177/2022 (Subcats. 03, 11 y 13) · Convenio de La Haya (Res. CNJ 228/2016)',
  },
  doc_aposentadoria_inss: {
    nome: 'Carta de Pensión / Comprobante de Jubilación INSS',
    orgaoEmissor: 'INSS (Meu INSS) o Régimen Previsional (RPPS)',
    validadeResumo: 'Hasta 60 días para postular en SERMIG (Subcat. 11)',
    observacaoPratica: 'Brasil y Chile tienen Acuerdo Bilateral de Seguridad Social. La carta apostillada apoya la Visa de Rentista/Jubilado (11) y respaldo de ingresos.',
    fundamentoLegal: 'D.S. 177/2022 (Subcat. 11) · Acuerdo Brasil–Chile (Decreto 6.976/2009) · Res. CNJ 228',
  },
  doc_contrato_social_cnpj: {
    nome: 'Escritura Social / CNPJ / Balance de Empresa Brasileña',
    orgaoEmissor: 'Junta Comercial / Receita Federal de Brasil',
    validadeResumo: 'Certificado vigente emitido hace hasta 90 días',
    observacaoPratica: 'Necesario solo si invertirás capital corporativo brasileño, abrirás filial/SpA en Chile o acreditarás reparto de utilidades.',
    fundamentoLegal: 'D.S. 177/2022 (Subcat. 13) · SII Chile / Registro de Empresas · Res. CNJ 228',
  },
  doc_cnh_canje: {
    nome: 'Licencia de Conducir Brasileña (CNH) + Hoja de Vida DETRAN',
    orgaoEmissor: 'DETRAN estadual / SENATRAN',
    validadeResumo: 'CNH vigente + certificado reciente (hasta 90 días)',
    observacaoPratica: 'El canje por Licencia chilena se solicita tras obtener la Cédula (RUT) en Chile y requiere CNH definitiva vigente más certificado apostillado.',
    fundamentoLegal: 'Acuerdo Brasil–Chile de Canje de Licencias (Decreto 9.313/2018 · D.S. 192/2017 Chile) · Res. CNJ 228/2016',
  },
  doc_vacinacao_saude: {
    nome: 'Carné de Vacunación / Informe Médico o Recetas Continuas',
    orgaoEmissor: 'Centro de Salud / Conecte SUS / Médico tratante',
    validadeResumo: 'Actualizado antes del viaje (recetas: hasta 30 días)',
    observacaoPratica: 'Indispensable para niños en edad escolar y personas con medicación continua (llevar receta con nombre genérico).',
    fundamentoLegal: 'Normas MINSAL Chile · D.S. 177/2022 (Subcat. 10 tratamiento médico)',
  },
  doc_antecedentes_terceiro_pais: {
    nome: 'Antecedentes Penales de Tercer País (residencia > 1 año en últimos 5 años)',
    orgaoEmissor: 'Policía / Ministerio de Justicia del país de residencia',
    validadeResumo: 'Máximo 60 días al postular en SERMIG (o plazo menor local)',
    observacaoPratica: 'Documento más crítico en plazos: antecedentes de EE.UU. (FBI), Portugal, España o Reino Unido pueden tardar 30 a 90 días en emitirse y apostillarse.',
    fundamentoLegal: 'Ley 21.325 · Decreto Supremo 177/2022 · CPC Chile Arts. 345 y 345 bis',
  },
  doc_saida_definitiva_fiscal: {
    nome: 'Comunicación de Salida Fiscal Definitiva / Residencia Tributaria',
    orgaoEmissor: 'Receita Federal de Brasil',
    validadeResumo: 'Plazo legal: último día de febrero del año siguiente a la salida',
    observacaoPratica: 'Brasil y Chile tienen convenio para evitar doble tributación. Consulta a un contador antes de formalizar la salida fiscal.',
    fundamentoLegal: 'IN RFB 208/2002 · Convenio Doble Tributación Brasil–Chile (Decreto 4.852/2003)',
  },
};

export function getLocalizedLegalizationSummary(
  isMercosulRoute: boolean,
  locale: SiteLocale,
  fallbackPt: string,
): string {
  if (locale === 'pt-BR') return fallbackPt;
  if (locale === 'es-CL') {
    return isMercosulRoute
      ? 'Vía Mercosur (Decreto Nº 5.852/2006): los documentos administrativos y civiles brasileños en portugués presentados ante SERMIG están exentos de traducción, pero EXIGEN Apostilla de La Haya (Res. CNJ 228 / CPC Chile Art. 345 bis). Para títulos universitarios (revalidación en Universidad de Chile/MINEDUC), colegios profesionales y actos notariales en Chile, la traducción oficial sigue siendo obligatoria.'
      : 'Otras vías fuera del Acuerdo Mercosur: los documentos emitidos en Brasil en portugués exigen Apostilla de La Haya (Res. CNJ 228 / CPC Chile Art. 345 bis) y, por regla general, Traducción Oficial al español (traductor jurado apostillado o MINREL Chile).';
  }
  return isMercosulRoute
    ? 'Mercosur Route (Decree 5.852/2006): Brazilian administrative and civil records in Portuguese filed with SERMIG are exempt from translation, but REQUIRE a Hague Apostille (CNJ Res. 228 / Chile CPC Art. 345 bis). For university degrees (Universidad de Chile/MINEDUC recognition), professional councils, and Chilean notarial acts, official Spanish translation remains mandatory.'
    : 'Non-Mercosur SERMIG routes: documents issued in Brazil in Portuguese require a Hague Apostille (CNJ Res. 228 / Chile CPC Art. 345 bis) and generally an official Spanish translation (apostilled sworn translator or MINREL Chile).';
}

export function getLocalizedApostilaLabel(
  requirement: EvaluatedDocumentLegalizationItem['exigeApostila'],
  locale: SiteLocale,
  fallbackPt: string,
): string {
  if (locale === 'pt-BR') return fallbackPt;
  if (locale === 'es-CL') {
    if (requirement === 'obrigatoria') return 'Apostilla de La Haya obligatoria';
    if (requirement === 'recomendada') return 'Apostilla de La Haya recomendada';
    return 'No exige Apostilla';
  }
  if (requirement === 'obrigatoria') return 'Hague Apostille required';
  if (requirement === 'recomendada') return 'Hague Apostille recommended';
  return 'Apostille not required';
}

export function getLocalizedTraducaoLabel(
  requirement: EvaluatedDocumentLegalizationItem['exigeTraducao'],
  locale: SiteLocale,
  fallbackPt: string,
): string {
  if (locale === 'pt-BR') return fallbackPt;
  if (locale === 'es-CL') {
    if (requirement === 'dispensada_mercosul') return 'Exenta en SERMIG (Mercosur)';
    if (requirement === 'obrigatoria_oficial') return 'Traducción oficial obligatoria';
    if (requirement === 'recomendada_chile') return 'Recomendada (uso en entidades/empresas en Chile)';
    return 'No exige traducción';
  }
  if (requirement === 'dispensada_mercosul') return 'Waived at SERMIG (Mercosur)';
  if (requirement === 'obrigatoria_oficial') return 'Official Spanish translation required';
  if (requirement === 'recomendada_chile') return 'Recommended (local Chilean entities/employers)';
  return 'Translation not required';
}

export function getLocalizedCatalogItemCopy(
  item: Pick<
    EvaluatedDocumentLegalizationItem,
    'catalogId' | 'nome' | 'orgaoEmissor' | 'validadeResumo' | 'observacaoPratica' | 'fundamentoLegal'
  >,
  locale: SiteLocale,
): LocalizedCatalogItemCopy {
  if (locale === 'pt-BR') {
    return {
      nome: item.nome,
      orgaoEmissor: item.orgaoEmissor,
      validadeResumo: item.validadeResumo,
      observacaoPratica: item.observacaoPratica,
      fundamentoLegal: item.fundamentoLegal,
    };
  }
  const map = locale === 'es-CL' ? DOC_TRANSLATIONS_ES : DOC_TRANSLATIONS_EN;
  return (
    (item.catalogId ? map[item.catalogId] : undefined) || {
      nome: item.nome,
      orgaoEmissor: item.orgaoEmissor,
      validadeResumo: item.validadeResumo,
      observacaoPratica: item.observacaoPratica,
      fundamentoLegal: item.fundamentoLegal,
    }
  );
}
