import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMMAND_PALETTE_SCOPES,
  DEFAULT_PANEL_ROUTE,
  PANEL_KEYBOARD_SHORTCUTS,
  loadPanelRouteSnapshot,
  loadRecentCases,
  matchesCommandScope,
  pushRecentCase,
  sanitizePanelRouteForRole,
  savePanelRouteSnapshot,
  saveRecentCases,
  type PanelRouteSnapshot,
  type RecentCaseRecord,
} from './panelWorkspaceState';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

test('sanitizePanelRouteForRole enforces RBAC for admin, consultor, and assistente', () => {
  const adminRoute: PanelRouteSnapshot = {
    activeHub: 'financeiro',
    processosTab: 'clientes',
    financeiroTab: 'assinaturas',
    configTab: 'admin_lembretes',
  };
  assert.deepEqual(sanitizePanelRouteForRole(adminRoute, 'admin'), adminRoute);

  const consultorAdminConfig = sanitizePanelRouteForRole(
    {
      activeHub: 'financeiro',
      processosTab: 'casos',
      financeiroTab: 'contratos',
      configTab: 'admin_site',
    },
    'consultor',
  );
  assert.equal(consultorAdminConfig.activeHub, 'financeiro');
  assert.equal(consultorAdminConfig.configTab, 'ferramentas');

  const consultorPartners = sanitizePanelRouteForRole(
    {
      activeHub: 'config',
      configTab: 'parceiros',
    },
    'consultor',
  );
  assert.equal(consultorPartners.configTab, 'parceiros');

  const consultorProspeccao = sanitizePanelRouteForRole(
    {
      activeHub: 'config',
      configTab: 'prospeccao_b2b',
    },
    'consultor',
  );
  assert.equal(consultorProspeccao.configTab, 'ferramentas');

  const assistenteFinanceiro = sanitizePanelRouteForRole(
    {
      activeHub: 'financeiro',
      configTab: 'legal',
    },
    'assistente',
  );
  assert.equal(assistenteFinanceiro.activeHub, 'hoje');
  assert.equal(assistenteFinanceiro.configTab, 'ferramentas');

  const assistenteParceiros = sanitizePanelRouteForRole(
    {
      activeHub: 'config',
      configTab: 'parceiros',
    },
    'assistente',
  );
  assert.equal(assistenteParceiros.configTab, 'ferramentas');

  const dossiesRoute = sanitizePanelRouteForRole(
    {
      activeHub: 'processos',
      processosTab: 'dossies',
    },
    'assistente',
  );
  assert.equal(dossiesRoute.activeHub, 'processos');
  assert.equal(dossiesRoute.processosTab, 'dossies');

  assert.deepEqual(sanitizePanelRouteForRole(null, 'admin'), DEFAULT_PANEL_ROUTE);
});

test('loadPanelRouteSnapshot and savePanelRouteSnapshot round-trip and fall back safely on invalid JSON', () => {
  const storage = createMemoryStorage();
  assert.deepEqual(loadPanelRouteSnapshot(storage), DEFAULT_PANEL_ROUTE);

  const snapshot: PanelRouteSnapshot = {
    activeHub: 'processos',
    processosTab: 'checklist',
    financeiroTab: 'contratos',
    configTab: 'admin_gov',
  };
  savePanelRouteSnapshot(snapshot, storage);
  assert.deepEqual(loadPanelRouteSnapshot(storage), snapshot);

  storage.setItem('dm_painel_last_route_v1', '{invalid-json');
  assert.deepEqual(loadPanelRouteSnapshot(storage), DEFAULT_PANEL_ROUTE);

  storage.setItem(
    'dm_painel_last_route_v1',
    JSON.stringify({
      activeHub: 'hub_inexistente',
      processosTab: 'clientes',
      financeiroTab: 'invalid',
      configTab: 'legal',
    }),
  );
  assert.deepEqual(loadPanelRouteSnapshot(storage), {
    activeHub: 'hoje',
    processosTab: 'clientes',
    financeiroTab: 'financeiro',
    configTab: 'legal',
  });
});

test('recent cases persistence deduplicates, orders newest-first, and respects limits', () => {
  const storage = createMemoryStorage();
  assert.deepEqual(loadRecentCases(storage), []);

  let list: RecentCaseRecord[] = [];
  for (let i = 1; i <= 7; i += 1) {
    list = pushRecentCase(list, { id: `r${i}`, caseId: `case_${i}`, label: `Caso ${i}` }, 5);
  }
  assert.equal(list.length, 5);
  assert.equal(list[0].caseId, 'case_7');
  assert.equal(list[4].caseId, 'case_3');

  list = pushRecentCase(list, { id: 'r3_new', caseId: 'case_3', label: 'Caso 3 Atualizado' }, 5);
  assert.equal(list.length, 5);
  assert.equal(list[0].caseId, 'case_3');
  assert.equal(list[0].label, 'Caso 3 Atualizado');

  saveRecentCases(list, storage);
  assert.deepEqual(loadRecentCases(storage), list);

  storage.setItem('dm_painel_recent_cases_v1', JSON.stringify([{ bad: true }, { id: 'ok', caseId: 'c1', label: 'OK' }]));
  assert.deepEqual(loadRecentCases(storage), [{ id: 'ok', caseId: 'c1', label: 'OK' }]);

  storage.setItem('dm_painel_recent_cases_v1', 'not-json');
  assert.deepEqual(loadRecentCases(storage), []);
});

test('matchesCommandScope filters categories accurately and metadata lists are populated', () => {
  assert.equal(matchesCommandScope('Processo', 'todos'), true);
  assert.equal(matchesCommandScope('Ação Rápida', 'acoes'), true);
  assert.equal(matchesCommandScope('Navegação', 'acoes'), true);
  assert.equal(matchesCommandScope('Base Legal', 'acoes'), true);
  assert.equal(matchesCommandScope('Cliente', 'acoes'), false);

  assert.equal(matchesCommandScope('Processo', 'processos'), true);
  assert.equal(matchesCommandScope('Documento', 'processos'), true);
  assert.equal(matchesCommandScope('Tarefa', 'processos'), true);
  assert.equal(matchesCommandScope('Lead', 'processos'), false);

  assert.equal(matchesCommandScope('Cliente', 'clientes'), true);
  assert.equal(matchesCommandScope('Lead', 'clientes'), false);

  assert.equal(matchesCommandScope('Lead', 'leads'), true);
  assert.equal(matchesCommandScope('Parceiro', 'parceiros'), true);
  assert.equal(matchesCommandScope('Cliente', 'parceiros'), false);

  assert.equal(COMMAND_PALETTE_SCOPES.length, 6);
  assert.ok(PANEL_KEYBOARD_SHORTCUTS.some((s) => s.keys.join('+') === 'Ctrl+K'));
  assert.ok(PANEL_KEYBOARD_SHORTCUTS.some((s) => s.keys.join('+') === 'Alt+1'));
});
