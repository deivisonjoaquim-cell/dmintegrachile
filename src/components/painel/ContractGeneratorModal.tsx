import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileCheck,
  FileText,
  History,
  Mail,
  MessageCircle,
  PenTool,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { DrawSignaturePad, UiButton } from '../ui/DesignSystem';
import { SignatureCertificateCard } from '../contracts/SignatureCertificateCard';
import { ContractDocumentSheet } from '../contracts/ContractDocumentSheet';
import { DirectorSignatureModal } from '../contracts/DirectorSignatureModal';
import {
  buildDirectorSignatureRecord,
  computeDocumentContentHash,
  doesDocumentRequireDirectorSignature,
  renderTypedSignatureToDataUrl,
  resolveDirectorIdentity,
  TYPED_SIGNATURE_STYLES,
  type TypedSignatureStyleId,
} from '../../utils/contractSignature';
import { insertContractClausesBeforeClosing } from '../../utils/contractDocumentLayout';
import { exportGeneratedOfficialDocPdf } from '../pdf/ClientPortalPdfDocuments';
import { SEED_DOCUMENT_TEMPLATES } from '../../data/seeds';
import { reportAppError } from '../../services/errorService';
import { BRAND_ASSETS } from '../../constants/brandAssets';
import { BrandLogo, shouldUseInstitutionalMark } from '../BrandLogo';
import {
  invalidateClientPortalCache,
  makeId,
  saveDocumentAudited,
  setClientPortalAccessAudited,
  uploadFileToServer,
} from '../../services/firestoreService';
import { notifyClientProcessUpdate } from '../../services/notificationService';
import type {
  Case,
  Client,
  CurrencyCode,
  Dependent,
  DocumentTemplate,
  EmpresaConfig,
  FinancialRecord,
  GeneratedDocument,
  GeneratedDocumentSignatureMethod,
  UserProfile,
  UserRole,
} from '../../types/domain';
import {
  applyTemplateVariables,
  buildWhatsAppUrl,
  formatCurrency,
  formatDateBR,
  formatDateTimeBR,
  generateVerificationCode,
  openExternalSafe,
  valorPorExtenso,
} from '../../utils/formatters';
import { CONSULTANCY_PLANS, normalizePaidModality } from '../../utils/portalAccess';

interface ContractGeneratorModalProps {
  open: boolean;
  onClose: () => void;
  role: UserRole;
  userProfile: UserProfile;
  empresa: EmpresaConfig;
  clients: Client[];
  cases: Case[];
  dependents: Dependent[];
  documentTemplates: DocumentTemplate[];
  generatedDocuments: GeneratedDocument[];
  initialClientId?: string;
  initialCaseId?: string;
  initialTemplateId?: string;
  initialEditingDoc?: GeneratedDocument | null;
  initialReceiptRecord?: FinancialRecord | null;
  onRefresh: () => Promise<void>;
  onRefreshPublic?: () => Promise<void>;
  onLogWhatsApp: (clientId: string | undefined, caseId: string | undefined, assunto: string, msg: string) => Promise<void>;
}

const FINANCIAL_TYPES = new Set(['contrato', 'recibo', 'orcamento', 'aditivo', 'termo_encerramento']);

