import assert from 'node:assert/strict';
import test from 'node:test';
import type { MessageTemplate } from '../types/domain';
import {
  applyChatSnippet,
  buildSanitizedSnippetPayload,
  DEFAULT_CHAT_SNIPPETS,
  detectActiveSlashQuery,
  filterChatSnippets,
  inferSnippetCategory,
  insertSnippetIntoComposer,
  mergeChatSnippets,
  normalizeSnippetShortcut,
} from './chatSnippets';

test('DEFAULT_CHAT_SNIPPETS provides practical Visto/RUT/Document snippets with zero PDI mentions', () => {
  assert.ok(DEFAULT_CHAT_SNIPPETS.length >= 8);
  for (const snippet of DEFAULT_CHAT_SNIPPETS) {
    assert.ok(snippet.id.startsWith('snip_'));
    assert.equal(snippet.canal, 'Chat Portal');
    assert.ok(snippet.atalho && snippet.atalho.startsWith('/'));
    assert.doesNotMatch(`${snippet.titulo} ${snippet.corpo}`, /\bPDI\b/i);
  }
});

test('normalizeSnippetShortcut formats shortcuts cleanly with leading slash', () => {
  assert.equal(normalizeSnippetShortcut('Apostila de Haia'), '/apostila-de-haia');
  assert.equal(normalizeSnippetShortcut('///RUT_Chile!'), '/rut_chile');
  assert.equal(normalizeSnippetShortcut('   '), '');
});

test('mergeChatSnippets combines custom Firestore templates with defaults and prioritizes Chat Portal favorites', () => {
  const custom: MessageTemplate[] = [
    {
      id: 'snip_custom_1',
      codigo: 'custom_faq_1',
      titulo: 'Zebra Custom Snippet',
      canal: 'Chat Portal',
      categoria: 'Documentos',
      atalho: '/custom',
      favorito: true,
      corpo: 'Texto personalizado para {{nome_cliente}}.',
    },
    {
      id: 'msg_whatsapp_only',
      codigo: 'whatsapp_only',
      titulo: 'Boas-vindas WhatsApp',
      canal: 'WhatsApp',
      corpo: 'Olá {{nome_cliente}} pelo WhatsApp.',
    },
  ];

  const merged = mergeChatSnippets(custom);
  assert.ok(merged.some((m) => m.id === 'snip_custom_1'));
  assert.ok(merged.some((m) => m.id === 'snip_apostila_haia'));
  const chatIdx = merged.findIndex((m) => m.id === 'snip_custom_1');
  const waIdx = merged.findIndex((m) => m.id === 'msg_whatsapp_only');
  assert.ok(chatIdx < waIdx, 'Chat Portal snippets should sort ahead of WhatsApp-only templates');
});

test('filterChatSnippets filters by category, keyword, and shortcut', () => {
  const merged = mergeChatSnippets([]);
  const byShortcut = filterChatSnippets(merged, { search: '/rut' });
  assert.equal(byShortcut.length, 1);
  assert.equal(byShortcut[0].id, 'snip_rut_registro_civil');

  const byCategory = filterChatSnippets(merged, { category: 'Apostila & Tradução' });
  assert.ok(byCategory.length >= 2);
  assert.ok(byCategory.every((s) => inferSnippetCategory(s) === 'Apostila & Tradução'));
});

test('detectActiveSlashQuery and insertSnippetIntoComposer replace trailing slash commands cleanly', () => {
  assert.equal(detectActiveSlashQuery('/apos'), '/apos');
  assert.equal(detectActiveSlashQuery('Oi Maria, /rut'), '/rut');
  assert.equal(detectActiveSlashQuery('Sem comando aqui'), null);

  const replaced = insertSnippetIntoComposer('Oi Maria, /rut', 'Segue orientação sobre o RUT.');
  assert.equal(replaced, 'Oi Maria,\n\nSegue orientação sobre o RUT.');

  const fresh = insertSnippetIntoComposer('/rut', 'Segue orientação sobre o RUT.');
  assert.equal(fresh, 'Segue orientação sobre o RUT.');
});

test('applyChatSnippet interpolates dynamic variables with safe defaults', () => {
  const rendered = applyChatSnippet(
    {
      corpo: 'Olá {{nome_cliente}}, sobre {{documento_nome}} do visto {{subcategoria_visto}} até {{prazo_data}}.',
    },
    {
      nomeCliente: 'Fernanda',
      documentoNome: 'Antecedentes PF',
      subcategoriaVisto: 'Residência Temporária',
      prazoData: '15/12/2026',
    },
  );
  assert.equal(
    rendered,
    'Olá Fernanda, sobre Antecedentes PF do visto Residência Temporária até 15/12/2026.',
  );
});

test('buildSanitizedSnippetPayload validates required fields and truncates to Firestore limits', () => {
  assert.throws(() =>
    buildSanitizedSnippetPayload({
      id: 'snip_bad',
      titulo: 'A',
      corpo: 'Corpo válido aqui',
      categoria: 'Documentos',
    }),
  );

  const valid = buildSanitizedSnippetPayload({
    id: 'snip_ok',
    titulo: '  Orientação de Passaporte  ',
    corpo: '  Seu passaporte deve ter validade mínima de 6 meses.  ',
    categoria: 'Documentos',
    atalho: 'passaporte',
    favorito: true,
    criadoPorUid: 'uid-admin-1',
  });
  assert.equal(valid.titulo, 'Orientação de Passaporte');
  assert.equal(valid.atalho, '/passaporte');
  assert.equal(valid.canal, 'Chat Portal');
  assert.equal(valid.favorito, true);
  assert.ok(valid.codigo.length > 0 && valid.codigo.length <= 80);
});
