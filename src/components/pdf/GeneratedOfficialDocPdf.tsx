import React from 'react';
import { Document, Image, Page, Text, View, pdf } from '@react-pdf/renderer';
import { formatDateTimeBR, formatStandardDocFilename, toIsoDate } from '../../utils/formatters';
import { getSignatureMethodLabel, resolveDirectorIdentity } from '../../utils/contractSignature';
import { parseContractDocumentLayout } from '../../utils/contractDocumentLayout';
import {
  createStyles,
  isSafePdfImageDataUrl,
  renderBrandHeader,
  resolvePdfLogoDataUrl,
  safeHex,
  safeStr,
  triggerPdfBlobDownload,
  type GeneratedOfficialDocPdfInput,
} from './pdfShared';

function htmlToParagraphLines(raw: string): string[] {
  const normalized = (raw || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\r\n/g, '\n');

  return normalized
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trimEnd());
}

/**
 * Documento oficial multi-páginas A4 (Contratos, Recibos, Termos LGPD, Procurações e Aditivos)
 * com enquadramento editorial, qualificação de partes em duas colunas, cláusulas bem distribuídas,
 * destaque de transparência de escopo e bloco bilateral de assinaturas.
 */
export const GeneratedOfficialDocPdfDocument: React.FC<GeneratedOfficialDocPdfInput> = ({
  empresa,
  titulo,
  conteudo,
  codigoVerificacao,
  versao = 1,
  status,
  clienteNome,
  assinaturaDataUrl,
  assinaturaUrl,
  assinadoEm,
  assinaturaMetodo,
  assinadoPorNome,
  assinadoPorEmail,
  assinadoPorDocumento,
  assinaturaHashSha256,
  diretorAssinaturaDataUrl,
  diretorAssinadoEm,
  diretorAssinaturaMetodo,
  diretorAssinadoPorNome,
  diretorAssinadoPorCargo,
  diretorAssinadoPorEmail,
  diretorAssinadoPorDocumento,
  diretorAssinaturaHashSha256,
  confirmadoLeituraEm,
  canceladoMotivo,
  logoDataUrl,
}) => {
  const primary = safeHex(empresa.corPrimaria, '#0B1F33');
  const accent = safeHex(empresa.corDestaque, '#C8A236');
  const s = createStyles(primary, accent);
  const generatedAt = formatDateTimeBR(new Date());
  const parsed = parseContractDocumentLayout(conteudo, safeStr(titulo, 'Documento Oficial'));
  const hasStructured = parsed.clauses.length > 0 || parsed.parties.length > 0;
  const fallbackLines = htmlToParagraphLines(conteudo);

  const directorIdentity = resolveDirectorIdentity(empresa);
  const effectiveDirectorName = safeStr(diretorAssinadoPorNome || directorIdentity.nome, empresa.nome_empresa);
  const effectiveDirectorRole = safeStr(
    diretorAssinadoPorCargo || directorIdentity.cargo,
    'Bacharel em Direito · Representante da D&M Integra Chile',
  );
  const effectiveDirectorDoc = (diretorAssinadoPorDocumento || directorIdentity.documento || '').trim();
  const effectiveDirectorEmail = (diretorAssinadoPorEmail || directorIdentity.email || '').trim();
  const rawDirectorSig = diretorAssinaturaDataUrl || '';
  const safeDirectorSig = isSafePdfImageDataUrl(rawDirectorSig) ? rawDirectorSig : undefined;
  const safeClientSig = isSafePdfImageDataUrl(assinaturaDataUrl) ? assinaturaDataUrl : undefined;
  const hasDirectorSigned = Boolean(diretorAssinadoEm || safeDirectorSig);
  const hasClientSigned = Boolean(assinadoEm || safeClientSig || assinaturaUrl || status === 'Assinado');

  return (
    <Document title={safeStr(titulo, 'Documento Oficial')} author={empresa.nome_empresa}>
      <Page
        size="A4"
        style={[
          s.page,
          {
            paddingTop: 34,
            paddingBottom: 60,
            paddingHorizontal: 40,
          },
        ]}
        wrap
      >
        {/* Fita institucional tricolor no topo */}
        <View
          fixed
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 4,
            flexDirection: 'row',
          }}
        >
          <View style={{ flex: 1, backgroundColor: '#146B43' }} />
          <View style={{ flex: 1, backgroundColor: '#C8A236' }} />
          <View style={{ flex: 1, backgroundColor: '#0B1F33' }} />
          <View style={{ flex: 1, backgroundColor: '#A61C2B' }} />
        </View>

        {renderBrandHeader(
          s,
          empresa,
          codigoVerificacao ? `Verificação ${codigoVerificacao} · v${versao}` : `Versão ${versao}`,
          safeStr(parsed.title || titulo, 'Documento Oficial'),
          `${status ? `${status} · ` : ''}Emitido em ${generatedAt}`,
          logoDataUrl,
        )}

        {canceladoMotivo ? (
          <View style={s.alertBlock} wrap={false}>
            <Text style={[s.paragraph, { color: '#991B1B', fontFamily: 'Helvetica-Bold', marginBottom: 0 }]}>
              DOCUMENTO CANCELADO — SEM VALIDADE ({canceladoMotivo})
            </Text>
          </View>
        ) : null}

        {/* Quadro Resumo Executivo do Instrumento */}
        <View
          style={{
            flexDirection: 'row',
            borderWidth: 1,
            borderColor: '#E5DFD2',
            borderRadius: 4,
            backgroundColor: '#FAF8F3',
            padding: 8,
            marginBottom: 14,
            gap: 10,
          }}
          wrap={false}
        >
          <View style={{ flex: 1.35 }}>
            <Text style={{ fontSize: 7, color: '#64748B', marginBottom: 2 }}>TITULAR / CONTRATANTE</Text>
            <Text style={{ fontSize: 8.6, fontFamily: 'Helvetica-Bold', color: '#0B1F33' }}>
              {safeStr(assinadoPorNome || clienteNome, 'Titular do Processo')}
            </Text>
          </View>
          <View style={{ flex: 1.15 }}>
            <Text style={{ fontSize: 7, color: '#64748B', marginBottom: 2 }}>DIREÇÃO TÉCNICA</Text>
            <Text style={{ fontSize: 8.4, fontFamily: 'Helvetica-Bold', color: primary }}>
              {effectiveDirectorName}
            </Text>
          </View>
          <View style={{ flex: 0.85 }}>
            <Text style={{ fontSize: 7, color: '#64748B', marginBottom: 2 }}>VERIFICAÇÃO</Text>
            <Text style={{ fontSize: 8.1, fontFamily: 'Helvetica-Bold', color: '#0B1F33' }}>
              {safeStr(codigoVerificacao, `v${versao}`)}
            </Text>
          </View>
          <View style={{ flex: 0.85 }}>
            <Text style={{ fontSize: 7, color: '#64748B', marginBottom: 2 }}>SITUAÇÃO</Text>
            <Text
              style={{
                fontSize: 8.1,
                fontFamily: 'Helvetica-Bold',
                color: hasClientSigned && hasDirectorSigned ? '#065F46' : '#0F3D91',
              }}
            >
              {hasClientSigned && hasDirectorSigned
                ? 'Assinado (Bilateral)'
                : safeStr(status, 'Disponível')}
            </Text>
          </View>
        </View>

        {hasStructured ? (
          <View style={s.section}>
            {parsed.preamble.map((line, i) => (
              <Text key={`pre-${i}`} style={[s.paragraph, { fontSize: 9, lineHeight: 1.55, marginBottom: 6 }]}>
                {line}
              </Text>
            ))}

            {/* Qualificação das Partes em duas colunas equilibradas */}
            {parsed.parties.length > 0 && (
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }} wrap={false}>
                {parsed.parties.map((party, pIdx) => (
                  <View
                    key={`${party.role}-${pIdx}`}
                    style={{
                      flex: 1,
                      borderWidth: 1,
                      borderColor: '#E5DFD2',
                      borderRadius: 4,
                      backgroundColor: '#FCFBF8',
                      padding: 9,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 7.5,
                        fontFamily: 'Helvetica-Bold',
                        color: '#8C6D14',
                        marginBottom: 4,
                      }}
                    >
                      {party.role}
                    </Text>
                    <Text style={{ fontSize: 8.4, lineHeight: 1.48, color: '#0F172A' }}>{party.text}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Cláusulas Numeradas bem distribuídas e sem títulos órfãos */}
            {parsed.clauses.map((clause) => (
              <View
                key={clause.id}
                style={
                  clause.isScopeTransparency
                    ? {
                        borderWidth: 1,
                        borderColor: '#D8C592',
                        borderRadius: 4,
                        backgroundColor: '#FDF9EE',
                        padding: 10,
                        marginBottom: 11,
                      }
                    : {
                        marginBottom: 10,
                        paddingBottom: 8,
                        borderBottomWidth: 0.6,
                        borderBottomColor: '#ECE7DC',
                      }
                }
              >
                <Text
                  style={{
                    fontSize: 9.4,
                    fontFamily: 'Helvetica-Bold',
                    color: primary,
                    marginBottom: 4,
                  }}
                  minPresenceAhead={48}
                >
                  {clause.heading}
                </Text>
                {clause.paragraphs.map((p, pIdx) => (
                  <Text
                    key={`${clause.id}-p-${pIdx}`}
                    style={{
                      fontSize: 8.9,
                      lineHeight: 1.55,
                      color: '#1E293B',
                      marginBottom: pIdx === clause.paragraphs.length - 1 ? 0 : 4,
                      textAlign: 'justify',
                    }}
                  >
                    {p}
                  </Text>
                ))}
              </View>
            ))}

            {parsed.closingDateLine ? (
              <Text style={{ fontSize: 8.8, fontFamily: 'Helvetica-Bold', color: '#0B1F33', marginTop: 6, marginBottom: 10 }}>
                {parsed.closingDateLine}
              </Text>
            ) : null}
          </View>
        ) : (
          <View style={s.section}>
            {fallbackLines.map((line, idx) => {
              if (!line.trim()) {
                return <View key={idx} style={{ height: 6 }} />;
              }
              const isClauseHeading =
                /^(CLÁUSULA|CLAUSULA|SEÇÃO|SECAO|RECIBO|TERMO|CONTRATO|ADITIVO|PROCURAÇÃO|PROCURACAO|\d+\.\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{3,})/.test(
                  line.trim(),
                );
              return (
                <Text
                  key={idx}
                  style={
                    isClauseHeading
                      ? [s.cardTitle, { marginTop: 8, marginBottom: 4, color: primary }]
                      : [s.paragraph, { lineHeight: 1.55, marginBottom: 4, textAlign: 'justify' }]
                  }
                  minPresenceAhead={isClauseHeading ? 42 : undefined}
                >
                  {line}
                </Text>
              );
            })}
          </View>
        )}

        {/* Bloco Bilateral de Assinaturas Enquadrado 50/50 (Diretor Técnico + Contratante) */}
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 6 }} wrap={false}>
          <View
            style={{
              flex: 1,
              borderWidth: 1,
              borderColor: hasDirectorSigned ? '#A7DFC1' : '#E5DFD2',
              borderRadius: 4,
              backgroundColor: hasDirectorSigned ? '#F8FCF9' : '#FAF8F4',
              padding: 10,
              minHeight: 92,
              justifyContent: 'space-between',
            }}
          >
            <Text style={{ fontSize: 7.2, fontFamily: 'Helvetica-Bold', color: '#8C6D14' }}>
              CONTRATADO · {effectiveDirectorRole.toUpperCase()}
            </Text>
            <View>
              {safeDirectorSig ? (
                <Image
                  src={safeDirectorSig}
                  style={{ height: 32, width: 140, objectFit: 'contain', marginBottom: 3 }}
                />
              ) : (
                <Text style={{ fontSize: 8.5, fontFamily: 'Times-Italic', color: '#94A3B8', marginBottom: 8 }}>
                  Aguardando assinatura do Contratado
                </Text>
              )}
              <View style={{ borderTopWidth: 0.8, borderTopColor: '#94A3B8', paddingTop: 4 }}>
                <Text style={{ fontSize: 8.2, fontFamily: 'Helvetica-Bold', color: '#0B1F33' }}>
                  {effectiveDirectorName}
                </Text>
                <Text style={{ fontSize: 7.2, color: '#8C6D14', fontFamily: 'Helvetica-Bold', marginTop: 1 }}>
                  {effectiveDirectorRole} · {safeStr(empresa.nome_empresa)}
                </Text>
                <Text style={{ fontSize: 7, color: '#4A5A6D', marginTop: 1 }}>
                  {effectiveDirectorDoc ? `${effectiveDirectorDoc} · ` : ''}
                  {diretorAssinadoEm
                    ? `Assinado em ${formatDateTimeBR(diretorAssinadoEm)}`
                    : safeStr(empresa.razao_social_cnpj_rut)}
                </Text>
              </View>
            </View>
          </View>

          <View
            style={{
              flex: 1,
              borderWidth: 1,
              borderColor: hasClientSigned ? '#A7DFC1' : '#E5DFD2',
              borderRadius: 4,
              backgroundColor: hasClientSigned ? '#F8FCF9' : '#FAF8F4',
              padding: 10,
              minHeight: 92,
              justifyContent: 'space-between',
            }}
          >
            <Text style={{ fontSize: 7.2, fontFamily: 'Helvetica-Bold', color: '#0F3D91' }}>
              CONTRATANTE · TITULAR
            </Text>
            <View>
              {safeClientSig ? (
                <Image
                  src={safeClientSig}
                  style={{ height: 32, width: 140, objectFit: 'contain', marginBottom: 3 }}
                />
              ) : (
                <Text style={{ fontSize: 8.5, fontFamily: 'Times-Italic', color: '#94A3B8', marginBottom: 8 }}>
                  Aguardando formalização eletrônica
                </Text>
              )}
              <View style={{ borderTopWidth: 0.8, borderTopColor: '#94A3B8', paddingTop: 4 }}>
                <Text style={{ fontSize: 8.2, fontFamily: 'Helvetica-Bold', color: '#0B1F33' }}>
                  {safeStr(assinadoPorNome || clienteNome, 'Contratante')}
                </Text>
                <Text style={{ fontSize: 7.1, color: '#4A5A6D', marginTop: 1 }}>
                  {assinadoPorDocumento ? `Doc.: ${assinadoPorDocumento} · ` : ''}
                  {assinadoEm
                    ? `Assinado em ${formatDateTimeBR(assinadoEm)}`
                    : 'Formalização eletrônica via Portal do Cliente'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {(hasClientSigned || hasDirectorSigned || confirmadoLeituraEm) && (
          <View
            style={[
              s.cardBlock,
              {
                marginTop: 12,
                backgroundColor: '#F3FAF6',
                borderColor: '#A7DFC1',
                padding: 11,
              },
            ]}
            wrap={false}
          >
            <Text style={[s.cardTitle, { color: '#065F46', marginBottom: 5 }]}>
              {hasClientSigned && hasDirectorSigned
                ? 'CERTIFICADO BILATERAL DE ASSINATURAS ELETRÔNICAS'
                : 'CERTIFICADO DE ASSINATURA ELETRÔNICA E AUDITORIA'}
            </Text>

            {hasDirectorSigned && (
              <View style={{ marginBottom: 5, paddingBottom: 4, borderBottomWidth: 0.6, borderBottomColor: '#BCE7CF' }}>
                <Text style={[s.cardMeta, { color: '#064E3B', fontFamily: 'Helvetica-Bold', marginBottom: 1.5 }]}>
                  1. {effectiveDirectorRole}: {effectiveDirectorName}
                  {effectiveDirectorDoc ? ` · Doc.: ${effectiveDirectorDoc}` : ''}
                  {effectiveDirectorEmail ? ` · ${effectiveDirectorEmail}` : ''}
                </Text>
                {diretorAssinadoEm && (
                  <Text style={[s.cardMeta, { color: '#064E3B', marginBottom: 1.5 }]}>
                    Modalidade: {getSignatureMethodLabel(diretorAssinaturaMetodo)} · Registrada em{' '}
                    {formatDateTimeBR(diretorAssinadoEm)}
                  </Text>
                )}
                {diretorAssinaturaHashSha256 && (
                  <Text style={[s.cardMeta, { color: '#047857', fontSize: 7.3, marginBottom: 0 }]}>
                    Hash SHA-256 (Contratado PF): {diretorAssinaturaHashSha256.toUpperCase()}
                  </Text>
                )}
              </View>
            )}

            {hasClientSigned && (
              <View style={{ marginBottom: 4 }}>
                <Text style={[s.cardMeta, { color: '#064E3B', fontFamily: 'Helvetica-Bold', marginBottom: 1.5 }]}>
                  {hasDirectorSigned ? '2. ' : ''}Contratante / Titular:{' '}
                  {safeStr(assinadoPorNome || clienteNome, 'Cliente titular')}
                  {assinadoPorDocumento ? ` · Doc.: ${assinadoPorDocumento}` : ''}
                  {assinadoPorEmail ? ` · ${assinadoPorEmail}` : ''}
                </Text>
                {assinadoEm && (
                  <Text style={[s.cardMeta, { color: '#064E3B', marginBottom: 1.5 }]}>
                    Modalidade: {getSignatureMethodLabel(assinaturaMetodo)} · Registrada em {formatDateTimeBR(assinadoEm)}
                  </Text>
                )}
                {assinaturaUrl && (
                  <Text style={[s.cardMeta, { color: '#064E3B', marginBottom: 1.5 }]}>
                    Documento assinado anexado eletronicamente ao processo.
                  </Text>
                )}
                {assinaturaHashSha256 && (
                  <Text style={[s.cardMeta, { color: '#047857', fontSize: 7.3, marginBottom: 0 }]}>
                    Hash SHA-256 (Contratante): {assinaturaHashSha256.toUpperCase()}
                  </Text>
                )}
              </View>
            )}

            {confirmadoLeituraEm && (
              <Text style={[s.cardMeta, { color: '#065F46', marginBottom: 2 }]}>
                Leitura integral confirmada em {formatDateTimeBR(confirmadoLeituraEm)}.
              </Text>
            )}
            <Text style={[s.cardMeta, { color: '#334155', fontSize: 7.4, marginTop: 2, marginBottom: 0 }]}>
              Validade jurídica eletrônica conforme Lei nº 14.063/2020 e MP nº 2.200-2/2001 (art. 10, §2º).
            </Text>
          </View>
        )}

        <View style={[s.footer, { left: 40, right: 40 }]} fixed>
          <Text style={s.footerLegal}>
            {safeStr(empresa.avisoLegal)}
            {codigoVerificacao ? ` · Cód. ${codigoVerificacao}` : ''}
          </Text>
          <Text
            style={s.footerPage}
            render={({ pageNumber, totalPages }) => `Pág. ${pageNumber} / ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
};

export async function buildGeneratedOfficialDocPdfBlob(
  input: GeneratedOfficialDocPdfInput,
): Promise<{ blob: Blob; filename: string }> {
  const logoDataUrl = input.logoDataUrl ?? (await resolvePdfLogoDataUrl(input.empresa.logoUrl));
  const blob = await pdf(<GeneratedOfficialDocPdfDocument {...input} logoDataUrl={logoDataUrl} />).toBlob();
  const filename = formatStandardDocFilename(
    input.clienteNome || 'DOCUMENTO',
    input.titulo || 'DOCUMENTO_OFICIAL',
    toIsoDate(new Date()),
    'pdf',
  );
  return { blob, filename };
}

export async function exportGeneratedOfficialDocPdf(input: GeneratedOfficialDocPdfInput): Promise<string> {
  const { blob, filename } = await buildGeneratedOfficialDocPdfBlob(input);
  triggerPdfBlobDownload(blob, filename);
  return filename;
}
