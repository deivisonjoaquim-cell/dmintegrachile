import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertSafePublicHttpUrl,
  extractPublicEmailsFromHtml,
  extractTargetCitiesFromRegion,
  isPrivateOrReservedIp,
  parseAmarillasLocalBusinessJsonLd,
  searchVerifiedChileB2BLeadsFree,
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
});
