import type { MessageTemplate, MessageTemplateCategory } from '../types/domain';
import { applyTemplateVariables } from './formatters';

export const CHAT_SNIPPET_CATEGORIES: MessageTemplateCategory[] = [
  'Vistos & SERMIG',
  'Documentos',
  'Apostila & Tradução',
  'RUT & Pós-Chegada',
  'Prazos',
  'Geral',
];

export const DEFAULT_CHAT_SNIPPETS: MessageTemplate[] = [
  {
    id: 'snip_apostila_haia',
    codigo: 'chat_apostila_haia',
    titulo: 'Como funciona a Apostila de Haia',
    canal: 'Chat Portal',
    categoria: 'Apostila & Tradução',
    atalho: '/apostila',
    favorito: true,
    corpo:
      'Olá, {{nome_cliente}}! Para o SERMIG aceitar documentos emitidos no Brasil (como certidões e antecedentes), é obrigatório realizar a Apostila de Haia em cartório brasileiro habilitado. Envie o PDF nítido frente e verso (incluindo o QR Code da apostila) aqui pelo Portal para conferirmos antes do protocolo.',
  },
  {
    id: 'snip_antecedentes_validade',
    codigo: 'chat_antecedentes_pf',
    titulo: 'Validade dos Antecedentes Criminais (PF)',
    canal: 'Chat Portal',
    categoria: 'Documentos',
    atalho: '/antecedentes',
    favorito: true,
    corpo:
      'Olá, {{nome_cliente}}! A Certidão de Antecedentes Criminais da Polícia Federal tem validade curta para o SERMIG (recomendamos emissão recente, com margem de segurança dentro de 60 dias no momento do protocolo). Assim que emitirmos e apostilarmos, suba o arquivo no item "{{documento_nome}}" para validação imediata.',
  },
  {
    id: 'snip_traducao_juramentada',
    codigo: 'chat_traducao_juramentada',
    titulo: 'Quando precisa de tradução para espanhol',
    canal: 'Chat Portal',
    categoria: 'Apostila & Tradução',
    atalho: '/traducao',
    favorito: false,
    corpo:
      'Olá, {{nome_cliente}}! Documentos em português podem exigir tradução para espanhol dependendo da subcategoria ({{subcategoria_visto}}) e da análise do oficial do SERMIG. Se precisar, podemos fazer a ponte de indicação com tradutores juramentados parceiros com contratação direta e independente.',
  },
  {
    id: 'snip_reprovacao_qualidade',
    codigo: 'chat_reenvio_legibilidade',
    titulo: 'Solicitar reenvio de documento ilegível/cortado',
    canal: 'Chat Portal',
    categoria: 'Documentos',
    atalho: '/reenvio',
    favorito: true,
    corpo:
      'Olá, {{nome_cliente}}! Analisamos o arquivo enviado em "{{documento_nome}}", mas precisamos de um novo envio: o documento precisa estar em PDF ou foto bem iluminada, sem cortes nas bordas, sem reflexo e com todos os códigos/QR legíveis para evitar exigência (subsanación) no SERMIG.',
  },
  {
    id: 'snip_status_sermig',
    codigo: 'chat_status_sermig',
    titulo: 'Atualização de andamento no SERMIG',
    canal: 'Chat Portal',
    categoria: 'Vistos & SERMIG',
    atalho: '/sermig',
    favorito: true,
    corpo:
      'Olá, {{nome_cliente}}! Seu processo ({{subcategoria_visto}}) segue protocolado e em análise regular no SERMIG. Os prazos de análise variam conforme a fila do órgão; monitoramos semanalmente e avisaremos imediatamente por aqui e via alerta no Portal assim que houver despacho ou pedido de subsanación.',
  },
  {
    id: 'snip_estampado_eletronico',
    codigo: 'chat_estampado_eletronico',
    titulo: 'Próximo passo: Estampado Electrónico',
    canal: 'Chat Portal',
    categoria: 'Vistos & SERMIG',
    atalho: '/estampado',
    favorito: false,
    corpo:
      'Olá, {{nome_cliente}}! Com o visto aprovado pelo SERMIG, o próximo passo é a emissão do Estampado Electrónico (EE) dentro do prazo oficial. Após o download do Estampado, organizaremos sua janela de entrada no Chile e o agendamento da Cédula de Identidade (RUT).',
  },
  {
    id: 'snip_rut_registro_civil',
    codigo: 'chat_rut_registro_civil',
    titulo: 'Emissão do RUT no Registro Civil',
    canal: 'Chat Portal',
    categoria: 'RUT & Pós-Chegada',
    atalho: '/rut',
    favorito: true,
    corpo:
      'Olá, {{nome_cliente}}! Após sua chegada no Chile com o Estampado Electrónico ativo, realizamos a orientação para o agendamento no Registro Civil para solicitação da sua Cédula de Identidade para Estrangeiros (RUT) e, em seguida, ativação da ClaveÚnica.',
  },
  {
    id: 'snip_prazo_subsanacion',
    codigo: 'chat_prazo_subsanacion',
    titulo: 'Urgência: Prazo de resposta / Subsanación',
    canal: 'Chat Portal',
    categoria: 'Prazos',
    atalho: '/prazo',
    favorito: false,
    corpo:
      'Atenção, {{nome_cliente}}! Temos um prazo importante para o item "{{documento_nome}}" com data limite em {{prazo_data}}. Por favor, envie o documento atualizado aqui pelo Portal o quanto antes para garantirmos a conferência técnica com margem segura.',
  },
];