export const ContractGeneratorModal: React.FC<ContractGeneratorModalProps> = ({
  open,
  onClose,
  role,
  userProfile,
  empresa,
  clients,
  cases,
  dependents,
  documentTemplates,
  generatedDocuments,
  initialClientId,
  initialCaseId,
  initialTemplateId,
  initialEditingDoc,
  initialReceiptRecord,
  onRefresh,
  onRefreshPublic,
  onLogWhatsApp,
}) => {
  const isAssistente = role === 'assistente';

  const availableTemplates = useMemo(() => {
    const merged = documentTemplates.length >= SEED_DOCUMENT_TEMPLATES.length ? documentTemplates : SEED_DOCUMENT_TEMPLATES;
    return isAssistente ? merged.filter((t) => !FINANCIAL_TYPES.has(t.tipo)) : merged;
  }, [documentTemplates, isAssistente]);

  const [localEmpresaOverride, setLocalEmpresaOverride] = useState<EmpresaConfig | null>(null);
  const effectiveEmpresa = localEmpresaOverride || empresa;
  const directorIdentity = useMemo(() => resolveDirectorIdentity(effectiveEmpresa), [effectiveEmpresa]);

  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [tplId, setTplId] = useState<string>(availableTemplates[0]?.id || 'doc_contrato');
  const [clientId, setClientId] = useState<string>(initialClientId || clients[0]?.id || '');
  const [caseId, setCaseId] = useState<string>(initialCaseId || '');
  const [titulo, setTitulo] = useState('');
  const [tipo, setTipo] = useState('contrato');
  const [valorNumerico, setValorNumerico] = useState<number>(3600);
  const [moeda, setMoeda] = useState<CurrencyCode>('BRL');
  const [formaPagamento, setFormaPagamento] = useState('50% na assinatura + 50% no protocolo SERMIG (Pix/Transferência)');
  const [conteudoHtml, setConteudoHtml] = useState('');
  const [status, setStatus] = useState<GeneratedDocument['status']>('Enviado');
  const [liberadoAoCliente, setLiberadoAoCliente] = useState(true);
  const [financeiro, setFinanceiro] = useState(true);
  const [autoSignDirector, setAutoSignDirector] = useState(true);
  const [directorModalOpen, setDirectorModalOpen] = useState(false);
  const [signDocAfterDirectorSetup, setSignDocAfterDirectorSetup] = useState(false);
  const [editMotivo, setEditMotivo] = useState('');

  // Cláusulas opcionais para contratos
  const [incluirDependentes, setIncluirDependentes] = useState(true);
  const [incluirParcelamento, setIncluirParcelamento] = useState(true);
  const [incluirTaxasTerceiros, setIncluirTaxasTerceiros] = useState(true);

  // Sub-views / modais internos
  const [viewMode, setViewMode] = useState<'editor' | 'preview' | 'historico' | 'assinar'>('editor');
  const [adminSignTab, setAdminSignTab] = useState<'desenhar' | 'digitar'>('desenhar');
  const [adminSignerName, setAdminSignerName] = useState('');
  const [adminSignerDoc, setAdminSignerDoc] = useState('');
  const [adminTypedStyle, setAdminTypedStyle] = useState<TypedSignatureStyleId>('classica');
  const [adminTypedInk, setAdminTypedInk] = useState<'#0B1F33' | '#0F3D91'>('#0B1F33');
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelBox, setShowCancelBox] = useState(false);
  const [externalSignLink, setExternalSignLink] = useState('');
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const clientMap = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);
  const currentDoc = useMemo(
    () => (selectedDocId ? generatedDocuments.find((g) => g.id === selectedDocId) || null : null),
    [selectedDocId, generatedDocuments],
  );

  const clientCases = useMemo(() => cases.filter((c) => c.clientId === clientId), [cases, clientId]);
  const clientDependents = useMemo(() => dependents.filter((d) => d.clientId === clientId), [dependents, clientId]);

  const fillTemplate = (
    targetTplId: string,
    targetClientId: string,
    targetCaseId: string,
    opts?: {
      valor?: number;
      cur?: CurrencyCode;
      forma?: string;
      reciboNumero?: string;
      reciboDesc?: string;
      incDep?: boolean;
      incParc?: boolean;
      incTax?: boolean;
    },
  ) => {
    const tpl = availableTemplates.find((t) => t.id === targetTplId) || availableTemplates[0];
    if (!tpl) return;
    const cl = clientMap.get(targetClientId);
    const cs = cases.find((c) => c.id === targetCaseId) || cases.find((c) => c.clientId === targetClientId);
    const deps = dependents.filter((d) => d.clientId === targetClientId);

    const vNum = opts?.valor ?? valorNumerico;
    const cur = opts?.cur ?? moeda;
    const valorFmt = `${formatCurrency(vNum, cur)} (${valorPorExtenso(vNum, cur)})`;
    const baseText =
      tpl.id === 'doc_contrato' && effectiveEmpresa.textoContratoPadrao
        ? effectiveEmpresa.textoContratoPadrao
        : tpl.id === 'doc_recibo' && effectiveEmpresa.textoReciboPadrao
          ? `RECIBO OFICIAL Nº ${opts?.reciboNumero || 'REC-AUTO'}\n\nRECEBEDOR: {{empresa_diretor_nome}}, pessoa física, {{empresa_diretor_cargo}}, inscrito no {{empresa_diretor_documento}}, atuando como representante da {{empresa_nome}}, com atendimento em {{empresa_endereco}}.\nPAGADOR(A) / TITULAR: {{cliente_nome}}, CPF nº {{cliente_cpf}}, Passaporte nº {{cliente_passaporte}}, e-mail {{cliente_email}}.\n\nCLÁUSULA 1ª – QUITAÇÃO E REFERÊNCIA\n1.1. ${effectiveEmpresa.textoReciboPadrao}\n\nCLÁUSULA 2ª – MEIO DE PAGAMENTO E DISTINÇÃO DE TAXAS\n2.1. Meio de pagamento: {{forma_pagamento}}.\n2.2. Valores correspondem exclusivamente aos honorários ou reembolsos discriminados, não se confundindo com taxas oficiais do SERMIG, Registro Civil ou Apostila de Haia.\n\n{{empresa_endereco}}, {{data_atual}}.`
          : tpl.conteudoHtml;

    const dirId = resolveDirectorIdentity(effectiveEmpresa);
    const formattedDirectorDoc = dirId.documento || 'CPF 091.201.117-38';
    let filled = applyTemplateVariables(baseText, {
      empresa_nome: effectiveEmpresa.nome_empresa,
      empresa_doc: effectiveEmpresa.razao_social_cnpj_rut,
      empresa_endereco: effectiveEmpresa.endereco_cidade,
      empresa_responsavel: effectiveEmpresa.responsavel_tecnico,
      empresa_email: effectiveEmpresa.email,
      empresa_diretor_nome: dirId.nome,
      empresa_diretor_cargo: dirId.cargo,
      empresa_diretor_documento: formattedDirectorDoc,
      foro_comarca: effectiveEmpresa.foro_comarca,
      cliente_nome: cl?.nomeCompleto || '[preencher nome completo]',
      cliente_nacionalidade: cl?.nacionalidade || 'Brasileira',
      cliente_estado_civil: cl?.estadoCivil || '[preencher estado civil]',
      cliente_profissao: cl?.profissao || '[preencher profissão]',
      cliente_cpf: cl?.cpf || '[preencher CPF]',
      cliente_passaporte: cl?.passaporte?.numero || '[preencher passaporte]',
      cliente_endereco: cl?.enderecoCompleto || '[preencher endereço]',
      cliente_email: cl?.email || '',
      cliente_whatsapp: cl?.whatsapp || '',
      objeto_servico: cs?.titulo || 'Assessoria Migratória para Residência no Chile',
      valor_contrato: valorFmt,
      forma_pagamento: opts?.forma ?? formaPagamento,
      descricao_pagamento: opts?.reciboDesc || 'Honorários de Assessoria Migratória',
      valor_pago: valorFmt,
      caso_titulo: cs?.titulo || 'Processo Migratório Chile',
      data_atual: formatDateBR(new Date()),
    });

    const modality = normalizePaidModality(cl?.modalidadeConsultoria || cs?.modalidadeConsultoria);
    const modalitySpec = CONSULTANCY_PLANS[modality];

    if (tpl.tipo === 'contrato') {
      const addDep = opts?.incDep ?? incluirDependentes;
      const addParc = opts?.incParc ?? incluirParcelamento;
      const addTax = opts?.incTax ?? incluirTaxasTerceiros;
      const extras: string[] = [];
      extras.push(
        modality === 'orientativa'
          ? `CLÁUSULA DE MODALIDADE – CONSULTORIA ORIENTATIVA\nFica expressamente ajustado que o presente contrato refere-se à modalidade ${modalitySpec.nome}. Caberá ao CONTRATADO fornecer diagnóstico técnico, checklist personalizado na ordem de validade, conferência prévia dos documentos enviados no Portal e orientação passo a passo por reunião/chat. O protocolo oficial no sistema do SERMIG (Servicio Nacional de Migraciones) e o acompanhamento direto das notificações oficiais serão realizados pelo(a) próprio(a) CONTRATANTE.`
          : `CLÁUSULA DE MODALIDADE – CONSULTORIA COMPLETA (GESTÃO INTEGRAL)\nFica expressamente ajustado que o presente contrato refere-se à modalidade ${modalitySpec.nome}. Caberá ao CONTRATADO conduzir integralmente a organização do dossiê, conferência documental, realização do protocolo oficial junto ao SERMIG, monitoramento de prazos e eventuais requerimentos oficiais, além das orientações pós-aprovação (Estampado Eletrônico e Cédula / RUT).`,
      );
      if (addDep && deps.length > 0) {
        extras.push(
          `CLÁUSULA ADICIONAL – DEPENDENTES VINCULADOS\nIncluem-se no escopo operacional os seguintes dependentes familiares: ${deps
            .map((d) => `${d.nomeCompleto} (${d.parentesco})`)
            .join('; ')}.`,
        );
      }
      if (addParc) {
        extras.push(
          `CLÁUSULA ADICIONAL – CONDIÇÕES DE PARCELAMENTO\nForma ajustada: ${opts?.forma ?? formaPagamento}. O atraso superior a 10 dias suspende o protocolo até regularização financeira.`,
        );
      }
      if (addTax) {
        extras.push(
          `CLÁUSULA ADICIONAL – TAXAS OFICIAIS E TERCEIROS\nTaxas governamentais do SERMIG, Registro Civil (Cédula), Apostila de Haia (CNJ) e traduções juramentadas correm por conta direta do(a) CONTRATANTE, sem retenção pelo CONTRATADO salvo reembolso comprovado.`,
        );
      }
      if (extras.length > 0) {
        filled = insertContractClausesBeforeClosing(filled, extras);
      }
    }

    setTplId(tpl.id);
    setTitulo(opts?.reciboNumero ? `Recibo Oficial ${opts.reciboNumero} — ${cl?.nomeCompleto || ''}` : tpl.titulo);
    setTipo(tpl.tipo);
    setFinanceiro(FINANCIAL_TYPES.has(tpl.tipo));
    setConteudoHtml(filled);
  };

  useEffect(() => {
    if (!open) return;
    setFeedback(null);
    setErrorMsg(null);
    setShowCancelBox(false);
    setCancelReason('');

    if (initialEditingDoc) {
      setSelectedDocId(initialEditingDoc.id);
      setClientId(initialEditingDoc.clientId || '');
      setCaseId(initialEditingDoc.caseId || '');
      setTitulo(initialEditingDoc.titulo || '');
      setTipo(initialEditingDoc.tipo || 'contrato');
      setConteudoHtml(initialEditingDoc.conteudoHtml || '');
      setStatus(initialEditingDoc.status || 'Rascunho');
      setLiberadoAoCliente(Boolean(initialEditingDoc.liberadoAoCliente));
      setFinanceiro(Boolean(initialEditingDoc.financeiro));
      setExternalSignLink(initialEditingDoc.assinaturaLinkExterno || '');
      setViewMode('editor');
      return;
    }

    if (initialReceiptRecord) {
      const nextNum = `REC-${new Date().getFullYear()}-${String(
        generatedDocuments.filter((g) => g.tipo === 'recibo').length + 1,
      ).padStart(3, '0')}`;
      const targetCid = initialReceiptRecord.clientId || initialClientId || clients[0]?.id || '';
      const targetCase = initialReceiptRecord.caseId || initialCaseId || '';
      setSelectedDocId(null);
      setClientId(targetCid);
      setCaseId(targetCase);
      setValorNumerico(initialReceiptRecord.valor);
      setMoeda(initialReceiptRecord.moeda);
      setFormaPagamento(initialReceiptRecord.formaPagamento || 'Transferência / Pix');
      setStatus('Revisado');
      setLiberadoAoCliente(true);
      setViewMode('preview');
      fillTemplate('doc_recibo', targetCid, targetCase, {
        valor: initialReceiptRecord.valor,
        cur: initialReceiptRecord.moeda,
        forma: initialReceiptRecord.formaPagamento || 'Pix / Transferência',
        reciboNumero: initialReceiptRecord.reciboNumero || nextNum,
        reciboDesc: `${initialReceiptRecord.tipo}: ${initialReceiptRecord.descricao}`,
      });
      return;
    }

    const cid = initialClientId || clients[0]?.id || '';
    const csid = initialCaseId || cases.find((c) => c.clientId === cid)?.id || '';
    const tid = initialTemplateId || availableTemplates[0]?.id || 'doc_contrato';
    setSelectedDocId(null);
    setClientId(cid);
    setCaseId(csid);
    setStatus(tid === 'doc_recibo' ? 'Revisado' : 'Enviado');
    setLiberadoAoCliente(true);
    setViewMode('editor');
    fillTemplate(tid, cid, csid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialEditingDoc?.id, initialReceiptRecord?.id, initialClientId, initialCaseId, initialTemplateId]);

  const missingPlaceholders = useMemo(() => {
    const matches = conteudoHtml.match(/\[preencher[^\]]*\]/gi) || [];
    return Array.from(new Set(matches));
  }, [conteudoHtml]);

  if (!open) return null;

  const hasPendingPlaceholders = missingPlaceholders.length > 0;
  const isCancelled = Boolean(currentDoc?.canceladoEm);

  const handleSave = async (nextStatusOverride?: GeneratedDocument['status']) => {
    setErrorMsg(null);
    if (!clientId) {
      setErrorMsg('Selecione o cliente antes de salvar.');
      return;
    }
    if (isAssistente && financeiro) {
      setErrorMsg('Perfil Assistente não tem permissão para emitir documentos financeiros.');
      return;
    }
    if (hasPendingPlaceholders) {
      setErrorMsg(`Bloqueado: substitua todos os marcadores pendentes (${missingPlaceholders.join(', ')}) antes de finalizar.`);
      return;
    }
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const targetStatus = nextStatusOverride || status;
      const effectiveLiberado =
        liberadoAoCliente ||
        nextStatusOverride === 'Enviado' ||
        nextStatusOverride === 'Revisado' ||
        nextStatusOverride === 'Assinado';
      const requiresDirector = doesDocumentRequireDirectorSignature(tipo);
      let savedTitle = titulo.trim() || 'Documento Institucional';
      if (currentDoc) {
        const nextHist = [
          ...(currentDoc.historicoVersoes || []),
          {
            versao: currentDoc.versao,
            conteudoHtml: currentDoc.conteudoHtml,
            data: currentDoc.updatedAt || currentDoc.createdAt,
            autor: userProfile.nome || userProfile.email,
            motivo: editMotivo.trim() || 'Nova edição no documento',
          },
        ];
        let updated: GeneratedDocument = {
          ...currentDoc,
          tipo,
          titulo: titulo.trim(),
          clientId,
          caseId: caseId || undefined,
          conteudoHtml,
          versao: currentDoc.versao + 1,
          status: targetStatus,
          codigoVerificacao: currentDoc.codigoVerificacao || generateVerificationCode('DOC'),
          historicoVersoes: nextHist,
          liberadoAoCliente: effectiveLiberado,
          financeiro,
          requerAssinaturaDiretor: currentDoc.requerAssinaturaDiretor ?? requiresDirector,
          assinaturaLinkExterno: externalSignLink || currentDoc.assinaturaLinkExterno,
        };
        if (autoSignDirector && !updated.diretorAssinadoEm && directorIdentity.isConfigured) {
          const dirPatch = await buildDirectorSignatureRecord({
            doc: updated,
            directorNome: directorIdentity.nome,
            directorCargo: directorIdentity.cargo,
            directorEmail: directorIdentity.email,
            directorDocumento: directorIdentity.documento,
            signatureDataUrl: directorIdentity.signatureDataUrl,
            method: directorIdentity.signatureMethod,
            nowIso: now,
          });
          updated = { ...updated, ...dirPatch };
        }
        await saveDocumentAudited('generatedDocuments', currentDoc.id, updated as unknown as Record<string, unknown>, false, role, 'editar_doc_gerado', currentDoc);
        savedTitle = updated.titulo;
        setStatus(targetStatus);
        setLiberadoAoCliente(effectiveLiberado);
        setEditMotivo('');
        setFeedback(
          `Documento atualizado para v${updated.versao} (${updated.status})${effectiveLiberado ? ' · Disponível no Portal do Cliente' : ''}${updated.diretorAssinadoEm ? ' · Assinado pelo Contratado (PF)' : ''}.`,
        );
      } else {
        const id = makeId('gdoc');
        const code = generateVerificationCode(tipo === 'recibo' ? 'REC' : 'DOC');
        let record: GeneratedDocument = {
          id,
          tipo,
          titulo: savedTitle,
          clientId,
          caseId: caseId || undefined,
          conteudoHtml,
          versao: 1,
          status: targetStatus,
          codigoVerificacao: code,
          historicoVersoes: [],
          liberadoAoCliente: effectiveLiberado,
          financeiro,
          requerAssinaturaDiretor: requiresDirector,
          assinaturaLinkExterno: externalSignLink || undefined,
          autorNome: userProfile.nome || userProfile.email,
          createdAt: now,
        };
        if (autoSignDirector && directorIdentity.isConfigured) {
          const dirPatch = await buildDirectorSignatureRecord({
            doc: record,
            directorNome: directorIdentity.nome,
            directorCargo: directorIdentity.cargo,
            directorEmail: directorIdentity.email,
            directorDocumento: directorIdentity.documento,
            signatureDataUrl: directorIdentity.signatureDataUrl,
            method: directorIdentity.signatureMethod,
            nowIso: now,
          });
          record = { ...record, ...dirPatch };
        }
        await saveDocumentAudited('generatedDocuments', id, record as unknown as Record<string, unknown>, true, role, 'criar_doc_gerado');
        setSelectedDocId(id);
        setStatus(targetStatus);
        setLiberadoAoCliente(effectiveLiberado);
        setFeedback(
          `Documento "${record.titulo}" criado (${code})${effectiveLiberado ? ' e enviado ao Portal do Cliente' : ''}${record.diretorAssinadoEm ? ' com assinatura oficial do Contratado (PF)' : ''}.`,
        );
      }
      invalidateClientPortalCache(clientId);
      if (effectiveLiberado) {
        void notifyClientProcessUpdate({
          clientId,
          caseId: caseId || undefined,
          tipo: 'documento',
          titulo:
            targetStatus === 'Enviado'
              ? `Novo contrato/termo para assinatura: ${savedTitle}`
              : `Documento disponível no Portal: ${savedTitle}`,
          mensagem:
            targetStatus === 'Enviado'
              ? `O documento "${savedTitle}" foi enviado para o seu Portal do Cliente. Acesse para ler e assinar digitalmente.`
              : `O documento "${savedTitle}" já está disponível para consulta no seu Portal do Cliente.`,
          linkDestino: '/portal?tab=documentos',
          criadoPorUid: userProfile.uid,
          criadoPorNome: userProfile.nome || userProfile.email,
        }).catch(() => undefined);
      }
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleSignAsDirectorNow = async (cfgOverride?: EmpresaConfig) => {
    if (!currentDoc) return;
    const cfgToUse = cfgOverride || effectiveEmpresa;
    const idCheck = resolveDirectorIdentity(cfgToUse);
    if (!idCheck.isConfigured) {
      setSignDocAfterDirectorSetup(true);
      setDirectorModalOpen(true);
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const dirPatch = await buildDirectorSignatureRecord({
        doc: currentDoc,
        directorNome: idCheck.nome,
        directorCargo: idCheck.cargo,
        directorEmail: idCheck.email,
        directorDocumento: idCheck.documento,
        signatureDataUrl: idCheck.signatureDataUrl,
        method: idCheck.signatureMethod,
      });
      const updated: GeneratedDocument = {
        ...currentDoc,
        ...dirPatch,
        updatedAt: new Date().toISOString(),
      };
      await saveDocumentAudited(
        'generatedDocuments',
        currentDoc.id,
        updated as unknown as Record<string, unknown>,
        false,
        role,
        'assinatura_diretor_tecnico',
      );
      setFeedback(`Assinatura do ${idCheck.cargo} (${idCheck.nome}) registrada com selo SHA-256!`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível registrar a assinatura do Contratado (PF).');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSignatureData = async (
    signatureDataUrl: string,
    method: GeneratedDocumentSignatureMethod = 'desenhada',
  ) => {
    if (!currentDoc) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const now = new Date().toISOString();
      const targetClient = clientMap.get(currentDoc.clientId);
      const signerName = (adminSignerName || targetClient?.nomeCompleto || userProfile.nome || '').trim();
      const signerDoc = (
        adminSignerDoc ||
        targetClient?.cpf ||
        (typeof targetClient?.passaporte?.numero === 'string' ? targetClient.passaporte.numero : '')
      ).trim();
      const signerEmail = (targetClient?.email || userProfile.email || '').trim().toLowerCase();
      const contentHash = await computeDocumentContentHash({
        conteudoHtml: currentDoc.conteudoHtml,
        titulo: currentDoc.titulo,
        docId: currentDoc.id,
        versao: currentDoc.versao,
      });

      const updated: GeneratedDocument = {
        ...currentDoc,
        status: 'Assinado',
        assinaturaDataUrl: signatureDataUrl,
        assinadoEm: now,
        assinaturaMetodo: method,
        assinadoPorNome: signerName || undefined,
        assinadoPorEmail: signerEmail || undefined,
        assinadoPorDocumento: signerDoc || undefined,
        assinaturaHashSha256: contentHash,
        assinaturaUserAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 240) : undefined,
        assinaturaAceiteTermo: true,
      };
      await saveDocumentAudited('generatedDocuments', currentDoc.id, updated as unknown as Record<string, unknown>, false, role, 'assinatura_doc');
      setStatus('Assinado');
      setFeedback('Assinatura eletrônica e certificado SHA-256 registrados com sucesso!');
      setViewMode('preview');
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleUploadSignedPdf = async (file: File) => {
    if (!currentDoc) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const uploaded = await uploadFileToServer(file);
      const now = new Date().toISOString();
      const targetClient = clientMap.get(currentDoc.clientId);
      const signerName = (adminSignerName || targetClient?.nomeCompleto || userProfile.nome || '').trim();
      const signerDoc = (
        adminSignerDoc ||
        targetClient?.cpf ||
        (typeof targetClient?.passaporte?.numero === 'string' ? targetClient.passaporte.numero : '')
      ).trim();
      const signerEmail = (targetClient?.email || userProfile.email || '').trim().toLowerCase();
      const contentHash = await computeDocumentContentHash({
        conteudoHtml: currentDoc.conteudoHtml,
        titulo: currentDoc.titulo,
        docId: currentDoc.id,
        versao: currentDoc.versao,
      });
      const updated: GeneratedDocument = {
        ...currentDoc,
        status: 'Assinado',
        assinaturaUrl: uploaded.url,
        assinadoEm: now,
        assinaturaMetodo: 'pdf_anexado',
        assinadoPorNome: signerName || undefined,
        assinadoPorEmail: signerEmail || undefined,
        assinadoPorDocumento: signerDoc || undefined,
        assinaturaHashSha256: contentHash,
        assinaturaAceiteTermo: true,
      };
      await saveDocumentAudited('generatedDocuments', currentDoc.id, updated as unknown as Record<string, unknown>, false, role, 'upload_doc_assinado');
      setStatus('Assinado');
      setFeedback('Documento assinado anexado com registro SHA-256!');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha no upload da assinatura.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelDoc = async () => {
    if (!currentDoc || !cancelReason.trim()) {
      setErrorMsg('Informe o motivo do cancelamento.');
      return;
    }
    setSaving(true);
    try {
      const updated: GeneratedDocument = {
        ...currentDoc,
        status: 'Arquivado',
        liberadoAoCliente: false,
        motivoCancelamento: cancelReason.trim(),
        canceladoEm: new Date().toISOString(),
      };
      await saveDocumentAudited('generatedDocuments', currentDoc.id, updated as unknown as Record<string, unknown>, false, role, 'cancelar_doc_gerado', currentDoc);
      setShowCancelBox(false);
      setFeedback('Documento cancelado com registro auditado (histórico preservado).');
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const selectedClient = clientMap.get(clientId);
  const verCode = currentDoc?.codigoVerificacao || 'PRE-VISUALIZACAO';

  const handleDownloadPdf = async () => {
    setErrorMsg(null);
    setExportingPdf(true);
    try {
      const filename = await exportGeneratedOfficialDocPdf({
        empresa: effectiveEmpresa,
        titulo: titulo || 'Documento Oficial',
        conteudo: conteudoHtml,
        codigoVerificacao: verCode,
        versao: currentDoc?.versao || 1,
        status,
        clienteNome: selectedClient?.nomeCompleto,
        assinaturaDataUrl: currentDoc?.assinaturaDataUrl,
        assinaturaUrl: currentDoc?.assinaturaUrl,
        assinadoEm: currentDoc?.assinadoEm,
        assinaturaMetodo: currentDoc?.assinaturaMetodo,
        assinadoPorNome: currentDoc?.assinadoPorNome || selectedClient?.nomeCompleto,
        assinadoPorEmail: currentDoc?.assinadoPorEmail || selectedClient?.email,
        assinadoPorDocumento:
          currentDoc?.assinadoPorDocumento ||
          selectedClient?.cpf ||
          (typeof selectedClient?.passaporte?.numero === 'string' ? selectedClient.passaporte.numero : undefined),
        assinaturaHashSha256: currentDoc?.assinaturaHashSha256,
        requerAssinaturaDiretor: currentDoc?.requerAssinaturaDiretor ?? doesDocumentRequireDirectorSignature(tipo),
        diretorAssinaturaDataUrl: currentDoc?.diretorAssinaturaDataUrl,
        diretorAssinadoEm: currentDoc?.diretorAssinadoEm,
        diretorAssinaturaMetodo: currentDoc?.diretorAssinaturaMetodo,
        diretorAssinadoPorNome: currentDoc?.diretorAssinadoPorNome,
        diretorAssinadoPorCargo: currentDoc?.diretorAssinadoPorCargo,
        diretorAssinadoPorEmail: currentDoc?.diretorAssinadoPorEmail,
        diretorAssinadoPorDocumento: currentDoc?.diretorAssinadoPorDocumento,
        diretorAssinaturaHashSha256: currentDoc?.diretorAssinaturaHashSha256,
        confirmadoLeituraEm: currentDoc?.confirmadoLeituraEm,
        canceladoMotivo: isCancelled ? currentDoc?.motivoCancelamento : undefined,
      });
      setFeedback(`PDF multi-páginas gerado: ${filename}`);
    } catch (err) {
      reportAppError(err, { source: 'pdf' });
      setErrorMsg('Não foi possível gerar o PDF agora. Use a opção Imprimir ou tente novamente.');
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 flex items-center justify-center p-3 sm:p-4 print-modal-backdrop" role="dialog" aria-modal="true">
      <div className="bg-white dark:bg-[#0D1422] rounded-2xl max-w-5xl w-full max-h-[94vh] flex flex-col overflow-hidden shadow-2xl print-modal-dialog">
        {/* Topbar */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2E47] flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-5 h-5 text-[var(--color-primary)] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {currentDoc ? `${currentDoc.titulo} (v${currentDoc.versao})` : 'Gerador de Contratos, Recibos & Documentos'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                13 modelos oficiais · Versionamento com histórico · Código verificador QR · Aviso de revisão jurídica
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 max-w-full">
            {(['editor', 'preview', 'historico', 'assinar'] as const).map((m) => (
              <button
                key={m}
                type="button"
                disabled={(m === 'historico' || m === 'assinar') && !currentDoc}
                onClick={() => setViewMode(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-40 ${
                  viewMode === m ? 'bg-slate-900 text-white border-slate-900' : 'bg-white dark:bg-[#0D1422] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-[#2C3F5E]'
                }`}
              >
                {m === 'editor' ? 'Editar' : m === 'preview' ? 'Prévia A4 / PDF' : m === 'historico' ? `Versões (${currentDoc?.historicoVersoes?.length || 0})` : 'Assinatura'}
              </button>
            ))}
            <button type="button" onClick={onClose} aria-label="Fechar gerador" className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2E47]">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 print-modal-scroll">
          {feedback && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-300 font-medium no-print">
              {feedback}
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs text-[#C82333] dark:text-red-400 font-medium no-print">
              {errorMsg}
            </div>
          )}

          {isCancelled && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs text-[#C82333] dark:text-red-400 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                <strong>DOCUMENTO CANCELADO</strong> em {formatDateTimeBR(currentDoc?.canceladoEm)} — Motivo: {currentDoc?.motivoCancelamento}
              </span>
            </div>
          )}

          {viewMode === 'editor' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 dark:bg-[#111C30] p-4 rounded-xl border border-slate-200 dark:border-[#1E2E47]">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">Modelo (13 disponíveis)</label>
                  <select
                    value={tplId}
                    onChange={(e) => fillTemplate(e.target.value, clientId, caseId)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                  >
                    {availableTemplates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.titulo}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">Cliente *</label>
                  <select
                    value={clientId}
                    onChange={(e) => {
                      const nextCid = e.target.value;
                      const firstCase = cases.find((c) => c.clientId === nextCid)?.id || '';
                      setClientId(nextCid);
                      setCaseId(firstCase);
                      if (!currentDoc) fillTemplate(tplId, nextCid, firstCase);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                  >
                    <option value="">Selecione...</option>
                    {clients.filter((c) => !c.arquivado).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nomeCompleto}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">Caso vinculado</label>
                  <select
                    value={caseId}
                    onChange={(e) => {
                      setCaseId(e.target.value);
                      if (!currentDoc) fillTemplate(tplId, clientId, e.target.value);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                  >
                    <option value="">Nenhum / Geral</option>
                    {clientCases.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.titulo}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">Ciclo de vida / Status</label>
                  <select
                    value={status}
                    disabled={isCancelled}
                    onChange={(e) => setStatus(e.target.value as GeneratedDocument['status'])}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422] font-semibold"
                  >
                    <option value="Rascunho">Rascunho</option>
                    <option value="Revisado">Revisado</option>
                    <option value="Enviado">Enviado</option>
                    <option value="Assinado">Assinado</option>
                    <option value="Arquivado">Arquivado</option>
                  </select>
                </div>
              </div>

              {!isAssistente && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white dark:bg-[#0D1422] p-3.5 rounded-xl border border-slate-200 dark:border-[#1E2E47]">
                  <div className="flex gap-2">
                    <div className="w-24">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">Moeda</label>
                      <select value={moeda} onChange={(e) => setMoeda(e.target.value as CurrencyCode)} className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]">
                        <option value="BRL">BRL</option>
                        <option value="CLP">CLP</option>
                        <option value="USD">USD</option>
                      </select>
                    </div>
                    <div className="flex-1">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">Valor (com extenso auto)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={valorNumerico}
                        onChange={(e) => setValorNumerico(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs tabular-nums"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">Forma de pagamento</label>
                    <input
                      value={formaPagamento}
                      onChange={(e) => setFormaPagamento(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                    />
                  </div>
                  <div className="flex items-end">
                    <UiButton
                      type="button"
                      size="sm"
                      className="w-full"
                      onClick={() => fillTemplate(tplId, clientId, caseId)}
                    >
                      Reaplicar variáveis ({formatCurrency(valorNumerico, moeda)})
                    </UiButton>
                  </div>
                </div>
              )}

              {tipo === 'contrato' && (
                <div className="flex flex-wrap gap-4 p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Cláusulas opcionais:</span>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={incluirDependentes}
                      onChange={(e) => {
                        setIncluirDependentes(e.target.checked);
                        fillTemplate(tplId, clientId, caseId, { incDep: e.target.checked });
                      }}
                    />
                    Incluir dependentes ({clientDependents.length})
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={incluirParcelamento}
                      onChange={(e) => {
                        setIncluirParcelamento(e.target.checked);
                        fillTemplate(tplId, clientId, caseId, { incParc: e.target.checked });
                      }}
                    />
                    Cláusula de parcelamento
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={incluirTaxasTerceiros}
                      onChange={(e) => {
                        setIncluirTaxasTerceiros(e.target.checked);
                        fillTemplate(tplId, clientId, caseId, { incTax: e.target.checked });
                      }}
                    />
                    Cláusula de taxas terceiros (SERMIG/CNJ)
                  </label>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Título do documento</label>
                <input
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Corpo do documento</label>
                  <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-2 py-0.5 rounded">
                    Nota jurídica: Revisar com advogado antes do uso
                  </span>
                </div>
                <textarea
                  rows={12}
                  value={conteudoHtml}
                  onChange={(e) => setConteudoHtml(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs font-mono ${
                    hasPendingPlaceholders ? 'border-amber-400 bg-amber-50/30 dark:bg-amber-950/40' : 'border-slate-300 dark:border-[#2C3F5E]'
                  }`}
                />
                {hasPendingPlaceholders && (
                  <div className="mt-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-300 flex flex-wrap items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
                    <span>Campos pendentes bloqueando finalização:</span>
                    {missingPlaceholders.map((m) => (
                      <span key={m} className="px-2 py-0.5 rounded bg-amber-200 text-amber-950 dark:text-amber-300 font-mono font-bold text-[11px]">
                        {m}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {currentDoc && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Motivo da revisão (para histórico de versões)</label>
                  <input
                    value={editMotivo}
                    onChange={(e) => setEditMotivo(e.target.value)}
                    placeholder="Ex.: Ajuste de parcelas e endereço atualizado do titular"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                  />
                </div>
              )}

              <div className="space-y-2.5 pt-1 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47]">
                  {directorIdentity.isConfigured ? (
                    <label className="inline-flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoSignDirector}
                        onChange={(e) => setAutoSignDirector(e.target.checked)}
                      />
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        Assinar automaticamente como {directorIdentity.cargo} ({directorIdentity.nome}) ao salvar
                      </span>
                    </label>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                      <span className="text-amber-800 dark:text-amber-300 font-medium">
                        Assinatura do Contratado (PF) ainda não configurada. Configure para assinar contratos e documentos automaticamente.
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSignDocAfterDirectorSetup(false);
                          setDirectorModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] text-white text-[11px] font-semibold hover:opacity-95 whitespace-nowrap"
                      >
                        <PenTool className="w-3 h-3 text-[#E5C76B]" />
                        Configurar Assinatura do Contratado
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={financeiro}
                      disabled={isAssistente}
                      onChange={(e) => setFinanceiro(e.target.checked)}
                    />
                    Documento financeiro (oculto para Assistente)
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={liberadoAoCliente}
                      onChange={(e) => setLiberadoAoCliente(e.target.checked)}
                    />
                    Disponibilizar no Portal do Cliente
                  </label>
                </div>
              </div>
              {liberadoAoCliente && selectedClient && !selectedClient.portalLiberado && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-950 dark:text-amber-300 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Atenção: o acesso ao Portal do Cliente de <strong>{selectedClient.nomeCompleto}</strong> ainda está bloqueado (o cliente verá apenas &ldquo;Diagnóstico Gratuito&rdquo; até o portal ser liberado).
                  </span>
                  {(role === 'admin' || role === 'consultor') && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={async () => {
                        setSaving(true);
                        try {
                          await setClientPortalAccessAudited({
                            client: selectedClient,
                            portalLiberado: true,
                            modalidadeConsultoria: normalizePaidModality(selectedClient.modalidadeConsultoria),
                            role,
                          });
                          setFeedback(`Portal do Cliente LIBERADO para ${selectedClient.nomeCompleto}!`);
                          await onRefresh();
                        } finally {
                          setSaving(false);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0B1F33] text-white text-xs font-semibold hover:opacity-95 whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      Liberar Portal do Cliente Agora
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {viewMode === 'preview' && (
            <div className="space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-2 no-print">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Pré-visualização A4 institucional pronta para impressão ou exportação em PDF pelo navegador.
                </p>
                <div className="flex flex-wrap gap-2">
                  <UiButton
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={exportingPdf}
                    onClick={() => void handleDownloadPdf()}
                  >
                    <Download className="w-3.5 h-3.5" />
                    {exportingPdf ? 'Gerando PDF...' : 'Baixar PDF A4'}
                  </UiButton>
                  <UiButton type="button" size="sm" variant="outline" onClick={() => window.print()}>
                    <Printer className="w-3.5 h-3.5" />
                    Imprimir
                  </UiButton>
                  {selectedClient?.whatsapp && (
                    <UiButton
                      type="button"
                      size="sm"
                      variant="success"
                      onClick={async () => {
                        const msg = `Olá, ${selectedClient.nomeCompleto}! O documento "${titulo}" (cód. ${verCode}) foi disponibilizado para você no Portal do Cliente.`;
                        openExternalSafe(buildWhatsAppUrl(selectedClient.whatsapp, msg));
                        await onLogWhatsApp(selectedClient.id, caseId || undefined, `Envio Doc: ${titulo}`, msg);
                        if (currentDoc && currentDoc.status !== 'Assinado') {
                          await handleSave('Enviado');
                        }
                      }}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Enviar no WhatsApp
                    </UiButton>
                  )}
                  {selectedClient?.email && (
                    <a
                      href={`mailto:${selectedClient.email}?subject=${encodeURIComponent(titulo)}&body=${encodeURIComponent(
                        `Olá ${selectedClient.nomeCompleto},\n\nSegue o documento "${titulo}" (Código de verificação: ${verCode}) disponível no seu Portal do Cliente.`,
                      )}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238]"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      E-mail
                    </a>
                  )}
                </div>
              </div>

              {/* A4 Sheet — Enquadramento editorial estruturado */}
              <div className="max-w-full sm:max-w-3xl mx-auto print-sheet">
                <ContractDocumentSheet
                  doc={{
                    ...(currentDoc || {}),
                    titulo,
                    conteudoHtml,
                    codigoVerificacao: verCode,
                    versao: currentDoc?.versao || 1,
                    status,
                    requerAssinaturaDiretor: currentDoc?.requerAssinaturaDiretor ?? doesDocumentRequireDirectorSignature(tipo),
                    canceladoEm: isCancelled ? currentDoc?.canceladoEm || new Date().toISOString() : undefined,
                    motivoCancelamento: currentDoc?.motivoCancelamento,
                  }}
                  empresa={effectiveEmpresa}
                  fallbackSigner={{
                    nome: selectedClient?.nomeCompleto,
                    email: selectedClient?.email,
                    documento:
                      selectedClient?.cpf ||
                      (typeof selectedClient?.passaporte?.numero === 'string'
                        ? selectedClient.passaporte.numero
                        : undefined),
                  }}
                  showClauseNav
                  showCertificate={Boolean(currentDoc)}
                />
              </div>
            </div>
          )}

          {viewMode === 'historico' && currentDoc && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <History className="w-4 h-4 text-[var(--color-primary)]" />
                Histórico de Versões — Comparação com Versão Atual (v{currentDoc.versao})
              </h3>
              {(currentDoc.historicoVersoes || []).length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">Esta é a versão inicial (v1) deste documento.</p>
              ) : (
                <div className="space-y-4">
                  {[...(currentDoc.historicoVersoes || [])].reverse().map((hv, idx) => (
                    <div key={idx} className="border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          Versão {hv.versao} · {formatDateTimeBR(hv.data)} · {hv.autor}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300">{hv.motivo}</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                        <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47]">
                          <p className="font-semibold text-slate-600 dark:text-slate-300 mb-1">Versão {hv.versao} (Anterior)</p>
                          <pre className="whitespace-pre-wrap font-mono text-slate-700 dark:text-slate-200 max-h-48 overflow-y-auto">{hv.conteudoHtml}</pre>
                        </div>
                        <div className="p-3 rounded-lg bg-emerald-50/40 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60">
                          <p className="font-semibold text-emerald-800 dark:text-emerald-300 mb-1">Versão Atual (v{currentDoc.versao})</p>
                          <pre className="whitespace-pre-wrap font-mono text-slate-800 dark:text-slate-100 max-h-48 overflow-y-auto">{currentDoc.conteudoHtml}</pre>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {viewMode === 'assinar' && currentDoc && (
            <div className="space-y-5">
              {(currentDoc.assinaturaDataUrl ||
                currentDoc.assinaturaUrl ||
                currentDoc.assinadoEm ||
                currentDoc.diretorAssinadoEm ||
                currentDoc.diretorAssinaturaDataUrl) && (
                <SignatureCertificateCard
                  doc={currentDoc}
                  empresa={effectiveEmpresa}
                  fallbackSigner={{
                    nome: selectedClient?.nomeCompleto,
                    email: selectedClient?.email,
                    documento:
                      selectedClient?.cpf ||
                      (typeof selectedClient?.passaporte?.numero === 'string' ? selectedClient.passaporte.numero : undefined),
                  }}
                />
              )}

              {/* Bloco 1: Assinatura Oficial do Contratado (PF) */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-slate-50/80 dark:bg-[#111C30]/80 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#8C6D14] dark:text-[#E5C76B]">
                      1. Assinatura do Contratado (PF) · {directorIdentity.cargo}
                    </p>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                      {currentDoc.diretorAssinadoEm
                        ? `Assinado por ${currentDoc.diretorAssinadoPorNome || directorIdentity.nome}`
                        : `Pendente assinatura de ${directorIdentity.nome}`}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      {currentDoc.diretorAssinadoEm
                        ? `Registrado em ${formatDateTimeBR(currentDoc.diretorAssinadoEm)} com selo SHA-256 dedicado.`
                        : 'Aplique sua assinatura oficial de Contratado (PF) neste documento com registro de data/hora e hash SHA-256.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSignAsDirectorNow()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1F33] text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50 whitespace-nowrap"
                    >
                      {currentDoc.diretorAssinadoEm ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#E5C76B]" />
                      ) : (
                        <PenTool className="w-3.5 h-3.5 text-[#E5C76B]" />
                      )}
                      {currentDoc.diretorAssinadoEm
                        ? 'Reaplicar Assinatura do Contratado'
                        : 'Assinar como Contratado (PF)'}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        setSignDocAfterDirectorSetup(true);
                        setDirectorModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2E47] whitespace-nowrap"
                    >
                      Editar Traço Padrão
                    </button>
                  </div>
                </div>

                {(currentDoc.diretorAssinaturaDataUrl || directorIdentity.signatureDataUrl) && (
                  <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-lg px-4 py-2.5 flex items-center justify-between gap-4">
                    <img
                      src={currentDoc.diretorAssinaturaDataUrl || directorIdentity.signatureDataUrl}
                      alt={`Assinatura de ${currentDoc.diretorAssinadoPorNome || directorIdentity.nome}`}
                      className="h-12 object-contain"
                    />
                    <div className="text-right text-[11px] text-slate-600 dark:text-slate-300">
                      <p className="font-bold text-slate-900 dark:text-slate-100">
                        {currentDoc.diretorAssinadoPorNome || directorIdentity.nome}
                      </p>
                      <p className="text-[#8C6D14] dark:text-[#E5C76B] font-semibold">
                        {currentDoc.diretorAssinadoPorCargo || directorIdentity.cargo}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#60A5FA] pt-1">
                2. Assinatura do Cliente / Contratante
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47]">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Nome do signatário (para o certificado)
                  </label>
                  <input
                    type="text"
                    value={adminSignerName}
                    onChange={(e) => setAdminSignerName(e.target.value)}
                    placeholder={selectedClient?.nomeCompleto || userProfile.nome || 'Nome completo'}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    CPF / Passaporte / RUN do signatário
                  </label>
                  <input
                    type="text"
                    value={adminSignerDoc}
                    onChange={(e) => setAdminSignerDoc(e.target.value)}
                    placeholder={selectedClient?.cpf || 'Opcional'}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-mono tabular-nums bg-white dark:bg-[#0D1422]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2E47] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      {adminSignTab === 'desenhar' ? (
                        <PenTool className="w-4 h-4 text-[var(--color-primary)]" />
                      ) : (
                        <Type className="w-4 h-4 text-[var(--color-primary)]" />
                      )}
                      Assinatura Eletrônica no Aplicativo
                    </h3>
                    <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#111C30] p-0.5">
                      <button
                        type="button"
                        onClick={() => setAdminSignTab('desenhar')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                          adminSignTab === 'desenhar' ? 'bg-slate-900 text-white' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                        }`}
                      >
                        Desenhar
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminSignTab('digitar')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                          adminSignTab === 'digitar' ? 'bg-slate-900 text-white' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                        }`}
                      >
                        Digitar
                      </button>
                    </div>
                  </div>

                  {adminSignTab === 'desenhar' ? (
                    <DrawSignaturePad
                      disabled={saving}
                      initialDataUrl={currentDoc.assinaturaDataUrl}
                      saveLabel="Registrar Assinatura & Certificado"
                      onSave={(dataUrl) => void handleSaveSignatureData(dataUrl, 'desenhada')}
                    />
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Estilo caligráfico</span>
                        <div className="inline-flex items-center gap-1.5">
                          {(
                            [
                              { id: '#0B1F33', label: 'Preto' },
                              { id: '#0F3D91', label: 'Azul' },
                            ] as const
                          ).map((ink) => (
                            <button
                              key={ink.id}
                              type="button"
                              onClick={() => setAdminTypedInk(ink.id)}
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                                adminTypedInk === ink.id
                                  ? 'border-slate-900 bg-slate-100 dark:bg-[#162238] text-slate-900 dark:text-slate-100'
                                  : 'border-slate-200 dark:border-[#1E2E47] text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {ink.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-2">
                        {TYPED_SIGNATURE_STYLES.map((st) => {
                          const previewName = (adminSignerName || selectedClient?.nomeCompleto || userProfile.nome || 'Signatário').trim();
                          const active = adminTypedStyle === st.id;
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => setAdminTypedStyle(st.id)}
                              className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors ${
                                active ? 'border-[#0F3D91] bg-blue-50/40 dark:bg-blue-950/40' : 'border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] hover:border-slate-300'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                <span>{st.label}</span>
                                <span>{active ? 'Selecionado' : ''}</span>
                              </div>
                              <p
                                className="mt-1 truncate leading-tight"
                                style={{
                                  fontFamily: st.cssFontFamily,
                                  fontStyle: st.fontStyle,
                                  fontSize: st.id === 'classica' ? '1.65rem' : st.id === 'editorial' ? '1.35rem' : '1.15rem',
                                  color: adminTypedInk,
                                }}
                              >
                                {previewName}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex justify-end">
                        <UiButton
                          type="button"
                          size="sm"
                          variant="primary"
                          disabled={saving}
                          onClick={() => {
                            const finalName = (adminSignerName || selectedClient?.nomeCompleto || userProfile.nome || '').trim();
                            if (finalName.length < 3) {
                              setErrorMsg('Informe o nome do signatário para gerar a assinatura tipográfica.');
                              return;
                            }
                            const dataUrl = renderTypedSignatureToDataUrl(
                              finalName,
                              adminTypedStyle,
                              adminTypedInk,
                            );
                            if (!dataUrl) {
                              setErrorMsg('Não foi possível renderizar a assinatura tipográfica.');
                              return;
                            }
                            void handleSaveSignatureData(dataUrl, 'tipografica');
                          }}
                        >
                          Registrar Assinatura Tipográfica
                        </UiButton>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2E47] space-y-4">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Upload className="w-4 h-4 text-[var(--color-primary)]" />
                    Anexar PDF Assinado ou Link Externo (Gov.br / Autentique)
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Use esta opção se o contrato foi assinado no assinador Gov.br, Autentique, DocuSign ou fisicamente digitalizado.
                  </p>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer hover:bg-slate-50 dark:hover:bg-[#162238]">
                    <Upload className="w-3.5 h-3.5" />
                    {saving ? 'Enviando...' : 'Anexar documento já assinado (PDF/Imagem)'}
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      className="hidden"
                      disabled={saving}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadSignedPdf(f);
                      }}
                    />
                  </label>
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#1E2E47]">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Link de assinatura externa (exibido automaticamente no Portal do Cliente)
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        value={externalSignLink}
                        onChange={(e) => setExternalSignLink(e.target.value)}
                        placeholder="https://assinador.gov.br/..."
                        className="flex-1 min-w-0 w-full sm:w-auto px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                      />
                      <UiButton type="button" size="sm" disabled={saving} onClick={() => void handleSave()}>
                        Salvar Link
                      </UiButton>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {showCancelBox && currentDoc && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 space-y-2 no-print">
              <p className="text-xs font-bold text-[#C82333] dark:text-red-400">Cancelar documento emitido (nunca excluir — mantém histórico auditado)</p>
              <input
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Informe o motivo formal do cancelamento..."
                className="w-full px-3 py-2 rounded-lg border border-red-300 dark:border-red-800/60 text-xs bg-white dark:bg-[#0D1422]"
              />
              <div className="flex flex-wrap justify-end gap-2">
                <UiButton type="button" size="sm" variant="outline" onClick={() => setShowCancelBox(false)}>
                  Voltar
                </UiButton>
                <UiButton type="button" size="sm" variant="danger" onClick={() => void handleCancelDoc()}>
                  Confirmar Cancelamento
                </UiButton>
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#111C30] flex flex-wrap items-center justify-between gap-2 no-print">
          <div className="flex flex-wrap items-center gap-2">
            {currentDoc && !isCancelled && (
              <UiButton type="button" size="sm" variant="danger" onClick={() => setShowCancelBox(true)}>
                Cancelar Documento
              </UiButton>
            )}
            <UiButton type="button" size="sm" variant="outline" onClick={() => setViewMode(viewMode === 'preview' ? 'editor' : 'preview')}>
              <Eye className="w-3.5 h-3.5" />
              {viewMode === 'preview' ? 'Voltar para Edição' : 'Visualizar A4'}
            </UiButton>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <UiButton type="button" size="sm" variant="outline" onClick={onClose}>
              Fechar
            </UiButton>
            {!isCancelled && (
              <>
                <UiButton type="button" size="sm" variant="outline" disabled={saving || hasPendingPlaceholders} onClick={() => void handleSave('Revisado')}>
                  <FileCheck className="w-3.5 h-3.5" />
                  Salvar como Revisado
                </UiButton>
                <UiButton type="button" size="sm" variant="primary" disabled={saving || hasPendingPlaceholders} onClick={() => void handleSave()}>
                  {saving ? 'Salvando...' : currentDoc ? 'Salvar Nova Versão' : 'Gerar & Salvar Documento'}
                </UiButton>
              </>
            )}
          </div>
        </div>
      </div>

      <DirectorSignatureModal
        open={directorModalOpen}
        onClose={() => {
          setDirectorModalOpen(false);
          setSignDocAfterDirectorSetup(false);
        }}
        empresa={effectiveEmpresa}
        contextDocTitle={signDocAfterDirectorSetup ? currentDoc?.titulo : undefined}
        onSaved={async (nextEmpresa) => {
          setLocalEmpresaOverride(nextEmpresa);
          setAutoSignDirector(true);
          if (onRefreshPublic) {
            await onRefreshPublic().catch(() => undefined);
          }
          if (signDocAfterDirectorSetup && currentDoc) {
            setSignDocAfterDirectorSetup(false);
            await handleSignAsDirectorNow(nextEmpresa);
          }
        }}
      />
    </div>
  );
};
