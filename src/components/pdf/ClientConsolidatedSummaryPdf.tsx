import React from 'react';
import { Document, Image, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';
import {
  buildClientConsolidatedFilename,
  buildClientConsolidatedPdfModel,
  type ClientConsolidatedPdfInput,
  type ClientConsolidatedPdfModel,
  type ConsolidatedCostSimulationRow,
} from '../../utils/clientConsolidatedPdfModel';
import { resolvePdfLogoDataUrl, triggerPdfBlobDownload } from './ClientPortalPdfDocuments';

export interface ClientConsolidatedSummaryPdfProps {
  model: ClientConsolidatedPdfModel;
  logoDataUrl?: string;
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 26,
    paddingBottom: 52,
    paddingHorizontal: 30,
    fontFamily: 'Helvetica',
    fontSize: 8.6,
    color: '#1E293B',
    backgroundColor: '#FFFFFF',
  },
  headerBanner: {
    backgroundColor: '#070E1C',
    borderRadius: 6,
    paddingVertical: 13,
    paddingHorizontal: 15,
    marginBottom: 10,
    borderBottomWidth: 3,
    borderBottomColor: '#C9A86A',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  brandColumn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '56%',
  },
  logo: {
    height: 26,
    maxWidth: 74,
    objectFit: 'contain',
  },
  monogramBox: {
    width: 30,
    height: 30,
    borderRadius: 5,
    backgroundColor: '#0F3D91',
    borderWidth: 1,
    borderColor: '#C9A86A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramText: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    color: '#FFFFFF',
  },
  brandTextWrap: {
    flex: 1,
  },
  brandName: {
    fontSize: 9.8,
    fontFamily: 'Helvetica-Bold',
    color: '#FFFFFF',
  },
  brandSub: {
    fontSize: 7,
    color: '#CBD5E1',
    marginTop: 2,
  },
  docMetaColumn: {
    alignItems: 'flex-end',
    width: '41%',
  },
  docEyebrow: {
    fontSize: 6.8,
    fontFamily: 'Helvetica-Bold',
    color: '#E5C77B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
    fontSize: 7.1,
    color: '#CBD5E1',
    textAlign: 'right',
    marginTop: 2.5,
  },
  clientStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 5,
    backgroundColor: '#F8FAFC',
    paddingVertical: 7,
    paddingHorizontal: 10,
    marginBottom: 10,
    gap: 8,
  },
  clientField: {
    width: '23.5%',
  },
  clientFieldWide: {
    width: '48%',
  },
  fieldLabel: {
    fontSize: 6.6,
    fontFamily: 'Helvetica-Bold',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  fieldValue: {
    fontSize: 8.2,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
    marginTop: 1.5,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 7,
    marginBottom: 12,
  },
  kpiCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    padding: 8,
  },
  kpiCardAccent: {
    flex: 1.15,
    borderWidth: 1,
    borderColor: '#C9A86A',
    borderRadius: 5,
    backgroundColor: '#FAF8F3',
    padding: 8,
  },
  kpiLabel: {
    fontSize: 6.8,
    fontFamily: 'Helvetica-Bold',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.35,
    marginBottom: 3,
  },
  kpiValue: {
    fontSize: 12.2,
    fontFamily: 'Helvetica-Bold',
    color: '#070E1C',
  },
  kpiSub: {
    fontSize: 7.2,
    color: '#475569',
    marginTop: 2.5,
    lineHeight: 1.3,
  },
  section: {
    marginBottom: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#CBD5E1',
    paddingBottom: 4,
    marginBottom: 7,
  },
  sectionTitle: {
    fontSize: 10.2,
    fontFamily: 'Helvetica-Bold',
    color: '#070E1C',
  },
  sectionMeta: {
    fontSize: 7.4,
    color: '#64748B',
  },
  progressWrap: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 5,
    padding: 9,
    backgroundColor: '#F8FAFC',
    marginBottom: 7,
  },
  progressTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  progressTitle: {
    fontSize: 8.6,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
  },
  progressPct: {
    fontSize: 9.2,
    fontFamily: 'Helvetica-Bold',
    color: '#0F3D91',
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: 7,
    borderRadius: 4,
    backgroundColor: '#0F3D91',
  },
  stagesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  stageItem: {
    width: '32%',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 4,
    paddingVertical: 4.5,
    paddingHorizontal: 6,
    backgroundColor: '#FFFFFF',
  },
  stageItemDone: {
    borderColor: '#BBF7D0',
    backgroundColor: '#F0FDF4',
  },
  stageItemCurrent: {
    borderColor: '#93C5FD',
    backgroundColor: '#EFF6FF',
  },
  stageNum: {
    fontSize: 6.8,
    fontFamily: 'Helvetica-Bold',
    color: '#64748B',
  },
  stageName: {
    fontSize: 7.5,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
    marginTop: 1.5,
  },
  stageStatusDone: {
    fontSize: 6.6,
    color: '#15803D',
    marginTop: 1.5,
  },
  stageStatusCurrent: {
    fontSize: 6.6,
    color: '#0F3D91',
    fontFamily: 'Helvetica-Bold',
    marginTop: 1.5,
  },
  stageStatusUpcoming: {
    fontSize: 6.6,
    color: '#64748B',
    marginTop: 1.5,
  },
  infoBanner: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 5,
    backgroundColor: '#F8FAFC',
    padding: 8,
    fontSize: 8,
    color: '#334155',
    lineHeight: 1.4,
  },
  successBanner: {
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 5,
    backgroundColor: '#F0FDF4',
    padding: 8,
    fontSize: 8.1,
    color: '#166534',
    lineHeight: 1.4,
  },
  table: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 7,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#070E1C',
    paddingVertical: 5,
    paddingHorizontal: 7,
  },
  th: {
    fontSize: 7.1,
    fontFamily: 'Helvetica-Bold',
    color: '#FFFFFF',
  },
  tableRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingVertical: 5.5,
    paddingHorizontal: 7,
    backgroundColor: '#FFFFFF',
    alignItems: 'flex-start',
  },
  tableRowAlt: {
    backgroundColor: '#F8FAFC',
  },
  td: {
    fontSize: 7.7,
    color: '#1E293B',
    lineHeight: 1.32,
  },
  tdBold: {
    fontSize: 7.8,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
    lineHeight: 1.32,
  },
  tdMuted: {
    fontSize: 7.1,
    color: '#64748B',
    marginTop: 1.5,
    lineHeight: 1.28,
  },
  tdRight: {
    textAlign: 'right',
  },
  alertRowExpired: {
    backgroundColor: '#FEF2F2',
  },
  alertRowCritical: {
    backgroundColor: '#FFFBEB',
  },
  sevExpired: {
    fontSize: 7.3,
    fontFamily: 'Helvetica-Bold',
    color: '#B91C1C',
  },
  sevCritical: {
    fontSize: 7.3,
    fontFamily: 'Helvetica-Bold',
    color: '#B45309',
  },
  sevWarning: {
    fontSize: 7.3,
    fontFamily: 'Helvetica-Bold',
    color: '#92400E',
  },
  statusPaid: {
    fontSize: 7.4,
    fontFamily: 'Helvetica-Bold',
    color: '#15803D',
    textAlign: 'right',
  },
  statusPending: {
    fontSize: 7.4,
    fontFamily: 'Helvetica-Bold',
    color: '#B45309',
    textAlign: 'right',
  },
  statusOverdue: {
    fontSize: 7.4,
    fontFamily: 'Helvetica-Bold',
    color: '#B91C1C',
    textAlign: 'right',
  },
  financeSummaryRow: {
    flexDirection: 'row',
    gap: 7,
    marginBottom: 7,
  },
  financeMiniCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 4,
    backgroundColor: '#F8FAFC',
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  liveSimBox: {
    borderWidth: 1,
    borderColor: '#93C5FD',
    borderRadius: 5,
    backgroundColor: '#EFF6FF',
    padding: 8.5,
    marginBottom: 7,
  },
  liveSimHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 4,
  },
  liveSimTitle: {
    fontSize: 8.8,
    fontFamily: 'Helvetica-Bold',
    color: '#0F3D91',
  },
  liveSimMeta: {
    fontSize: 7.1,
    color: '#334155',
  },
  liveSimMetrics: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 5,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: '#BFDBFE',
  },
  liveSimCol: {
    flex: 1,
  },
  subHeading: {
    fontSize: 8.3,
    fontFamily: 'Helvetica-Bold',
    color: '#334155',
    marginTop: 5,
    marginBottom: 4,
  },
  footer: {
    position: 'absolute',
    bottom: 16,
    left: 30,
    right: 30,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  footerLeft: {
    fontSize: 7,
    color: '#64748B',
    flex: 1,
  },
  footerRight: {
    fontSize: 7.2,
    fontFamily: 'Helvetica-Bold',
    color: '#070E1C',
  },
});

