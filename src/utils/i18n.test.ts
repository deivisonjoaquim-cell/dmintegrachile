import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SITE_TRANSLATIONS,
  SUPPORTED_SITE_LOCALES,
  isSupportedSiteLocale,
  pickLocaleCopy,
  resolveSiteLocale,
  translateSeedText,
  type SiteLocale,
} from './i18n';
import {
  getPartnerMacroGroupLabel,
  translatePartnerCategory,
  translatePartnerCountry,
} from './partnerHelpers';
import { resolveInitialTheme } from '../contexts/ThemeContext';

describe('Multi-language i18n (5 locales) & Default Dark Mode', () => {
  it('supports all 5 curated locales with complete translation dictionaries', () => {
    assert.deepEqual([...SUPPORTED_SITE_LOCALES], ['pt-BR', 'es-CL', 'en-US', 'fr-FR', 'it-IT']);

    for (const locale of SUPPORTED_SITE_LOCALES) {
      const dict = SITE_TRANSLATIONS[locale];
      assert.ok(dict, `Missing dictionary for ${locale}`);
      assert.ok(dict.nav['/']?.length > 0);
      assert.ok(dict.nav['/ferramentas']?.length > 0);
      assert.ok(dict.nav['/parceiros']?.length > 0);
      assert.ok(dict.hero.defaultPrimaryCta.length > 0);
      assert.ok(dict.footer.defaultCopyright.length > 0);
      assert.ok(dict.comparator.title.length > 0);
      assert.ok(dict.seo.homeTitle('D&M Integra Chile').length > 0);
      assert.ok(dict.seo.homeDescription.length > 0);
    }
  });

  it('validates and resolves exact, short, and fallback locale strings', () => {
    assert.equal(isSupportedSiteLocale('en-US'), true);
    assert.equal(isSupportedSiteLocale('fr-FR'), true);
    assert.equal(isSupportedSiteLocale('it-IT'), true);
    assert.equal(isSupportedSiteLocale('de-DE'), false);

    assert.equal(resolveSiteLocale('en-GB'), 'en-US');
    assert.equal(resolveSiteLocale('fr-CA'), 'fr-FR');
    assert.equal(resolveSiteLocale('it'), 'it-IT');
    assert.equal(resolveSiteLocale('es-AR'), 'es-CL');
    assert.equal(resolveSiteLocale('pt'), 'pt-BR');
    assert.equal(resolveSiteLocale('unknown'), 'pt-BR');
    assert.equal(resolveSiteLocale(null), 'pt-BR');
  });

  it('picks exact localized copy with graceful international fallback', () => {
    const map = {
      'pt-BR': 'Início',
      'es-CL': 'Inicio',
      'en-US': 'Home',
      'fr-FR': 'Accueil',
      'it-IT': 'Home IT',
    };
    assert.equal(pickLocaleCopy('pt-BR', map), 'Início');
    assert.equal(pickLocaleCopy('es-CL', map), 'Inicio');
    assert.equal(pickLocaleCopy('en-US', map), 'Home');
    assert.equal(pickLocaleCopy('fr-FR', map), 'Accueil');
    assert.equal(pickLocaleCopy('it-IT', map), 'Home IT');

    const partial = { 'pt-BR': 'Padrão', 'es-CL': 'Predeterminado', 'en-US': 'Default' };
    assert.equal(pickLocaleCopy('fr-FR', partial), 'Default');
    assert.equal(pickLocaleCopy('it-IT', { 'pt-BR': 'Padrão', 'es-CL': 'Predeterminado' }), 'Predeterminado');
  });

  it('translates seed Home copy into Spanish, English, French, and Italian', () => {
    const heroHeadline = 'Conquiste sua residência no Chile com segurança, estratégia e tranquilidade.';
    assert.ok(translateSeedText(heroHeadline, 'pt-BR').length > 0);
    assert.match(translateSeedText(heroHeadline, 'es-CL'), /residencia|Chile/i);
    assert.match(translateSeedText(heroHeadline, 'en-US'), /Chile|residency|visa/i);
    assert.match(translateSeedText(heroHeadline, 'fr-FR'), /Chili|résidence|visa/i);
    assert.match(translateSeedText(heroHeadline, 'it-IT'), /Cile|residenza|visto/i);

    const cta = 'Fazer Diagnóstico Gratuito';
    assert.notEqual(translateSeedText(cta, 'es-CL'), cta);
    assert.notEqual(translateSeedText(cta, 'en-US'), cta);
    assert.notEqual(translateSeedText(cta, 'fr-FR'), cta);
    assert.notEqual(translateSeedText(cta, 'it-IT'), cta);

    const scopeHighlight = 'Atuação exclusiva em Visto e RUT · Ponte curada de parceiros';
    assert.match(translateSeedText(scopeHighlight, 'es-CL'), /Visa y RUT/i);
    assert.match(translateSeedText(scopeHighlight, 'en-US'), /Visa & RUT/i);
    assert.match(translateSeedText(scopeHighlight, 'fr-FR'), /Visa & RUT/i);
    assert.match(translateSeedText(scopeHighlight, 'it-IT'), /Visto & RUT/i);
    assert.notEqual(translateSeedText('Acompanhamento transparente em 15 etapas', 'en-US'), scopeHighlight);

    const rutServiceDesc =
      'Orientamos o Estampado Electrónico e a emissão da Cédula de Identidade (RUT), oferecendo indicação curada de parceiros imobiliários e especialistas independentes.';
    assert.notEqual(translateSeedText(rutServiceDesc, 'es-CL'), rutServiceDesc);
    assert.notEqual(translateSeedText(rutServiceDesc, 'en-US'), rutServiceDesc);
    assert.notEqual(translateSeedText(rutServiceDesc, 'fr-FR'), rutServiceDesc);
    assert.notEqual(translateSeedText(rutServiceDesc, 'it-IT'), rutServiceDesc);
  });

  it('translates partner categories, macro groups, and countries across all 5 locales', () => {
    const locales: SiteLocale[] = ['pt-BR', 'es-CL', 'en-US', 'fr-FR', 'it-IT'];
    for (const loc of locales) {
      assert.ok(translatePartnerCategory('Imobiliária', loc).length > 0);
      assert.ok(translatePartnerCountry('Ambos', loc).length > 0);
      assert.ok(getPartnerMacroGroupLabel('Operacional', loc).length > 0);
    }
    assert.equal(translatePartnerCategory('Imobiliária', 'en-US'), 'Real Estate Brokerage');
    assert.equal(translatePartnerCategory('Imobiliária', 'fr-FR'), 'Agence Immobilière');
    assert.equal(translatePartnerCategory('Imobiliária', 'it-IT'), 'Agenzia Immobiliare');
    assert.equal(translatePartnerCountry('Ambos', 'en-US'), 'Brazil & Chile');
    assert.equal(translatePartnerCountry('Ambos', 'fr-FR'), 'Brésil & Chili');
    assert.equal(translatePartnerCountry('Ambos', 'it-IT'), 'Brasile & Cile');
  });

  it('defaults theme mode to dark when unset and respects explicit light/dark choices', () => {
    assert.equal(resolveInitialTheme(undefined), 'dark');
    assert.equal(resolveInitialTheme(null), 'dark');
    assert.equal(resolveInitialTheme(''), 'dark');
    assert.equal(resolveInitialTheme('dark'), 'dark');
    assert.equal(resolveInitialTheme('light'), 'light');
  });
});
