import React from 'react';
import { Document, Image, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';
import {
  buildConsolidatedDiagnosticFilename,
  buildConsolidatedDiagnosticSummary,
  type ConsolidatedActionItem,
  type ConsolidatedDiagnosticPdfInput,
  type ConsolidatedDiagnosticPdfModel,
} from '../../utils/consolidatedDiagnosticPdfModel';
import { resolveDirectorIdentity } from '../../utils/contractSignature';
import { resolvePdfLogoDataUrl, triggerPdfBlobDownload } from './ClientPortalPdfDocuments';

export interface ConsolidatedDiagnosticPdfDocumentProps extends ConsolidatedDiagnosticPdfInput {
  logoDataUrl?: string;
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 56,
    paddingHorizontal: 32,
    fontFamily: 'Helvetica',
    fontSize: 9,
    color: '#1E293B',
    backgroundColor: '#FFFFFF',
  },
  headerBanner: {
    backgroundColor: '#070E1C',
    borderRadius: 6,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 14,
    borderBottomWidth: 3,
    borderBottomColor: '#C9A86A',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  brandColumn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '58%',
  },
  brandTextWrap: {
    flex: 1,
  },
  logo: {
    height: 25,
    maxWidth: 70,
    objectFit: 'contain',
  },
  brandName: {
    fontSize: 9.6,
    fontFamily: 'Helvetica-Bold',
    color: '#FFFFFF',
  },
  brandSub: {
    fontSize: 7.1,
    color: '#CBD5E1',
    marginTop: 2,
  },
  docMetaColumn: {
    alignItems: 'flex-end',
    width: '39%',
    flexShrink: 0,
  },
  docEyebrow: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    color: '#E5C77B',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    textAlign: 'right',
  },
  docTitle: {
    fontSize: 11.2,
    fontFamily: 'Helvetica-Bold',
    color: '#FFFFFF',
    textAlign: 'right',
    marginTop: 2,
  },
  docSubMeta: {
    fontSize: 7.3,
    color: '#CBD5E1',
    textAlign: 'right',
    marginTop: 3,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  kpiCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 5,
    backgroundColor: '#F8FAFC',
    padding: 8,
  },
  kpiCardHighlight: {
    flex: 1.35,
    borderWidth: 1,
    borderColor: '#C9A86A',
    borderRadius: 5,
    backgroundColor: '#FAF8F3',
    padding: 8,
  },
  kpiLabel: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 3,
  },
  kpiValue: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
    color: '#070E1C',
  },
  kpiScore: {
    fontSize: 16,
    fontFamily: 'Helvetica-Bold',
    color: '#0F3D91',
  },
  kpiSub: {
    fontSize: 7.4,
    color: '#475569',
    marginTop: 2,
  },
  section: {
    marginBottom: 13,
  },
  sectionHeading: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    color: '#0F3D91',
    borderBottomWidth: 1,
    borderBottomColor: '#DBE4F3',
    paddingBottom: 3,
    marginBottom: 7,
  },
  gridTwo: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  gridCell: {
    width: '48.6%',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 4,
    padding: 7,
    backgroundColor: '#FFFFFF',
  },
  cellLabel: {
    fontSize: 7.2,
    color: '#64748B',
    marginBottom: 2,
  },
  cellValue: {
    fontSize: 8.6,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
  },
  summaryBox: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderLeftWidth: 3,
    borderLeftColor: '#0F3D91',
    borderRadius: 4,
    backgroundColor: '#F8FAFC',
    padding: 9,
    marginBottom: 8,
  },
  cardBlock: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 4,
    backgroundColor: '#F8FAFC',
    padding: 8.5,
    marginBottom: 7,
  },
  alertBox: {
    borderWidth: 1,
    borderColor: '#FECACA',
    borderLeftWidth: 3,
    borderLeftColor: '#DC2626',
    borderRadius: 4,
    backgroundColor: '#FEF2F2',
    padding: 7.5,
    marginBottom: 5,
  },
  alertText: {
    fontSize: 8.3,
    color: '#991B1B',
    lineHeight: 1.4,
  },
  cardTitle: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    color: '#070E1C',
    marginBottom: 3,
  },
  cardMeta: {
    fontSize: 7.6,
    color: '#64748B',
    marginBottom: 4,
  },
  paragraph: {
    fontSize: 8.5,
    lineHeight: 1.45,
    color: '#334155',
    marginBottom: 3.5,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    marginBottom: 3,
  },
  bulletDot: {
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
    color: '#0F3D91',
  },
  bulletText: {
    flex: 1,
    fontSize: 8.4,
    lineHeight: 1.42,
    color: '#1E293B',
  },
  dimRow: {
    marginBottom: 6,
  },
  dimHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  dimName: {
    fontSize: 8.2,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
  },
  dimScore: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: '#0F3D91',
  },
  progressTrack: {
    height: 5,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 2,
  },
  progressFill: {
    height: 5,
    backgroundColor: '#0F3D91',
    borderRadius: 3,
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
    paddingVertical: 5,
    paddingHorizontal: 7,
  },
  tableHeaderCell: {
    fontSize: 7.4,
    fontFamily: 'Helvetica-Bold',
    color: '#334155',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingVertical: 5,
    paddingHorizontal: 7,
    alignItems: 'center',
  },
  tableCell: {
    fontSize: 8,
    color: '#1E293B',
    paddingRight: 4,
  },
  phaseGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  phaseCard: {
    width: '48.6%',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 4,
    padding: 7.5,
    backgroundColor: '#FFFFFF',
  },
  phaseBadge: {
    fontSize: 7.2,
    fontFamily: 'Helvetica-Bold',
    color: '#8C6D14',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  subLabel: {
    fontSize: 7.8,
    fontFamily: 'Helvetica-Bold',
    color: '#0F3D91',
    marginTop: 4,
    marginBottom: 2,
  },
  footer: {
    position: 'absolute',
    bottom: 16,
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
    flex: 1,
    paddingRight: 14,
    fontSize: 6.8,
    color: '#64748B',
    lineHeight: 1.35,
  },
  footerPage: {
    width: 56,
    flexShrink: 0,
    textAlign: 'right',
    fontSize: 7.4,
    fontFamily: 'Helvetica-Bold',
    color: '#475569',
  },
});

