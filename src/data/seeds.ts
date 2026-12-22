// Barrel facade re-exporting thematic seed modules for zero-regression compatibility.
export {
  DEFAULT_AVISO_LEGAL,
  DEFAULT_TERMO_LGPD,
  DEFAULT_CONTRATO_TEMPLATE,
  DEFAULT_EMPRESA_CONFIG,
} from "./seeds/empresaLegalSeeds";
export { SEED_SITE_CONTENT } from "./seeds/siteContentSeeds";
export {
  SEED_VISA_CATEGORIES,
  SEED_VISA_REQUIREMENTS,
} from "./seeds/visaCatalogSeeds";
export { SEED_LEGAL_SOURCES } from "./seeds/legalSourcesSeeds";
export {
  SEED_MESSAGE_TEMPLATES,
  SEED_DOCUMENT_TEMPLATES,
  CASE_TEMPLATES,
  SEED_PARTNERS,
  PIPELINE_STAGES,
  DEFAULT_DIAGNOSTIC_RULE_VERSION,
  type CaseTemplateOption,
} from "./seeds/templatesPartnersSeeds";
