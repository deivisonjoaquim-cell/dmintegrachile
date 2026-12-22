import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TOOLS_ACCESS_STORAGE_KEY,
  buildToolRegistrationLeadPayload,
  clearToolRegisteredProfile,
  isToolPreviewAvailable,
  readToolRegisteredProfile,
  resolveEffectiveToolRegistrant,
  validateToolRegistrationInput,
  writeToolRegisteredProfile,
  type ToolRegisteredProfile,
} from './toolsAccessGate';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

test('validateToolRegistrationInput enforces required name, WhatsApp, email, LGPD, and honeypot', () => {
  assert.equal(
    validateToolRegistrationInput({
      nome: 'A',
      whatsapp: '+5511999998888',
      email: 'a@test.com',
      lgpdAceito: true,
    }).errorCode,
    'nome',
  );

  assert.equal(
    validateToolRegistrationInput({
      nome: 'Mariana Silva',
      whatsapp: '1234',
      email: 'mariana@test.com',
      lgpdAceito: true,
    }).errorCode,
    'whatsapp',
  );

  assert.equal(
    validateToolRegistrationInput({
      nome: 'Mariana Silva',
      whatsapp: '+55 11 99999-8888',
      email: 'email-invalido',
      lgpdAceito: true,
    }).errorCode,
    'email',
  );

  assert.equal(
    validateToolRegistrationInput({
      nome: 'Mariana Silva',
      whatsapp: '+55 11 99999-8888',
      email: 'mariana@test.com',
      lgpdAceito: false,
    }).errorCode,
    'lgpd',
  );

  assert.equal(
    validateToolRegistrationInput({
      nome: 'Mariana Silva',
      whatsapp: '+55 11 99999-8888',
      email: 'mariana@test.com',
      lgpdAceito: true,
      honeypot: 'http://spam.example',
    }).errorCode,
    'bot',
  );

  const ok = validateToolRegistrationInput({
    nome: '  Mariana Silva  ',
    whatsapp: ' +55 (11) 99999-8888 ',
    email: ' MARIANA@Test.COM ',
    cidadeUf: ' São Paulo - SP ',
    lgpdAceito: true,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.errorCode, 'none');
  assert.equal(ok.normalized.nome, 'Mariana Silva');
  assert.equal(ok.normalized.email, 'mariana@test.com');
  assert.equal(ok.normalized.cidadeUf, 'São Paulo - SP');
});

test('read/write/clearToolRegisteredProfile round-trips safely and rejects corrupted entries', () => {
  const storage = createMemoryStorage();
  assert.equal(readToolRegisteredProfile(storage), null);

  storage.setItem(TOOLS_ACCESS_STORAGE_KEY, '{bad-json');
  assert.equal(readToolRegisteredProfile(storage), null);

  storage.setItem(
    TOOLS_ACCESS_STORAGE_KEY,
    JSON.stringify({ nome: 'X', email: 'invalid', whatsapp: '123', authMethod: 'form' }),
  );
  assert.equal(readToolRegisteredProfile(storage), null);

  const profile: ToolRegisteredProfile = {
    nome: 'Carlos Mendes',
    email: 'CARLOS@example.com',
    whatsapp: '+55 21 98888-7777',
    cidadeUf: 'Rio de Janeiro - RJ',
    authMethod: 'form',
    leadId: 'lead_123',
    registeredAt: '2026-12-07T00:00:00Z',
    lgpdAceito: true,
  };
  writeToolRegisteredProfile(profile, storage);

  const loaded = readToolRegisteredProfile(storage);
  assert.equal(loaded?.nome, 'Carlos Mendes');
  assert.equal(loaded?.email, 'carlos@example.com');
  assert.equal(loaded?.leadId, 'lead_123');
  assert.equal(loaded?.authMethod, 'form');

  clearToolRegisteredProfile(storage);
  assert.equal(readToolRegisteredProfile(storage), null);
});

test('resolveEffectiveToolRegistrant unlocks authenticated Google users automatically and locks unregistered visitors', () => {
  assert.equal(
    resolveEffectiveToolRegistrant({ userProfile: null, firebaseUser: null, storedProfile: null }),
    null,
  );

  const fromGoogle = resolveEffectiveToolRegistrant({
    userProfile: {
      nome: 'Ana Consultora',
      email: 'ana@dmintegrachile.cl',
      createdAt: '2026-10-01T00:00:00Z',
    },
    firebaseUser: null,
    storedProfile: null,
  });
  assert.equal(fromGoogle?.authMethod, 'google');
  assert.equal(fromGoogle?.nome, 'Ana Consultora');
  assert.equal(fromGoogle?.email, 'ana@dmintegrachile.cl');

  const stored: ToolRegisteredProfile = {
    nome: 'Lucas Pereira',
    email: 'lucas@example.com',
    whatsapp: '+5511999990000',
    authMethod: 'form',
    registeredAt: '2026-12-07T01:00:00Z',
    lgpdAceito: true,
  };
  const fromForm = resolveEffectiveToolRegistrant({
    userProfile: null,
    firebaseUser: null,
    storedProfile: stored,
  });
  assert.equal(fromForm?.authMethod, 'form');
  assert.equal(fromForm?.email, 'lucas@example.com');
});

test('buildToolRegistrationLeadPayload satisfies Firestore leads security rule constraints', () => {
  const payload = buildToolRegistrationLeadPayload({
    nome: 'Juliana Costa',
    whatsapp: '+55 11 97777-6666',
    email: 'JULIANA@example.com',
    cidadeUf: '',
    activeToolId: 'radar_risco',
    activeToolLabel: 'Radar Anti-Rejeição SERMIG',
    nowIso: '2026-12-07T02:00:00.000Z',
  });

  assert.equal(payload.nome, 'Juliana Costa');
  assert.equal(payload.email, 'juliana@example.com');
  assert.equal(payload.whatsapp, '+55 11 97777-6666');
  assert.equal(payload.cidadeUf, 'Brasil');
  assert.equal(payload.origem, 'Site');
  assert.equal(payload.lgpdAceito, true);
  assert.equal(payload.statusConclusao, 'Concluído');
  assert.equal(payload.utmMedium, 'cadastro_obrigatorio_ferramentas');
  assert.equal(payload.utmCampaign, 'radar_risco');
  assert.match(payload.notas || '', /Radar Anti-Rejeição SERMIG/);
});

test('isToolPreviewAvailable opens only the entry quiz_visto tool for unauthenticated preview', () => {
  assert.equal(isToolPreviewAvailable('quiz_visto'), true);
  assert.equal(isToolPreviewAvailable('capital_total'), false);
  assert.equal(isToolPreviewAvailable('radar_risco'), false);
  assert.equal(isToolPreviewAvailable('checklist'), false);
  assert.equal(isToolPreviewAvailable('mapa_chile'), false);
  assert.equal(isToolPreviewAvailable('cidades'), false);
  assert.equal(isToolPreviewAvailable('embarque'), false);
  assert.equal(isToolPreviewAvailable('renda'), false);
  assert.equal(isToolPreviewAvailable('residencia_fiscal'), false);
});
