import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClientTestimonialPayload,
  mergeVerifiedTestimonials,
  splitTestimonialsByStatus,
  validateTestimonialDraft,
} from './clientTestimonials';
import type { ClientTestimonial } from '../types/domain';

test('validateTestimonialDraft rejects short names, short text, and missing consent', () => {
  assert.deepEqual(
    validateTestimonialDraft({ nome: 'A', depoimento: 'Processo excelente!', autorizado: true }),
    { ok: false, reason: 'nome_curto' },
  );
  assert.deepEqual(
    validateTestimonialDraft({ nome: 'Ana', depoimento: 'Muito bom', autorizado: true }),
    { ok: false, reason: 'depoimento_curto' },
  );
  assert.deepEqual(
    validateTestimonialDraft({
      nome: 'Ana Silva',
      depoimento: 'A equipe acompanhou cada etapa no SERMIG.',
      autorizado: false,
    }),
    { ok: false, reason: 'sem_autorizacao' },
  );
  assert.deepEqual(
    validateTestimonialDraft({
      nome: 'Ana Silva',
      depoimento: 'A equipe acompanhou cada etapa no SERMIG.',
      autorizado: true,
    }),
    { ok: true },
  );
});

test('buildClientTestimonialPayload always forces aprovado=false for non-staff submissions', () => {
  const payload = buildClientTestimonialPayload({
    id: 'dep_123_abc',
    nome: '  Carlos Mendes  ',
    cidadeOrigem: 'Curitiba - PR',
    cidadeDestino: 'Santiago',
    tipoVisto: 'Residência Temporal Mercosul',
    depoimento: 'Atendimento objetivo do protocolo até a emissão do RUT.',
    videoUrl: 'https://evil.example/video.mp4',
    avaliacao: 9,
    autorizado: true,
    aprovado: true, // attempted spoof without allowStaffPreApproval
    nowIso: '2026-12-22T10:00:00.000Z',
  });

  assert.equal(payload.aprovado, false);
  assert.equal(payload.autorizado, true);
  assert.equal(payload.nome, 'Carlos Mendes');
  assert.equal(payload.avaliacao, 5);
  assert.equal(payload.videoUrl, '');
  assert.equal(payload.honeypot, '');
  assert.equal(payload.createdAt, '2026-12-22T10:00:00.000Z');
});

test('buildClientTestimonialPayload clamps staff-approved rating and validates safe video path', () => {
  const payload = buildClientTestimonialPayload({
    id: 'dep_456_def',
    nome: 'Mariana Costa',
    depoimento: 'Tudo organizado e explicado com clareza.',
    videoUrl: '/uploads/testimonials/clip_01.webm',
    duracaoSegundos: 99,
    avaliacao: 0,
    autorizado: true,
    allowStaffPreApproval: true,
    aprovado: true,
  });

  assert.equal(payload.aprovado, true);
  assert.equal(payload.avaliacao, 1);
  assert.equal(payload.videoUrl, '/uploads/testimonials/clip_01.webm');
  assert.equal(payload.duracaoSegundos, 45);
});

test('mergeVerifiedTestimonials filters unapproved entries and deduplicates cloud + legacy', () => {
  const cloud: ClientTestimonial[] = [
    {
      id: 'dep_1',
      nome: 'João Lima',
      depoimento: 'Recebi orientação clara sobre os antecedentes da PF.',
      tipoVisto: 'Mercosul',
      avaliacao: 5,
      autorizado: true,
      aprovado: true,
      createdAt: '2026-12-20T12:00:00.000Z',
    },
    {
      id: 'dep_2',
      nome: 'Pendente User',
      depoimento: 'Ainda não foi revisado pela equipe D&M.',
      avaliacao: 5,
      autorizado: true,
      aprovado: false,
      createdAt: '2026-12-21T12:00:00.000Z',
    },
  ];

  const legacy = [
    {
      id: 'leg_dup',
      nome: 'Joao Lima',
      depoimento: 'Recebi orientação clara sobre os antecedentes da PF.',
      autorizado: true,
    },
    {
      id: 'leg_ok',
      nome: 'Paula Rocha',
      cidadeOrigem: 'São Paulo - SP',
      subcategoria: 'Mercosul',
      depoimento: 'Ótima previsibilidade durante todo o processo migratório.',
      autorizado: true,
    },
    {
      id: 'leg_no',
      nome: 'Sem Consentimento',
      depoimento: 'Não autorizado para publicação pública.',
      autorizado: false,
    },
  ];

  const merged = mergeVerifiedTestimonials(cloud, legacy, 6);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'dep_1');
  assert.equal(merged[0].source, 'firestore');
  assert.equal(merged[1].id, 'leg_ok');
  assert.equal(merged[1].source, 'legacy');
});

test('splitTestimonialsByStatus separates pending moderation queue from approved list', () => {
  const items: ClientTestimonial[] = [
    {
      id: 'a',
      nome: 'Aline',
      depoimento: 'Relato pendente antigo suficiente.',
      avaliacao: 5,
      autorizado: true,
      aprovado: false,
      createdAt: '2026-12-01T10:00:00.000Z',
    },
    {
      id: 'b',
      nome: 'Bruno',
      depoimento: 'Relato aprovado mais recente.',
      avaliacao: 5,
      autorizado: true,
      aprovado: true,
      createdAt: '2026-12-10T10:00:00.000Z',
    },
  ];
  const { pending, approved } = splitTestimonialsByStatus(items);
  assert.deepEqual(
    pending.map((x) => x.id),
    ['a'],
  );
  assert.deepEqual(
    approved.map((x) => x.id),
    ['b'],
  );
});