function renderActionGroup(title: string, items: ConsolidatedActionItem[]) {
  if (items.length === 0) return null;
  return (
    <View style={styles.cardBlock} key={title}>
      <Text style={styles.cardTitle} minPresenceAhead={32}>
        {title}
      </Text>
      {items.map((item, idx) => (
        <View key={`${title}-${idx}`} style={styles.bulletRow} wrap={false}>
          <Text style={styles.bulletDot}>•</Text>
          <Text style={styles.bulletText}>
            <Text style={{ fontFamily: 'Helvetica-Bold' }}>{item.titulo}</Text> ({item.orgao} · {item.validadeLabel}):{' '}
            {item.detalhe}
          </Text>
        </View>
      ))}
    </View>
  );
}

export const ConsolidatedDiagnosticPdfDocument: React.FC<ConsolidatedDiagnosticPdfDocumentProps> = ({
  logoDataUrl,
  ...input
}) => {
  const model: ConsolidatedDiagnosticPdfModel = buildConsolidatedDiagnosticSummary(input);
  const director = resolveDirectorIdentity(input.empresa);
  const safeDirectorSig =
    director.signatureDataUrl && /^data:image\/(png|jpeg|jpg);base64,/i.test(director.signatureDataUrl.trim())
      ? director.signatureDataUrl.trim()
      : undefined;
  const hasActionBlocks =
    model.recomendacoes.acoesImediatas.length > 0 ||
    model.recomendacoes.acoes30Dias.length > 0 ||
    model.recomendacoes.acoesAntesProtocolo.length > 0;

  let sectionCounter = 0;
  const nextSection = (label: string) => {
    sectionCounter += 1;
    return `${sectionCounter}. ${label}`;
  };

  return (
    <Document title={model.documentTitle} author={input.empresa.nome_empresa}>
      <Page size="A4" style={styles.page} wrap>
        {/* Cabeçalho Institucional Fixo */}
        <View style={styles.headerBanner} fixed>
          <View style={styles.brandColumn}>
            {logoDataUrl ? <Image src={logoDataUrl} style={styles.logo} /> : null}
            <View style={styles.brandTextWrap}>
              <Text style={styles.brandName}>{input.empresa.nome_empresa}</Text>
              <Text style={styles.brandSub}>{input.empresa.razao_social_cnpj_rut}</Text>
              <Text style={styles.brandSub}>
                {input.empresa.email} · {input.empresa.whatsapp}
              </Text>
            </View>
          </View>
          <View style={styles.docMetaColumn}>
            <Text style={styles.docEyebrow}>Portal do Cliente · Resumo Consolidado</Text>
            <Text style={styles.docTitle}>Diagnóstico Migratório</Text>
            <Text style={styles.docSubMeta}>
              Emitido em {model.emitidoEm} · Ref. {model.protocolo}
            </Text>
          </View>
        </View>

        {/* Faixa de KPIs Executivos */}
        <View style={styles.kpiRow} wrap={false}>
          <View style={styles.kpiCardHighlight}>
            <Text style={styles.kpiLabel}>Via / Subcategoria Sugerida</Text>
            <Text style={styles.kpiValue}>{model.diagnostico.subcategoriaNome}</Text>
            <Text style={styles.kpiSub}>
              Cód. {model.diagnostico.subcategoriaCodigo}
              {model.diagnostico.subcategoriaEspanhol ? ` · ${model.diagnostico.subcategoriaEspanhol}` : ''}
            </Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Viabilidade</Text>
            <Text style={styles.kpiScore}>
              {model.diagnostico.notaViabilidade !== null ? `${model.diagnostico.notaViabilidade}/100` : 'Em análise'}
            </Text>
            <Text style={styles.kpiSub}>Confiança: {model.diagnostico.confianca}</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Status &amp; Regras</Text>
            <Text style={styles.kpiValue}>{model.diagnostico.statusSermig}</Text>
            <Text style={styles.kpiSub}>{model.versaoRegras}</Text>
          </View>
        </View>

        {/* 1. Dados do Titular e Perfil */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading} minPresenceAhead={40}>
            {nextSection('Dados do Titular e Composição Familiar')}
          </Text>
          <View style={styles.gridTwo}>
            <View style={styles.gridCell} wrap={false}>
              <Text style={styles.cellLabel}>Nome Completo</Text>
              <Text style={styles.cellValue}>{model.titular.nome}</Text>
            </View>
            <View style={styles.gridCell} wrap={false}>
              <Text style={styles.cellLabel}>E-mail / WhatsApp</Text>
              <Text style={styles.cellValue}>
                {model.titular.email} · {model.titular.whatsapp}
              </Text>
            </View>
            <View style={styles.gridCell} wrap={false}>
              <Text style={styles.cellLabel}>Documento / Origem</Text>
              <Text style={styles.cellValue}>
                {model.titular.documento} · {model.titular.cidadeUf}
              </Text>
            </View>
            <View style={styles.gridCell} wrap={false}>
              <Text style={styles.cellLabel}>Grupo Familiar</Text>
              <Text style={styles.cellValue}>{model.titular.grupoFamiliar}</Text>
            </View>
          </View>
        </View>

        {/* 2. Síntese do Diagnóstico Atual */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading} minPresenceAhead={40}>
            {nextSection('Síntese Técnica do Diagnóstico Atual')}
          </Text>
          <View style={styles.summaryBox} wrap={false}>
            <Text style={styles.cardTitle}>{model.diagnostico.veredito}</Text>
            <Text style={styles.cardMeta}>
              {model.diagnostico.etapaLabel} · {model.diagnostico.permiteTrabalharLabel} ·{' '}
              {model.diagnostico.permiteDentroChileLabel}
            </Text>
            <Text style={styles.paragraph}>{model.diagnostico.resumoExecutivo}</Text>
            {model.diagnostico.caminhoOperacional ? (
              <Text style={[styles.paragraph, { fontFamily: 'Helvetica-Bold', color: '#070E1C', marginBottom: 0 }]}>
                Direcionamento operacional: {model.diagnostico.caminhoOperacional}
              </Text>
            ) : null}
          </View>

          {model.dimensoes.length > 0 && (
            <View style={styles.cardBlock}>
              <Text style={styles.cardTitle} minPresenceAhead={36}>
                Pilares de Viabilidade Avaliados
              </Text>
              {model.dimensoes.map((dim) => (
                <View key={dim.nome} style={styles.dimRow} wrap={false}>
                  <View style={styles.dimHeader}>
                    <Text style={styles.dimName}>{dim.nome}</Text>
                    <Text style={styles.dimScore}>
                      {dim.pontos}/{dim.maximo} ({dim.percentual}%)
                    </Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${Math.max(4, dim.percentual)}%` }]} />
                  </View>
                  {dim.observacao ? <Text style={styles.cardMeta}>{dim.observacao}</Text> : null}
                </View>
              ))}
            </View>
          )}
        </View>

        {/* 3. Parâmetros Declarados na Triagem */}
        {model.parametrosTriagem.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionHeading} minPresenceAhead={85}>
              {nextSection('Parâmetros Informados na Triagem Migratória')}
            </Text>
            <View style={styles.gridTwo}>
              {model.parametrosTriagem.map((param) => (
                <View key={param.label} style={styles.gridCell} wrap={false}>
                  <Text style={styles.cellLabel}>{param.label}</Text>
                  <Text style={styles.cellValue}>{param.value}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* 4. Alertas & Pontos de Atenção */}
        {model.alertas.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionHeading} minPresenceAhead={40}>
              {nextSection('Alertas Críticos e Pontos de Atenção')}
            </Text>
            {model.alertas.map((alerta, idx) => (
              <View key={idx} style={styles.alertBox} wrap={false}>
                <Text style={styles.alertText}>• {alerta}</Text>
              </View>
            ))}
          </View>
        )}

        {/* 5. Recomendações & Plano de Ação */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading} minPresenceAhead={40}>
            {nextSection('Recomendações Estratégicas e Próximos Passos')}
          </Text>

          {model.recomendacoes.pontosFortes.length > 0 && (
            <View style={styles.cardBlock}>
              <Text style={styles.cardTitle} minPresenceAhead={36}>
                Destaques e Vantagens da Rota Recomendada
              </Text>
              {model.recomendacoes.pontosFortes.map((ponto, idx) => (
                <View key={idx} style={styles.bulletRow} wrap={false}>
                  <Text style={styles.bulletDot}>•</Text>
                  <Text style={styles.bulletText}>{ponto}</Text>
                </View>
              ))}
            </View>
          )}

          {hasActionBlocks ? (
            <>
              {renderActionGroup('Bloco A — Ações Imediatas (Faça Agora)', model.recomendacoes.acoesImediatas)}
              {renderActionGroup('Bloco B — Preparação (Próximos 30 Dias)', model.recomendacoes.acoes30Dias)}
              {renderActionGroup(
                'Bloco C — Antes do Protocolo SERMIG (Regra de Validade 60 Dias)',
                model.recomendacoes.acoesAntesProtocolo,
              )}
            </>
          ) : (
            <View style={styles.phaseGrid}>
              {model.recomendacoes.roteiroFases.map((fase) => (
                <View key={fase.fase} style={styles.phaseCard} wrap={false}>
                  <Text style={styles.phaseBadge}>
                    Fase {fase.fase} · {fase.foco}
                  </Text>
                  <Text style={styles.cardTitle}>{fase.titulo}</Text>
                  <Text style={[styles.paragraph, { marginBottom: 0 }]}>{fase.resumo}</Text>
                </View>
              ))}
            </View>
          )}

          {model.recomendacoes.cronograma && (
            <View style={[styles.cardBlock, { marginTop: 4 }]} wrap={false}>
              <Text style={styles.cardTitle}>Cronograma Estimado em Faixas (Referência SERMIG)</Text>
              <Text style={styles.paragraph}>• Preparação documental: {model.recomendacoes.cronograma.preparacao}</Text>
              <Text style={styles.paragraph}>• Protocolo no SERMIG: {model.recomendacoes.cronograma.protocolo}</Text>
              <Text style={[styles.paragraph, { marginBottom: 0 }]}>
                • Estimativa de resposta: {model.recomendacoes.cronograma.resposta}
              </Text>
            </View>
          )}

          {model.recomendacoes.alternativas.length > 0 && (
            <View style={styles.cardBlock} wrap={false}>
              <Text style={styles.cardTitle}>Rotas Alternativas Mapeadas (Plano B)</Text>
              {model.recomendacoes.alternativas.map((alt) => (
                <Text key={alt.codigo} style={styles.paragraph}>
                  • {alt.nome} (Cód. {alt.codigo}) — Aderência {alt.aderencia}/100 · Pedido no Chile:{' '}
                  {alt.permiteDentroChile}
                </Text>
              ))}
            </View>
          )}
        </View>

        {/* 6. Checklist Documental Prioritário */}
        {model.checklistDocumentos.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionHeading} minPresenceAhead={85}>
              {nextSection(`Checklist Documental Prioritário (${model.checklistDocumentos.length} item(ns))`)}
            </Text>
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                <Text style={[styles.tableHeaderCell, { width: '44%' }]}>Documento</Text>
                <Text style={[styles.tableHeaderCell, { width: '34%' }]}>Exigências</Text>
                <Text style={[styles.tableHeaderCell, { width: '22%' }]}>Situação</Text>
              </View>
              {model.checklistDocumentos.map((doc, idx) => (
                <View key={`${doc.nome}-${idx}`} style={styles.tableRow} wrap={false}>
                  <Text style={[styles.tableCell, { width: '44%', fontFamily: 'Helvetica-Bold' }]}>{doc.nome}</Text>
                  <Text style={[styles.tableCell, { width: '34%' }]}>{doc.detalhes}</Text>
                  <Text style={[styles.tableCell, { width: '22%', fontFamily: 'Helvetica-Bold', color: '#0F3D91' }]}>
                    {doc.status}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* 7. Pareceres Técnicos & Notas do Consultor */}
        {(model.pareceresConsultoria.length > 0 || model.notaConsultor) && (
          <View style={styles.section}>
            <Text style={styles.sectionHeading} minPresenceAhead={40}>
              {nextSection('Parecer Técnico e Recomendações da Consultoria')}
            </Text>
            {model.pareceresConsultoria.map((ass) => (
              <View key={ass.versao} style={styles.cardBlock} wrap={false}>
                <Text style={styles.cardTitle}>
                  Parecer Técnico v{ass.versao} — Nota {ass.notaGeral}/100
                </Text>
                <Text style={styles.cardMeta}>
                  Responsável: {ass.autorNome} · Liberado em {ass.data}
                </Text>
                <Text style={styles.subLabel}>Enquadramento Legal</Text>
                <Text style={styles.paragraph}>{ass.enquadramentoLegal}</Text>
                {ass.elegibilidadeRiscos ? (
                  <>
                    <Text style={styles.subLabel}>Elegibilidade e Riscos</Text>
                    <Text style={styles.paragraph}>{ass.elegibilidadeRiscos}</Text>
                  </>
                ) : null}
                <Text style={styles.subLabel}>Recomendações do Especialista</Text>
                <Text style={[styles.paragraph, { marginBottom: 0 }]}>{ass.recomendacoes}</Text>
              </View>
            ))}
            {model.notaConsultor && (
              <View style={styles.cardBlock} wrap={false}>
                <Text style={styles.cardTitle}>Observações Complementares do Consultor</Text>
                <Text style={[styles.paragraph, { marginBottom: 0 }]}>{model.notaConsultor}</Text>
              </View>
            )}
          </View>
        )}

        {/* 8. Base Legal */}
        <View style={styles.section} wrap={false}>
          <Text style={styles.sectionHeading}>{nextSection('Base Normativa de Referência')}</Text>
          {model.referenciasLegais.map((ref, idx) => (
            <Text key={idx} style={styles.paragraph}>
              • {ref}
            </Text>
          ))}
        </View>

        {/* Validação e Assinatura do Diretor Técnico */}
        <View
          style={{
            marginTop: 6,
            marginBottom: 10,
            borderWidth: 1,
            borderColor: '#C9A86A',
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
            <Text
              style={{
                fontSize: 7,
                fontFamily: 'Helvetica-Bold',
                color: '#8C6D14',
                textTransform: 'uppercase',
                letterSpacing: 0.4,
                marginBottom: 3,
              }}
            >
              Validação &amp; Assinatura da Direção Técnica
            </Text>
            {safeDirectorSig ? (
              <Image
                src={safeDirectorSig}
                style={{ height: 28, width: 135, objectFit: 'contain', marginBottom: 3 }}
              />
            ) : (
              <Text style={{ fontSize: 11, fontFamily: 'Times-Italic', color: '#070E1C', marginBottom: 3 }}>
                {director.nome}
              </Text>
            )}
            <View style={{ borderTopWidth: 0.8, borderTopColor: '#94A3B8', paddingTop: 3 }}>
              <Text style={{ fontSize: 8.4, fontFamily: 'Helvetica-Bold', color: '#070E1C' }}>
                {director.nome}
              </Text>
              <Text style={{ fontSize: 7.3, color: '#475569', marginTop: 1 }}>
                {director.cargo} · {input.empresa.nome_empresa}
                {director.documento ? ` · Doc. ${director.documento}` : ''}
              </Text>
            </View>
          </View>
          <View style={{ flex: 0.9, alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 7, fontFamily: 'Helvetica-Bold', color: '#0F3D91', textAlign: 'right' }}>
              REGISTRO TÉCNICO
            </Text>
            <Text style={{ fontSize: 7.4, color: '#475569', textAlign: 'right', marginTop: 2 }}>
              Ref. {model.protocolo}
            </Text>
            <Text style={{ fontSize: 7.2, color: '#64748B', textAlign: 'right', marginTop: 2 }}>
              Emitido em {model.emitidoEm}
            </Text>
          </View>
        </View>

        {/* Rodapé Fixo com Paginação */}
        <View style={styles.footer} fixed>
          <Text style={styles.footerLegal}>{model.avisoLegal}</Text>
          <Text
            style={styles.footerPage}
            render={({ pageNumber, totalPages }) => `Pág. ${pageNumber} / ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
};

export async function buildConsolidatedDiagnosticPdfBlob(
  input: ConsolidatedDiagnosticPdfInput,
): Promise<{ blob: Blob; filename: string }> {
  const logoDataUrl = await resolvePdfLogoDataUrl(input.empresa.logoDarkUrl || input.empresa.logoUrl);
  const blob = await pdf(<ConsolidatedDiagnosticPdfDocument {...input} logoDataUrl={logoDataUrl} />).toBlob();
  const titularNome =
    input.client?.nomeCompleto || input.lead?.nome || input.basicSummary?.nome || input.userProfile?.nome || 'CLIENTE';
  const filename = buildConsolidatedDiagnosticFilename(titularNome, input.generatedAtIso);
  return { blob, filename };
}

export async function exportConsolidatedDiagnosticPdf(input: ConsolidatedDiagnosticPdfInput): Promise<string> {
  const { blob, filename } = await buildConsolidatedDiagnosticPdfBlob(input);
  triggerPdfBlobDownload(blob, filename);
  return filename;
}