const SimulationTableRow: React.FC<{ sim: ConsolidatedCostSimulationRow; alt: boolean }> = ({
  sim,
  alt,
}) => (
  <View style={[styles.tableRow, alt ? styles.tableRowAlt : {}]} wrap={false}>
    <View style={{ width: '31%', paddingRight: 6 }}>
      <Text style={styles.tdBold}>{sim.title}</Text>
      <Text style={styles.tdMuted}>
        {sim.primaryCityName}
        {sim.compareCityName ? ` vs. ${sim.compareCityName}` : ''} · {sim.householdSummary}
      </Text>
      {sim.monthlyDiffLabel ? <Text style={styles.tdMuted}>{sim.monthlyDiffLabel}</Text> : null}
    </View>
    <View style={{ width: '27%', paddingRight: 6 }}>
      <Text style={styles.td}>
        {sim.housingLabel} · {sim.lifestyleLabel}
      </Text>
      <Text style={styles.tdMuted}>{sim.driversSummary}</Text>
      <Text style={styles.tdMuted}>{sim.exchangeRateLabel}</Text>
    </View>
    <View style={{ width: '17%', paddingRight: 6 }}>
      <Text style={[styles.tdBold, styles.tdRight]}>{sim.monthlyClpFmt}</Text>
      <Text style={[styles.tdMuted, styles.tdRight]}>{sim.monthlyBrlFmt}</Text>
      <Text style={[styles.tdMuted, styles.tdRight]}>{sim.monthlyUfFmt}</Text>
    </View>
    <View style={{ width: '15%', paddingRight: 6 }}>
      <Text style={[styles.tdBold, styles.tdRight]}>{sim.arrivalReserveClpFmt}</Text>
      <Text style={[styles.tdMuted, styles.tdRight]}>{sim.arrivalReserveBrlFmt}</Text>
    </View>
    <View style={{ width: '10%' }}>
      <Text style={[styles.tdMuted, styles.tdRight]}>{sim.updatedAtBR}</Text>
    </View>
  </View>
);

