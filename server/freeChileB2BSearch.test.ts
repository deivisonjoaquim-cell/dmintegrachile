import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertSafePublicHttpUrl,
  discoverContactUrlsFromHtml,
  extractPublicEmailsFromHtml,
  extractTargetCitiesFromRegion,
  isPrivateOrReservedIp,
  parseAmarillasApiResults,
  parseAmarillasLocalBusinessJsonLd,
  pickBestBusinessEmail,
  resolveNicheProfile,
  searchVerifiedChileB2BLeadsFree,
  stripAccentsForChileApi,
} from './freeChileB2BSearch.ts';
import {
  generateSpanishB2BDraft,
  getB2BEngineStatus,
} from './geminiB2BSearch.ts';
import { MANDATORY_B2B_SIGNATURE } from '../src/utils/b2bProspection.ts';

describe('freeChileB2BSearch security & parsing', () => {
  it('blocks private, loopback, link-local, and metadata IPs (SSRF protection)', async () => {
    assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
    assert.equal(isPrivateOrReservedIp('10.0.0.5'), true);
    assert.equal(isPrivateOrReservedIp('172.16.10.2'), true);
    assert.equal(isPrivateOrReservedIp('192.168.1.10'), true);
    assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
    assert.equal(isPrivateOrReservedIp('::1'), true);
    assert.equal(isPrivateOrReservedIp('fe80::1'), true);
    assert.equal(isPrivateOrReservedIp('200.54.18.12'), false);

    assert.equal(await assertSafePublicHttpUrl('http://localhost/admin'), null);
    assert.equal(await assertSafePublicHttpUrl('http://169.254.169.254/latest/meta-data'), null);
    assert.equal(await assertSafePublicHttpUrl('file:///etc/passwd'), null);
    assert.equal(
      await assertSafePublicHttpUrl('https://evil.example.cl', async () => [{ address: '127.0.0.1' }]),
      null,
    );

    const safe = await assertSafePublicHttpUrl('https://propiedadesdelago.cl/contacto', async () => [
      { address: '200.54.18.12' },
    ]);
    assert.equal(safe?.hostname, 'propiedadesdelago.cl');
  });

  it('extracts Chilean cities cleanly from regional presets', () => {
    const cities = extractTargetCitiesFromRegion('Región de La Araucanía (Villarrica / Pucón / Temuco)');
    assert.ok(cities.includes('Villarrica'));
    assert.ok(cities.includes('Pucón'));
    assert.ok(cities.includes('Temuco'));
  });

  it('parses Amarillas.cl LocalBusiness JSON-LD and excludes non-Chile coordinates', () => {
    const html = `
      <script type="application/ld+json">
      {
        "@context": "https://schema.org/",
        "@type": "LocalBusiness",
        "name": "Lago Sur Propiedades",
        "address": "Villarrica",
        "url": "https://www.amarillas.cl/fichas/lago-sur_123/",
        "email": "contacto@lagosurpropiedades.cl",
        "geo": { "latitude": "-39.285", "longitude": "-72.227" },
        "description": "Corredora de propiedades en Villarrica"
      }
      </script>
      <script type="application/ld+json">
      {
        "@context": "https://schema.org/",
        "@type": "LocalBusiness",
        "name": "Bogota Contadores SAS",
        "address": "Bogotá, D.C.",
        "url": "https://www.amarillas.cl/fichas/bogota_456/",
        "email": "info@bogota.co",
        "geo": { "latitude": "4.711", "longitude": "-74.072" },
        "description": "Contabilidad Colombia"
      }
      </script>
    `;
    const parsed = parseAmarillasLocalBusinessJsonLd(html);
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].inChile, true);
    assert.equal(parsed[0].email, 'contacto@lagosurpropiedades.cl');
    assert.equal(parsed[1].inChile, false);
  });

  it('extracts public business emails while ignoring directory boilerplate and image assets', () => {
    const html = `
      <a href="mailto:cliente@gurusoluciones.com">Soporte</a>
      <a href="mailto:ventas@patagoniapropiedades.cl">Contacto</a>
      <img src="logo@2x.png" />
      <p>Escríbenos a hola@surinmobiliaria.cl</p>
    `;
    const emails = extractPublicEmailsFromHtml(html);
    assert.deepEqual(emails, ['ventas@patagoniapropiedades.cl', 'hola@surinmobiliaria.cl']);
  });

  it('discovers verified Chilean leads for free and applies anti-duplicity filtering', async () => {
    const sampleHtml = `
      <script type="application/ld+json">
      {
        "@type": "LocalBusiness",
        "name": "Andes Propiedades",
        "address": "Pucón",
        "url": "https://www.amarillas.cl/fichas/andes_1/",
        "email": "contacto@andespropiedades.cl",
        "geo": { "latitude": "-39.28", "longitude": "-71.97" },
        "description": "Corredora de propiedades y parcelas"
      }
      </script>
      <script type="application/ld+json">
      {
        "@type": "LocalBusiness",
        "name": "Ja Contatada Propiedades",
        "address": "Villarrica",
        "url": "https://www.amarillas.cl/fichas/ja_2/",
        "email": "duplicado@villarricaprop.cl",
        "geo": { "latitude": "-39.28", "longitude": "-72.22" },
        "description": "Corredora de propiedades"
      }
      </script>
      <script type="application/ld+json">
      {
        "@type": "LocalBusiness",
        "name": "Grúas Irrelevantes",
        "address": "Villarrica",
        "url": "https://www.amarillas.cl/fichas/gruas_3/",
        "email": "gruas@irrelevante.cl",
        "geo": { "latitude": "-39.28", "longitude": "-72.22" },
        "description": "Servicio de grúas"
      }
      </script>
    `;

    const fakeFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('amarillas.cl')) {
        return new Response(sampleHtml, { status: 200, headers: { 'content-type': 'text/html' } });
      }
      return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
    };

    const result = await searchVerifiedChileB2BLeadsFree({
      regiao: 'Región de La Araucanía (Villarrica / Pucón)',
      nicho: 'Corredoras de Propiedades',
      quantidade: 5,
      existingEmails: ['duplicado@villarricaprop.cl'],
      fetchFn: fakeFetch,
    });

    assert.equal(result.provider, 'free_chile_web');
    assert.equal(result.leads.length, 1);
    assert.equal(result.leads[0].empresa, 'Andes Propiedades');
    assert.equal(result.leads[0].email, 'contacto@andespropiedades.cl');
    assert.ok(result.groundingSources.length >= 1);
  });

  it('reports free engine status and generates executive Spanish draft with zero API keys', async () => {
    const status = getB2BEngineStatus({});
    assert.equal(status.geminiReady, false);
    assert.equal(status.activeSearchEngine, 'free_chile_web');
    assert.equal(status.activeDraftEngine, 'template_es');

    const prevKeys = {
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
      GOOGLE_GENERATIVE_AI_API_KEY: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
      GOOGLE_API_KEY: process.env.GOOGLE_API_KEY,
      API_KEY: process.env.API_KEY,
      GROQ_API_KEY: process.env.GROQ_API_KEY,
      OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
    };
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    delete process.env.GOOGLE_API_KEY;
    delete process.env.API_KEY;
    delete process.env.GROQ_API_KEY;
    delete process.env.OPENROUTER_API_KEY;

    try {
      const draft = await generateSpanishB2BDraft({
        empresa: 'Lago Sur Propiedades',
        responsavel: 'Carolina Muñoz',
        regiao: 'Villarrica, Chile',
        nicho: 'Corredoras de Propiedades',
      });
      assert.equal(draft.provider, 'template_es');
      assert.ok(draft.subject.includes('D&M Integra Chile'));
      assert.ok(draft.body.includes(MANDATORY_B2B_SIGNATURE));
      assert.ok(draft.body.includes('dmintegrachile.vercel.app/seja-parceiro'));
    } finally {
      for (const [k, v] of Object.entries(prevKeys)) {
        if (v !== undefined) process.env[k] = v;
      }
    }
  });

  it('strips Spanish accents cleanly for Amarillas API and resolves expanded niches & regions', () => {
    assert.equal(stripAccentsForChileApi('Viña del Mar'), 'Vina del Mar');
    assert.equal(stripAccentsForChileApi('Concepción'), 'Concepcion');
    assert.equal(stripAccentsForChileApi('Pucón'), 'Pucon');

    const rrhh = resolveNicheProfile('Reclutamiento y Selección (RR.HH.)');
    assert.ok(rrhh.amarillasSearchWords.includes('seleccion de personal'));

    const allChile = extractTargetCitiesFromRegion('Todo o Chile (Principais Cidades)');
    assert.ok(allChile.includes('Santiago'));
    assert.ok(allChile.includes('Concepción'));
  });

  it('parses Amarillas JSON API payloads, prioritizes corporate domains, and blocks typo domains', () => {
    assert.equal(
      pickBestBusinessEmail(
        ['corredor@gmail.com', 'contacto@patagoniahome.cl', 'broken@gamail.com'],
        'www.patagoniahome.cl',
      ),
      'contacto@patagoniahome.cl',
    );
    assert.equal(pickBestBusinessEmail(['solo@gmail.com'], '', true), null);

    const parsed = parseAmarillasApiResults({
      total: 42,
      results: [
        {
          name: 'Andes Jurídico SpA',
          infoEmpresa: 'Estudio de abogados en Concepción',
          infoUrl: '/fichas/andes-juridico_999/',
          emails: ['andes@gmail.com', 'contacto@andesjuridico.cl'],
          contactMap: { WEB: ['www.andesjuridico.cl'] },
          mainAddress: {
            localityToShow: 'Concepción',
            latitude: '-36.827',
            longitude: '-73.050',
          },
        },
        {
          name: 'Solo Web Corredora',
          infoEmpresa: 'Corredores de propiedades',
          contactMap: { WEB: ['https://solowebpropiedades.cl'] },
          mainAddress: {
            localityToShow: 'Viña del Mar',
            latitude: '-33.024',
            longitude: '-71.551',
          },
        },
      ],
    });

    assert.equal(parsed.total, 42);
    assert.equal(parsed.listings.length, 2);
    assert.equal(parsed.listings[0].email, 'contacto@andesjuridico.cl');
    assert.equal(parsed.listings[0].websiteUrl, 'https://www.andesjuridico.cl');
    assert.equal(parsed.listings[1].email, '');
    assert.equal(parsed.listings[1].websiteUrl, 'https://solowebpropiedades.cl');
  });

  it('extracts obfuscated emails and discovers internal contact pages', () => {
    const html = `
      <nav><a href="/quienes-somos">Nosotros</a><a href="/contacto-chile">Contáctenos</a></nav>
      <p>Escríbenos a gerencia [at] surrelocation.cl o ventas(arroba)surrelocation.cl</p>
    `;
    const emails = extractPublicEmailsFromHtml(html);
    assert.deepEqual(emails, ['gerencia@surrelocation.cl', 'ventas@surrelocation.cl']);

    const contactUrls = discoverContactUrlsFromHtml(html, new URL('https://surrelocation.cl/'));
    assert.ok(contactUrls.includes('https://surrelocation.cl/contacto-chile'));
    assert.ok(contactUrls.includes('https://surrelocation.cl/quienes-somos'));
  });

  it('paginates Amarillas JSON API when page 0 is saturated and enriches website-only listings', async () => {
    const fakeFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('/api/advertisements')) {
        if (url.includes('page=0')) {
          return new Response(
            JSON.stringify({
              total: 65,
              results: [
                {
                  name: 'Ja Existente Propiedades',
                  infoEmpresa: 'Corredora de propiedades',
                  emails: ['ja@existente.cl'],
                  mainAddress: { localityToShow: 'Santiago', latitude: '-33.44', longitude: '-70.66' },
                },
                {
                  name: 'Cordillera Real Estate',
                  infoEmpresa: 'Corredora de propiedades en Las Condes',
                  contactMap: { WEB: ['https://cordillerarealestate.cl'] },
                  mainAddress: { localityToShow: 'Las Condes', latitude: '-33.41', longitude: '-70.58' },
                },
              ],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({
            total: 65,
            results: [
              {
                name: 'Providencia Propiedades Ltda',
                infoEmpresa: 'Corredores de propiedades en Providencia',
                emails: ['contacto@providenciapropiedades.cl'],
                contactMap: { WEB: ['https://providenciapropiedades.cl'] },
                mainAddress: { localityToShow: 'Providencia', latitude: '-33.43', longitude: '-70.61' },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      if (url.startsWith('https://cordillerarealestate.cl')) {
        return new Response(
          '<html><body><a href="mailto:hola@cordillerarealestate.cl">Contacto</a></body></html>',
          { status: 200, headers: { 'content-type': 'text/html' } },
        );
      }

      return new Response('{"elements":[]}', { status: 200, headers: { 'content-type': 'application/json' } });
    };

    const result = await searchVerifiedChileB2BLeadsFree({
      regiao: 'Región Metropolitana (Santiago, Las Condes, Providencia)',
      nicho: 'Corredoras de Propiedades',
      quantidade: 5,
      existingEmails: ['ja@existente.cl'],
      corporateOnly: true,
      searchMode: 'deep',
      fetchFn: fakeFetch,
      lookupFn: async () => [{ address: '200.54.18.12' }],
    });

    const emails = result.leads.map((l) => l.email);
    assert.ok(emails.includes('contacto@providenciapropiedades.cl'));
    assert.ok(emails.includes('hola@cordillerarealestate.cl'));
    assert.ok(!emails.includes('ja@existente.cl'));
    assert.ok(result.searchStats.websitesEnriched >= 1);
    assert.ok(result.searchStats.pagesScanned >= 2);
    assert.equal(result.searchStats.corporateCount, result.leads.length);
  });
});