export function normalizeSnippetShortcut(raw?: string): string {
  const cleaned = (raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^\/+/, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return cleaned ? `/${cleaned}` : '';
}

export function inferSnippetCategory(template: Pick<MessageTemplate, 'categoria' | 'titulo' | 'corpo' | 'codigo'>): MessageTemplateCategory {
  if (template.categoria && CHAT_SNIPPET_CATEGORIES.includes(template.categoria)) {
    return template.categoria;
  }
  const text = `${template.codigo} ${template.titulo} ${template.corpo}`.toLowerCase();
  if (/(apostil|tradu[cç]|cart[oó]rio|juramentad)/.test(text)) return 'Apostila & Tradução';
  if (/(rut|c[eé]dula|registro civil|clave[uú]nica|p[oó]s-chegada)/.test(text)) return 'RUT & Pós-Chegada';
  if (/(prazo|vencimento|expira|subsanaci[oó]n|limite)/.test(text)) return 'Prazos';
  if (/(visto|sermig|estampado|protocolo|resid[eê]ncia)/.test(text)) return 'Vistos & SERMIG';
  if (/(documento|antecedente|passaporte|certid[aã]o|reprovad|reenvio)/.test(text)) return 'Documentos';
  return 'Geral';
}

export function mergeChatSnippets(storedTemplates: MessageTemplate[]): MessageTemplate[] {
  const byKey = new Map<string, MessageTemplate>();

  for (const tpl of storedTemplates) {
    if (!tpl || !tpl.titulo || !tpl.corpo) continue;
    if (tpl.canal !== 'Chat Portal' && tpl.canal !== 'Ambos' && !tpl.atalho) {
      // Include WhatsApp/E-mail templates only if they don't collide, marked cleanly
    }
    const normalized: MessageTemplate = {
      ...tpl,
      categoria: inferSnippetCategory(tpl),
      atalho: normalizeSnippetShortcut(tpl.atalho),
      favorito: Boolean(tpl.favorito),
    };
    byKey.set(tpl.id, normalized);
  }

  const existingCodes = new Set(Array.from(byKey.values()).map((t) => t.codigo));
  for (const seed of DEFAULT_CHAT_SNIPPETS) {
    if (!byKey.has(seed.id) && !existingCodes.has(seed.codigo)) {
      byKey.set(seed.id, { ...seed });
    }
  }

  return Array.from(byKey.values()).sort((a, b) => {
    const aChat = a.canal === 'Chat Portal' || a.canal === 'Ambos' ? 1 : 0;
    const bChat = b.canal === 'Chat Portal' || b.canal === 'Ambos' ? 1 : 0;
    if (aChat !== bChat) return bChat - aChat;
    const aFav = a.favorito ? 1 : 0;
    const bFav = b.favorito ? 1 : 0;
    if (aFav !== bFav) return bFav - aFav;
    return a.titulo.localeCompare(b.titulo, 'pt-BR');
  });
}

export function detectActiveSlashQuery(messageText: string): string | null {
  const match = messageText.match(/(?:^|\s)(\/[a-zA-Z0-9_-]{0,32})$/);
  return match ? match[1].toLowerCase() : null;
}

export function filterChatSnippets(
  snippets: MessageTemplate[],
  options: {
    search?: string;
    category?: 'Todos' | MessageTemplateCategory;
    onlyChatChannel?: boolean;
  } = {},
): MessageTemplate[] {
  const q = (options.search || '').trim().toLowerCase();
  const category = options.category || 'Todos';

  return snippets.filter((s) => {
    if (options.onlyChatChannel && s.canal !== 'Chat Portal' && s.canal !== 'Ambos') {
      return false;
    }
    const cat = inferSnippetCategory(s);
    if (category !== 'Todos' && cat !== category) {
      return false;
    }
    if (!q) return true;
    const haystack = `${s.titulo} ${s.atalho || ''} ${s.codigo} ${cat} ${s.corpo}`.toLowerCase();
    return haystack.includes(q);
  });
}

export function applyChatSnippet(
  snippet: Pick<MessageTemplate, 'corpo'>,
  vars: {
    nomeCliente?: string;
    subcategoriaVisto?: string;
    documentoNome?: string;
    prazoData?: string;
  } = {},
): string {
  return applyTemplateVariables(snippet.corpo, {
    nome_cliente: vars.nomeCliente?.trim() || 'Cliente',
    subcategoria_visto: vars.subcategoriaVisto?.trim() || 'Residência no Chile',
    documento_nome: vars.documentoNome?.trim() || 'documento do checklist',
    prazo_data: vars.prazoData?.trim() || 'prazo informado no Portal',
  });
}

export function insertSnippetIntoComposer(
  currentText: string,
  renderedSnippet: string,
): string {
  const activeSlash = detectActiveSlashQuery(currentText);
  if (activeSlash) {
    const idx = currentText.lastIndexOf(activeSlash);
    const prefix = currentText.slice(0, idx).trimEnd();
    return prefix ? `${prefix}\n\n${renderedSnippet}` : renderedSnippet;
  }
  const trimmed = currentText.trim();
  if (!trimmed) return renderedSnippet;
  return `${trimmed}\n\n${renderedSnippet}`;
}

export function buildSanitizedSnippetPayload(input: {
  id: string;
  titulo: string;
  corpo: string;
  categoria: MessageTemplateCategory;
  atalho?: string;
  canal?: MessageTemplate['canal'];
  favorito?: boolean;
  codigo?: string;
  criadoPorUid?: string;
  createdAt?: string;
}): MessageTemplate {
  const titulo = input.titulo.trim().slice(0, 200);
  const corpo = input.corpo.trim().slice(0, 5000);
  if (titulo.length < 2) {
    throw new Error('Informe um título com pelo menos 2 caracteres para o template.');
  }
  if (corpo.length < 5) {
    throw new Error('Escreva o texto da resposta rápida (mínimo 5 caracteres).');
  }
  const atalho = normalizeSnippetShortcut(input.atalho);
  const slugBase = (input.codigo || atalho.replace(/^\//, '') || titulo)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  const nowIso = new Date().toISOString();

  return {
    id: input.id.trim().slice(0, 128),
    codigo: (slugBase || `snippet_${Date.now()}`).slice(0, 80),
    titulo,
    canal: input.canal || 'Chat Portal',
    categoria: CHAT_SNIPPET_CATEGORIES.includes(input.categoria) ? input.categoria : 'Geral',
    atalho,
    favorito: Boolean(input.favorito),
    corpo,
    criadoPorUid: input.criadoPorUid?.trim().slice(0, 128) || undefined,
    createdAt: input.createdAt || nowIso,
    updatedAt: nowIso,
  };
}
