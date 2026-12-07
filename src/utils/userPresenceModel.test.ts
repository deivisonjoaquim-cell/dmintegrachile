import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Client, Lead, UserPresence, UserProfile } from '../types/domain';
import {
  PRESENCE_ONLINE_WINDOW_MS,
  buildUserActivityDirectory,
  detectPresenceDeviceType,
  evaluatePresenceStatus,
  filterUserActivityRows,
  formatCurrentSectionLabel,
  formatRelativePresence,
  resolveAuthProviderFromFirebaseUser,
} from './userPresenceModel';

describe('userPresenceModel — Live Client Portal Presence & Registered User Directory', () => {
  const NOW_MS = Date.parse('2026-12-07T15:00:00.000Z');

  it('classifies online_portal, online_site, recent, and offline presence windows accurately', () => {
    assert.equal(
      evaluatePresenceStatus({ online: true, inClientPortal: true, lastSeenMs: NOW_MS - 30_000 }, NOW_MS),
      'online_portal',
    );
    assert.equal(
      evaluatePresenceStatus({ online: true, inClientPortal: false, lastSeenMs: NOW_MS - 60_000 }, NOW_MS),
      'online_site',
    );
    assert.equal(
      evaluatePresenceStatus(
        { online: true, inClientPortal: true, lastSeenMs: NOW_MS - PRESENCE_ONLINE_WINDOW_MS - 10_000 },
        NOW_MS,
      ),
      'recent',
    );
    assert.equal(
      evaluatePresenceStatus({ online: false, inClientPortal: true, lastSeenMs: NOW_MS - 20_000 }, NOW_MS),
      'recent',
    );
    assert.equal(
      evaluatePresenceStatus({ online: false, inClientPortal: false, lastSeenMs: NOW_MS - 2 * 3600_000 }, NOW_MS),
      'offline',
    );
  });

  it('formats Client Portal sections, auth providers, and device types cleanly', () => {
    const portalDocs = formatCurrentSectionLabel({
      pathname: '/portal',
      portalTab: 'documentos',
      portalStage: 'contratado',
      role: 'cliente',
    });
    assert.equal(portalDocs.inClientPortal, true);
    assert.equal(portalDocs.currentSection, 'Portal · Documentos');

    const portalPending = formatCurrentSectionLabel({
      pathname: '/portal',
      portalTab: 'processo',
      portalStage: 'pendente_liberacao',
      role: 'cliente',
    });
    assert.equal(portalPending.inClientPortal, true);
    assert.match(portalPending.currentSection, /Aguardando liberação/i);

    const toolsPage = formatCurrentSectionLabel({
      pathname: '/ferramentas',
      role: 'cliente',
    });
    assert.equal(toolsPage.inClientPortal, false);
    assert.equal(toolsPage.currentSection, 'Ferramentas Gratuitas');

    assert.equal(
      resolveAuthProviderFromFirebaseUser({ providerData: [{ providerId: 'google.com' }] }),
      'google',
    );
    assert.equal(
      resolveAuthProviderFromFirebaseUser({ providerData: [{ providerId: 'password' }] }),
      'password',
    );
    assert.equal(detectPresenceDeviceType('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'), 'mobile');
    assert.equal(detectPresenceDeviceType('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 1440), 'desktop');
  });

  it('merges registered users, live presence, CRM clients, and leads with accurate KPIs and priority sorting', () => {
    const users: UserProfile[] = [
      {
        uid: 'u_admin',
        nome: 'Deivison Admin',
        email: 'deivisonjoaquim@gmail.com',
        role: 'admin',
        status: 'ativo',
        authProvider: 'google',
        createdAt: '2026-01-10T10:00:00.000Z',
      },
      {
        uid: 'u_portal_live',
        nome: 'Carlos Outlook',
        email: 'carlos@outlook.com',
        role: 'cliente',
        status: 'ativo',
        clientId: 'cl_1',
        authProvider: 'password',
        createdAt: '2026-12-05T10:00:00.000Z',
      },
      {
        uid: 'u_unlinked_new',
        nome: 'Fernanda Nova',
        email: 'fernanda@icloud.com',
        role: 'cliente',
        status: 'pendente',
        authProvider: 'password',
        createdAt: '2026-12-07T14:30:00.000Z',
      },
    ];

    const presenceList: UserPresence[] = [
      {
        uid: 'u_portal_live',
        nome: 'Carlos Outlook',
        email: 'carlos@outlook.com',
        role: 'cliente',
        authProvider: 'password',
        clientId: 'cl_1',
        online: true,
        inClientPortal: true,
        portalStage: 'contratado',
        currentPath: '/portal',
        currentSection: 'Portal · Documentos',
        deviceType: 'mobile',
        lastSeenAt: '2026-12-07T14:59:30.000Z',
        lastSeenMs: NOW_MS - 30_000,
        sessionStartedAt: '2026-12-07T14:45:00.000Z',
        updatedAt: '2026-12-07T14:59:30.000Z',
      },
      {
        uid: 'u_admin',
        nome: 'Deivison Admin',
        email: 'deivisonjoaquim@gmail.com',
        role: 'admin',
        authProvider: 'google',
        online: true,
        inClientPortal: false,
        portalStage: 'staff',
        currentPath: '/painel',
        currentSection: 'Painel Administrativo',
        deviceType: 'desktop',
        lastSeenAt: '2026-12-07T14:59:45.000Z',
        lastSeenMs: NOW_MS - 15_000,
        sessionStartedAt: '2026-12-07T14:00:00.000Z',
        updatedAt: '2026-12-07T14:59:45.000Z',
      },
    ];

    const clients: Client[] = [
      {
        id: 'cl_1',
        userId: 'u_portal_live',
        nomeCompleto: 'Carlos Outlook',
        cpf: '12345678900',
        email: 'carlos@outlook.com',
        whatsapp: '+5511999990000',
        portalLiberado: true,
        statusAcessoPortal: 'Liberado',
        createdAt: '2026-12-07T10:00:00.000Z',
      },
    ];

    const leads: Lead[] = [];

    const dir = buildUserActivityDirectory({
      users,
      presenceList,
      clients,
      leads,
      nowMs: NOW_MS,
    });

    assert.equal(dir.kpis.totalRegistered, 3);
    assert.equal(dir.kpis.totalClientsRegistered, 2);
    assert.equal(dir.kpis.onlineNowCount, 2);
    assert.equal(dir.kpis.onlineInClientPortalCount, 1);
    assert.equal(dir.kpis.newLast7DaysCount, 2);
    assert.equal(dir.kpis.unlinkedClientsCount, 1);
    assert.equal(dir.kpis.nonGmailClientsCount, 2);

    // Online in client portal MUST sort first!
    assert.equal(dir.rows[0].uid, 'u_portal_live');
    assert.equal(dir.rows[0].presenceStatus, 'online_portal');
    assert.equal(dir.rows[0].crmLinkStatus, 'portal_liberado');
    assert.equal(dir.rows[0].sessionDurationLabel, '15 min na sessão');

    // Filter checks
    assert.equal(filterUserActivityRows(dir.rows, 'no_portal', '').length, 1);
    assert.equal(filterUserActivityRows(dir.rows, 'sem_crm', '').length, 1);
    assert.equal(filterUserActivityRows(dir.rows, 'sem_gmail', '').length, 2);
    assert.equal(filterUserActivityRows(dir.rows, 'todos', 'outlook').length, 1);

    assert.equal(formatRelativePresence(NOW_MS - 30_000, 'online_portal', NOW_MS), 'Online agora');
    assert.equal(formatRelativePresence(NOW_MS - 5 * 60_000, 'recent', NOW_MS), 'há 5 min');
  });
});
