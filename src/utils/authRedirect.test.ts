import test from 'node:test';
import assert from 'node:assert/strict';
import {
  readRedirectTargetFromLocation,
  resolvePostLoginDestination,
  sanitizeInternalRedirectPath,
} from './authRedirect';

test('sanitizeInternalRedirectPath blocks open redirects and auth loops', () => {
  assert.equal(sanitizeInternalRedirectPath('https://evil.com', 'admin'), null);
  assert.equal(sanitizeInternalRedirectPath('//evil.com/path', 'admin'), null);
  assert.equal(sanitizeInternalRedirectPath('javascript:alert(1)', 'cliente'), null);
  assert.equal(sanitizeInternalRedirectPath('/\\evil.com', 'admin'), null);
  assert.equal(sanitizeInternalRedirectPath('/acompanhar', 'cliente'), null);
  assert.equal(sanitizeInternalRedirectPath('/entrar-equipe', 'admin'), null);
  assert.equal(sanitizeInternalRedirectPath('/painel?secao=leads', 'cliente'), null);
});

test('sanitizeInternalRedirectPath allows safe role-appropriate internal routes', () => {
  assert.equal(
    sanitizeInternalRedirectPath('/painel?secao=leads', 'consultor'),
    '/painel?secao=leads',
  );
  assert.equal(
    sanitizeInternalRedirectPath('/portal?tab=documentos', 'cliente'),
    '/portal?tab=documentos',
  );
  assert.equal(
    sanitizeInternalRedirectPath('/ferramentas?tool=checklist', 'cliente'),
    '/ferramentas?tool=checklist',
  );
});

test('readRedirectTargetFromLocation reads hash query first and falls back to search', () => {
  assert.equal(
    readRedirectTargetFromLocation('#/acompanhar?redirect=%2Fportal%3Ftab%3Ddocumentos', ''),
    '/portal?tab=documentos',
  );
  assert.equal(
    readRedirectTargetFromLocation('#/entrar-equipe', '?redirect=%2Fpainel%3Fsecao%3Dclientes'),
    '/painel?secao=clientes',
  );
});

test('resolvePostLoginDestination returns default route when redirect is unsafe', () => {
  assert.equal(resolvePostLoginDestination('admin', 'https://evil.com'), '/painel');
  assert.equal(resolvePostLoginDestination('cliente', '/painel?secao=config'), '/portal');
  assert.equal(resolvePostLoginDestination('cliente', '/portal?tab=chat'), '/portal?tab=chat');
  assert.equal(resolvePostLoginDestination('assistente', '/painel?secao=hoje'), '/painel?secao=hoje');
});
