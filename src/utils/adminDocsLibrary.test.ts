import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { EmpresaConfig } from '../types/domain';
import {
  ADMIN_DAILY_ROUTINES,
  ADMIN_MANUAL_CHAPTERS,
  ADMIN_MANUAL_FAQS,
  ADMIN_MANUAL_SHORTCUTS,
  buildClientPresentationDeck,
  buildPartnerPresentationDeck,
  filterManualChapters,
  filterManualFaqs,
  getRoleManualSummary,
} from './adminDocsLibrary';

const sampleEmpresa: EmpresaConfig = {
  nome_empresa: 'D&M Integra Chile – Relocation & Assessoria',
  razao_social_cnpj_rut: 'Pessoa Física · Marca Própria',
  responsavel_tecnico: 'Deivison Joaquim',
  endereco_cidade: 'Rio de Janeiro/RJ · Santiago/CL',
  foro_comarca: 'Rio de Janeiro/RJ',
  logoUrl: '',
  corPrimaria: '#070E1C',
  corDestaque: '#C9A86A',
  corFundo: '#F7F8FA',
  fontePrincipal: 'Plus Jakarta Sans',
  whatsapp: '+5521999990000',
  email: 'contato@dmintegrachile.com',
  siteInstagram: 'https://instagram.com/dmintegrachile',
  linkCalendly: '',
  emailGoogleAgenda: 'contato@dmintegrachile.com',
  chavePix: '',
  linkPagamentoCartao: '',
  textoContratoPadrao: '',
  textoReciboPadrao: '',
  termoLgpd: '',
  termoLgpdVersao: '1.0',
  avisoLegal: 'Aviso legal padrão.',
  bloqueioProtocoloMinimo: 80,
  diasAlertaRevisaoLegal: 90,
};

describe('adminDocsLibrary — Manual de Uso & Apresentações Comerciais', () => {
  it('provides 6 structured operational manual chapters, 3 routines, 7 FAQs (including non-Gmail access), and 4 shortcuts', () => {
    assert.equal(ADMIN_MANUAL_CHAPTERS.length, 6);
    assert.equal(ADMIN_DAILY_ROUTINES.length, 3);
    assert.equal(ADMIN_MANUAL_FAQS.length, 7);
    assert.equal(ADMIN_MANUAL_SHORTCUTS.length, 4);
    for (const ch of ADMIN_MANUAL_CHAPTERS) {
      assert.ok(ch.steps.length >= 3, `Chapter ${ch.id} should have at least 3 detailed steps`);
      assert.ok(ch.checklist.length >= 3, `Chapter ${ch.id} should have at least 3 checklist items`);
    }
    assert.ok(filterManualFaqs('simulador').length >= 1);
    assert.ok(filterManualFaqs('outlook').some((f) => f.id === 'faq-portal-sem-gmail'));
    assert.equal(filterManualFaqs('').length, ADMIN_MANUAL_FAQS.length);
  });

  it('filters manual chapters cleanly with accent-insensitive search', () => {
    const sermigHits = filterManualChapters('simulador sermig');
    assert.ok(sermigHits.length >= 1);
    assert.ok(sermigHits.some((c) => c.id === 'portal-e-simulador'));

    const partnerHits = filterManualChapters('parceiros b2b');
    assert.ok(partnerHits.some((c) => c.id === 'parceiros-e-base-legal'));

    assert.equal(filterManualChapters('').length, ADMIN_MANUAL_CHAPTERS.length);
  });

  it('builds a personalized 7-slide Client Presentation Deck with WhatsApp & Email outreach copy', () => {
    const deck = buildClientPresentationDeck(sampleEmpresa, {
      prospectName: 'Família Oliveira',
      objective: 'Residência Mercosul (Brasileiros)',
      targetCity: 'Viña del Mar',
      modalityFocus: 'completa',
      customNote: 'Embarque previsto para setembro com 2 filhos.',
    });

    assert.equal(deck.deckType, 'cliente');
    assert.equal(deck.slides.length, 7);
    assert.match(deck.slides[0].title, /Viña del Mar/);
    assert.match(deck.slides[0].subtitle || '', /Família Oliveira/);
    assert.equal(deck.slides[0].callout?.body, 'Embarque previsto para setembro com 2 filhos.');
    assert.match(deck.whatsappMessage, /Família Oliveira/);
    assert.match(deck.whatsappMessage, /Viña del Mar/);
    assert.match(deck.emailSubject, /Família Oliveira/);
    assert.match(deck.emailBody, /Deivison Joaquim/);
  });

  it('builds a personalized 7-slide B2B Partner Presentation Deck with WhatsApp & Email outreach copy', () => {
    const deck = buildPartnerPresentationDeck(sampleEmpresa, {
      partnerName: 'Andes Imóveis Chile',
      segment: 'Imobiliária & Aluguel no Chile',
      region: 'Santiago & Las Condes',
      cooperationModel: 'Indicação Curada Recíproca',
      customNote: 'Atendimento dedicado a famílias brasileiras sem avalista chileno.',
    });

    assert.equal(deck.deckType, 'parceiro');
    assert.equal(deck.slides.length, 7);
    assert.match(deck.slides[0].title, /Andes Imóveis Chile/);
    assert.match(deck.slides[0].subtitle || '', /Santiago & Las Condes/);
    assert.match(deck.whatsappMessage, /Andes Imóveis Chile/);
    assert.match(deck.whatsappMessage, /\/seja-parceiro/);
    assert.match(deck.emailSubject, /Andes Imóveis Chile/);
  });

  it('returns role-specific operational guidance summaries', () => {
    assert.match(getRoleManualSummary('admin'), /Administrador/i);
    assert.match(getRoleManualSummary('consultor'), /Consultor/i);
    assert.match(getRoleManualSummary('assistente'), /Assistente/i);
  });
});