export const ClientConsolidatedSummaryPdfDocument: React.FC<ClientConsolidatedSummaryPdfProps> = ({
  model,
  logoDataUrl,
}) => {
  const { header, kpis, processStatus, criticalAlerts, advisoryFinance, chileCostHistory } = model;

  return (
    <Document
      title={`Resumo Consolidado - ${header.clientName}`}
      author={header.brandName}
      subject="Resumo Executivo de Processo Migratório e Histórico de Custos no Chile"
    >
      <Page size="A4" style={styles.page}>
        {/* Cabeçalho Institucional */}
        <View style={styles.headerBanner} fixed>
          <View style={styles.brandColumn}>
            {logoDataUrl ? (
              <Image src={logoDataUrl} style={styles.logo} />
            ) : (
              <View style={styles.monogramBox}>
                <Text style={styles.monogramText}>D&amp;M</Text>
              </View>
            )}
            <View style={styles.brandTextWrap}>
              <Text style={styles.brandName}>{header.brandName}</Text>
              <Text style={styles.brandSub}>{header.brandSubtitle}</Text>
              <Text style={styles.brandSub}>{header.contactLine}</Text>
            </View>
          </View>
          <View style={styles.docMetaColumn}>
            <Text style={styles.docEyebrow}>Portal do Cliente · Relatório Executivo</Text>
            <Text style={styles.docTitle}>Resumo de Processo &amp; Custos</Text>
            <Text style={styles.docSubMeta}>
              Ref.: {header.referenceCode} · Emitido em {header.generatedAtLabel}
            </Text>
          </View>
        </View>

        {/* Identificação do Titular e Processo */}
        <View style={styles.clientStrip}>
          <View style={styles.clientFieldWide}>
            <Text style={styles.fieldLabel}>Titular do Processo</Text>
            <Text style={styles.fieldValue}>
              {header.clientName}
              {header.dependentsCount > 0 ? ` (+${header.dependentsCount} dep.)` : ''}
            </Text>
          </View>
          <View style={styles.clientFieldWide}>
            <Text style={styles.fieldLabel}>Rota / Visto Migratório</Text>
            <Text style={styles.fieldValue}>{header.visaLabel}</Text>
          </View>
          <View style={styles.clientField}>
            <Text style={styles.fieldLabel}>E-mail</Text>
            <Text style={styles.fieldValue}>{header.clientEmail}</Text>
          </View>
          <View style={styles.clientField}>
            <Text style={styles.fieldLabel}>Documento / Passaporte</Text>
            <Text style={styles.fieldValue}>{header.clientDocument}</Text>
          </View>
          <View style={styles.clientField}>
            <Text style={styles.fieldLabel}>Protocolo SERMIG</Text>
            <Text style={styles.fieldValue}>{header.sermigProtocol}</Text>
          </View>
          <View style={styles.clientField}>
            <Text style={styles.fieldLabel}>Situação / Plano</Text>
            <Text style={styles.fieldValue}>
              {header.caseStatusLabel} · {header.portalStageLabel}
            </Text>
          </View>
        </View>

        {/* 4 KPIs Executivos */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Progresso do Processo</Text>
            <Text style={styles.kpiValue}>{kpis.processProgressPct}%</Text>
            <Text style={styles.kpiSub}>{kpis.processStageSummary}</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Prontidão Documental</Text>
            <Text style={styles.kpiValue}>{kpis.docsReadinessPct}%</Text>
            <Text style={styles.kpiSub}>{kpis.docsSummaryLabel}</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Alertas de Validade</Text>
            <Text
              style={[
                styles.kpiValue,
                {
                  color:
                    criticalAlerts.counts.expired > 0
                      ? '#B91C1C'
                      : criticalAlerts.counts.total > 0
                        ? '#B45309'
                        : '#15803D',
                },
              ]}
            >
              {kpis.criticalAlertsCount === 0 ? 'Em dia' : `${kpis.criticalAlertsCount} alerta(s)`}
            </Text>
            <Text style={styles.kpiSub}>{kpis.alertsSummaryLabel}</Text>
          </View>
          <View style={styles.kpiCardAccent}>
            <Text style={styles.kpiLabel}>{kpis.financialHighlightLabel}</Text>
            <Text style={styles.kpiValue}>{kpis.financialHighlightValue}</Text>
            <Text style={styles.kpiSub}>{kpis.financialHighlightSub}</Text>
          </View>
        </View>

        {/* Seção 1: Status & Progresso Visual do Processo */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>1. Status &amp; Evolução do Processo Migratório</Text>
            <Text style={styles.sectionMeta}>
              {processStatus.hasActiveCase
                ? `Etapa ${processStatus.currentStageNumber} de ${processStatus.totalStages}`
                : 'Fase preparatória / diagnóstico'}
            </Text>
          </View>

          <View style={styles.progressWrap} wrap={false}>
            <View style={styles.progressTopRow}>
              <Text style={styles.progressTitle}>Etapa atual: {processStatus.currentStageName}</Text>
              <Text style={styles.progressPct}>{processStatus.progressPct}% concluído</Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.max(4, Math.min(100, processStatus.progressPct))}%` },
                ]}
              />
            </View>
            <View style={styles.stagesGrid}>
              {processStatus.stages.map((st) => (
                <View
                  key={st.numero}
                  style={[
                    styles.stageItem,
                    st.status === 'done'
                      ? styles.stageItemDone
                      : st.status === 'current'
                        ? styles.stageItemCurrent
                        : {},
                  ]}
                >
                  <Text style={styles.stageNum}>Etapa {st.numero}</Text>
                  <Text style={styles.stageName}>{st.nome}</Text>
                  <Text
                    style={
                      st.status === 'done'
                        ? styles.stageStatusDone
                        : st.status === 'current'
                          ? styles.stageStatusCurrent
                          : styles.stageStatusUpcoming
                    }
                  >
                    {st.status === 'done'
                      ? 'Concluída'
                      : st.status === 'current'
                        ? 'Em andamento'
                        : 'Aguardando'}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {processStatus.preContractNote ? (
            <Text style={styles.infoBanner}>{processStatus.preContractNote}</Text>
          ) : null}

          {processStatus.upcomingDeadlines.length > 0 ? (
            <View wrap={false}>
              <Text style={styles.subHeading}>Próximos Prazos &amp; Marcos Operacionais</Text>
              <View style={styles.table}>
                <View style={styles.tableHeader}>
                  <Text style={[styles.th, { width: '48%' }]}>Compromisso / Prazo</Text>
                  <Text style={[styles.th, { width: '18%' }]}>Responsável</Text>
                  <Text style={[styles.th, { width: '18%' }]}>Data Limite</Text>
                  <Text style={[styles.th, { width: '16%', textAlign: 'right' }]}>Status</Text>
                </View>
                {processStatus.upcomingDeadlines.map((dl, idx) => (
                  <View
                    key={dl.id}
                    style={[styles.tableRow, idx % 2 === 1 ? styles.tableRowAlt : {}]}
                  >
                    <Text style={[styles.tdBold, { width: '48%', paddingRight: 6 }]}>{dl.titulo}</Text>
                    <Text style={[styles.td, { width: '18%' }]}>{dl.responsavel}</Text>
                    <Text style={[styles.td, { width: '18%' }]}>{dl.dataBR}</Text>
                    <Text style={[styles.td, styles.tdRight, { width: '16%' }]}>{dl.status}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {processStatus.recentMilestones.length > 0 ? (
            <View wrap={false}>
              <Text style={styles.subHeading}>Marcos Recentes da Evolução</Text>
              <View style={styles.table}>
                <View style={styles.tableHeader}>
                  <Text style={[styles.th, { width: '16%' }]}>Data</Text>
                  <Text style={[styles.th, { width: '32%' }]}>Evento</Text>
                  <Text style={[styles.th, { width: '40%' }]}>Detalhamento</Text>
                  <Text style={[styles.th, { width: '12%', textAlign: 'right' }]}>Avanço</Text>
                </View>
                {processStatus.recentMilestones.map((ms, idx) => (
                  <View
                    key={ms.id}
                    style={[styles.tableRow, idx % 2 === 1 ? styles.tableRowAlt : {}]}
                  >
                    <Text style={[styles.td, { width: '16%' }]}>{ms.dateBR}</Text>
                    <Text style={[styles.tdBold, { width: '32%', paddingRight: 5 }]}>{ms.evento}</Text>
                    <Text style={[styles.td, { width: '40%', paddingRight: 5 }]}>{ms.detalhe || '—'}</Text>
                    <Text style={[styles.tdBold, styles.tdRight, { width: '12%' }]}>{ms.progressPct}%</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </View>

        {/* Seção 2: Alertas Críticos de Validade Documental */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>2. Alertas Críticos &amp; Validade Documental</Text>
            <Text style={styles.sectionMeta}>{kpis.alertsSummaryLabel}</Text>
          </View>

          {!criticalAlerts.hasAlerts ? (
            <Text style={styles.successBanner}>
              Nenhum documento vencido ou em janela crítica de expiração até o momento. Mantenha o
              passaporte e certidões de antecedentes (validade de 60 dias para o SERMIG) atualizados no portal.
            </Text>
          ) : (
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                <Text style={[styles.th, { width: '34%' }]}>Documento &amp; Recomendação</Text>
                <Text style={[styles.th, { width: '18%' }]}>Titular / Origem</Text>
                <Text style={[styles.th, { width: '14%' }]}>Validade</Text>
                <Text style={[styles.th, { width: '20%' }]}>Situação</Text>
                <Text style={[styles.th, { width: '14%', textAlign: 'right' }]}>Prioridade</Text>
              </View>
              {criticalAlerts.items.map((alert) => (
                <View
                  key={alert.id}
                  style={[
                    styles.tableRow,
                    alert.severity === 'expired'
                      ? styles.alertRowExpired
                      : alert.severity === 'critical'
                        ? styles.alertRowCritical
                        : {},
                  ]}
                  wrap={false}
                >
                  <View style={{ width: '34%', paddingRight: 6 }}>
                    <Text style={styles.tdBold}>{alert.titulo}</Text>
                    {alert.guidance ? <Text style={styles.tdMuted}>{alert.guidance}</Text> : null}
                  </View>
                  <View style={{ width: '18%', paddingRight: 5 }}>
                    <Text style={styles.td}>{alert.titular}</Text>
                    <Text style={styles.tdMuted}>{alert.sourceLabel}</Text>
                  </View>
                  <Text style={[styles.td, { width: '14%' }]}>{alert.dataValidadeBR}</Text>
                  <Text style={[styles.tdBold, { width: '20%', paddingRight: 4 }]}>
                    {alert.countdownLabel}
                  </Text>
                  <View style={{ width: '14%', alignItems: 'flex-end' }}>
                    <Text
                      style={
                        alert.severity === 'expired'
                          ? styles.sevExpired
                          : alert.severity === 'critical'
                            ? styles.sevCritical
                            : styles.sevWarning
                      }
                    >
                      {alert.severityLabel}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Seção 3: Histórico Financeiro da Assessoria (Honorários, Orçamentos & Pagamentos) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              3. Histórico de Custos da Assessoria (Honorários &amp; Pagamentos)
            </Text>
            <Text style={styles.sectionMeta}>
              {advisoryFinance.budgets.length} orçamento(s) · {advisoryFinance.payments.length} lançamento(s)
            </Text>
          </View>

          {!advisoryFinance.hasData ? (
            <Text style={styles.infoBanner}>
              Ainda não existem orçamentos aprovados ou lançamentos financeiros vinculados ao seu
              perfil. Quando a contratação e os pagamentos forem registrados, o extrato completo será consolidado aqui.
            </Text>
          ) : (
            <>
              {advisoryFinance.totalsByCurrency.map((tot) => (
                <View key={tot.moeda} style={styles.financeSummaryRow} wrap={false}>
                  <View style={styles.financeMiniCard}>
                    <Text style={styles.fieldLabel}>Total Orçado ({tot.moeda})</Text>
                    <Text style={styles.fieldValue}>{tot.totalOrcadoFmt}</Text>
                  </View>
                  <View style={styles.financeMiniCard}>
                    <Text style={styles.fieldLabel}>Total Pago ({tot.moeda})</Text>
                    <Text style={[styles.fieldValue, { color: '#15803D' }]}>{tot.totalPagoFmt}</Text>
                  </View>
                  <View style={styles.financeMiniCard}>
                    <Text style={styles.fieldLabel}>Saldo em Aberto ({tot.moeda})</Text>
                    <Text style={[styles.fieldValue, { color: tot.totalAberto > 0 ? '#B45309' : '#0F172A' }]}>
                      {tot.totalAbertoFmt}
                    </Text>
                  </View>
                  <View style={styles.financeMiniCard}>
                    <Text style={styles.fieldLabel}>Em Atraso ({tot.moeda})</Text>
                    <Text style={[styles.fieldValue, { color: tot.totalAtrasado > 0 ? '#B91C1C' : '#64748B' }]}>
                      {tot.totalAtrasadoFmt}
                    </Text>
                  </View>
                </View>
              ))}

              {advisoryFinance.budgets.length > 0 ? (
                <View>
                  <Text style={styles.subHeading}>Orçamentos &amp; Propostas Comerciais</Text>
                  <View style={styles.table}>
                    <View style={styles.tableHeader}>
                      <Text style={[styles.th, { width: '14%' }]}>Nº</Text>
                      <Text style={[styles.th, { width: '32%' }]}>Proposta / Condições</Text>
                      <Text style={[styles.th, { width: '14%', textAlign: 'right' }]}>Honorários</Text>
                      <Text style={[styles.th, { width: '13%', textAlign: 'right' }]}>Taxas Est.</Text>
                      <Text style={[styles.th, { width: '14%', textAlign: 'right' }]}>Total Geral</Text>
                      <Text style={[styles.th, { width: '13%', textAlign: 'right' }]}>Status</Text>
                    </View>
                    {advisoryFinance.budgets.map((b, idx) => (
                      <View
                        key={b.id}
                        style={[styles.tableRow, idx % 2 === 1 ? styles.tableRowAlt : {}]}
                        wrap={false}
                      >
                        <Text style={[styles.tdBold, { width: '14%' }]}>{b.numero}</Text>
                        <View style={{ width: '32%', paddingRight: 5 }}>
                          <Text style={styles.tdBold}>{b.titulo}</Text>
                          <Text style={styles.tdMuted}>
                            {b.tipoCobranca} · Validade: {b.validadeBR}
                          </Text>
                        </View>
                        <Text style={[styles.td, styles.tdRight, { width: '14%' }]}>
                          {b.totalHonorariosFmt}
                        </Text>
                        <Text style={[styles.td, styles.tdRight, { width: '13%' }]}>
                          {b.totalTaxasFmt}
                        </Text>
                        <Text style={[styles.tdBold, styles.tdRight, { width: '14%' }]}>
                          {b.totalGeralFmt}
                        </Text>
                        <Text style={[styles.td, styles.tdRight, { width: '13%' }]}>{b.status}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              {advisoryFinance.payments.length > 0 ? (
                <View>
                  <Text style={styles.subHeading}>Histórico de Pagamentos &amp; Parcelas</Text>
                  <View style={styles.table}>
                    <View style={styles.tableHeader}>
                      <Text style={[styles.th, { width: '34%' }]}>Descrição / Etapa</Text>
                      <Text style={[styles.th, { width: '15%' }]}>Tipo</Text>
                      <Text style={[styles.th, { width: '13%' }]}>Vencimento</Text>
                      <Text style={[styles.th, { width: '13%' }]}>Pagamento</Text>
                      <Text style={[styles.th, { width: '14%', textAlign: 'right' }]}>Valor</Text>
                      <Text style={[styles.th, { width: '11%', textAlign: 'right' }]}>Status</Text>
                    </View>
                    {advisoryFinance.payments.map((p, idx) => (
                      <View
                        key={p.id}
                        style={[styles.tableRow, idx % 2 === 1 ? styles.tableRowAlt : {}]}
                        wrap={false}
                      >
                        <View style={{ width: '34%', paddingRight: 5 }}>
                          <Text style={styles.tdBold}>{p.descricao}</Text>
                          <Text style={styles.tdMuted}>
                            Etapa: {p.etapa}
                            {p.forma !== '—' ? ` · Via ${p.forma}` : ''}
                          </Text>
                        </View>
                        <Text style={[styles.td, { width: '15%' }]}>{p.tipo}</Text>
                        <Text style={[styles.td, { width: '13%' }]}>{p.vencimentoBR}</Text>
                        <Text style={[styles.td, { width: '13%' }]}>{p.pagamentoBR}</Text>
                        <Text style={[styles.tdBold, styles.tdRight, { width: '14%' }]}>{p.valorFmt}</Text>
                        <Text
                          style={[
                            p.status === 'Pago'
                              ? styles.statusPaid
                              : p.status === 'Atrasado'
                                ? styles.statusOverdue
                                : styles.statusPending,
                            { width: '11%' },
                          ]}
                        >
                          {p.status}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
            </>
          )}
        </View>

        {/* Seção 4: Histórico de Simulações de Custo de Vida no Chile */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              4. Planejamento &amp; Simulações de Custo de Vida no Chile
            </Text>
            <Text style={styles.sectionMeta}>
              {chileCostHistory.savedSimulations.length} cenário(s) salvo(s)
              {chileCostHistory.liveScenario ? ' + cenário atual em tela' : ''}
            </Text>
          </View>

          {!chileCostHistory.hasAny ? (
            <Text style={styles.infoBanner}>
              Nenhuma simulação de custo de vida no Chile foi salva até o momento. Acesse a aba
              &quot;Custos no Chile&quot; no Portal do Cliente para simular 27 localidades chilenas nas 16 regiões
              (CLP, BRL e UF) e salvar cenários comparativos.
            </Text>
          ) : (
            <>
              {chileCostHistory.liveScenario ? (
                <View style={styles.liveSimBox} wrap={false}>
                  <View style={styles.liveSimHeader}>
                    <Text style={styles.liveSimTitle}>
                      Cenário Ativo no Simulador: {chileCostHistory.liveScenario.title}
                    </Text>
                    <Text style={styles.liveSimMeta}>
                      {chileCostHistory.liveScenario.exchangeRateLabel}
                    </Text>
                  </View>
                  <Text style={styles.td}>
                    {chileCostHistory.liveScenario.primaryCityName}
                    {chileCostHistory.liveScenario.compareCityName
                      ? ` vs. ${chileCostHistory.liveScenario.compareCityName}`
                      : ''}{' '}
                    · {chileCostHistory.liveScenario.housingLabel} ·{' '}
                    {chileCostHistory.liveScenario.lifestyleLabel} ·{' '}
                    {chileCostHistory.liveScenario.householdSummary}
                  </Text>
                  <Text style={styles.tdMuted}>{chileCostHistory.liveScenario.driversSummary}</Text>
                  <View style={styles.liveSimMetrics}>
                    <View style={styles.liveSimCol}>
                      <Text style={styles.fieldLabel}>Custo Mensal Estimado</Text>
                      <Text style={styles.fieldValue}>
                        {chileCostHistory.liveScenario.monthlyClpFmt} ({chileCostHistory.liveScenario.monthlyBrlFmt})
                      </Text>
                      <Text style={styles.tdMuted}>{chileCostHistory.liveScenario.monthlyUfFmt}/mês</Text>
                    </View>
                    <View style={styles.liveSimCol}>
                      <Text style={styles.fieldLabel}>Reserva Recomendada de Chegada</Text>
                      <Text style={styles.fieldValue}>
                        {chileCostHistory.liveScenario.arrivalReserveClpFmt} (
                        {chileCostHistory.liveScenario.arrivalReserveBrlFmt})
                      </Text>
                      <Text style={styles.tdMuted}>
                        {chileCostHistory.liveScenario.monthlyDiffLabel || 'Inclui entrada + colchão 3 meses'}
                      </Text>
                    </View>
                  </View>
                </View>
              ) : null}

              {chileCostHistory.savedSimulations.length > 0 ? (
                <View>
                  <Text style={styles.subHeading}>Cenários Salvos no Perfil do Cliente</Text>
                  <View style={styles.table}>
                    <View style={styles.tableHeader}>
                      <Text style={[styles.th, { width: '31%' }]}>Cenário &amp; Localidade</Text>
                      <Text style={[styles.th, { width: '27%' }]}>Moradia &amp; Fatores Chile</Text>
                      <Text style={[styles.th, { width: '17%', textAlign: 'right' }]}>Mensal</Text>
                      <Text style={[styles.th, { width: '15%', textAlign: 'right' }]}>Reserva Chegada</Text>
                      <Text style={[styles.th, { width: '10%', textAlign: 'right' }]}>Data</Text>
                    </View>
                    {chileCostHistory.savedSimulations.map((sim, idx) => (
                      <SimulationTableRow key={sim.id} sim={sim} alt={idx % 2 === 1} />
                    ))}
                  </View>
                </View>
              ) : null}
            </>
          )}
        </View>

        {/* Rodapé Fixo Paginado */}
        <View style={styles.footer} fixed>
          <Text style={styles.footerLeft}>
            {header.brandName} · Resumo executivo pessoal gerado no Portal do Cliente (valores de
            custo de vida são estimativas de mercado sujeitas a variação cambial e contratual).
          </Text>
          <Text
            style={styles.footerRight}
            render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
};

export async function buildClientConsolidatedPdfBlob(
  input: ClientConsolidatedPdfInput,
): Promise<{ blob: Blob; filename: string; model: ClientConsolidatedPdfModel }> {
  const model = buildClientConsolidatedPdfModel(input);
  const logoDataUrl = await resolvePdfLogoDataUrl(input.empresa.logoUrl);
  const blob = await pdf(
    <ClientConsolidatedSummaryPdfDocument model={model} logoDataUrl={logoDataUrl} />,
  ).toBlob();
  const filename = buildClientConsolidatedFilename(model.header.clientName, input.referenceDate);
  return { blob, filename, model };
}

export async function exportClientConsolidatedPdf(
  input: ClientConsolidatedPdfInput,
): Promise<string> {
  const { blob, filename } = await buildClientConsolidatedPdfBlob(input);
  triggerPdfBlobDownload(blob, filename);
  return filename;
}
