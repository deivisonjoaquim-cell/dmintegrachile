// server.ts
import "dotenv/config";
import express from "express";
import crypto4 from "node:crypto";
import fs6 from "node:fs";
import http from "node:http";
import os from "node:os";
import path6 from "node:path";
import zlib from "node:zlib";
import multer from "multer";

// server/geminiRoutes.ts
import fs from "node:fs";
import path from "node:path";
import { Type } from "@google/genai";

// server/sermigLegalService.ts
var MAX_SERMIG_BATCH_SOURCES = 25;
var MAX_REDIRECT_HOPS = 3;
function isPrivateOrDisallowedHost(hostname) {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".lan") || host === "metadata.google.internal" || host === "metadata") {
    return true;
  }
  if (host.includes(":")) {
    return true;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || /^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }
  if (!host.includes(".")) {
    return true;
  }
  return false;
}
function validateOfficialLegalUrl(rawUrl) {
  const clean = (rawUrl || "").trim();
  if (!clean) {
    return { ok: false, reason: "URL oficial ausente." };
  }
  let parsed;
  try {
    parsed = new URL(clean);
  } catch {
    return { ok: false, reason: "URL oficial malformada." };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, reason: "Somente URLs oficiais com protocolo https:// s\xE3o permitidas." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: "Credenciais incorporadas na URL n\xE3o s\xE3o permitidas." };
  }
  if (parsed.port && parsed.port !== "443") {
    return { ok: false, reason: "Somente a porta HTTPS padr\xE3o (443) \xE9 permitida." };
  }
  if (isPrivateOrDisallowedHost(parsed.hostname)) {
    return { ok: false, reason: "Destino bloqueado: apenas dom\xEDnios p\xFAblicos externos s\xE3o permitidos." };
  }
  return { ok: true, url: parsed };
}
function extractHtmlTitle(html) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match?.[1]) return void 0;
  return match[1].replace(/\s+/g, " ").trim().slice(0, 140) || void 0;
}
async function checkOfficialLegalSourceUrl(source, options) {
  const started = Date.now();
  const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
  const cleanUrl = (source.url || "").trim();
  const initialValidation = validateOfficialLegalUrl(cleanUrl);
  if (!initialValidation.ok) {
    return {
      id: source.id,
      titulo: source.titulo,
      url: cleanUrl,
      status: "invalid_url",
      latencyMs: Date.now() - started,
      detail: initialValidation.reason,
      checkedAt
    };
  }
  const fetchImpl = options?.fetchFn || globalThis.fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options?.timeoutMs ?? 6e3);
  try {
    let currentUrl = initialValidation.url.toString();
    let redirected = false;
    let resp = null;
    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
      resp = await fetchImpl(currentUrl, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "DM-Integra-Chile-LegalMonitor/1.0 (+https://serviciomigraciones.cl)",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
        }
      });
      const isRedirectStatus = resp.status === 301 || resp.status === 302 || resp.status === 303 || resp.status === 307 || resp.status === 308;
      if (!isRedirectStatus) {
        break;
      }
      const locationHeader = resp.headers.get("location");
      if (!locationHeader || hop === MAX_REDIRECT_HOPS) {
        break;
      }
      let nextUrlStr;
      try {
        nextUrlStr = new URL(locationHeader, currentUrl).toString();
      } catch {
        return {
          id: source.id,
          titulo: source.titulo,
          url: cleanUrl,
          status: "invalid_url",
          latencyMs: Date.now() - started,
          detail: "Redirecionamento com endere\xE7o inv\xE1lido bloqueado.",
          checkedAt
        };
      }
      const hopValidation = validateOfficialLegalUrl(nextUrlStr);
      if (!hopValidation.ok) {
        return {
          id: source.id,
          titulo: source.titulo,
          url: cleanUrl,
          status: "invalid_url",
          latencyMs: Date.now() - started,
          detail: `Redirecionamento bloqueado por seguran\xE7a: ${hopValidation.reason}`,
          checkedAt
        };
      }
      currentUrl = hopValidation.url.toString();
      redirected = true;
    }
    if (!resp) {
      throw new Error("Sem resposta HTTP do portal oficial.");
    }
    const latencyMs = Date.now() - started;
    const resolvedUrl = resp.url || currentUrl;
    const lastModified = resp.headers.get("last-modified") || void 0;
    const contentType = resp.headers.get("content-type") || "";
    let pageTitle;
    if (resp.ok && contentType.includes("text/html")) {
      try {
        const text = (await resp.text()).slice(0, 16e3);
        pageTitle = extractHtmlTitle(text);
      } catch {
      }
    }
    if (resp.status >= 200 && resp.status < 300) {
      const hasRedirected = redirected || resolvedUrl !== cleanUrl && resp.redirected;
      return {
        id: source.id,
        titulo: source.titulo,
        url: cleanUrl,
        status: hasRedirected ? "redirect" : "online",
        httpStatus: resp.status,
        resolvedUrl,
        pageTitle,
        lastModified,
        latencyMs,
        detail: hasRedirected ? `Respondendo com redirecionamento para ${resolvedUrl}.` : `Portal oficial acess\xEDvel (HTTP ${resp.status}).`,
        checkedAt
      };
    }
    if (resp.status === 403 || resp.status === 429 || resp.status === 503) {
      return {
        id: source.id,
        titulo: source.titulo,
        url: cleanUrl,
        status: "degraded",
        httpStatus: resp.status,
        resolvedUrl,
        lastModified,
        latencyMs,
        detail: `HTTP ${resp.status} (firewall/WAF governamental \u2014 abra o link manualmente no navegador).`,
        checkedAt
      };
    }
    return {
      id: source.id,
      titulo: source.titulo,
      url: cleanUrl,
      status: "unreachable",
      httpStatus: resp.status,
      resolvedUrl,
      latencyMs,
      detail: `Portal respondeu com HTTP ${resp.status}.`,
      checkedAt
    };
  } catch (err) {
    const latencyMs = Date.now() - started;
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      id: source.id,
      titulo: source.titulo,
      url: cleanUrl,
      status: isAbort ? "degraded" : "unreachable",
      latencyMs,
      detail: isAbort ? "Tempo limite excedido ao consultar o portal oficial (poss\xEDvel firewall/lat\xEAncia)." : err instanceof Error ? `Falha de conex\xE3o com o portal oficial (${err.message.slice(0, 120)}).` : "Falha de conex\xE3o com o portal oficial.",
      checkedAt
    };
  } finally {
    clearTimeout(timeout);
  }
}
async function runBatchOfficialLegalCheck(sources, options) {
  const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
  const boundedSources = sources.slice(0, MAX_SERMIG_BATCH_SOURCES);
  const results = await Promise.all(
    boundedSources.map((src) => checkOfficialLegalSourceUrl(src, options))
  );
  const summary = {
    total: results.length,
    online: results.filter((r) => r.status === "online").length,
    redirect: results.filter((r) => r.status === "redirect").length,
    degraded: results.filter((r) => r.status === "degraded").length,
    unreachable: results.filter((r) => r.status === "unreachable").length,
    invalidUrl: results.filter((r) => r.status === "invalid_url").length
  };
  return {
    checkedAt,
    verificationMode: "server_http",
    summary,
    results
  };
}

// server/geminiFallbacks.ts
var AI_FALLBACK_LABEL = "Assistente de Regras SERMIG/BCN";
function normalizeLegalSources(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item) => Boolean(item && typeof item === "object")).slice(0, 20).map((s) => ({
    id: typeof s.id === "string" ? s.id : void 0,
    titulo: typeof s.titulo === "string" ? s.titulo : void 0,
    numeroAno: typeof s.numeroAno === "string" ? s.numeroAno : void 0,
    artigos: typeof s.artigos === "string" ? s.artigos : void 0,
    resumoPortugues: typeof s.resumoPortugues === "string" ? s.resumoPortugues : void 0,
    explicacaoCliente: typeof s.explicacaoCliente === "string" ? s.explicacaoCliente : void 0,
    statusVigencia: typeof s.statusVigencia === "string" ? s.statusVigencia : void 0
  })).filter((s) => Boolean(s.titulo));
}
function formatLegalCitations(sources) {
  if (sources.length === 0) return ["fonte a cadastrar"];
  return sources.map((s) => {
    const num = s.numeroAno ? ` (${s.numeroAno})` : "";
    const art = s.artigos ? ` \u2014 ${s.artigos}` : "";
    return `${s.titulo}${num}${art}`;
  });
}
function formatDatePtBr(date = /* @__PURE__ */ new Date()) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(date);
}
function inspectUploadedDocumentBinary(fileBase64, mimeType) {
  if (typeof fileBase64 !== "string" || !fileBase64.trim()) return null;
  const cleanB64 = fileBase64.replace(/^data:[^;]+;base64,/, "").replace(/\s+/g, "");
  if (!cleanB64) return null;
  const buf = Buffer.from(cleanB64, "base64");
  if (buf.length === 0) return null;
  const sizeKb = Math.max(1, Math.round(buf.length / 1024));
  const declaredMime = typeof mimeType === "string" ? mimeType.toLowerCase() : "";
  if (buf.subarray(0, 5).toString("ascii") === "%PDF-" || declaredMime === "application/pdf") {
    const header = buf.subarray(0, 16).toString("ascii");
    const verMatch = /%PDF-(\d\.\d)/.exec(header);
    const textSlice = buf.subarray(0, Math.min(buf.length, 512 * 1024)).toString("latin1");
    const pageMatches = textSlice.match(/\/Type\s*\/Page\b/g);
    const encrypted = /\/Encrypt\b/.test(textSlice);
    const lowerText = textSlice.toLowerCase();
    const keywords = [];
    if (lowerText.includes("apostil") || lowerText.includes("haia") || lowerText.includes("haya")) {
      keywords.push("Apostila/Haia");
    }
    if (lowerText.includes("policia federal") || lowerText.includes("pol\xEDcia federal") || lowerText.includes("sinic")) {
      keywords.push("Pol\xEDcia Federal");
    }
    if (lowerText.includes("antecedentes")) keywords.push("Antecedentes");
    if (lowerText.includes("registro civil") || lowerText.includes("cartorio") || lowerText.includes("cart\xF3rio")) {
      keywords.push("Registro Civil");
    }
    if (lowerText.includes("sermig") || lowerText.includes("migraciones")) keywords.push("SERMIG");
    if (lowerText.includes("passaporte") || lowerText.includes("pasaporte")) keywords.push("Passaporte");
    const dateMatch = textSlice.match(/\b(\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2})\b/);
    return {
      validHeader: buf.subarray(0, 5).toString("ascii") === "%PDF-",
      kind: "pdf",
      sizeKb,
      pdfVersion: verMatch?.[1],
      estimatedPages: pageMatches ? Math.max(1, pageMatches.length) : void 0,
      encrypted,
      detectedKeywords: keywords,
      detectedDate: dateMatch?.[1]
    };
  }
  if (buf.length >= 24 && buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    return {
      validHeader: true,
      kind: "png",
      sizeKb,
      width,
      height,
      detectedKeywords: []
    };
  }
  if (buf.length >= 4 && buf[0] === 255 && buf[1] === 216) {
    let offset = 2;
    let width;
    let height;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 255) break;
      const marker = buf[offset + 1];
      if (marker === 217 || marker === 218) break;
      const segLen = buf.readUInt16BE(offset + 2);
      if (marker >= 192 && marker <= 195 || marker >= 197 && marker <= 199 || marker >= 201 && marker <= 203 || marker >= 205 && marker <= 207) {
        height = buf.readUInt16BE(offset + 5);
        width = buf.readUInt16BE(offset + 7);
        break;
      }
      if (segLen < 2) break;
      offset += 2 + segLen;
    }
    return {
      validHeader: true,
      kind: "jpeg",
      sizeKb,
      width,
      height,
      detectedKeywords: []
    };
  }
  if (buf.length >= 16 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return {
      validHeader: true,
      kind: "webp",
      sizeKb,
      detectedKeywords: []
    };
  }
  return {
    validHeader: false,
    kind: "unknown",
    sizeKb,
    detectedKeywords: []
  };
}
function buildDiagnosticoFallback(body) {
  const answers = body.answers && typeof body.answers === "object" ? body.answers : {};
  const regrasAcionadas = Array.isArray(body.regrasAcionadas) ? body.regrasAcionadas.filter((r) => typeof r === "string") : [];
  const subcategoria = typeof body.subcategoriaRecomendada === "string" && body.subcategoriaRecomendada.trim() ? body.subcategoriaRecomendada.trim() : "An\xE1lise complementar necess\xE1ria";
  const sources = normalizeLegalSources(body.legalSources);
  const fontesCitadas = formatLegalCitations(sources);
  const radar = body.radarViabilidade && typeof body.radarViabilidade === "object" ? body.radarViabilidade : null;
  const contradicoes = Array.isArray(body.contradicoes) ? body.contradicoes.filter((c) => typeof c === "string" && c.trim().length > 0) : [];
  const localizacao = typeof answers.localizacao === "string" ? answers.localizacao : "n\xE3o informada";
  const passaporteMeses = typeof answers.passaporteValidadeMeses === "number" ? answers.passaporteValidadeMeses : 24;
  const passaporteStatus = typeof answers.passaporteStatus === "string" ? answers.passaporteStatus : "valido";
  const riscos = [];
  if (answers.overstay === true) riscos.push("Perman\xEAncia irregular pr\xE9via (Overstay) informada \u2014 revisar c\xE1lculo de multa antes de protocolar.");
  if (answers.ordenAbandono === true) riscos.push("Registro de Orden de Abandono/expuls\xE3o \u2014 exige an\xE1lise jur\xEDdica individual antes de novo pedido.");
  if (answers.rejeicaoAnterior === true) riscos.push("Hist\xF3rico de rejei\xE7\xE3o anterior pelo SERMIG \u2014 verificar motivos da resolu\xE7\xE3o pr\xE9via.");
  if (answers.antecedentesCriminais === true) riscos.push("Ocorr\xEAncia em antecedentes criminais \u2014 revisar documenta\xE7\xE3o de esclarecimento.");
  if (passaporteStatus === "vencido" || passaporteStatus === "nao_possui" || passaporteMeses < 12) {
    riscos.push("Passaporte vencido, ausente ou com validade inferior a 12 meses \u2014 providenciar emiss\xE3o/renova\xE7\xE3o pr\xE9via.");
  }
  if (localizacao === "No Chile como turista" && !answers.vinculoFormalizado) {
    riscos.push("Solicitante no Chile como turista sem v\xEDnculo familiar formalizado \u2014 protocolo comum deve ocorrer do exterior.");
  }
  for (const cont of contradicoes.slice(0, 2)) {
    riscos.push(`Contradi\xE7\xE3o nas respostas: ${cont}`);
  }
  if (riscos.length === 0) {
    riscos.push("Nenhum impeditivo cr\xEDtico marcado na triagem; confirmar ader\xEAncia documental na reuni\xE3o t\xE9cnica.");
  }
  const perguntasConsultor = [];
  const reserved = Array.isArray(answers.riscoConsultaConsultor) ? answers.riscoConsultaConsultor : [];
  if (reserved.length > 0) {
    perguntasConsultor.push(`Tratar em atendimento sigiloso os t\xF3picos reservados pelo cliente (${reserved.join(", ")}).`);
  }
  perguntasConsultor.push("Confirmar origem, validade e apostilamento das certid\xF5es civis e de antecedentes criminais.");
  perguntasConsultor.push("Validar cronograma de ingresso e v\xEDnculo/documenta\xE7\xE3o espec\xEDfica da subcategoria indicada.");
  const weakPillars = (radar?.dimensoes || []).filter((d) => typeof d.percentual === "number" && d.percentual < 75 && typeof d.nome === "string").sort((a, b) => (a.percentual ?? 100) - (b.percentual ?? 100)).slice(0, 3).map((d) => `${d.nome} (${d.pontos ?? 0}/${d.maximo ?? 0}): ${d.observacao || "requer aten\xE7\xE3o t\xE9cnica"}`);
  const pontosAtencao = weakPillars.length > 0 ? [...weakPillars, ...regrasAcionadas.slice(0, 3)] : regrasAcionadas.length > 0 ? regrasAcionadas.slice(0, 6) : ["Pr\xE9-enquadramento apurado pelas regras determin\xEDsticas da consultoria."];
  const radarResumo = radar && typeof radar.total === "number" ? ` \xCDndice do Radar de Viabilidade: ${Math.round(radar.total)}/100 (${radar.veredito || "Em an\xE1lise"}, confian\xE7a ${radar.confianca || "M\xE9dia"}).` : "";
  return {
    rascunho: true,
    resumoExecutivo: `[${AI_FALLBACK_LABEL}] Pr\xE9-an\xE1lise baseada estritamente nas regras cadastradas para a indica\xE7\xE3o "${subcategoria}" (localiza\xE7\xE3o atual: ${localizacao}).${radarResumo} Revise os pontos de aten\xE7\xE3o e confirme a base documental antes de orientar o cliente.`,
    riscos,
    perguntasConsultor,
    pontosAtencao,
    fontesCitadas,
    proximosPassos: [
      "Validar passaporte e certid\xF5es civis sem validade curta como primeira prioridade.",
      "Conferir exig\xEAncia de Apostila da Haia (CNJ) e tradu\xE7\xE3o juramentada para cada item do checklist.",
      "Emitir Antecedentes da Pol\xEDcia Federal (validade de 60 dias) estritamente por \xFAltimo, antes do protocolo SERMIG.",
      "Realizar revis\xE3o humana final pelo consultor respons\xE1vel."
    ]
  };
}
function buildParecerFallback(body) {
  const caseData = body.caseData && typeof body.caseData === "object" ? body.caseData : {};
  const clientData = body.clientData && typeof body.clientData === "object" ? body.clientData : {};
  const checklist = body.checklistResumo && typeof body.checklistResumo === "object" ? body.checklistResumo : null;
  const focoConsultor = typeof body.focoConsultor === "string" ? body.focoConsultor.trim() : "";
  const dependents = Array.isArray(body.dependents) ? body.dependents : [];
  const sources = normalizeLegalSources(body.legalSources);
  const citations = formatLegalCitations(sources);
  const titulo = typeof caseData.titulo === "string" && caseData.titulo.trim() ? caseData.titulo.trim() : "Processo Migrat\xF3rio";
  const tipoServico = typeof caseData.tipoServico === "string" && caseData.tipoServico.trim() ? caseData.tipoServico.trim() : "Resid\xEAncia Temporal";
  const subcategoria = typeof caseData.subcategoria === "string" && caseData.subcategoria.trim() ? caseData.subcategoria.trim() : typeof caseData.subcategoriaIa === "string" && caseData.subcategoriaIa.trim() ? caseData.subcategoriaIa.trim() : "";
  const etapaNum = typeof caseData.etapaPipeline === "number" ? caseData.etapaPipeline : null;
  const statusSermig = typeof caseData.statusSermig === "string" && caseData.statusSermig.trim() ? caseData.statusSermig.trim() : "Em prepara\xE7\xE3o";
  const notaViabilidade = typeof caseData.notaViabilidadeGeral === "number" ? `${caseData.notaViabilidadeGeral}/100` : "a apurar";
  const nomeCliente = typeof clientData.nomeCompleto === "string" && clientData.nomeCompleto.trim() ? clientData.nomeCompleto.trim() : "Titular";
  const localizacao = typeof clientData.localizacaoAtual === "string" && clientData.localizacaoAtual.trim() ? clientData.localizacaoAtual.trim() : "Brasil/Exterior";
  const localSolicitacao = typeof caseData.localSolicitacao === "string" && caseData.localSolicitacao.trim() ? caseData.localSolicitacao.trim() : "";
  const riskAlerts = [];
  if (clientData.antecedentesCriminais === true) {
    riskAlerts.push("Sinaliza\xE7\xE3o de antecedentes criminais exige confer\xEAncia jur\xEDdica detalhada antes do protocolo.");
  }
  if (clientData.restricaoEntrada === true) {
    riskAlerts.push("Hist\xF3rico de restri\xE7\xE3o de entrada informado \u2014 validar situa\xE7\xE3o migrat\xF3ria pr\xE9via na PDI/SERMIG.");
  }
  const passVal = typeof clientData.validadePassaporte === "string" ? clientData.validadePassaporte : "";
  if (passVal) {
    riskAlerts.push(`Passaporte com validade declarada at\xE9 ${passVal} (confirmar m\xEDnimo de 12 meses).`);
  }
  const readinessLine = checklist ? `Prontid\xE3o documental do checklist: ${Number(checklist.percentualProntidao || 0)}% (${Number(checklist.aprovados || 0)} aprovado(s) e ${Number(checklist.pendentes || 0)} pendente(s) de ${Number(checklist.total || 0)} item(ns)).` : "";
  const pendingDocs = checklist && Array.isArray(checklist.pendenciasPrincipais) ? checklist.pendenciasPrincipais.filter((d) => typeof d === "string" && d.trim().length > 0).slice(0, 5) : [];
  const recomendacoesList = [
    pendingDocs.length > 0 ? `1) Priorizar a regulariza\xE7\xE3o das pend\xEAncias abertas no checklist: ${pendingDocs.join(", ")}.` : "1) Conferir todos os documentos obrigat\xF3rios do titular e dependentes no checklist do caso.",
    "2) Emitir certid\xF5es civis e apostilamentos de Haia primeiro, deixando a Certid\xE3o de Antecedentes da Pol\xEDcia Federal (validade de 60 dias) estritamente por \xFAltimo antes do protocolo SERMIG.",
    "3) Validar taxas oficiais do SERMIG, cronograma de ingresso/registro na PDI e emitir revis\xE3o humana final antes de liberar este parecer ao cliente."
  ];
  if (focoConsultor) {
    recomendacoesList.push(`4) Ponto espec\xEDfico solicitado na an\xE1lise: ${focoConsultor}.`);
  }
  return {
    rascunho: true,
    enquadramentoLegal: [
      `Caso: ${titulo} (${tipoServico}${subcategoria ? ` \xB7 ${subcategoria}` : ""}) \u2014 Titular: ${nomeCliente}.`,
      `Localiza\xE7\xE3o atual: ${localizacao}${localSolicitacao ? ` \xB7 Via de protocolo: ${localSolicitacao}` : ""}. ${etapaNum ? `Etapa atual no pipeline: ${etapaNum}/15 \xB7 ` : ""}Status no SERMIG: ${statusSermig}.`,
      `Enquadramento t\xE9cnico estruturado conforme os requisitos vigentes da subcategoria cadastrada e a Base Legal da consultoria.${focoConsultor ? ` Diretriz priorit\xE1ria do consultor: ${focoConsultor}.` : ""}`
    ].join("\n"),
    elegibilidadeRiscos: [
      `Viabilidade geral registrada: ${notaViabilidade}. Grupo familiar com ${dependents.length} dependente(s) vinculado(s).`,
      readinessLine,
      "Pontos cr\xEDticos de verifica\xE7\xE3o obrigat\xF3ria: passaporte com validade m\xEDnima recomendada (>= 12 meses), regularidade de entradas/sa\xEDdas na PDI, Apostila da Haia (CNJ) em todas as certid\xF5es brasileiras e respeito \xE0 janela de validade de 60 dias dos Antecedentes Federais.",
      riskAlerts.length > 0 ? `Alertas cadastrados no perfil: ${riskAlerts.join(" ")}` : ""
    ].filter(Boolean).join("\n"),
    fundamentacaoNormativa: sources.length > 0 ? `Fontes vigentes da Biblioteca Legal aplic\xE1veis ao caso:
- ${citations.join("\n- ")}` : "fonte a cadastrar",
    recomendacoes: recomendacoesList.join("\n")
  };
}
function buildPropostaFallback(body) {
  const proposal = body.proposal && typeof body.proposal === "object" ? body.proposal : {};
  const sources = normalizeLegalSources(body.legalSources);
  const citations = formatLegalCitations(sources);
  const empresa = typeof proposal.nome_empresa === "string" ? proposal.nome_empresa : "Proponente";
  const categoria = typeof proposal.categoria === "string" ? proposal.categoria : "Servi\xE7os";
  const pais = typeof proposal.pais === "string" ? proposal.pais : "Brasil/Chile";
  const cidade = typeof proposal.cidade === "string" ? proposal.cidade : "";
  const textoProp = typeof proposal.proposta === "string" ? proposal.proposta.trim() : "";
  const mensagem = typeof proposal.mensagem === "string" ? proposal.mensagem.trim() : "";
  let nota = 50;
  const riscos = [];
  if (textoProp.length >= 25) nota += 20;
  else riscos.push("Detalhamento comercial da proposta curto \u2014 solicitar tabela formal de honor\xE1rios e prazos.");
  if (mensagem.length >= 15) nota += 10;
  if (typeof proposal.whatsapp === "string" && proposal.whatsapp.trim().length >= 8) nota += 10;
  else riscos.push("Confirmar canal oficial de contato do respons\xE1vel.");
  if (typeof proposal.email === "string" && proposal.email.includes("@")) nota += 10;
  riscos.push("Exigir cl\xE1usula LGPD/sigilo antes de compartilhar dados de clientes com o parceiro.");
  riscos.push("Validar regularidade fiscal (CNPJ/RUT) e aus\xEAncia de conflito com normas migrat\xF3rias.");
  return {
    rascunho: true,
    nota: Math.min(100, nota),
    riscos,
    baseAplicada: `[${AI_FALLBACK_LABEL}] Refer\xEAncias cadastradas: ${citations.join(" \xB7 ")}`,
    sugestaoDecisao: "indicar com ressalvas",
    textoIndicacao: `${empresa} \u2014 atua\xE7\xE3o em ${categoria} (${pais}${cidade ? ` \xB7 ${cidade}` : ""}). Pr\xE9-avalia\xE7\xE3o autom\xE1tica pelas regras internas; confirmar condi\xE7\xF5es comerciais e compliance antes da homologa\xE7\xE3o p\xFAblica.`
  };
}
function buildNormaFallback(body) {
  const currentSource = body.currentSource && typeof body.currentSource === "object" ? body.currentSource : {};
  const newText = typeof body.newText === "string" ? body.newText.trim() : "";
  const hasAttachment = typeof body.fileBase64 === "string" && body.fileBase64.length > 0;
  const mimeType = typeof body.mimeType === "string" ? body.mimeType : "";
  const inspected = inspectUploadedDocumentBinary(body.fileBase64, mimeType);
  const articleMatches = newText ? Array.from(new Set(newText.match(/(?:Art\.?|Artículo)\s*\d+[°ºo]?(?:\s*[-,–]\s*[A-Za-z0-9]+)?/gi) || [])).slice(0, 12) : [];
  const currentTitle = typeof currentSource.titulo === "string" ? currentSource.titulo : "Norma cadastrada";
  const currentArtigos = typeof currentSource.artigos === "string" ? currentSource.artigos : "";
  const currentResumo = typeof currentSource.resumoPortugues === "string" ? currentSource.resumoPortugues : "";
  const currentCliente = typeof currentSource.explicacaoCliente === "string" ? currentSource.explicacaoCliente : "";
  const lower = newText.toLowerCase();
  const impactosVistos = [];
  if (lower.includes("mercosul") || lower.includes("mercosur") || lower.includes("reciproc")) {
    impactosVistos.push("Poss\xEDvel men\xE7\xE3o a Acordo Mercosul / Subcategoria 15 (conferir regra de perman\xEAncia e trabalho).");
  }
  if (lower.includes("turis") || lower.includes("transitoria") || lower.includes("prorroga")) {
    impactosVistos.push("Impacto potencial em Permanencia Transitoria / mudan\xE7a de categoria dentro do Chile.");
  }
  if (lower.includes("apostil") || lower.includes("antecedent") || lower.includes("certid")) {
    impactosVistos.push("Poss\xEDvel altera\xE7\xE3o de exig\xEAncia documental, apostilamento ou validade de certid\xF5es.");
  }
  if (lower.includes("definitiv") || lower.includes("24 mes") || lower.includes("180 d")) {
    impactosVistos.push("Verificar impacto em prazos de an\xE1lise ou elegibilidade para Resid\xEAncia Definitiva.");
  }
  if (impactosVistos.length === 0) {
    impactosVistos.push("Revisar manualmente quais subcategorias de visto foram afetadas pelo novo texto/anexo.");
  }
  const divergencias = [];
  if (newText && currentResumo && newText.slice(0, 120) !== currentResumo.slice(0, 120)) {
    divergencias.push("Texto enviado difere do resumo vigente cadastrado \u2014 comparar dispositivos antes de publicar nova vers\xE3o.");
  }
  if (hasAttachment) {
    const fileInfo = inspected ? `${inspected.kind.toUpperCase()} (${inspected.sizeKb} KB${inspected.estimatedPages ? `, ~${inspected.estimatedPages} p\xE1g.` : ""})` : mimeType || "arquivo";
    divergencias.push(`Anexo ${fileInfo} inspecionado pelo servidor; leitura sem\xE2ntica completa por IA indispon\xEDvel no momento \u2014 validar conte\xFAdo visualmente.`);
  }
  if (divergencias.length === 0) {
    divergencias.push("Sem diverg\xEAncias textuais autom\xE1ticas detectadas; confirmar manualmente com a fonte oficial.");
  }
  return {
    rascunho: true,
    artigosExtraidos: articleMatches.length > 0 ? articleMatches.join(", ") : currentArtigos || (hasAttachment ? "Anexo recebido \u2014 extrair artigos manualmente" : "fonte a cadastrar"),
    resumoExecutivo: `[${AI_FALLBACK_LABEL}] Compara\xE7\xE3o preliminar de "${currentTitle}". ${newText ? `Trecho recebido (${newText.length} caracteres): ${newText.slice(0, 260)}${newText.length > 260 ? "\u2026" : ""}` : hasAttachment ? `Anexo ${inspected?.kind.toUpperCase() || mimeType || "bin\xE1rio"} recebido para confer\xEAncia manual.` : currentResumo || "fonte a cadastrar"}`,
    explicacaoCliente: currentCliente || "Rascunho gerado pelas regras cadastradas. O consultor deve validar a reda\xE7\xE3o simples antes de publicar aos clientes.",
    impactosVistos,
    divergencias
  };
}
async function buildNormaVerificarFallback(body, options) {
  const currentSource = body.currentSource && typeof body.currentSource === "object" ? body.currentSource : {};
  const titulo = typeof currentSource.titulo === "string" && currentSource.titulo.trim() ? currentSource.titulo.trim() : "Norma SERMIG/BCN";
  const numeroAno = typeof currentSource.numeroAno === "string" ? currentSource.numeroAno.trim() : "";
  const linkOficial = typeof currentSource.linkOficial === "string" && currentSource.linkOficial.trim() ? currentSource.linkOficial.trim() : "https://serviciomigraciones.cl";
  const clienteAtual = typeof currentSource.explicacaoCliente === "string" && currentSource.explicacaoCliente.trim() ? currentSource.explicacaoCliente.trim() : "Consulte o portal oficial do SERMIG ou a BCN LeyChile para confirmar a reda\xE7\xE3o vigente.";
  const artigosAtual = typeof currentSource.artigos === "string" && currentSource.artigos.trim() ? currentSource.artigos.trim() : "fonte a cadastrar";
  const isTestEnv = process.env.NODE_ENV === "test" || Boolean(process.env.NODE_TEST_CONTEXT) || process.argv.includes("--test") || process.execArgv.includes("--test");
  const shouldRunLiveHttp = !options?.skipLiveCheck && (Boolean(options?.fetchFn) || !isTestEnv);
  let liveDetail = "";
  let situacaoAtual = "Confirmar na fonte oficial";
  let divergencias = [
    "Pesquisa sem\xE2ntica em nuvem indispon\xEDvel no momento; nenhuma altera\xE7\xE3o normativa foi aplicada automaticamente."
  ];
  if (shouldRunLiveHttp) {
    try {
      const check = await checkOfficialLegalSourceUrl(
        { id: String(currentSource.id || "norma"), titulo, url: linkOficial },
        { timeoutMs: options?.timeoutMs ?? 3500, fetchFn: options?.fetchFn }
      );
      if (check.status === "online" || check.status === "redirect") {
        situacaoAtual = `Portal acess\xEDvel ao vivo (HTTP ${check.httpStatus ?? 200})`;
        liveDetail = ` Verifica\xE7\xE3o HTTP ao vivo confirmou resposta do portal${check.pageTitle ? ` ("${check.pageTitle}")` : ""}${check.lastModified ? ` \xB7 Last-Modified: ${check.lastModified}` : ""} em ${check.latencyMs} ms.`;
        divergencias = [
          `Link oficial respondeu com HTTP ${check.httpStatus ?? 200}; pesquisa sem\xE2ntica por IA indispon\xEDvel no momento \u2014 revise o conte\xFAdo na p\xE1gina oficial antes de alterar.`
        ];
      } else if (check.status === "degraded") {
        situacaoAtual = "Portal com firewall governamental \u2014 abrir link oficial";
        liveDetail = ` O portal oficial retornou prote\xE7\xE3o anti-bot/timeout (${check.detail}).`;
        divergencias = [check.detail];
      } else {
        situacaoAtual = "Portal indispon\xEDvel ou URL divergente";
        liveDetail = ` A checagem HTTP ao vivo registrou: ${check.detail}`;
        divergencias = [check.detail];
      }
    } catch {
    }
  }
  return {
    rascunho: true,
    possuiAtualizacao: false,
    situacaoAtual,
    artigosExtraidos: artigosAtual,
    resumoExecutivo: `[${AI_FALLBACK_LABEL}] Verifica\xE7\xE3o de "${titulo}"${numeroAno ? ` (${numeroAno})` : ""}.${liveDetail || " Mantenha o texto vigente e confira diretamente o link oficial antes de publicar altera\xE7\xF5es."} Link oficial: ${linkOficial}.`,
    explicacaoCliente: clienteAtual,
    impactosVistos: ["Confer\xEAncia humana recomendada no portal oficial antes de alterar checklists de visto."],
    divergencias,
    fontesCitadas: [linkOficial, "https://serviciomigraciones.cl", "https://www.bcn.cl/leychile"]
  };
}
function buildCustosFallback(body) {
  const cur = body.currentCustos && typeof body.currentCustos === "object" ? body.currentCustos : {};
  const num = (key, def) => typeof cur[key] === "number" && Number.isFinite(cur[key]) ? cur[key] : def;
  return {
    estimativa: true,
    taxaSermigMercosulUsd: num("taxaSermigMercosulUsd", 90),
    taxaSermigTemporalUsd: num("taxaSermigTemporalUsd", 90),
    taxaSermigDefinitivaUsd: num("taxaSermigDefinitivaUsd", 120),
    apostilaCnjBrl: num("apostilaCnjBrl", 185),
    traducaoJuramentadaBrl: num("traducaoJuramentadaBrl", 210),
    cedulaIdentidadeClp: num("cedulaIdentidadeClp", 4270),
    observacao: `${AI_FALLBACK_LABEL} Valores mantidos da tabela referencial atual \u2014 estimativa: confirmar na fonte oficial (SERMIG, CNJ e Registro Civil).`,
    atualizadoEm: formatDatePtBr()
  };
}
function buildAnalisarDocumentoFallback(body) {
  const nomeEsperado = typeof body.nomeEsperado === "string" && body.nomeEsperado.trim() ? body.nomeEsperado.trim() : "Documento do checklist";
  const obs = typeof body.textoObservacao === "string" ? body.textoObservacao : "";
  const hasFile = typeof body.fileBase64 === "string" && body.fileBase64.length > 0 || typeof body.arquivoUrl === "string" && body.arquivoUrl.trim().length > 0;
  const mimeType = typeof body.mimeType === "string" ? body.mimeType : "";
  const inspected = inspectUploadedDocumentBinary(body.fileBase64, mimeType);
  const dateMatch = obs.match(/\b(\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2})\b/);
  const dataEmissao = dateMatch ? dateMatch[1] : inspected?.detectedDate || "N\xE3o informada";
  const possuiApostila = /apostilad[oa]\s*(marcado)?:\s*true/i.test(obs) || /apostila/i.test(nomeEsperado) || Boolean(inspected?.detectedKeywords.includes("Apostila/Haia"));
  let orgaoEmissor = "fonte a cadastrar";
  const lowerNome = nomeEsperado.toLowerCase();
  if (lowerNome.includes("antecedent") || lowerNome.includes("passaporte") || inspected?.detectedKeywords.includes("Pol\xEDcia Federal")) {
    orgaoEmissor = "Pol\xEDcia Federal (Brasil) / \xF3rg\xE3o emissor oficial";
  } else if (lowerNome.includes("certid") || lowerNome.includes("nascimento") || lowerNome.includes("casamento") || inspected?.detectedKeywords.includes("Registro Civil")) {
    orgaoEmissor = "Cart\xF3rio de Registro Civil / Registro Civil do Chile";
  } else if (lowerNome.includes("matr\xEDc") || lowerNome.includes("univers") || lowerNome.includes("estud")) {
    orgaoEmissor = "Institui\xE7\xE3o de Ensino reconhecida no Chile";
  } else if (lowerNome.includes("contrat") || lowerNome.includes("ofert")) {
    orgaoEmissor = "Empregador chileno / Notar\xEDa";
  }
  let legibilidade = "Sem anexo bin\xE1rio leg\xEDvel \u2014 confer\xEAncia manual necess\xE1ria";
  let sugestao = "Revisar";
  let techSummary = "";
  if (inspected) {
    if (!inspected.validHeader) {
      legibilidade = `Cabe\xE7alho de arquivo divergente (${inspected.sizeKb} KB) \u2014 verificar integridade antes de aprovar`;
      sugestao = "Reprovar";
      techSummary = " Cabe\xE7alho bin\xE1rio inconsistente com PDF/PNG/JPEG/WEBP.";
    } else if (inspected.kind === "pdf") {
      const encWarn = inspected.encrypted ? " \xB7 PDF protegido/criptografado" : "";
      const pagesInfo = inspected.estimatedPages ? `, ~${inspected.estimatedPages} p\xE1g.` : "";
      const kwInfo = inspected.detectedKeywords.length > 0 ? ` \xB7 Ind\xEDcios: ${inspected.detectedKeywords.join(", ")}` : "";
      legibilidade = `PDF v${inspected.pdfVersion || "1.x"} v\xE1lido (${inspected.sizeKb} KB${pagesInfo}${encWarn}) \u2014 conferir visualmente`;
      techSummary = ` Inspe\xE7\xE3o local identificou PDF v\xE1lido${pagesInfo}${kwInfo}.`;
    } else if (inspected.width && inspected.height) {
      const lowRes = inspected.width < 600 || inspected.height < 600;
      legibilidade = `${inspected.kind.toUpperCase()} ${inspected.width}x${inspected.height} px (${inspected.sizeKb} KB)${lowRes ? " \u2014 resolu\xE7\xE3o baixa, confirmar legibilidade" : " \u2014 boa resolu\xE7\xE3o nominal"}`;
      techSummary = ` Imagem ${inspected.kind.toUpperCase()} validada (${inspected.width}x${inspected.height} px).`;
    } else {
      legibilidade = `${inspected.kind.toUpperCase()} v\xE1lido (${inspected.sizeKb} KB) \u2014 confer\xEAncia visual pelo analista`;
    }
  } else if (hasFile) {
    legibilidade = `Anexo referenciado (${mimeType || "arquivo"}) \u2014 confer\xEAncia visual obrigat\xF3ria pelo analista`;
  }
  return {
    rascunho: true,
    nomeIdentificado: nomeEsperado,
    dataEmissao,
    orgaoEmissor,
    idioma: "Portugu\xEAs / Espanhol (confirmar visualmente)",
    possuiApostila,
    legibilidade,
    sugestao,
    justificativa: `${AI_FALLBACK_LABEL}. Pr\xE9-confer\xEAncia gerada por regras e inspe\xE7\xE3o estrutural do arquivo (${nomeEsperado}).${techSummary} A decis\xE3o final permanece exclusivamente com o analista.`
  };
}

// server/geminiWrapper.ts
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

// server/aiTelemetryAndRetry.ts
import crypto from "node:crypto";
var MAX_RECENT_LOGS = 60;
var MAX_RECENT_OUTCOMES = 50;
var HEALTH_WINDOW_MS = 10 * 60 * 1e3;
var recentLogs = [];
var recentOutcomes = [];
var consecutiveFailureCount = 0;
function createAiTraceId() {
  const ts = Date.now().toString(36);
  const rand = crypto.randomBytes(3).toString("hex");
  return `ai_${ts}_${rand}`;
}
function redactSensitiveAiText(raw, maxLen = 220) {
  const str = raw instanceof Error ? raw.message : typeof raw === "string" ? raw : String(raw ?? "");
  return str.replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED_KEY]").replace(/gsk_[0-9A-Za-z_-]{10,}/g, "[REDACTED_KEY]").replace(/sk-or-[0-9A-Za-z_-]{10,}/g, "[REDACTED_KEY]").replace(/Bearer\s+[A-Za-z0-9._-]{12,}/gi, "Bearer [REDACTED]").replace(/\s+/g, " ").trim().slice(0, maxLen);
}
function logAiLifecycleEvent(entry) {
  const record = {
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    traceId: entry.traceId,
    route: entry.route,
    phase: entry.phase,
    level: entry.level,
    ...entry.model ? { model: entry.model } : {},
    ...entry.tier ? { tier: entry.tier } : {},
    ...typeof entry.attempt === "number" ? { attempt: entry.attempt } : {},
    ...typeof entry.maxAttempts === "number" ? { maxAttempts: entry.maxAttempts } : {},
    ...typeof entry.latencyMs === "number" ? { latencyMs: Math.max(0, Math.round(entry.latencyMs)) } : {},
    ...typeof entry.delayMs === "number" ? { delayMs: Math.max(0, Math.round(entry.delayMs)) } : {},
    ...typeof entry.statusCode === "number" ? { statusCode: entry.statusCode } : {},
    ...entry.reason ? { reason: entry.reason } : {},
    ...entry.detail !== void 0 && entry.detail !== "" ? { detail: redactSensitiveAiText(entry.detail, 220) } : {}
  };
  recentLogs.push(record);
  if (recentLogs.length > MAX_RECENT_LOGS) {
    recentLogs.splice(0, recentLogs.length - MAX_RECENT_LOGS);
  }
  if (!entry.silentConsole) {
    const kv = [
      `trace=${record.traceId}`,
      `phase=${record.phase}`,
      record.model ? `model=${record.model}` : null,
      record.tier ? `tier=${record.tier}` : null,
      record.attempt !== void 0 ? `attempt=${record.attempt}${record.maxAttempts !== void 0 ? `/${record.maxAttempts}` : ""}` : null,
      record.latencyMs !== void 0 ? `latencyMs=${record.latencyMs}` : null,
      record.delayMs !== void 0 ? `backoffMs=${record.delayMs}` : null,
      record.statusCode !== void 0 ? `http=${record.statusCode}` : null,
      record.reason ? `reason=${record.reason}` : null,
      record.detail ? `detail="${record.detail}"` : null
    ].filter(Boolean).join(" ");
    const line = `[Gemini][${record.route}] ${kv}`;
    if (record.level === "error") {
      console.error(line);
    } else if (record.level === "warn") {
      console.warn(line);
    } else {
      console.info(line);
    }
  }
  return record;
}
function recordAiCallOutcome(record) {
  const ts = record.timestampMs ?? Date.now();
  recentOutcomes.push({ ...record, timestampMs: ts });
  if (recentOutcomes.length > MAX_RECENT_OUTCOMES) {
    recentOutcomes.splice(0, recentOutcomes.length - MAX_RECENT_OUTCOMES);
  }
  if (record.outcome === "primary_success") {
    consecutiveFailureCount = 0;
  } else if (record.outcome === "error") {
    consecutiveFailureCount += 1;
  } else {
    consecutiveFailureCount = 0;
  }
}
function getRecentAiLifecycleLogs(limit = 25) {
  const safeLimit = Math.max(1, Math.min(MAX_RECENT_LOGS, limit));
  return recentLogs.slice(-safeLimit).reverse();
}
function computeExponentialBackoffMs(params) {
  const { attempt, baseDelayMs, maxDelayMs = 3e4, retryAfterMs, rng = Math.random } = params;
  const safeAttempt = Math.max(1, Math.floor(attempt));
  const safeBase = Math.max(0, baseDelayMs);
  const exponential = safeBase * Math.pow(2, safeAttempt - 1);
  const jitterMax = Math.min(400, Math.round(exponential * 0.25));
  const jitter = Math.round(Math.max(0, Math.min(1, rng())) * jitterMax);
  const computed = exponential + jitter;
  if (retryAfterMs && Number.isFinite(retryAfterMs) && retryAfterMs > 0) {
    return Math.min(maxDelayMs, Math.max(computed, Math.round(retryAfterMs)));
  }
  return Math.min(maxDelayMs, computed);
}
function buildAiPublicRuntimeStatus(params) {
  const now = params.nowMs ?? Date.now();
  const cutoff = now - HEALTH_WINDOW_MS;
  const windowed = recentOutcomes.filter((o) => o.timestampMs >= cutoff);
  let primarySuccesses = 0;
  let fallbackActivations = 0;
  let failures = 0;
  let latencySum = 0;
  let latencyCount = 0;
  for (const item of windowed) {
    if (item.outcome === "primary_success") {
      primarySuccesses += 1;
    } else if (item.outcome === "backup_success" || item.outcome === "alt_provider_success" || item.outcome === "fallback_rules") {
      fallbackActivations += 1;
    } else if (item.outcome === "error") {
      failures += 1;
    }
    if (Number.isFinite(item.latencyMs) && item.latencyMs > 0) {
      latencySum += item.latencyMs;
      latencyCount += 1;
    }
  }
  const last = windowed.length > 0 ? windowed[windowed.length - 1] : void 0;
  const cooldownUntil = params.primaryCooldownUntilMs ?? 0;
  const inCooldown = cooldownUntil > now;
  const cooldownRemainingSec = inCooldown ? Math.max(1, Math.ceil((cooldownUntil - now) / 1e3)) : 0;
  let state = "operational";
  let reasonCode = "healthy";
  let messagePt = `Servi\xE7o de IA operacional (${params.primaryModel}).`;
  let messageEs = `Servicio de IA operativo (${params.primaryModel}).`;
  const lastWasAuthFailure = Boolean(
    last && last.outcome === "error" && (last.statusCode === 401 || last.statusCode === 403 || last.reason === "auth_api_error")
  );
  if (!params.cloudAiConfigured) {
    state = "fallback";
    reasonCode = "missing_api_key_local_rules";
    messagePt = "Motor Local (SERMIG/BCN) em opera\xE7\xE3o \u2014 todas as an\xE1lises funcionam sem precisar de API key.";
    messageEs = "Motor Local (SERMIG/BCN) en operaci\xF3n \u2014 todos los an\xE1lisis funcionan sin necesitar API key.";
  } else if (lastWasAuthFailure || consecutiveFailureCount >= 2) {
    state = "unavailable";
    reasonCode = last?.reason || "upstream_unavailable";
    messagePt = lastWasAuthFailure ? "Servi\xE7o de IA temporariamente indispon\xEDvel por falha de autentica\xE7\xE3o no servidor." : "Servi\xE7o de IA temporariamente indispon\xEDvel ap\xF3s m\xFAltiplas tentativas autom\xE1ticas. Tente novamente em instantes.";
    messageEs = lastWasAuthFailure ? "Servicio de IA temporalmente no disponible por error de autenticaci\xF3n en el servidor." : "Servicio de IA temporalmente no disponible tras m\xFAltiples intentos autom\xE1ticos. Intenta nuevamente en unos instantes.";
  } else if (inCooldown || last && (last.outcome === "fallback_rules" || last.outcome === "backup_success" || last.outcome === "alt_provider_success")) {
    state = "fallback";
    if (last?.outcome === "fallback_rules") {
      reasonCode = last.reason || "fallback_rules_active";
      messagePt = "IA em modo de fallback: utilizando o motor de regras migrat\xF3rias SERMIG/BCN enquanto a conex\xE3o principal se estabiliza.";
      messageEs = "IA en modo de respaldo: utilizando el motor de reglas migratorias SERMIG/BCN mientras la conexi\xF3n principal se estabiliza.";
    } else if (inCooldown) {
      reasonCode = "primary_cooldown_backup_active";
      messagePt = `IA em modo de fallback: alta demanda no modelo principal; respostas sendo atendidas pelo modelo reserva (${params.fallbackModel}).`;
      messageEs = `IA en modo de respaldo: alta demanda en el modelo principal; respuestas atendidas por el modelo de respaldo (${params.fallbackModel}).`;
    } else {
      reasonCode = last?.reason || "backup_model_active";
      messagePt = `IA operando em modo de fallback pelo modelo reserva (${last?.model || params.fallbackModel}) para manter a disponibilidade.`;
      messageEs = `IA operando en modo de respaldo mediante el modelo alternativo (${last?.model || params.fallbackModel}) para mantener la disponibilidad.`;
    }
  } else if (last && last.outcome === "error") {
    state = "unavailable";
    reasonCode = last.reason || "last_call_failed";
    messagePt = "A \xFAltima comunica\xE7\xE3o com a IA apresentou instabilidade. Novas tentativas com reconex\xE3o autom\xE1tica est\xE3o ativas.";
    messageEs = "La \xFAltima comunicaci\xF3n con la IA present\xF3 inestabilidad. Los reintentos autom\xE1ticos siguen activos.";
  }
  return {
    ok: true,
    state,
    geminiConfigured: params.geminiConfigured,
    cloudAiConfigured: params.cloudAiConfigured,
    activeProvider: params.activeProvider,
    primaryModel: params.primaryModel,
    fallbackModel: params.fallbackModel,
    activeEngine: params.activeEngine,
    inCooldown,
    cooldownRemainingSec,
    lastCheckedAt: new Date(now).toISOString(),
    reasonCode,
    messagePt,
    messageEs,
    ...last ? {
      lastOutcome: {
        route: last.route,
        outcome: last.outcome,
        model: last.model,
        latencyMs: last.latencyMs,
        attempts: last.attempts,
        ...last.reason ? { reason: last.reason } : {},
        at: new Date(last.timestampMs).toISOString()
      }
    } : {},
    stats: {
      windowMinutes: Math.round(HEALTH_WINDOW_MS / 6e4),
      totalCalls: windowed.length,
      primarySuccesses,
      fallbackActivations,
      failures,
      consecutiveFailures: consecutiveFailureCount,
      avgLatencyMs: latencyCount > 0 ? Math.round(latencySum / latencyCount) : null
    }
  };
}

// server/geminiWrapper.ts
var DEFAULT_GEMINI_PRIMARY_MODEL = "gemini-4-hydrogen";
var DEFAULT_GEMINI_FALLBACK_MODEL = "gemini-3.1-flash-lite";
var MSG_AI_HIGH_DEMAND = "Rascunho estruturado pelas regras SERMIG/BCN enquanto a IA est\xE1 com alta demanda. Voc\xEA pode tentar novamente em instantes.";
var MSG_AI_FALLBACK_UNSTABLE = "Rascunho estruturado pelas regras SERMIG/BCN em modo de fallback devido \xE0 instabilidade tempor\xE1ria na IA. Voc\xEA pode tentar novamente em instantes.";
var MSG_AI_OTHER_ERROR = "N\xE3o foi poss\xEDvel gerar o rascunho agora. Seus dados foram mantidos.";
var MSG_AI_MISSING_KEY = "Rascunho estruturado pelas regras migrat\xF3rias SERMIG/BCN. Revise e edite livremente antes de aprovar.";
var MSG_AI_INVALID_KEY = "N\xE3o foi poss\xEDvel autenticar no servi\xE7o de IA. Revise os dados ou utilize o assistente de regras.";
var MSG_AI_MODEL_NOT_FOUND = "Modelo de IA indispon\xEDvel na configura\xE7\xE3o atual do servidor.";
var MSG_AI_BLOCKED = "Conte\xFAdo bloqueado pelos filtros de seguran\xE7a da IA. Ajuste o texto e tente novamente.";
var MSG_AI_BAD_REQUEST = "A solicita\xE7\xE3o de IA n\xE3o p\xF4de ser processada com os par\xE2metros enviados. Revise os dados e tente novamente.";
var MSG_AI_CONCURRENT_REQUEST = "J\xE1 existe uma solicita\xE7\xE3o de IA em andamento para sua conta. Aguarde a conclus\xE3o antes de tentar novamente.";
var API_KEY_PLACEHOLDERS = /* @__PURE__ */ new Set([
  "MY_GEMINI_API_KEY",
  "YOUR_GEMINI_API_KEY",
  "GEMINI_API_KEY",
  "REPLACE_ME",
  "CHANGEME",
  "UNDEFINED",
  "NULL"
]);
function normalizeGeminiApiKey(raw) {
  if (typeof raw !== "string") return "";
  const stripped = raw.trim().replace(/^(['"])(.*)\1$/, "$2").trim();
  if (!stripped || stripped.length < 10) return "";
  if (API_KEY_PLACEHOLDERS.has(stripped.toUpperCase())) return "";
  if (/^MY_[A-Z0-9_]+$/i.test(stripped) || /^YOUR_[A-Z0-9_]+$/i.test(stripped)) return "";
  return stripped;
}
function isValidGeminiApiKey(raw) {
  return Boolean(normalizeGeminiApiKey(raw));
}
function resolveGeminiApiKeyFromEnv(env = process.env) {
  const candidates = [
    env.GEMINI_API_KEY,
    env.GOOGLE_GENERATIVE_AI_API_KEY,
    env.GOOGLE_API_KEY,
    env.API_KEY
  ];
  for (const candidate of candidates) {
    const clean = normalizeGeminiApiKey(candidate);
    if (clean) return clean;
  }
  return "";
}
var DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";
var DEFAULT_OPENROUTER_MODEL = "meta-llama/llama-3.3-70b-instruct:free";
function resolveAlternativeAiProvidersFromEnv(env = process.env) {
  const providers = [];
  const groqKey = normalizeGeminiApiKey(env.GROQ_API_KEY);
  if (groqKey) {
    const groqModel = (env.GROQ_MODEL || DEFAULT_GROQ_MODEL).trim() || DEFAULT_GROQ_MODEL;
    providers.push({
      id: "groq",
      label: "Groq (gratuito)",
      endpoint: "https://api.groq.com/openai/v1/chat/completions",
      apiKey: groqKey,
      model: groqModel
    });
  }
  const openRouterKey = normalizeGeminiApiKey(env.OPENROUTER_API_KEY);
  if (openRouterKey) {
    const openRouterModel = (env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL).trim() || DEFAULT_OPENROUTER_MODEL;
    providers.push({
      id: "openrouter",
      label: "OpenRouter (gratuito)",
      endpoint: "https://openrouter.ai/api/v1/chat/completions",
      apiKey: openRouterKey,
      model: openRouterModel
    });
  }
  return providers;
}
function extractTextPromptFromContents(contents) {
  if (typeof contents === "string") {
    return { text: contents, hasBinaryAttachment: false };
  }
  if (contents && typeof contents === "object") {
    const obj = contents;
    if (Array.isArray(obj.parts)) {
      const texts = [];
      let hasBinaryAttachment = false;
      for (const part of obj.parts) {
        if (typeof part?.text === "string" && part.text.trim()) {
          texts.push(part.text.trim());
        }
        if (part?.inlineData) {
          hasBinaryAttachment = true;
        }
      }
      return { text: texts.join("\n\n"), hasBinaryAttachment };
    }
  }
  return { text: JSON.stringify(contents || ""), hasBinaryAttachment: false };
}
async function callOpenAiCompatibleProvider(params) {
  const { text, hasBinaryAttachment } = extractTextPromptFromContents(params.contents);
  if (!text || hasBinaryAttachment) {
    return { ok: false, reason: hasBinaryAttachment ? "binary_not_supported" : "empty_prompt" };
  }
  const schemaHint = describeResponseSchemaHint(params.responseSchema);
  const fullSystem = `${params.systemInstruction}
Responda EXCLUSIVAMENTE com um \xFAnico objeto JSON v\xE1lido em Portugu\xEAs (Brasil), sem markdown nem texto fora do JSON.${schemaHint}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(800, params.timeoutMs));
  const doFetch = params.fetchFn || fetch;
  try {
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.provider.apiKey}`
    };
    if (params.provider.id === "openrouter") {
      headers["X-Title"] = "DM Integra Chile";
    }
    const resp = await doFetch(params.provider.endpoint, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: params.provider.model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: fullSystem },
          { role: "user", content: text }
        ]
      })
    });
    if (!resp.ok) {
      return { ok: false, reason: `${params.provider.id}_http_${resp.status}` };
    }
    const json = await resp.json();
    const rawContent = json?.choices?.[0]?.message?.content;
    if (typeof rawContent !== "string" || !rawContent.trim()) {
      return { ok: false, reason: `${params.provider.id}_empty_response` };
    }
    const fakeGeminiResp = {
      text: rawContent,
      candidates: [{ finishReason: "STOP" }]
    };
    const extracted = extractAndValidateJson(fakeGeminiResp, params.validateJson);
    if (!extracted.ok) {
      return { ok: false, reason: `${params.provider.id}_invalid_json` };
    }
    return { ok: true, data: extracted.data };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, reason: msg.toLowerCase().includes("abort") ? `${params.provider.id}_timeout` : `${params.provider.id}_network` };
  } finally {
    clearTimeout(timer);
  }
}
var RETIRED_GEMINI_MODEL_RE = /^gemini-(?:1(?:\.\d+)?|2(?:\.\d+)?|pro|pro-vision)(?:-|$)/i;
function resolveGeminiModelFromEnv(raw, defaultModel) {
  if (typeof raw !== "string") return defaultModel;
  const cleaned = raw.trim().replace(/^(['"])(.*)\1$/, "$2").trim().replace(/^models\//i, "");
  if (!cleaned) return defaultModel;
  if (/^\d+$/.test(cleaned) || /^(true|false|null|undefined|none)$/i.test(cleaned) || !/^[a-zA-Z][a-zA-Z0-9._-]{2,79}$/.test(cleaned) || /^MY_/i.test(cleaned) || RETIRED_GEMINI_MODEL_RE.test(cleaned)) {
    console.warn(`[Gemini] Valor inv\xE1lido ou obsoleto para modelo ("${cleaned}"); usando padr\xE3o "${defaultModel}".`);
    return defaultModel;
  }
  return cleaned;
}
function getEffectiveRuntimeConfig(runtime, isVercelEnv = Boolean(process.env.VERCEL), hasExplicitOverride = false) {
  if (isVercelEnv && !hasExplicitOverride) {
    return {
      ...runtime,
      timeoutMs: Math.min(runtime.timeoutMs, 22e3),
      maxAttempts: Math.min(runtime.maxAttempts, 2),
      fallbackAttempts: Math.min(runtime.fallbackAttempts, 2),
      baseDelayMs: Math.min(runtime.baseDelayMs, 500),
      maxWallClockMs: Math.min(runtime.maxWallClockMs ?? 48e3, 48e3)
    };
  }
  return {
    ...runtime,
    maxWallClockMs: runtime.maxWallClockMs ?? (isVercelEnv ? 48e3 : 18e4)
  };
}
function formatFatalAiErrorMessage(fatal) {
  if (fatal.kind === "config_missing") return MSG_AI_MISSING_KEY;
  if (fatal.kind === "blocked") return MSG_AI_BLOCKED;
  if (fatal.statusCode === 401 || fatal.statusCode === 403 || fatal.safeReason === "auth_api_error" || fatal.safeReason === "definitive_api_error") {
    return MSG_AI_INVALID_KEY;
  }
  if (fatal.statusCode === 404) return MSG_AI_MODEL_NOT_FOUND;
  if (fatal.statusCode === 400) return MSG_AI_BAD_REQUEST;
  return MSG_AI_OTHER_ERROR;
}
function resolveBoundedIntEnv(raw, defaultValue, min, max, envName) {
  if (raw === void 0 || raw === null) return defaultValue;
  const trimmed = String(raw).trim().replace(/^(['"])(.*)\1$/, "$2").trim();
  if (!trimmed) return defaultValue;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < min || parsed > max) {
    console.warn(`[Gemini] Valor inv\xE1lido para ${envName} ("${trimmed}"); usando padr\xE3o ${defaultValue}.`);
    return defaultValue;
  }
  return parsed;
}
function getGeminiRuntimeConfig() {
  const apiKey = resolveGeminiApiKeyFromEnv();
  const primaryModel = resolveGeminiModelFromEnv(process.env.GEMINI_MODEL_PRIMARY, DEFAULT_GEMINI_PRIMARY_MODEL);
  const fallbackModel = resolveGeminiModelFromEnv(process.env.GEMINI_MODEL_FALLBACK, DEFAULT_GEMINI_FALLBACK_MODEL);
  const timeoutMs = resolveBoundedIntEnv(process.env.GEMINI_TIMEOUT_MS, 25e3, 1e3, 12e4, "GEMINI_TIMEOUT_MS");
  const maxAttempts = resolveBoundedIntEnv(process.env.GEMINI_MAX_ATTEMPTS, 2, 1, 6, "GEMINI_MAX_ATTEMPTS");
  const fallbackAttempts = resolveBoundedIntEnv(process.env.GEMINI_FALLBACK_ATTEMPTS, 2, 1, 4, "GEMINI_FALLBACK_ATTEMPTS");
  const baseDelayMs = resolveBoundedIntEnv(process.env.GEMINI_RETRY_BASE_MS, 700, 0, 15e3, "GEMINI_RETRY_BASE_MS");
  return {
    apiKey,
    primaryModel,
    fallbackModel,
    timeoutMs,
    maxAttempts,
    fallbackAttempts,
    baseDelayMs
  };
}
var activeUserCalls = /* @__PURE__ */ new Map();
var STALE_LOCK_MS = 90 * 1e3;
function lockKey(uid, route) {
  return `${uid}::${route}`;
}
function acquireUserAiLock(uid, route) {
  const now = Date.now();
  const key = lockKey(uid, route);
  const existing = activeUserCalls.get(key);
  if (existing && now - existing.startedAt < STALE_LOCK_MS) {
    return false;
  }
  activeUserCalls.set(key, { uid, route, startedAt: now });
  return true;
}
function releaseUserAiLock(uid, route) {
  if (route) {
    activeUserCalls.delete(lockKey(uid, route));
    return;
  }
  const prefix = `${uid}::`;
  for (const key of activeUserCalls.keys()) {
    if (key.startsWith(prefix)) {
      activeUserCalls.delete(key);
    }
  }
}
function readHeaderValue(headers, name) {
  if (!headers || typeof headers !== "object") return void 0;
  const h = headers;
  if (typeof h.get === "function") {
    const val = h.get(name) || h.get(name.toLowerCase());
    if (val) return val;
  }
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(h)) {
    if (k.toLowerCase() === lower && typeof v === "string") return v;
  }
  return void 0;
}
function parseRetryAfterMs(raw) {
  if (!raw) return void 0;
  const trimmed = raw.trim();
  if (!trimmed) return void 0;
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const secs = Number(trimmed);
    return Number.isFinite(secs) && secs > 0 ? Math.min(3e4, Math.round(secs * 1e3)) : void 0;
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    const delta = dateMs - Date.now();
    return delta > 0 ? Math.min(3e4, delta) : void 0;
  }
  return void 0;
}
function classifyGeminiError(err) {
  if (!err) {
    return { kind: "temporary", isHighDemand: false, retryable: true, safeReason: "unknown_error" };
  }
  const obj = typeof err === "object" ? err : {};
  const msg = err instanceof Error ? err.message : typeof err === "string" ? err : JSON.stringify(obj);
  const lower = msg.toLowerCase();
  if (lower.includes("config_missing") || lower.includes("gemini_api_key n\xE3o configurada")) {
    return { statusCode: 503, kind: "config_missing", isHighDemand: false, retryable: false, safeReason: "missing_api_key" };
  }
  if (lower.includes("malformed_json")) {
    return { kind: "malformed_json", isHighDemand: false, retryable: false, safeReason: "malformed_json" };
  }
  if (lower.includes("safety") || lower.includes("prohibited_content") || lower.includes("blocklist") || lower.includes("recitation") || lower.includes("response_blocked") || lower.includes("blocked")) {
    return { statusCode: 400, kind: "blocked", isHighDemand: false, retryable: false, safeReason: "response_blocked" };
  }
  if (lower.includes("timeout") || lower.includes("timed out") || obj.name === "AbortError" || obj.name === "TimeoutError") {
    return { statusCode: 504, kind: "timeout", isHighDemand: true, retryable: true, safeReason: "timeout" };
  }
  let statusCode;
  if (typeof obj.status === "number") statusCode = obj.status;
  else if (typeof obj.statusCode === "number") statusCode = obj.statusCode;
  else if (typeof obj.code === "number") statusCode = obj.code;
  if (!statusCode) {
    const codeMatch = msg.match(/"code"\s*:\s*(\d{3})\b|\b(503|429|500|502|504|400|401|403|404)\b/);
    if (codeMatch) {
      statusCode = Number(codeMatch[1] || codeMatch[2]);
    }
  }
  const respObj = obj.response && typeof obj.response === "object" ? obj.response : {};
  const retryAfterHeader = readHeaderValue(obj.headers, "retry-after") || readHeaderValue(respObj.headers, "retry-after");
  const retryAfterMs = parseRetryAfterMs(retryAfterHeader);
  if (statusCode === 400 || statusCode === 401 || statusCode === 403 || statusCode === 404) {
    return {
      statusCode,
      kind: "definitive",
      isHighDemand: false,
      retryable: false,
      safeReason: `http_${statusCode}`
    };
  }
  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("unauthenticated")) {
    return {
      statusCode: statusCode || 401,
      kind: "definitive",
      isHighDemand: false,
      retryable: false,
      safeReason: "auth_api_error"
    };
  }
  if (lower.includes("invalid_argument")) {
    return {
      statusCode: statusCode || 400,
      kind: "definitive",
      isHighDemand: false,
      retryable: false,
      safeReason: "http_400_invalid_argument"
    };
  }
  if (statusCode === 503 || statusCode === 429 || lower.includes("unavailable") || lower.includes("resource_exhausted") || lower.includes("high demand") || lower.includes("overloaded")) {
    return {
      statusCode: statusCode || 503,
      kind: "temporary",
      isHighDemand: true,
      retryable: true,
      retryAfterMs,
      safeReason: `http_${statusCode || 503}_high_demand`
    };
  }
  if (statusCode === 500 || statusCode === 502 || statusCode === 504 || lower.includes("econnreset") || lower.includes("etimedout") || lower.includes("econnrefused") || lower.includes("enotfound") || lower.includes("fetch failed") || lower.includes("network")) {
    return {
      statusCode: statusCode || 500,
      kind: "temporary",
      isHighDemand: false,
      retryable: true,
      retryAfterMs,
      safeReason: `transient_${statusCode || "network"}`
    };
  }
  return {
    statusCode,
    kind: "temporary",
    isHighDemand: false,
    retryable: true,
    retryAfterMs,
    safeReason: "transient_unknown"
  };
}
function computeRetryDelayMs(attemptIndex, baseDelayMs, retryAfterMs, rng = Math.random) {
  return computeExponentialBackoffMs({
    attempt: attemptIndex,
    baseDelayMs,
    maxDelayMs: 3e4,
    retryAfterMs,
    rng
  });
}
function extractAndValidateJson(response, validateJson) {
  const firstCandidate = response.candidates?.[0];
  const finishReason = firstCandidate?.finishReason ? String(firstCandidate.finishReason).toUpperCase() : "";
  if (finishReason === "SAFETY" || finishReason === "RECITATION" || finishReason === "PROHIBITED_CONTENT" || finishReason === "BLOCKLIST" || finishReason === "SPII") {
    return { ok: false, blocked: true };
  }
  const rawText = (response.text || "").trim();
  if (!rawText) {
    return { ok: false };
  }
  const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const tryParseObject = (candidate) => {
    try {
      const parsed = JSON.parse(candidate);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
      return parsed;
    } catch {
      return null;
    }
  };
  let obj = tryParseObject(cleaned);
  if (!obj) {
    const fencedMatches = Array.from(rawText.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi));
    for (const match of fencedMatches) {
      const candidate = (match[1] || "").trim();
      if (!candidate) continue;
      obj = tryParseObject(candidate);
      if (obj) break;
    }
  }
  if (!obj) {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      obj = tryParseObject(cleaned.slice(firstBrace, lastBrace + 1));
    }
  }
  if (!obj) {
    return { ok: false };
  }
  if (validateJson) {
    const validated = validateJson(obj);
    if (!validated) return { ok: false };
    return { ok: true, data: validated };
  }
  return { ok: true, data: obj };
}
function describeResponseSchemaHint(responseSchema) {
  const props = responseSchema?.properties;
  if (!props || typeof props !== "object") return "";
  const entries = Object.entries(props).map(([k, v]) => `"${k}" (${String(v?.type || "STRING").toLowerCase()})`);
  return entries.length > 0 ? ` Campos JSON obrigat\xF3rios: ${entries.join(", ")}.` : "";
}
function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
async function runSingleAttemptWithTimeout(generateFn, args, timeoutMs, logCtx) {
  const controller = new AbortController();
  let timer;
  let settled = false;
  try {
    const timeoutPromise = new Promise((_resolve, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error(`Timeout after ${timeoutMs}ms`));
      }, timeoutMs);
    });
    const callPromise = generateFn({
      ...args,
      config: {
        ...args.config,
        abortSignal: controller.signal
      }
    });
    callPromise.catch((lateErr) => {
      if (settled && logCtx) {
        logAiLifecycleEvent({
          traceId: logCtx.traceId,
          route: logCtx.route,
          phase: "late_promise_rejection",
          level: "warn",
          model: logCtx.model,
          reason: "late_rejection_after_timeout",
          detail: lateErr,
          silentConsole: logCtx.silentConsole
        });
      }
    });
    const res = await Promise.race([callPromise, timeoutPromise]);
    settled = true;
    return res;
  } catch (err) {
    settled = true;
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
var LIVE_PRIMARY_HIGH_DEMAND_COOLDOWN_MS = 25e3;
var liveModelCooldownUntil = /* @__PURE__ */ new Map();
function getLivePrimaryCooldownUntil(model) {
  return liveModelCooldownUntil.get(model) ?? 0;
}
async function chamarGemini(params) {
  const isLiveExecution = !params.generateFn && !params.configOverride;
  const shouldRecordTelemetry = params.recordTelemetry ?? isLiveExecution;
  const silentConsole = !isLiveExecution;
  const traceId = createAiTraceId();
  const baseRuntime = { ...getGeminiRuntimeConfig(), ...params.configOverride || {} };
  const runtime = getEffectiveRuntimeConfig(
    baseRuntime,
    Boolean(process.env.VERCEL),
    Boolean(params.configOverride && !params.configOverride.maxWallClockMs)
  );
  const startedAtMs = Date.now();
  const sleep = params.sleepFn || defaultSleep;
  const rng = params.rngFn || Math.random;
  logAiLifecycleEvent({
    traceId,
    route: params.route,
    phase: "request_start",
    level: "info",
    model: runtime.primaryModel,
    detail: `backup=${runtime.fallbackModel} timeoutMs=${runtime.timeoutMs} maxAttempts=${runtime.maxAttempts} wallClockMs=${runtime.maxWallClockMs}`,
    silentConsole
  });
  const recordOutcome = (outcome, model, attempts, statusCode, reason) => {
    if (!shouldRecordTelemetry) return;
    recordAiCallOutcome({
      route: params.route,
      traceId,
      outcome,
      model,
      latencyMs: Date.now() - startedAtMs,
      attempts,
      statusCode,
      reason
    });
  };
  const alternativeProviders = params.alternativeProviders !== void 0 ? params.alternativeProviders : resolveAlternativeAiProvidersFromEnv();
  const tryAlternativeProviders = async (tier) => {
    for (const provider of alternativeProviders) {
      const remainingMs = runtime.maxWallClockMs - (Date.now() - startedAtMs);
      if (remainingMs < 1200) break;
      const altStart = Date.now();
      params.onProgress?.({
        attempt: 1,
        maxAttempts: 1,
        modelTier: tier,
        message: `Consultando IA alternativa (${provider.label})\u2026`
      });
      const altRes = await callOpenAiCompatibleProvider({
        provider,
        systemInstruction: params.systemInstruction,
        responseSchema: params.responseSchema,
        contents: params.contents,
        validateJson: params.validateJson,
        timeoutMs: Math.min(runtime.timeoutMs, Math.max(1200, remainingMs - 400)),
        fetchFn: params.altFetchFn
      });
      if (altRes.ok) {
        const modelLabel = `${provider.id}/${provider.model}`;
        logAiLifecycleEvent({
          traceId,
          route: params.route,
          phase: "attempt_success",
          level: "info",
          model: modelLabel,
          tier,
          attempt: 1,
          maxAttempts: 1,
          latencyMs: Date.now() - altStart,
          reason: `ok_${provider.id}`,
          silentConsole
        });
        recordOutcome("alt_provider_success", modelLabel, 1, 200, `ok_${provider.id}`);
        return {
          ok: true,
          statusCode: 200,
          traceId,
          payload: {
            ...altRes.data,
            fallback: false,
            origem: tier,
            origemLabel: `Rascunho gerado por IA (${provider.label})`,
            modeloUsado: modelLabel,
            tentativas: 1,
            traceId
          },
          audit: {
            rota: params.route,
            modeloTipo: tier,
            modeloNome: modelLabel,
            tentativas: 1,
            resultado: "sucesso",
            statusMotivo: `ok_${provider.id}`
          }
        };
      }
      logAiLifecycleEvent({
        traceId,
        route: params.route,
        phase: "attempt_error",
        level: "warn",
        model: `${provider.id}/${provider.model}`,
        tier,
        latencyMs: Date.now() - altStart,
        reason: altRes.reason,
        silentConsole
      });
    }
    return null;
  };
  let generateFn = params.generateFn;
  if (!generateFn) {
    const cleanApiKey = normalizeGeminiApiKey(runtime.apiKey);
    if (!cleanApiKey) {
      if (alternativeProviders.length > 0) {
        const altSuccess = await tryAlternativeProviders("principal");
        if (altSuccess) return altSuccess;
      }
      const fb = await params.buildFallback();
      logAiLifecycleEvent({
        traceId,
        route: params.route,
        phase: "fallback_rules",
        level: "warn",
        model: "regras",
        tier: "regras",
        latencyMs: Date.now() - startedAtMs,
        reason: "missing_api_key",
        silentConsole
      });
      recordOutcome("fallback_rules", "regras", 0, 200, "missing_api_key");
      return {
        ok: true,
        statusCode: 200,
        traceId,
        payload: {
          ...fb,
          fallback: true,
          modoGratuitoLocal: true,
          origem: "regras",
          origemLabel: AI_FALLBACK_LABEL,
          modeloUsado: "regras",
          tentativas: 0,
          traceId,
          mensagemUsuario: MSG_AI_MISSING_KEY
        },
        audit: {
          rota: params.route,
          modeloTipo: "regras",
          modeloNome: "regras",
          tentativas: 0,
          resultado: "fallback_regras",
          statusMotivo: "missing_api_key"
        }
      };
    }
    const ai = new GoogleGenAI({
      apiKey: cleanApiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
    generateFn = (args) => ai.models.generateContent({
      model: args.model,
      contents: args.contents,
      config: args.config
    });
  }
  let totalAttempts = 0;
  let lastError = null;
  let sawMalformedJson = false;
  const hasDistinctBackupModel = Boolean(runtime.fallbackModel && runtime.fallbackModel !== runtime.primaryModel);
  const tryModelPhase = async (modelName, tier, maxTries) => {
    let malformedRetriesLeft = 1;
    let omitThinkingConfig = false;
    let retriedWithoutThinking = false;
    const hasSearchTools = Boolean(params.tools && params.tools.length > 0);
    const primaryLiveTimeoutCap = hasSearchTools ? 26e3 : 2e4;
    const effectiveAttemptTimeoutCap = isLiveExecution && tier === "principal" && hasDistinctBackupModel ? Math.min(Math.max(runtime.timeoutMs, hasSearchTools ? 26e3 : runtime.timeoutMs), primaryLiveTimeoutCap) : runtime.timeoutMs;
    for (let attempt = 1; attempt <= maxTries; attempt++) {
      const remainingBudgetMs = runtime.maxWallClockMs - (Date.now() - startedAtMs);
      if (attempt > 1 && remainingBudgetMs < 2500) {
        lastError = lastError || {
          statusCode: 504,
          kind: "timeout",
          isHighDemand: true,
          retryable: true,
          safeReason: "wall_clock_budget_exhausted"
        };
        logAiLifecycleEvent({
          traceId,
          route: params.route,
          phase: "attempt_error",
          level: "warn",
          model: modelName,
          tier,
          attempt,
          maxAttempts: maxTries,
          latencyMs: Date.now() - startedAtMs,
          reason: "wall_clock_budget_exhausted",
          silentConsole
        });
        break;
      }
      totalAttempts += 1;
      params.onProgress?.({
        attempt,
        maxAttempts: maxTries,
        modelTier: tier,
        message: tier === "principal" ? attempt === 1 ? `Consultando IA (tentativa 1 de ${maxTries})\u2026` : `Tentativa ${attempt} de ${maxTries}\u2026` : `Tentando modelo reserva (${attempt} de ${maxTries})\u2026`
      });
      const attemptStartedAt = Date.now();
      logAiLifecycleEvent({
        traceId,
        route: params.route,
        phase: "attempt_start",
        level: "info",
        model: modelName,
        tier,
        attempt,
        maxAttempts: maxTries,
        silentConsole
      });
      try {
        const hasTools = Boolean(params.tools && params.tools.length > 0);
        const schemaHint = hasTools ? describeResponseSchemaHint(params.responseSchema) : "";
        const isGemini4 = /^gemini-4-/i.test(modelName);
        const includeThinking = isGemini4 && !omitThinkingConfig;
        const geminiThinkingLevel = ThinkingLevel.LOW;
        const requestConfig = hasTools ? {
          // When search grounding tools are active, omit responseMimeType/responseSchema to prevent 400 INVALID_ARGUMENT
          systemInstruction: `${params.systemInstruction}
Responda EXCLUSIVAMENTE com um \xFAnico objeto JSON v\xE1lido (sem markdown ou texto fora do JSON) seguindo exatamente o esquema solicitado.${schemaHint}`,
          tools: params.tools,
          ...includeThinking ? { thinkingConfig: { thinkingLevel: geminiThinkingLevel } } : {}
        } : {
          systemInstruction: params.systemInstruction,
          responseMimeType: "application/json",
          responseSchema: params.responseSchema,
          ...includeThinking ? { thinkingConfig: { thinkingLevel: geminiThinkingLevel } } : {}
        };
        const attemptTimeoutMs = Math.max(
          20,
          Math.min(effectiveAttemptTimeoutCap, Math.max(20, remainingBudgetMs - 1e3))
        );
        const resp = await runSingleAttemptWithTimeout(
          generateFn,
          {
            model: modelName,
            contents: params.contents,
            config: requestConfig
          },
          runtime.timeoutMs <= 200 ? runtime.timeoutMs : attemptTimeoutMs,
          { traceId, route: params.route, model: modelName, silentConsole }
        );
        const attachGrounding = (data) => {
          const chunks = resp.candidates?.[0]?.groundingMetadata?.groundingChunks;
          if (!Array.isArray(chunks) || chunks.length === 0) return data;
          const fontesOnline = chunks.map((c) => ({
            titulo: typeof c?.web?.title === "string" && c.web.title.trim() ? c.web.title.trim() : "Fonte oficial",
            url: typeof c?.web?.uri === "string" ? c.web.uri.trim() : ""
          })).filter((x) => Boolean(x.url)).slice(0, 8);
          if (fontesOnline.length === 0) return data;
          return { ...data, fontesOnline };
        };
        const parsed = extractAndValidateJson(resp, params.validateJson);
        if (parsed.ok) {
          logAiLifecycleEvent({
            traceId,
            route: params.route,
            phase: "attempt_success",
            level: "info",
            model: modelName,
            tier,
            attempt,
            maxAttempts: maxTries,
            latencyMs: Date.now() - attemptStartedAt,
            reason: "ok",
            silentConsole
          });
          return { matched: attachGrounding(parsed.data) };
        }
        if (parsed.blocked) {
          logAiLifecycleEvent({
            traceId,
            route: params.route,
            phase: "attempt_error",
            level: "warn",
            model: modelName,
            tier,
            attempt,
            maxAttempts: maxTries,
            latencyMs: Date.now() - attemptStartedAt,
            statusCode: 400,
            reason: "response_blocked",
            silentConsole
          });
          return {
            fatal: {
              statusCode: 400,
              kind: "blocked",
              isHighDemand: false,
              retryable: false,
              safeReason: "response_blocked"
            }
          };
        }
        sawMalformedJson = true;
        const retryRemainingMs = runtime.maxWallClockMs - (Date.now() - startedAtMs);
        if (malformedRetriesLeft > 0 && (runtime.timeoutMs <= 200 || retryRemainingMs >= 1500)) {
          malformedRetriesLeft -= 1;
          totalAttempts += 1;
          logAiLifecycleEvent({
            traceId,
            route: params.route,
            phase: "malformed_json_retry",
            level: "warn",
            model: modelName,
            tier,
            attempt,
            maxAttempts: maxTries,
            latencyMs: Date.now() - attemptStartedAt,
            reason: "malformed_json",
            silentConsole
          });
          params.onProgress?.({
            attempt,
            maxAttempts: maxTries,
            modelTier: tier,
            message: "Resposta JSON incompleta \u2014 repetindo uma vez\u2026"
          });
          const retryTimeoutMs = runtime.timeoutMs <= 200 ? runtime.timeoutMs : Math.max(20, Math.min(effectiveAttemptTimeoutCap, Math.max(20, retryRemainingMs - 1e3)));
          const retryResp = await runSingleAttemptWithTimeout(
            generateFn,
            {
              model: modelName,
              contents: params.contents,
              config: requestConfig
            },
            retryTimeoutMs,
            { traceId, route: params.route, model: modelName, silentConsole }
          );
          const second = extractAndValidateJson(retryResp, params.validateJson);
          if (second.ok) {
            logAiLifecycleEvent({
              traceId,
              route: params.route,
              phase: "attempt_success",
              level: "info",
              model: modelName,
              tier,
              attempt,
              maxAttempts: maxTries,
              latencyMs: Date.now() - attemptStartedAt,
              reason: "ok_after_malformed_retry",
              silentConsole
            });
            const retryChunks = retryResp.candidates?.[0]?.groundingMetadata?.groundingChunks;
            if (Array.isArray(retryChunks) && retryChunks.length > 0) {
              const fontesOnline = retryChunks.map((c) => ({
                titulo: typeof c?.web?.title === "string" && c.web.title.trim() ? c.web.title.trim() : "Fonte oficial",
                url: typeof c?.web?.uri === "string" ? c.web.uri.trim() : ""
              })).filter((x) => Boolean(x.url)).slice(0, 8);
              if (fontesOnline.length > 0) {
                return { matched: { ...second.data, fontesOnline } };
              }
            }
            return { matched: second.data };
          }
          if (second.blocked) {
            return {
              fatal: {
                statusCode: 400,
                kind: "blocked",
                isHighDemand: false,
                retryable: false,
                safeReason: "response_blocked"
              }
            };
          }
        }
        lastError = {
          kind: "malformed_json",
          isHighDemand: false,
          retryable: false,
          safeReason: "malformed_json_after_retry"
        };
        logAiLifecycleEvent({
          traceId,
          route: params.route,
          phase: "attempt_error",
          level: "warn",
          model: modelName,
          tier,
          attempt,
          maxAttempts: maxTries,
          latencyMs: Date.now() - attemptStartedAt,
          reason: "malformed_json_after_retry",
          silentConsole
        });
        return {};
      } catch (err) {
        const classified = classifyGeminiError(err);
        lastError = classified;
        logAiLifecycleEvent({
          traceId,
          route: params.route,
          phase: "attempt_error",
          level: "error",
          model: modelName,
          tier,
          attempt,
          maxAttempts: maxTries,
          latencyMs: Date.now() - attemptStartedAt,
          statusCode: classified.statusCode,
          reason: classified.safeReason,
          detail: redactSensitiveAiText(err, 180),
          silentConsole
        });
        if (isLiveExecution && /^gemini-4-/i.test(modelName) && classified.statusCode === 400 && !retriedWithoutThinking) {
          omitThinkingConfig = true;
          retriedWithoutThinking = true;
          logAiLifecycleEvent({
            traceId,
            route: params.route,
            phase: "thinking_config_retry",
            level: "warn",
            model: modelName,
            tier,
            attempt,
            maxAttempts: maxTries,
            statusCode: 400,
            reason: "retry_without_thinking_config",
            silentConsole
          });
          attempt -= 1;
          continue;
        }
        if (!classified.retryable) {
          return { fatal: classified };
        }
        if (isLiveExecution && tier === "principal" && hasDistinctBackupModel && (classified.isHighDemand || classified.kind === "timeout")) {
          if (classified.isHighDemand) {
            liveModelCooldownUntil.set(modelName, Date.now() + LIVE_PRIMARY_HIGH_DEMAND_COOLDOWN_MS);
          }
          logAiLifecycleEvent({
            traceId,
            route: params.route,
            phase: "model_failover",
            level: "warn",
            model: modelName,
            tier,
            attempt,
            maxAttempts: maxTries,
            latencyMs: Date.now() - startedAtMs,
            statusCode: classified.statusCode,
            reason: classified.safeReason,
            detail: `failover_to=${runtime.fallbackModel}`,
            silentConsole
          });
          break;
        }
        if (attempt < maxTries) {
          const delayMs = computeRetryDelayMs(attempt, runtime.baseDelayMs, classified.retryAfterMs, rng);
          const remainingAfter = runtime.maxWallClockMs - (Date.now() - startedAtMs);
          if (remainingAfter - delayMs < 2500 && runtime.maxWallClockMs < 1e5) {
            break;
          }
          logAiLifecycleEvent({
            traceId,
            route: params.route,
            phase: "retry_backoff",
            level: "warn",
            model: modelName,
            tier,
            attempt: attempt + 1,
            maxAttempts: maxTries,
            delayMs,
            statusCode: classified.statusCode,
            reason: classified.safeReason,
            silentConsole
          });
          params.onProgress?.({
            attempt: attempt + 1,
            maxAttempts: maxTries,
            modelTier: tier,
            message: `Tentativa ${attempt + 1} de ${maxTries}\u2026`
          });
          await sleep(delayMs);
        }
      }
    }
    return {};
  };
  let effectivePrimaryModel = runtime.primaryModel;
  const primaryInLiveCooldown = isLiveExecution && hasDistinctBackupModel && (liveModelCooldownUntil.get(effectivePrimaryModel) ?? 0) > Date.now();
  let primaryOutcome = {};
  if (!primaryInLiveCooldown) {
    primaryOutcome = await tryModelPhase(effectivePrimaryModel, "principal", runtime.maxAttempts);
    if (primaryOutcome.fatal?.statusCode === 404 && effectivePrimaryModel !== DEFAULT_GEMINI_PRIMARY_MODEL) {
      logAiLifecycleEvent({
        traceId,
        route: params.route,
        phase: "model_failover",
        level: "warn",
        model: effectivePrimaryModel,
        tier: "principal",
        statusCode: 404,
        reason: "configured_model_not_found",
        detail: `switching_to=${DEFAULT_GEMINI_PRIMARY_MODEL}`,
        silentConsole
      });
      effectivePrimaryModel = DEFAULT_GEMINI_PRIMARY_MODEL;
      primaryOutcome = await tryModelPhase(effectivePrimaryModel, "principal", runtime.maxAttempts);
    }
  } else {
    logAiLifecycleEvent({
      traceId,
      route: params.route,
      phase: "model_failover",
      level: "warn",
      model: effectivePrimaryModel,
      tier: "principal",
      reason: "primary_in_cooldown",
      detail: `routing_directly_to=${runtime.fallbackModel}`,
      silentConsole
    });
  }
  if (primaryOutcome.matched) {
    liveModelCooldownUntil.delete(effectivePrimaryModel);
    recordOutcome("primary_success", effectivePrimaryModel, totalAttempts, 200, "ok");
    return {
      ok: true,
      statusCode: 200,
      traceId,
      payload: {
        ...primaryOutcome.matched,
        fallback: false,
        origem: "principal",
        origemLabel: "Rascunho gerado por IA (modelo principal)",
        modeloUsado: effectivePrimaryModel,
        tentativas: totalAttempts,
        traceId
      },
      audit: {
        rota: params.route,
        modeloTipo: "principal",
        modeloNome: effectivePrimaryModel,
        tentativas: totalAttempts,
        resultado: "sucesso",
        statusMotivo: "ok"
      }
    };
  }
  const isPreviewModelPermissionIssue = Boolean(
    isLiveExecution && hasDistinctBackupModel && /^gemini-4-/i.test(effectivePrimaryModel) && primaryOutcome.fatal?.statusCode === 403
  );
  const isPrimaryAuthOrBlockFatal = Boolean(
    primaryOutcome.fatal && !isPreviewModelPermissionIssue && (primaryOutcome.fatal.kind === "blocked" || primaryOutcome.fatal.statusCode === 401 || primaryOutcome.fatal.statusCode === 403 || primaryOutcome.fatal.safeReason === "auth_api_error")
  );
  if (primaryOutcome.fatal && primaryOutcome.fatal.statusCode !== 404 && (!isLiveExecution || !hasDistinctBackupModel || isPrimaryAuthOrBlockFatal)) {
    logAiLifecycleEvent({
      traceId,
      route: params.route,
      phase: "request_failed",
      level: "error",
      model: effectivePrimaryModel,
      tier: "principal",
      latencyMs: Date.now() - startedAtMs,
      statusCode: primaryOutcome.fatal.statusCode || 400,
      reason: primaryOutcome.fatal.safeReason,
      silentConsole
    });
    recordOutcome(
      "error",
      effectivePrimaryModel,
      totalAttempts,
      primaryOutcome.fatal.statusCode || 400,
      primaryOutcome.fatal.safeReason
    );
    return {
      ok: false,
      statusCode: primaryOutcome.fatal.statusCode || 400,
      traceId,
      errorMessage: formatFatalAiErrorMessage(primaryOutcome.fatal),
      audit: {
        rota: params.route,
        modeloTipo: "principal",
        modeloNome: effectivePrimaryModel,
        tentativas: totalAttempts,
        resultado: "erro_definitivo",
        statusMotivo: primaryOutcome.fatal.safeReason
      }
    };
  }
  const remainingBeforeBackup = runtime.maxWallClockMs - (Date.now() - startedAtMs);
  if (runtime.fallbackModel && runtime.fallbackModel !== effectivePrimaryModel && (!sawMalformedJson || isLiveExecution) && remainingBeforeBackup >= 2500) {
    const backupOutcome = await tryModelPhase(runtime.fallbackModel, "reserva", runtime.fallbackAttempts);
    if (backupOutcome.matched) {
      recordOutcome("backup_success", runtime.fallbackModel, totalAttempts, 200, "ok_reserva");
      return {
        ok: true,
        statusCode: 200,
        traceId,
        payload: {
          ...backupOutcome.matched,
          fallback: false,
          origem: "reserva",
          origemLabel: "Rascunho gerado por IA (modelo reserva)",
          modeloUsado: runtime.fallbackModel,
          tentativas: totalAttempts,
          traceId
        },
        audit: {
          rota: params.route,
          modeloTipo: "reserva",
          modeloNome: runtime.fallbackModel,
          tentativas: totalAttempts,
          resultado: "sucesso",
          statusMotivo: "ok_reserva"
        }
      };
    }
    if (backupOutcome.fatal) {
      const canGracefullyDegradeLive = isLiveExecution && backupOutcome.fatal.kind !== "blocked" && (backupOutcome.fatal.statusCode === 404 || backupOutcome.fatal.statusCode === 400);
      if (!canGracefullyDegradeLive) {
        logAiLifecycleEvent({
          traceId,
          route: params.route,
          phase: "request_failed",
          level: "error",
          model: runtime.fallbackModel,
          tier: "reserva",
          latencyMs: Date.now() - startedAtMs,
          statusCode: backupOutcome.fatal.statusCode || 400,
          reason: backupOutcome.fatal.safeReason,
          silentConsole
        });
        recordOutcome(
          "error",
          runtime.fallbackModel,
          totalAttempts,
          backupOutcome.fatal.statusCode || 400,
          backupOutcome.fatal.safeReason
        );
        return {
          ok: false,
          statusCode: backupOutcome.fatal.statusCode || 400,
          traceId,
          errorMessage: formatFatalAiErrorMessage(backupOutcome.fatal),
          audit: {
            rota: params.route,
            modeloTipo: "reserva",
            modeloNome: runtime.fallbackModel,
            tentativas: totalAttempts,
            resultado: "erro_definitivo",
            statusMotivo: backupOutcome.fatal.safeReason
          }
        };
      }
      lastError = backupOutcome.fatal;
    }
  } else if (primaryOutcome.fatal) {
    const canGracefullyDegradeLive = isLiveExecution && primaryOutcome.fatal.kind !== "blocked" && primaryOutcome.fatal.statusCode === 404;
    if (!canGracefullyDegradeLive) {
      logAiLifecycleEvent({
        traceId,
        route: params.route,
        phase: "request_failed",
        level: "error",
        model: effectivePrimaryModel,
        tier: "principal",
        latencyMs: Date.now() - startedAtMs,
        statusCode: primaryOutcome.fatal.statusCode || 400,
        reason: primaryOutcome.fatal.safeReason,
        silentConsole
      });
      recordOutcome(
        "error",
        effectivePrimaryModel,
        totalAttempts,
        primaryOutcome.fatal.statusCode || 400,
        primaryOutcome.fatal.safeReason
      );
      return {
        ok: false,
        statusCode: primaryOutcome.fatal.statusCode || 400,
        traceId,
        errorMessage: formatFatalAiErrorMessage(primaryOutcome.fatal),
        audit: {
          rota: params.route,
          modeloTipo: "principal",
          modeloNome: effectivePrimaryModel,
          tentativas: totalAttempts,
          resultado: "erro_definitivo",
          statusMotivo: primaryOutcome.fatal.safeReason
        }
      };
    }
    lastError = primaryOutcome.fatal;
  }
  if (alternativeProviders.length > 0) {
    const altFailover = await tryAlternativeProviders("reserva");
    if (altFailover) {
      altFailover.payload.tentativas = totalAttempts + 1;
      altFailover.audit.tentativas = totalAttempts + 1;
      return altFailover;
    }
  }
  const fallbackDraft = await params.buildFallback();
  const finalErr = lastError;
  const isHighDemand = Boolean(finalErr?.isHighDemand);
  const mensagemUsuario = isHighDemand ? MSG_AI_HIGH_DEMAND : isLiveExecution ? MSG_AI_FALLBACK_UNSTABLE : MSG_AI_OTHER_ERROR;
  logAiLifecycleEvent({
    traceId,
    route: params.route,
    phase: "fallback_rules",
    level: "warn",
    model: "regras",
    tier: "regras",
    attempt: totalAttempts,
    latencyMs: Date.now() - startedAtMs,
    statusCode: finalErr?.statusCode,
    reason: finalErr?.safeReason || "fallback",
    silentConsole
  });
  recordOutcome("fallback_rules", "regras", totalAttempts, 200, finalErr?.safeReason || "fallback");
  return {
    ok: true,
    statusCode: 200,
    traceId,
    payload: {
      ...fallbackDraft,
      fallback: true,
      origem: "regras",
      origemLabel: AI_FALLBACK_LABEL,
      modeloUsado: "regras",
      tentativas: totalAttempts,
      traceId,
      mensagemUsuario
    },
    audit: {
      rota: params.route,
      modeloTipo: "regras",
      modeloNome: "regras",
      tentativas: totalAttempts,
      resultado: "fallback_regras",
      statusMotivo: finalErr?.safeReason || "fallback"
    }
  };
}

// server/geminiRoutes.ts
function getAiPublicRuntimeStatus() {
  const cfg = getGeminiRuntimeConfig();
  const geminiConfigured = isValidGeminiApiKey(cfg.apiKey);
  const altProviders = resolveAlternativeAiProvidersFromEnv();
  const groqProvider = altProviders.find((p) => p.id === "groq");
  const openRouterProvider = altProviders.find((p) => p.id === "openrouter");
  const cloudAiConfigured = geminiConfigured || altProviders.length > 0;
  const activeProvider = geminiConfigured ? "gemini" : groqProvider ? "groq" : openRouterProvider ? "openrouter" : "local_rules";
  const primaryModel = geminiConfigured ? cfg.primaryModel : altProviders[0]?.model || "motor_local";
  const activeEngine = geminiConfigured ? `IA Gemini (${cfg.primaryModel})` : groqProvider ? `IA em nuvem (${groqProvider.model})` : openRouterProvider ? `IA em nuvem (${openRouterProvider.model})` : "Motor Local Gratuito (SERMIG/BCN)";
  return buildAiPublicRuntimeStatus({
    geminiConfigured,
    cloudAiConfigured,
    activeProvider,
    primaryModel,
    fallbackModel: cfg.fallbackModel,
    activeEngine,
    primaryCooldownUntilMs: getLivePrimaryCooldownUntil(cfg.primaryModel)
  });
}
function getAiEngineHealthStatus() {
  const runtime = getAiPublicRuntimeStatus();
  const cfg = getGeminiRuntimeConfig();
  const altProviders = resolveAlternativeAiProvidersFromEnv();
  const groqProvider = altProviders.find((p) => p.id === "groq");
  const openRouterProvider = altProviders.find((p) => p.id === "openrouter");
  return {
    ok: true,
    geminiConfigured: runtime.geminiConfigured,
    cloudAiConfigured: runtime.cloudAiConfigured,
    activeProvider: runtime.activeProvider,
    providers: {
      gemini: runtime.geminiConfigured,
      groq: Boolean(groqProvider),
      openrouter: Boolean(openRouterProvider),
      localRules: true
    },
    vercelHobbyOptimized: true,
    mode: runtime.cloudAiConfigured ? "gemini_plus_rules" : "rules_live_hybrid",
    primaryModel: runtime.primaryModel,
    fallbackModel: cfg.fallbackModel,
    activeEngine: runtime.activeEngine,
    features: [
      "diagnostico",
      "parecer",
      "analisar-documento",
      "custos",
      "proposta",
      "norma",
      "norma-verificar",
      "parceiros-sinergia",
      "faq"
    ],
    runtime,
    recentLogs: getRecentAiLifecycleLogs(30)
  };
}
async function recordAiAuditLog({ projectId, databaseId, user, audit }) {
  console.info(
    `[AI_AUDIT] rota=${audit.rota} modelo=${audit.modeloTipo}(${audit.modeloNome}) tentativas=${audit.tentativas} resultado=${audit.resultado} motivo=${audit.statusMotivo}`
  );
  if (!user?.rawToken || !projectId) return;
  try {
    const docId = `audit_ai_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const entityId = audit.rota.replace(/[^a-zA-Z0-9_-]/g, "_").replace(/^_+/, "") || "api_ai";
    const createdAt = (/* @__PURE__ */ new Date()).toISOString();
    const depois = JSON.stringify({
      rota: audit.rota,
      modeloTipo: audit.modeloTipo,
      modeloNome: audit.modeloNome,
      tentativas: audit.tentativas,
      resultado: audit.resultado
    });
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/auditLogs?documentId=${encodeURIComponent(docId)}`;
    await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${user.rawToken}`
      },
      body: JSON.stringify({
        fields: {
          id: { stringValue: docId },
          actorUid: { stringValue: user.uid },
          actorEmail: { stringValue: user.email },
          actorRole: { stringValue: user.role },
          acao: { stringValue: "chamada_ia" },
          entidade: { stringValue: "ia" },
          entidadeId: { stringValue: entityId.slice(0, 128) },
          campo: { stringValue: audit.modeloTipo },
          depois: { stringValue: depois.slice(0, 4e3) },
          createdAt: { stringValue: createdAt }
        }
      })
    });
  } catch {
  }
}
function resolveAttachmentFromUploadUrl(uploadDir, arquivoUrl) {
  if (typeof arquivoUrl !== "string" || !arquivoUrl.trim()) return null;
  if (arquivoUrl.startsWith("data:")) {
    const match = arquivoUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=\s]+)$/);
    if (!match) return null;
    const mimeType2 = match[1].toLowerCase().trim();
    const allowedMimes = /* @__PURE__ */ new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
    if (!allowedMimes.has(mimeType2)) return null;
    const fileBase64 = match[2].replace(/\s+/g, "");
    if (!fileBase64 || fileBase64.length > 14 * 1024 * 1024) return null;
    return { fileBase64, mimeType: mimeType2 };
  }
  if (!arquivoUrl.startsWith("/uploads/")) return null;
  const rel = arquivoUrl.slice("/uploads/".length).split("?")[0];
  if (!rel || rel.includes("..") || rel.includes("/") || rel.includes("\\")) return null;
  const resolved = path.resolve(uploadDir, rel);
  if (!resolved.startsWith(uploadDir + path.sep)) return null;
  if (!fs.existsSync(resolved)) return null;
  const stat = fs.statSync(resolved);
  if (stat.size <= 0 || stat.size > 10 * 1024 * 1024) return null;
  const ext = path.extname(resolved).toLowerCase();
  const mimeMap = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp"
  };
  const mimeType = mimeMap[ext];
  if (!mimeType) return null;
  const buf = fs.readFileSync(resolved);
  return { fileBase64: buf.toString("base64"), mimeType };
}
var ALLOWED_REMOTE_ATTACHMENT_HOSTS = /* @__PURE__ */ new Set([
  "firebasestorage.googleapis.com",
  "storage.googleapis.com"
]);
var ALLOWED_REMOTE_ATTACHMENT_MIMES = /* @__PURE__ */ new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp"
]);
async function enrichBodyWithRemoteAttachment(body) {
  const existingBase64 = stripBase64DataPrefix(body.fileBase64);
  const existingMime = typeof body.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "";
  if (existingBase64 && existingMime) {
    return body;
  }
  const rawUrl = typeof body.arquivoUrl === "string" ? body.arquivoUrl.trim() : "";
  if (!rawUrl.startsWith("https://")) {
    return body;
  }
  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return body;
  }
  if (parsedUrl.protocol !== "https:" || !ALLOWED_REMOTE_ATTACHMENT_HOSTS.has(parsedUrl.hostname)) {
    return body;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6e3);
  try {
    const resp = await fetch(parsedUrl.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal
    });
    if (!resp.ok) return body;
    if (resp.url) {
      try {
        const finalUrl = new URL(resp.url);
        if (finalUrl.protocol !== "https:" || !ALLOWED_REMOTE_ATTACHMENT_HOSTS.has(finalUrl.hostname)) {
          return body;
        }
      } catch {
        return body;
      }
    }
    const headerMime = (resp.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const fallbackMime = /\.pdf(\?|$)/i.test(rawUrl) ? "application/pdf" : /\.png(\?|$)/i.test(rawUrl) ? "image/png" : /\.webp(\?|$)/i.test(rawUrl) ? "image/webp" : /\.jpe?g(\?|$)/i.test(rawUrl) ? "image/jpeg" : "";
    const mimeType = ALLOWED_REMOTE_ATTACHMENT_MIMES.has(headerMime) ? headerMime : fallbackMime;
    if (!ALLOWED_REMOTE_ATTACHMENT_MIMES.has(mimeType)) return body;
    const arrBuf = await resp.arrayBuffer();
    if (arrBuf.byteLength <= 0 || arrBuf.byteLength > 6 * 1024 * 1024) {
      return body;
    }
    return {
      ...body,
      fileBase64: Buffer.from(arrBuf).toString("base64"),
      mimeType
    };
  } catch {
    return body;
  } finally {
    clearTimeout(timer);
  }
}
function asStringArray(val) {
  if (Array.isArray(val)) {
    return val.filter((x) => typeof x === "string").map((x) => x.trim()).filter(Boolean);
  }
  if (typeof val === "string" && val.trim()) {
    return [val.trim()];
  }
  return null;
}
function asFiniteNumber(val) {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const stripped = trimmed.replace(/(?:R\$|US\$|USD|CLP|BRL|\$|%|\s)/gi, "");
    if (!stripped) return null;
    let normalized = stripped;
    if (/^-?\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(normalized)) {
      normalized = normalized.replace(/\./g, "").replace(",", ".");
    } else if (/^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(normalized)) {
      normalized = normalized.replace(/,/g, "");
    } else {
      normalized = normalized.replace(",", ".");
    }
    if (/^-?\d+(?:\.\d+)?$/.test(normalized)) {
      const parsed = Number(normalized);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}
function unwrapAiEnvelope(parsed, extraKeys = []) {
  const keys = ["data", "resultado", "analise", "result", ...extraKeys];
  for (const key of keys) {
    const candidate = parsed[key];
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      return candidate;
    }
  }
  return parsed;
}
function compactServerLegalSources(raw, maxItems = 15) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item) => Boolean(item && typeof item === "object")).slice(0, maxItems).map((s) => ({
    titulo: typeof s.titulo === "string" ? s.titulo.slice(0, 160) : "",
    numeroAno: typeof s.numeroAno === "string" ? s.numeroAno.slice(0, 60) : "",
    artigos: typeof s.artigos === "string" ? s.artigos.slice(0, 240) : "",
    resumoPortugues: typeof s.resumoPortugues === "string" ? s.resumoPortugues.slice(0, 420) : typeof s.explicacaoSimples === "string" ? s.explicacaoSimples.slice(0, 420) : ""
  })).filter((s) => Boolean(s.titulo));
}
function compactServerCurrentSource(raw) {
  if (!raw || typeof raw !== "object") return {};
  const s = raw;
  return {
    id: typeof s.id === "string" ? s.id.slice(0, 128) : "",
    titulo: typeof s.titulo === "string" ? s.titulo.slice(0, 200) : "",
    numeroAno: typeof s.numeroAno === "string" ? s.numeroAno.slice(0, 80) : "",
    pais: typeof s.pais === "string" ? s.pais.slice(0, 40) : "Chile",
    artigos: typeof s.artigos === "string" ? s.artigos.slice(0, 600) : "",
    resumoPortugues: typeof s.resumoPortugues === "string" ? s.resumoPortugues.slice(0, 1200) : "",
    explicacaoCliente: typeof s.explicacaoCliente === "string" ? s.explicacaoCliente.slice(0, 800) : "",
    linkOficial: typeof s.linkOficial === "string" ? s.linkOficial.slice(0, 320) : "",
    statusVigencia: typeof s.statusVigencia === "string" ? s.statusVigencia.slice(0, 40) : ""
  };
}
function stripBase64DataPrefix(raw) {
  if (typeof raw !== "string") return "";
  return raw.replace(/^data:[^;]+;base64,/i, "").replace(/\s+/g, "");
}
async function runAiRouteExecution(reqUser, wantsProgressStream, res, params, deps) {
  const uid = reqUser?.uid || "anon";
  if (!acquireUserAiLock(uid, params.route)) {
    res.status(409).json({ error: MSG_AI_CONCURRENT_REQUEST });
    return null;
  }
  const effectiveWantsStream = wantsProgressStream && !process.env.VERCEL;
  let streamStarted = false;
  let clientClosed = false;
  const writeNdjson = (obj) => {
    if (!effectiveWantsStream || clientClosed || res.writableEnded || res.destroyed) return;
    if (!streamStarted) {
      streamStarted = true;
      res.status(200);
      res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();
    }
    res.write(`${JSON.stringify(obj)}
`);
  };
  let heartbeatTimer = null;
  let lastProgressMsg = "Consultando IA\u2026";
  const onSocketClose = () => {
    clientClosed = true;
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  };
  if (typeof res.once === "function") {
    res.once("close", onSocketClose);
  }
  try {
    if (effectiveWantsStream) {
      writeNdjson({ type: "progress", attempt: 1, maxAttempts: 2, modelTier: "principal", message: lastProgressMsg });
      heartbeatTimer = setInterval(() => {
        if (!clientClosed && !res.writableEnded && !res.destroyed) {
          writeNdjson({ type: "progress", attempt: 1, maxAttempts: 2, modelTier: "principal", message: lastProgressMsg });
        }
      }, 4e3);
    }
    const result = await chamarGemini({
      ...params,
      configOverride: deps.configOverride ?? params.configOverride,
      generateFn: deps.generateFn ?? params.generateFn,
      sleepFn: deps.sleepFn ?? params.sleepFn,
      onProgress: (ev) => {
        if (ev.message) lastProgressMsg = ev.message;
        params.onProgress?.(ev);
        writeNdjson({ type: "progress", ...ev });
      }
    });
    const auditFn = deps.auditFn || recordAiAuditLog;
    void auditFn({
      projectId: deps.projectId,
      databaseId: deps.databaseId,
      user: reqUser,
      audit: result.audit
    });
    if (effectiveWantsStream && streamStarted) {
      if (result.ok && result.payload) {
        writeNdjson({ type: "result", data: result.payload });
      } else {
        writeNdjson({
          type: "error",
          statusCode: result.statusCode,
          traceId: result.traceId,
          error: result.errorMessage || MSG_AI_OTHER_ERROR
        });
      }
      res.end();
    } else if (result.ok && result.payload) {
      if (!res.headersSent) {
        res.setHeader("X-AI-Trace-Id", result.traceId);
        res.setHeader("X-AI-Mode", result.payload.fallback ? "fallback_rules" : result.payload.origem);
      }
      res.status(result.statusCode).json(result.payload);
    } else {
      if (!res.headersSent) {
        res.setHeader("X-AI-Trace-Id", result.traceId);
        res.setHeader("X-AI-Mode", "error");
      }
      res.status(result.statusCode || 400).json({
        error: result.errorMessage || MSG_AI_OTHER_ERROR,
        traceId: result.traceId,
        code: result.audit.statusMotivo
      });
    }
    return result;
  } catch (err) {
    console.error(`[AI_ROUTE_ERROR] rota=${params.route}`, err instanceof Error ? err.message : err);
    if (effectiveWantsStream && streamStarted) {
      writeNdjson({ type: "error", statusCode: 500, error: MSG_AI_OTHER_ERROR });
      res.end();
    } else if (!res.headersSent) {
      res.status(500).json({ error: MSG_AI_OTHER_ERROR, code: "internal_route_error" });
    }
    return null;
  } finally {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    releaseUserAiLock(uid, params.route);
  }
}
function stripDiagnosticPiiForAi(raw) {
  if (!raw || typeof raw !== "object") return {};
  const src = raw;
  const { nome: _n, email: _e, whatsapp: _w, cidadeUf: _c, pessoasFamilia: _pf, ...safe } = src;
  return safe;
}
function normalizeCitationMatch(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}
function dedupeCleanStrings(items, maxItems = 8) {
  if (!items || items.length === 0) return [];
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const item of items) {
    const clean = item.trim();
    if (!clean) continue;
    const key = normalizeCitationMatch(clean);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}
function groundDiagnosticCitations(rawCitations, sourcesBrief) {
  const catalogCitations = sourcesBrief.map((s) => {
    const num = s.numeroAno ? ` (${s.numeroAno})` : "";
    const art = s.artigos ? ` \u2014 ${s.artigos}` : "";
    return `${s.titulo}${num}${art}`;
  });
  if (sourcesBrief.length === 0) {
    return ["fonte a cadastrar"];
  }
  const candidateList = dedupeCleanStrings(rawCitations, 10);
  if (candidateList.length === 0) {
    return catalogCitations.slice(0, 6);
  }
  const grounded = candidateList.filter((cite) => {
    const normCite = normalizeCitationMatch(cite);
    if (normCite === "fonte a cadastrar") return true;
    return sourcesBrief.some((src) => {
      const normTitle = normalizeCitationMatch(src.titulo);
      const normNum = normalizeCitationMatch(src.numeroAno);
      const shortTitle = normTitle.split("\u2013")[0].split("-")[0].trim();
      return normNum.length >= 3 && normCite.includes(normNum) || shortTitle.length >= 6 && normCite.includes(shortTitle) || normTitle.length >= 6 && normTitle.includes(normCite);
    });
  });
  return grounded.length > 0 ? grounded : catalogCitations.slice(0, 6);
}
function buildDiagnosticoSpec(body) {
  const {
    answers,
    regrasAcionadas,
    visaCategories,
    legalSources,
    subcategoriaRecomendada,
    subcategoriaDetalhes,
    radarViabilidade,
    alternativas,
    flagsRisco,
    flagsRevisaoConsultor,
    contradicoes,
    alertas,
    prontidaoDocumental
  } = body;
  const sourcesBrief = compactServerLegalSources(legalSources, 20);
  const categoriesBrief = Array.isArray(visaCategories) ? visaCategories.slice(0, 20) : [];
  const safeAnswers = stripDiagnosticPiiForAi(answers);
  return {
    route: "/api/ai/diagnostico",
    contents: JSON.stringify({
      fatosVerificados: {
        perfil: safeAnswers,
        subcategoriaRecomendada: subcategoriaRecomendada || null,
        subcategoriaDetalhes: subcategoriaDetalhes || null,
        radarViabilidade: radarViabilidade || null,
        alternativas: Array.isArray(alternativas) ? alternativas.slice(0, 3) : [],
        flagsRisco: Array.isArray(flagsRisco) ? flagsRisco.slice(0, 8) : [],
        flagsRevisaoConsultor: Array.isArray(flagsRevisaoConsultor) ? flagsRevisaoConsultor.slice(0, 6) : [],
        contradicoes: Array.isArray(contradicoes) ? contradicoes.slice(0, 6) : [],
        alertas: Array.isArray(alertas) ? alertas.slice(0, 8) : [],
        prontidaoDocumental: prontidaoDocumental || null,
        regrasAcionadas: Array.isArray(regrasAcionadas) ? regrasAcionadas.slice(0, 30) : []
      },
      visaCategories: categoriesBrief,
      legalSources: sourcesBrief
    }),
    systemInstruction: 'Voc\xEA \xE9 um especialista t\xE9cnico em imigra\xE7\xE3o Brasil-Chile da consultoria D&M Integra Chile. Responda EXCLUSIVAMENTE em portugu\xEAs do Brasil e em JSON v\xE1lido. REGRA ABSOLUTA 1 (IMUTABILIDADE DO MOTOR): Nunca altere nem contradiga a subcategoriaRecomendada, a pontua\xE7\xE3o total ou qualquer um dos 7 pilares em fatosVerificados.radarViabilidade; apenas explique com precis\xE3o t\xE9cnica por que essa rota lidera e qual pilar merece a\xE7\xE3o priorit\xE1ria. REGRA ABSOLUTA 2 (ZERO ALUCINA\xC7\xC3O NORMATIVA): Nunca invente leis, decretos, resolu\xE7\xF5es, n\xFAmeros de artigos, taxas ou prazos que n\xE3o constem explicitamente em legalSources ou fatosVerificados. Em fontesCitadas, cite APENAS registros presentes em legalSources; se n\xE3o houver fonte cadastrada para alguma afirma\xE7\xE3o, escreva literalmente "fonte a cadastrar". REGRA ABSOLUTA 3 (PRECIS\xC3O FACTUAL): N\xE3o presuma fatos n\xE3o informados pelo usu\xE1rio. Separe claramente riscos confirmados (flagsRisco) de pontos reservados para entrevista sigilosa (flagsRevisaoConsultor) e contradi\xE7\xF5es detectadas (contradicoes). FORMATO: resumoExecutivo objetivo (2 a 4 frases citando a rota l\xEDder e a nota/veredito do Radar); riscos (at\xE9 5 itens concretos); perguntasConsultor (3 a 5 perguntas diretas para a reuni\xE3o); pontosAtencao (3 a 5 pontos alinhados aos pilares mais baixos do Radar); proximosPassos (3 a 5 passos na ordem cronol\xF3gica segura \u2014 mantendo emiss\xE3o de Antecedentes PF de 60 dias por \xFAltimo). Este texto \xE9 um rascunho orientativo edit\xE1vel e exige revis\xE3o humana.',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        resumoExecutivo: { type: Type.STRING },
        riscos: { type: Type.ARRAY, items: { type: Type.STRING } },
        perguntasConsultor: { type: Type.ARRAY, items: { type: Type.STRING } },
        pontosAtencao: { type: Type.ARRAY, items: { type: Type.STRING } },
        fontesCitadas: { type: Type.ARRAY, items: { type: Type.STRING } },
        proximosPassos: { type: Type.ARRAY, items: { type: Type.STRING } }
      },
      required: ["resumoExecutivo", "riscos", "perguntasConsultor", "pontosAtencao", "fontesCitadas", "proximosPassos"]
    },
    validateJson: (parsed) => {
      const unwrapped = parsed.data && typeof parsed.data === "object" && !Array.isArray(parsed.data) ? parsed.data : parsed.diagnostico && typeof parsed.diagnostico === "object" && !Array.isArray(parsed.diagnostico) ? parsed.diagnostico : parsed;
      const rawResumo = typeof unwrapped.resumoExecutivo === "string" ? unwrapped.resumoExecutivo : typeof unwrapped.resumo_executivo === "string" ? unwrapped.resumo_executivo : typeof unwrapped.resumo === "string" ? unwrapped.resumo : "";
      if (!rawResumo.trim()) return null;
      const fb = buildDiagnosticoFallback(body);
      const riscos = dedupeCleanStrings(asStringArray(unwrapped.riscos), 6);
      const perguntasConsultor = dedupeCleanStrings(
        asStringArray(unwrapped.perguntasConsultor ?? unwrapped.perguntas_consultor),
        6
      );
      const pontosAtencao = dedupeCleanStrings(
        asStringArray(unwrapped.pontosAtencao ?? unwrapped.pontos_atencao),
        6
      );
      const proximosPassos = dedupeCleanStrings(
        asStringArray(unwrapped.proximosPassos ?? unwrapped.proximos_passos),
        6
      );
      const fontesCitadas = groundDiagnosticCitations(
        asStringArray(unwrapped.fontesCitadas ?? unwrapped.fontes_citadas),
        sourcesBrief
      );
      return {
        rascunho: true,
        resumoExecutivo: rawResumo.trim(),
        riscos: riscos.length > 0 ? riscos : fb.riscos,
        perguntasConsultor: perguntasConsultor.length > 0 ? perguntasConsultor : fb.perguntasConsultor,
        pontosAtencao: pontosAtencao.length > 0 ? pontosAtencao : fb.pontosAtencao,
        fontesCitadas,
        proximosPassos: proximosPassos.length > 0 ? proximosPassos : fb.proximosPassos
      };
    },
    buildFallback: () => buildDiagnosticoFallback(body)
  };
}
function coerceParecerField(value) {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (typeof item === "string") return item.trim();
      if (item && typeof item === "object") {
        return Object.values(item).filter((v) => typeof v === "string" && v.trim().length > 0).join(" \u2014 ");
      }
      return "";
    }).filter(Boolean).join("\n");
  }
  if (value && typeof value === "object") {
    return Object.entries(value).map(([k, v]) => {
      const text = coerceParecerField(v);
      return text ? `${k}: ${text}` : "";
    }).filter(Boolean).join("\n");
  }
  return "";
}
function buildParecerSpec(body) {
  const rawCase = body.caseData && typeof body.caseData === "object" ? body.caseData : {};
  const rawClient = body.clientData && typeof body.clientData === "object" ? body.clientData : {};
  const rawChecklist = body.checklistResumo && typeof body.checklistResumo === "object" ? body.checklistResumo : null;
  const rawPassport = rawClient.passaporte && typeof rawClient.passaporte === "object" ? rawClient.passaporte : null;
  const subcategoriaResolvida = typeof body.subcategoria === "string" && body.subcategoria.trim() ? body.subcategoria.trim().slice(0, 160) : typeof rawCase.subcategoria === "string" && rawCase.subcategoria.trim() ? rawCase.subcategoria.trim().slice(0, 160) : typeof rawCase.subcategoriaIa === "string" && rawCase.subcategoriaIa.trim() ? rawCase.subcategoriaIa.trim().slice(0, 160) : typeof rawCase.tipoServico === "string" && rawCase.tipoServico.trim() ? rawCase.tipoServico.trim().slice(0, 160) : "";
  const caseBrief = {
    id: rawCase.id,
    titulo: typeof rawCase.titulo === "string" ? rawCase.titulo.slice(0, 200) : "",
    tipoServico: typeof rawCase.tipoServico === "string" ? rawCase.tipoServico.slice(0, 120) : "",
    subcategoria: subcategoriaResolvida,
    etapaPipeline: rawCase.etapaPipeline,
    statusPipeline: rawCase.statusPipeline,
    statusSermig: rawCase.statusSermig,
    localSolicitacao: rawCase.localSolicitacao,
    notaViabilidadeGeral: rawCase.notaViabilidadeGeral,
    observacoes: typeof rawCase.observacoes === "string" ? rawCase.observacoes.slice(0, 1e3) : "",
    parecerConsultor: typeof rawCase.parecerConsultor === "string" ? rawCase.parecerConsultor.slice(0, 800) : ""
  };
  const clientBrief = {
    nomeCompleto: typeof rawClient.nomeCompleto === "string" ? rawClient.nomeCompleto.slice(0, 120) : void 0,
    nacionalidade: typeof rawClient.nacionalidade === "string" ? rawClient.nacionalidade.slice(0, 60) : void 0,
    localizacaoAtual: rawClient.localizacaoAtual,
    situacaoMigratoriaAtual: rawClient.situacaoMigratoriaAtual,
    motivoMudanca: rawClient.motivoMudanca,
    prazoDesejado: rawClient.prazoDesejado,
    profissao: rawClient.profissao,
    possuiFilhosMenores: rawClient.possuiFilhosMenores,
    quantidadeDependentes: rawClient.quantidadeDependentes,
    antecedentesCriminais: rawClient.antecedentesCriminais,
    restricaoEntrada: rawClient.restricaoEntrada,
    validadePassaporte: rawClient.validadePassaporte ?? rawPassport?.validade
  };
  const dependentsBrief = Array.isArray(body.dependents) ? body.dependents.filter((d) => Boolean(d && typeof d === "object")).slice(0, 12).map((d) => ({
    parentesco: d.parentesco,
    idade: d.idade,
    estudante: d.estudante,
    passaporteValidade: d.passaporteValidade
  })) : [];
  const checklistBrief = rawChecklist ? {
    total: Number(rawChecklist.total || 0),
    aprovados: Number(rawChecklist.aprovados || 0),
    pendentes: Number(rawChecklist.pendentes || 0),
    percentualProntidao: Number(rawChecklist.percentualProntidao || 0),
    pendenciasPrincipais: Array.isArray(rawChecklist.pendenciasPrincipais) ? rawChecklist.pendenciasPrincipais.filter((x) => typeof x === "string").slice(0, 8) : []
  } : void 0;
  const focoConsultor = typeof body.focoConsultor === "string" ? body.focoConsultor.trim().slice(0, 600) : "";
  const sourcesBrief = compactServerLegalSources(body.legalSources, 15);
  return {
    route: "/api/ai/parecer",
    contents: JSON.stringify({
      caseData: caseBrief,
      clientData: clientBrief,
      dependents: dependentsBrief,
      ...checklistBrief ? { checklistResumo: checklistBrief } : {},
      ...focoConsultor ? { focoConsultor } : {},
      legalSources: sourcesBrief
    }),
    systemInstruction: 'Voc\xEA \xE9 um especialista jur\xEDdico migrat\xF3rio Brasil-Chile da consultoria D&M Integra Chile. Elabore um rascunho de Parecer T\xE9cnico Migrat\xF3rio completo, claro, executivo e acolhedor em portugu\xEAs do Brasil (sem juridiqu\xEAs excessivo). Preencha os 4 campos obrigat\xF3rios como strings (enquadramentoLegal, elegibilidadeRiscos, fundamentacaoNormativa, recomendacoes). Considere o est\xE1gio atual do caso, a prontid\xE3o do checklist, os dependentes e qualquer focoConsultor informado. Cite SOMENTE normas existentes em legalSources enviadas no contexto; caso falte base cadastrada para alguma afirma\xE7\xE3o, escreva literalmente "fonte a cadastrar". Responda exclusivamente em JSON v\xE1lido.',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        enquadramentoLegal: { type: Type.STRING },
        elegibilidadeRiscos: { type: Type.STRING },
        fundamentacaoNormativa: { type: Type.STRING },
        recomendacoes: { type: Type.STRING }
      },
      required: ["enquadramentoLegal", "elegibilidadeRiscos", "fundamentacaoNormativa", "recomendacoes"]
    },
    validateJson: (parsed) => {
      const unwrapped = parsed.data && typeof parsed.data === "object" && !Array.isArray(parsed.data) ? parsed.data : parsed.parecer && typeof parsed.parecer === "object" && !Array.isArray(parsed.parecer) ? parsed.parecer : parsed.parecerTecnico && typeof parsed.parecerTecnico === "object" && !Array.isArray(parsed.parecerTecnico) ? parsed.parecerTecnico : parsed;
      const enquadramentoLegal = coerceParecerField(
        unwrapped.enquadramentoLegal ?? unwrapped.enquadramento_legal ?? unwrapped.enquadramento
      );
      const elegibilidadeRiscos = coerceParecerField(
        unwrapped.elegibilidadeRiscos ?? unwrapped.elegibilidade_riscos ?? unwrapped.riscos ?? unwrapped.elegibilidade
      );
      const fundamentacaoNormativa = coerceParecerField(
        unwrapped.fundamentacaoNormativa ?? unwrapped.fundamentacao_normativa ?? unwrapped.fundamentacao
      );
      const recomendacoes = coerceParecerField(
        unwrapped.recomendacoes ?? unwrapped.recomendacoes_cliente ?? unwrapped.recomendacoesCliente ?? unwrapped.proximosPassos
      );
      if (!enquadramentoLegal && !recomendacoes && !elegibilidadeRiscos) {
        return null;
      }
      const fb = buildParecerFallback(body);
      return {
        rascunho: true,
        enquadramentoLegal: enquadramentoLegal || fb.enquadramentoLegal,
        elegibilidadeRiscos: elegibilidadeRiscos || fb.elegibilidadeRiscos,
        fundamentacaoNormativa: fundamentacaoNormativa || fb.fundamentacaoNormativa || "fonte a cadastrar",
        recomendacoes: recomendacoes || fb.recomendacoes
      };
    },
    buildFallback: () => buildParecerFallback(body)
  };
}
function buildAnalisarDocumentoSpec(body, uploadDir) {
  const { nomeEsperado, textoObservacao, arquivoUrl } = body;
  let fileBase64 = stripBase64DataPrefix(body.fileBase64);
  let mimeType = typeof body.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "";
  if ((!fileBase64 || !mimeType) && arquivoUrl) {
    const resolved = resolveAttachmentFromUploadUrl(uploadDir, arquivoUrl);
    if (resolved) {
      fileBase64 = resolved.fileBase64;
      mimeType = resolved.mimeType;
    }
  }
  const enrichedBody = { ...body, fileBase64, mimeType };
  const parts = [
    {
      text: `Analise o documento enviado para o checklist migrat\xF3rio "${nomeEsperado || "Documento"}". Observa\xE7\xE3o complementar: ${textoObservacao || "Nenhuma"}. Extraia nome identificado, data de emiss\xE3o (dd/mm/aaaa se vis\xEDvel), \xF3rg\xE3o emissor, idioma, se h\xE1 ind\xEDcio de Apostila da Haia, legibilidade e sugira Aprovar, Revisar ou Reprovar (sempre como sugest\xE3o para decis\xE3o humana).`
    }
  ];
  if (fileBase64 && mimeType) {
    parts.push({ inlineData: { mimeType, data: fileBase64 } });
  }
  return {
    route: "/api/ai/analisar-documento",
    contents: { parts },
    systemInstruction: "Voc\xEA realiza pr\xE9-confer\xEAncia documental em portugu\xEAs do Brasil. Nunca aprove automaticamente \u2014 devolva apenas sugest\xE3o t\xE9cnica fundamentada.",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        nomeIdentificado: { type: Type.STRING },
        dataEmissao: { type: Type.STRING },
        orgaoEmissor: { type: Type.STRING },
        idioma: { type: Type.STRING },
        possuiApostila: { type: Type.BOOLEAN },
        legibilidade: { type: Type.STRING },
        sugestao: { type: Type.STRING },
        justificativa: { type: Type.STRING }
      },
      required: [
        "nomeIdentificado",
        "dataEmissao",
        "orgaoEmissor",
        "idioma",
        "possuiApostila",
        "legibilidade",
        "sugestao",
        "justificativa"
      ]
    },
    validateJson: (parsed) => {
      const u = unwrapAiEnvelope(parsed, ["documento"]);
      const nomeIdentificado = coerceParecerField(u.nomeIdentificado ?? u.nome_identificado);
      const sugestao = coerceParecerField(u.sugestao ?? u.decisaoSugerida ?? u.recomendacao);
      const justificativa = coerceParecerField(u.justificativa ?? u.observacao ?? u.resumo);
      if (!nomeIdentificado || !sugestao || !justificativa) {
        return null;
      }
      const rawApostila = u.possuiApostila ?? u.possui_apostila;
      const possuiApostila = typeof rawApostila === "boolean" ? rawApostila : typeof rawApostila === "string" ? /^(true|sim|yes|1)$/i.test(rawApostila.trim()) : false;
      return {
        rascunho: true,
        nomeIdentificado,
        dataEmissao: coerceParecerField(u.dataEmissao ?? u.data_emissao) || "N\xE3o informada",
        orgaoEmissor: coerceParecerField(u.orgaoEmissor ?? u.orgao_emissor) || "fonte a cadastrar",
        idioma: coerceParecerField(u.idioma) || "A conferir",
        possuiApostila,
        legibilidade: coerceParecerField(u.legibilidade) || "Regular",
        sugestao,
        justificativa
      };
    },
    buildFallback: () => buildAnalisarDocumentoFallback(enrichedBody)
  };
}
function buildCustosSpec(body) {
  const { currentCustos } = body;
  return {
    route: "/api/ai/custos",
    contents: JSON.stringify({ currentCustos, dataAtual: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) }),
    systemInstruction: 'Forne\xE7a estimativas referenciais de custos oficiais para brasileiros no processo migrat\xF3rio ao Chile (taxas SERMIG em USD, Apostila CNJ em BRL, tradu\xE7\xE3o juramentada por p\xE1gina em BRL, C\xE9dula de Identidade no Chile em CLP). Marque explicitamente como "estimativa \u2014 confirmar na fonte oficial" e inclua observa\xE7\xE3o das fontes oficiais (SERMIG, CNJ, Registro Civil).',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        taxaSermigMercosulUsd: { type: Type.NUMBER },
        taxaSermigTemporalUsd: { type: Type.NUMBER },
        taxaSermigDefinitivaUsd: { type: Type.NUMBER },
        apostilaCnjBrl: { type: Type.NUMBER },
        traducaoJuramentadaBrl: { type: Type.NUMBER },
        cedulaIdentidadeClp: { type: Type.NUMBER },
        observacao: { type: Type.STRING },
        atualizadoEm: { type: Type.STRING }
      },
      required: [
        "taxaSermigMercosulUsd",
        "taxaSermigTemporalUsd",
        "taxaSermigDefinitivaUsd",
        "apostilaCnjBrl",
        "traducaoJuramentadaBrl",
        "cedulaIdentidadeClp",
        "observacao",
        "atualizadoEm"
      ]
    },
    validateJson: (parsed) => {
      const u = unwrapAiEnvelope(parsed, ["custos", "custosPadrao"]);
      const m = asFiniteNumber(u.taxaSermigMercosulUsd ?? u.taxa_sermig_mercosul_usd);
      const t = asFiniteNumber(u.taxaSermigTemporalUsd ?? u.taxa_sermig_temporal_usd);
      const d = asFiniteNumber(u.taxaSermigDefinitivaUsd ?? u.taxa_sermig_definitiva_usd);
      const a = asFiniteNumber(u.apostilaCnjBrl ?? u.apostila_cnj_brl);
      const tr = asFiniteNumber(u.traducaoJuramentadaBrl ?? u.traducao_juramentada_brl);
      const c = asFiniteNumber(u.cedulaIdentidadeClp ?? u.cedula_identidade_clp);
      if (m === null || t === null || d === null || a === null || tr === null || c === null) return null;
      return {
        estimativa: true,
        taxaSermigMercosulUsd: m,
        taxaSermigTemporalUsd: t,
        taxaSermigDefinitivaUsd: d,
        apostilaCnjBrl: a,
        traducaoJuramentadaBrl: tr,
        cedulaIdentidadeClp: c,
        observacao: coerceParecerField(u.observacao) || "Estimativa \u2014 confirmar na fonte oficial.",
        atualizadoEm: coerceParecerField(u.atualizadoEm ?? u.atualizado_em) || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)
      };
    },
    buildFallback: () => buildCustosFallback(body)
  };
}
function buildPropostaSpec(body) {
  const rawProp = body.proposal && typeof body.proposal === "object" ? body.proposal : {};
  const proposalBrief = {
    nome_empresa: typeof rawProp.nome_empresa === "string" ? rawProp.nome_empresa.slice(0, 200) : "",
    categoria: typeof rawProp.categoria === "string" ? rawProp.categoria.slice(0, 100) : "",
    pais: typeof rawProp.pais === "string" ? rawProp.pais.slice(0, 60) : "",
    cidade: typeof rawProp.cidade === "string" ? rawProp.cidade.slice(0, 120) : "",
    responsavel: typeof rawProp.responsavel === "string" ? rawProp.responsavel.slice(0, 120) : "",
    moeda: typeof rawProp.moeda === "string" ? rawProp.moeda.slice(0, 20) : "",
    proposta: typeof rawProp.proposta === "string" ? rawProp.proposta.slice(0, 2400) : "",
    mensagem: typeof rawProp.mensagem === "string" ? rawProp.mensagem.slice(0, 2400) : "",
    status: typeof rawProp.status === "string" ? rawProp.status.slice(0, 40) : ""
  };
  const sourcesBrief = compactServerLegalSources(body.legalSources, 15);
  return {
    route: "/api/ai/proposta",
    contents: JSON.stringify({ proposal: proposalBrief, legalSources: sourcesBrief }),
    systemInstruction: 'Avalie a proposta comercial de parceria para a D&M Integra Chile em portugu\xEAs do Brasil, confrontando ader\xEAncia legal/compliance somente com legalSources fornecidas (ou escreva "fonte a cadastrar"). Gere nota de 0 a 100, riscos, base aplicada, sugest\xE3o (indicar | indicar com ressalvas | recusar) e texto curto de indica\xE7\xE3o ao cliente.',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        nota: { type: Type.NUMBER },
        riscos: { type: Type.ARRAY, items: { type: Type.STRING } },
        baseAplicada: { type: Type.STRING },
        sugestaoDecisao: { type: Type.STRING },
        textoIndicacao: { type: Type.STRING }
      },
      required: ["nota", "riscos", "baseAplicada", "sugestaoDecisao", "textoIndicacao"]
    },
    validateJson: (parsed) => {
      const u = unwrapAiEnvelope(parsed, ["proposta", "parecer"]);
      const nota = asFiniteNumber(u.nota ?? u.score);
      const baseAplicada = coerceParecerField(u.baseAplicada ?? u.base_aplicada);
      const sugestaoDecisao = coerceParecerField(u.sugestaoDecisao ?? u.sugestao_decisao ?? u.sugestao);
      if (nota === null || !baseAplicada || !sugestaoDecisao) {
        return null;
      }
      return {
        rascunho: true,
        nota: Math.round(Math.min(100, Math.max(0, nota))),
        riscos: asStringArray(u.riscos) || [],
        baseAplicada,
        sugestaoDecisao,
        textoIndicacao: coerceParecerField(u.textoIndicacao ?? u.texto_indicacao)
      };
    },
    buildFallback: () => buildPropostaFallback(body)
  };
}
function buildNormaSpec(body, uploadDir) {
  const currentSourceBrief = compactServerCurrentSource(body.currentSource);
  const newText = typeof body.newText === "string" ? body.newText.trim().slice(0, 18e3) : "";
  const { arquivoUrl } = body;
  let fileBase64 = stripBase64DataPrefix(body.fileBase64);
  let mimeType = typeof body.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "";
  if ((!fileBase64 || !mimeType) && arquivoUrl) {
    const resolved = resolveAttachmentFromUploadUrl(uploadDir, arquivoUrl);
    if (resolved) {
      fileBase64 = resolved.fileBase64;
      mimeType = resolved.mimeType;
    }
  }
  const enrichedBody = { ...body, fileBase64, mimeType };
  const parts = [
    {
      text: `Analise o texto/documento normativo e compare com a norma vigente cadastrada:
Norma atual: ${JSON.stringify(currentSourceBrief)}
Novo texto: ${newText || "(ver anexo)"}`
    }
  ];
  if (fileBase64 && mimeType) {
    parts.push({ inlineData: { mimeType, data: fileBase64 } });
  }
  return {
    route: "/api/ai/norma",
    contents: { parts },
    systemInstruction: 'Extraia artigos principais, compare com a vers\xE3o vigente, gere resumo executivo em portugu\xEAs do Brasil, explica\xE7\xE3o simples para o cliente ("Entenda a Lei"), impactos em visto/requisitos e diverg\xEAncias encontradas. Nunca invente dispositivos que n\xE3o constem no texto enviado.',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        artigosExtraidos: { type: Type.STRING },
        resumoExecutivo: { type: Type.STRING },
        explicacaoCliente: { type: Type.STRING },
        impactosVistos: { type: Type.ARRAY, items: { type: Type.STRING } },
        divergencias: { type: Type.ARRAY, items: { type: Type.STRING } }
      },
      required: ["artigosExtraidos", "resumoExecutivo", "explicacaoCliente", "impactosVistos", "divergencias"]
    },
    validateJson: (parsed) => {
      const u = unwrapAiEnvelope(parsed, ["norma"]);
      const resumoExecutivo = coerceParecerField(u.resumoExecutivo ?? u.resumo_executivo ?? u.resumo);
      if (!resumoExecutivo) return null;
      return {
        rascunho: true,
        artigosExtraidos: coerceParecerField(u.artigosExtraidos ?? u.artigos_extraidos) || "fonte a cadastrar",
        resumoExecutivo,
        explicacaoCliente: coerceParecerField(u.explicacaoCliente ?? u.explicacao_cliente),
        impactosVistos: asStringArray(u.impactosVistos ?? u.impactos_vistos) || [],
        divergencias: asStringArray(u.divergencias) || []
      };
    },
    buildFallback: () => buildNormaFallback(enrichedBody)
  };
}
function buildNormaVerificarSpec(body) {
  const currentSourceBrief = compactServerCurrentSource(body.currentSource);
  const titulo = currentSourceBrief.titulo || "";
  const numeroAno = currentSourceBrief.numeroAno || "";
  const pais = currentSourceBrief.pais || "Chile";
  const linkOficial = currentSourceBrief.linkOficial || "";
  const dataHoje = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  return {
    route: "/api/ai/norma-verificar",
    tools: [{ googleSearch: {} }],
    contents: `Data atual: ${dataHoje}.
Pesquise nas fontes oficiais (${pais === "Brasil" ? "planalto.gov.br, cnj.jus.br, gov.br/pf" : "serviciomigraciones.cl, bcn.cl/leychile, diariooficial.interior.gob.cl"}) sobre a seguinte norma/portal cadastrado na consultoria D&M Integra Chile:
T\xEDtulo: ${titulo}
N\xFAmero/Ano: ${numeroAno}
Link oficial cadastrado: ${linkOficial || "N\xE3o informado"}
Resumo vigente cadastrado no sistema: ${JSON.stringify(currentSourceBrief)}

Verifique se existem atualiza\xE7\xF5es normativas recentes, resolu\xE7\xF5es exentas complementares, mudan\xE7as de prazo (ex.: validade de antecedentes, prorroga\xE7\xE3o, estampado electr\xF3nico, requisitos por subcategoria) ou altera\xE7\xF5es na BCN LeyChile / SERMIG / Planalto. Retorne um comparativo t\xE9cnico objetivo em portugu\xEAs do Brasil sem inventar artigos ou n\xFAmeros n\xE3o encontrados na busca.`,
    systemInstruction: "Voc\xEA \xE9 um pesquisador jur\xEDdico migrat\xF3rio Brasil-Chile. Use a busca Google para consultar prioritariamente serviciomigraciones.cl, bcn.cl/leychile, planalto.gov.br e cnj.jus.br. Nunca invente artigos, decretos ou resolu\xE7\xF5es que n\xE3o apare\xE7am nos resultados da busca. Devolva apenas JSON v\xE1lido.",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        possuiAtualizacao: { type: Type.BOOLEAN },
        situacaoAtual: { type: Type.STRING },
        artigosExtraidos: { type: Type.STRING },
        resumoExecutivo: { type: Type.STRING },
        explicacaoCliente: { type: Type.STRING },
        impactosVistos: { type: Type.ARRAY, items: { type: Type.STRING } },
        divergencias: { type: Type.ARRAY, items: { type: Type.STRING } },
        fontesCitadas: { type: Type.ARRAY, items: { type: Type.STRING } }
      },
      required: [
        "possuiAtualizacao",
        "situacaoAtual",
        "artigosExtraidos",
        "resumoExecutivo",
        "explicacaoCliente",
        "impactosVistos",
        "divergencias",
        "fontesCitadas"
      ]
    },
    validateJson: (parsed) => {
      const u = unwrapAiEnvelope(parsed, ["norma", "verificacao"]);
      const resumoExecutivo = coerceParecerField(u.resumoExecutivo ?? u.resumo_executivo ?? u.resumo);
      if (!resumoExecutivo) return null;
      const rawAtualizacao = u.possuiAtualizacao ?? u.possui_atualizacao;
      const possuiAtualizacao = typeof rawAtualizacao === "boolean" ? rawAtualizacao : typeof rawAtualizacao === "string" ? /^(true|sim|yes|1)$/i.test(rawAtualizacao.trim()) : false;
      return {
        rascunho: true,
        possuiAtualizacao,
        situacaoAtual: coerceParecerField(u.situacaoAtual ?? u.situacao_atual) || "Confirmar na fonte oficial",
        artigosExtraidos: coerceParecerField(u.artigosExtraidos ?? u.artigos_extraidos) || "fonte a cadastrar",
        resumoExecutivo,
        explicacaoCliente: coerceParecerField(u.explicacaoCliente ?? u.explicacao_cliente),
        impactosVistos: asStringArray(u.impactosVistos ?? u.impactos_vistos) || [],
        divergencias: asStringArray(u.divergencias) || [],
        fontesCitadas: asStringArray(u.fontesCitadas ?? u.fontes_citadas) || []
      };
    },
    buildFallback: () => buildNormaVerificarFallback(body)
  };
}

// server/firebaseServerConfig.ts
import fs2 from "node:fs";
import path2 from "node:path";
var FALLBACK_CONFIG = {
  projectId: "gen-lang-client-0947959506",
  firestoreDatabaseId: "ai-studio-9fb61fde-cee1-40db-bb8b-ce86ef2d5c98",
  authDomain: "gen-lang-client-0947959506.firebaseapp.com",
  storageBucket: "gen-lang-client-0947959506.firebasestorage.app",
  messagingSenderId: "1076872213311",
  appId: "1:1076872213311:web:07abae77b1858f0646198a"
};
var cachedConfig = null;
function loadFirebaseServerConfig() {
  if (cachedConfig) return cachedConfig;
  const candidates = [
    path2.resolve(process.cwd(), "firebase-applet-config.json"),
    path2.resolve(process.cwd(), "src", "firebase-applet-config.json")
  ];
  for (const candidate of candidates) {
    try {
      if (fs2.existsSync(candidate)) {
        const raw = fs2.readFileSync(candidate, "utf8");
        const parsed = JSON.parse(raw);
        if (parsed.projectId) {
          cachedConfig = {
            ...FALLBACK_CONFIG,
            ...parsed,
            projectId: parsed.projectId,
            firestoreDatabaseId: parsed.firestoreDatabaseId || "(default)"
          };
          return cachedConfig;
        }
      }
    } catch {
    }
  }
  cachedConfig = {
    ...FALLBACK_CONFIG,
    projectId: process.env.FIREBASE_PROJECT_ID || FALLBACK_CONFIG.projectId,
    firestoreDatabaseId: process.env.FIRESTORE_DATABASE_ID || FALLBACK_CONFIG.firestoreDatabaseId
  };
  return cachedConfig;
}

// server/fcmService.ts
var firebaseConfig = loadFirebaseServerConfig();
function isTokenSubscribedToType(tipo, preferencias) {
  if (!preferencias || typeof preferencias !== "object") return true;
  if (tipo === "documento") return preferencias.documentos !== false;
  if (tipo === "mensagem_equipe") return preferencias.mensagensEquipe !== false;
  return preferencias.statusProcesso !== false;
}
var UNREGISTERED_ERROR_CODES = /* @__PURE__ */ new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  "messaging/invalid-argument"
]);
function isUnregisteredFcmErrorCode(code) {
  return Boolean(code && UNREGISTERED_ERROR_CODES.has(code));
}
function isIamPermissionError(err) {
  if (!err || typeof err !== "object") return false;
  const record = err;
  const msg = typeof record.message === "string" ? record.message : "";
  return record.code === 7 || record.code === "PERMISSION_DENIED" || record.code === "permission-denied" || msg.includes("PERMISSION_DENIED") || msg.includes("Missing or insufficient permissions") || msg.includes("Could not load the default credentials") || msg.includes("Unable to detect a Project Id");
}
function buildProcessNotificationMessage(input) {
  const safeTitle = (input.titulo || "Atualiza\xE7\xE3o do Processo \u2014 D&M Integra Chile").trim().slice(0, 140);
  const safeBody = (input.mensagem || "Seu processo migrat\xF3rio recebeu uma atualiza\xE7\xE3o no Portal do Cliente.").trim().slice(0, 480);
  const data = {
    title: safeTitle,
    body: safeBody,
    tipo: input.tipo || "geral",
    clientId: (input.clientId || "").slice(0, 100),
    caseId: (input.caseId || "").slice(0, 100),
    notificationId: (input.notificationId || "").slice(0, 100),
    url: (input.targetUrl || "/portal").slice(0, 160)
  };
  if (typeof input.etapaPipeline === "number" && Number.isFinite(input.etapaPipeline)) {
    data.etapaPipeline = String(Math.round(input.etapaPipeline));
  }
  if (input.statusSermig) {
    data.statusSermig = String(input.statusSermig).slice(0, 80);
  }
  return { title: safeTitle, body: safeBody, data };
}
var cachedAdminApp = null;
var cachedAdminDb = null;
var cachedAdminMessaging = null;
async function getAdminServices() {
  const [{ getApp, getApps, initializeApp }, { getFirestore }, { getMessaging }] = await Promise.all([
    import("firebase-admin/app"),
    import("firebase-admin/firestore"),
    import("firebase-admin/messaging")
  ]);
  if (!cachedAdminApp) {
    cachedAdminApp = getApps().length ? getApp() : initializeApp({ projectId: firebaseConfig.projectId });
  }
  if (!cachedAdminDb) {
    cachedAdminDb = getFirestore(cachedAdminApp, firebaseConfig.firestoreDatabaseId);
  }
  if (!cachedAdminMessaging) {
    cachedAdminMessaging = getMessaging(cachedAdminApp);
  }
  return { adminDb: cachedAdminDb, adminMessaging: cachedAdminMessaging };
}
async function dispatchProcessPushNotification(input) {
  if (!input.clientId || !input.clientId.trim()) {
    return {
      ok: false,
      sentCount: 0,
      failedCount: 0,
      totalTokens: 0,
      deactivatedTokens: 0,
      warning: "clientId \xE9 obrigat\xF3rio para envio de notifica\xE7\xE3o push."
    };
  }
  try {
    const { adminDb, adminMessaging } = await getAdminServices();
    const tokenSnap = await adminDb.collection("fcmTokens").where("clientId", "==", input.clientId.trim()).where("ativo", "==", true).get();
    if (tokenSnap.empty) {
      if (input.notificationId) {
        await adminDb.collection("clientNotifications").doc(input.notificationId).set(
          {
            pushEnviado: false,
            pushEnviadosQtd: 0,
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          },
          { merge: true }
        ).catch(() => void 0);
      }
      return {
        ok: true,
        sentCount: 0,
        failedCount: 0,
        totalTokens: 0,
        deactivatedTokens: 0,
        warning: "Cliente ainda n\xE3o ativou notifica\xE7\xF5es push no navegador; alerta registrado no Portal do Cliente."
      };
    }
    const tokenDocs = tokenSnap.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        docId: docSnap.id,
        token: typeof data.token === "string" ? data.token.trim() : "",
        preferencias: data.preferencias
      };
    }).filter(
      (item) => item.token.length >= 20 && isTokenSubscribedToType(input.tipo, item.preferencias)
    );
    if (tokenDocs.length === 0) {
      return {
        ok: true,
        sentCount: 0,
        failedCount: 0,
        totalTokens: 0,
        deactivatedTokens: 0,
        warning: "Cliente optou por n\xE3o receber alertas push desta categoria; aviso registrado no Portal do Cliente."
      };
    }
    const msg = buildProcessNotificationMessage(input);
    const batchResp = await adminMessaging.sendEachForMulticast({
      tokens: tokenDocs.map((t) => t.token),
      notification: {
        title: msg.title,
        body: msg.body
      },
      data: msg.data,
      webpush: {
        notification: {
          title: msg.title,
          body: msg.body,
          tag: msg.data.notificationId || msg.data.caseId || "dm-integra-processo"
        },
        fcmOptions: {
          link: msg.data.url
        }
      }
    });
    let deactivatedTokens = 0;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    await Promise.all(
      batchResp.responses.map(async (resp, idx) => {
        if (!resp.success && isUnregisteredFcmErrorCode(resp.error?.code)) {
          const targetDocId = tokenDocs[idx]?.docId;
          if (targetDocId) {
            deactivatedTokens += 1;
            await adminDb.collection("fcmTokens").doc(targetDocId).set({ ativo: false, updatedAt: nowIso }, { merge: true }).catch(() => void 0);
          }
        }
      })
    );
    if (input.notificationId) {
      await adminDb.collection("clientNotifications").doc(input.notificationId).set(
        {
          pushEnviado: batchResp.successCount > 0,
          pushEnviadosQtd: batchResp.successCount,
          updatedAt: nowIso
        },
        { merge: true }
      ).catch(() => void 0);
    }
    return {
      ok: true,
      sentCount: batchResp.successCount,
      failedCount: batchResp.failureCount,
      totalTokens: tokenDocs.length,
      deactivatedTokens
    };
  } catch (err) {
    if (isIamPermissionError(err)) {
      return {
        ok: false,
        iamPending: true,
        sentCount: 0,
        failedCount: 0,
        totalTokens: 0,
        deactivatedTokens: 0,
        warning: "Permiss\xE3o IAM pendente no projeto Firebase para envio via Cloud Messaging no servidor; o alerta j\xE1 est\xE1 dispon\xEDvel no Portal do Cliente."
      };
    }
    return {
      ok: false,
      sentCount: 0,
      failedCount: 0,
      totalTokens: 0,
      deactivatedTokens: 0,
      warning: err instanceof Error ? err.message : "N\xE3o foi poss\xEDvel concluir o disparo FCM no momento."
    };
  }
}

// src/utils/dateUtils.ts
function parseFlexibleDate(str) {
  if (!str) return null;
  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(str.trim());
  if (brMatch) {
    const [, dd, mm, yyyy] = brMatch;
    return /* @__PURE__ */ new Date(`${yyyy}-${mm}-${dd}T12:00:00-03:00`);
  }
  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim());
  if (isoDateOnly) {
    return /* @__PURE__ */ new Date(`${str.trim()}T12:00:00-03:00`);
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
function formatDateBR(input) {
  if (!input) return "\u2014";
  const d = typeof input === "string" ? parseFlexibleDate(input) : input;
  if (!d || Number.isNaN(d.getTime())) return "\u2014";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(d);
}

// src/utils/emailReminderSchedule.ts
var EMAIL_REMINDER_TIMEZONE_OPTIONS = [
  { id: "America/Sao_Paulo", label: "Bras\xEDlia (GMT-3)", utcOffsetHours: -3 },
  { id: "America/Santiago", label: "Santiago do Chile (GMT-3 / GMT-4)", utcOffsetHours: -3 },
  { id: "UTC", label: "UTC (GMT+0)", utcOffsetHours: 0 }
];
var EMAIL_TEMPLATE_PRESETS = [
  {
    id: "padrao_sermig",
    label: "Padr\xE3o SERMIG",
    description: "Tom institucional equilibrado para acompanhamento preventivo.",
    subjectTemplate: "Lembrete de Vencimento ({{dias}}d): {{documento}} \u2014 {{empresa}}",
    introTemplate: 'Identificamos no seu processo junto ao SERMIG que o item "{{documento}}" possui validade pr\xF3xima do vencimento. Recomendamos providenciar a renova\xE7\xE3o ou o envio da vers\xE3o atualizada pelo Portal do Cliente para evitar atrasos na an\xE1lise migrat\xF3ria.'
  },
  {
    id: "urgente_renovacao",
    label: "Urg\xEAncia & Prorroga\xE7\xE3o",
    description: "Ideal para janelas curtas (\u2264 15 dias) e vistos/resid\xEAncias.",
    subjectTemplate: "[A\xC7\xC3O PRIORIT\xC1RIA] Validade pr\xF3xima: {{documento}} ({{dias}}d) \u2014 {{empresa}}",
    introTemplate: 'Aten\xE7\xE3o priorit\xE1ria: restam poucos dias para o vencimento de "{{documento}}". Para preservar sua regularidade migrat\xF3ria no Chile e evitar exig\xEAncias ou perda de prazo, encaminhe o documento renovado o quanto antes no Portal do Cliente.'
  },
  {
    id: "preventivo_cordial",
    label: "Preventivo Antecipado",
    description: "Comunica\xE7\xE3o acolhedora para avisos com 30 a 60 dias de anteced\xEAncia.",
    subjectTemplate: "Aviso preventivo de validade: {{documento}} \u2014 {{empresa}}",
    introTemplate: 'Passando com anteced\xEAncia para lembrar que "{{documento}}" entrar\xE1 em breve na janela de renova\xE7\xE3o. Como certid\xF5es, apostilas e tradu\xE7\xF5es podem exigir alguns dias \xFAteis, este aviso ajuda voc\xEA a se organizar com tranquilidade.'
  }
];
var DEFAULT_EMAIL_REMINDER_POLICY = {
  enabled: true,
  alertThresholdsDays: [30, 15, 7],
  cooldownDays: 7,
  scheduleTime: "09:00",
  timezone: "America/Sao_Paulo",
  frequency: "daily",
  includeCaseDocuments: true,
  includePassports: true,
  includeVisaAndResidence: true,
  copyConsultant: false,
  copyCustomEmail: "",
  subjectTemplate: EMAIL_TEMPLATE_PRESETS[0].subjectTemplate,
  introTemplate: EMAIL_TEMPLATE_PRESETS[0].introTemplate,
  updatedAt: (/* @__PURE__ */ new Date(0)).toISOString()
};
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
var TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
function isValidScheduleTime(raw) {
  return Boolean(raw && TIME_RE.test(raw.trim()));
}
function isValidOptionalEmail(raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return true;
  if (/[\r\n]/.test(trimmed) || trimmed.length > 254) return false;
  return EMAIL_RE.test(trimmed);
}
function normalizeAlertThresholds(raw) {
  if (!Array.isArray(raw)) return [...DEFAULT_EMAIL_REMINDER_POLICY.alertThresholdsDays];
  const unique = /* @__PURE__ */ new Set();
  for (const val of raw) {
    const n = Math.round(Number(val));
    if (Number.isFinite(n) && n >= 1 && n <= 180) {
      unique.add(n);
    }
  }
  const sorted = Array.from(unique).sort((a, b) => b - a);
  return sorted.length > 0 ? sorted.slice(0, 8) : [30, 15, 7];
}
function normalizeEmailReminderPolicy(raw) {
  const src = raw || {};
  const frequency = src.frequency === "daily" || src.frequency === "weekdays" || src.frequency === "every_12h" ? src.frequency : DEFAULT_EMAIL_REMINDER_POLICY.frequency;
  const timezone = src.timezone === "America/Sao_Paulo" || src.timezone === "America/Santiago" || src.timezone === "UTC" ? src.timezone : DEFAULT_EMAIL_REMINDER_POLICY.timezone;
  const scheduleTime = isValidScheduleTime(src.scheduleTime) ? src.scheduleTime.trim() : DEFAULT_EMAIL_REMINDER_POLICY.scheduleTime;
  const cooldownRaw = Math.round(Number(src.cooldownDays ?? DEFAULT_EMAIL_REMINDER_POLICY.cooldownDays));
  const cooldownDays = Number.isFinite(cooldownRaw) ? Math.min(60, Math.max(1, cooldownRaw)) : 7;
  const subjectTemplate = (src.subjectTemplate || DEFAULT_EMAIL_REMINDER_POLICY.subjectTemplate).replace(/[\r\n]+/g, " ").trim().slice(0, 200);
  const introTemplate = (src.introTemplate || DEFAULT_EMAIL_REMINDER_POLICY.introTemplate).trim().slice(0, 1500);
  const copyCustomEmail = (src.copyCustomEmail || "").trim().slice(0, 200);
  return {
    enabled: src.enabled ?? DEFAULT_EMAIL_REMINDER_POLICY.enabled,
    alertThresholdsDays: normalizeAlertThresholds(src.alertThresholdsDays),
    cooldownDays,
    scheduleTime,
    timezone,
    frequency,
    includeCaseDocuments: src.includeCaseDocuments ?? true,
    includePassports: src.includePassports ?? true,
    includeVisaAndResidence: src.includeVisaAndResidence ?? true,
    copyConsultant: Boolean(src.copyConsultant),
    ...copyCustomEmail ? { copyCustomEmail } : {},
    subjectTemplate: subjectTemplate || DEFAULT_EMAIL_REMINDER_POLICY.subjectTemplate,
    introTemplate: introTemplate || DEFAULT_EMAIL_REMINDER_POLICY.introTemplate,
    ...src.lastScheduledRunAt ? { lastScheduledRunAt: src.lastScheduledRunAt } : {},
    ...src.lastScheduledStatus ? { lastScheduledStatus: src.lastScheduledStatus } : {},
    ...src.lastScheduledSummary ? { lastScheduledSummary: src.lastScheduledSummary.slice(0, 400) } : {},
    ...src.nextScheduledRunAt ? { nextScheduledRunAt: src.nextScheduledRunAt } : {},
    ...src.updatedByUid ? { updatedByUid: src.updatedByUid } : {},
    ...src.updatedByEmail ? { updatedByEmail: src.updatedByEmail } : {},
    updatedAt: src.updatedAt || (/* @__PURE__ */ new Date()).toISOString()
  };
}
function validateEmailReminderPolicy(policy) {
  const errors = [];
  if (!Array.isArray(policy.alertThresholdsDays) || policy.alertThresholdsDays.length === 0) {
    errors.push("Selecione ao menos uma janela de anteced\xEAncia (ex.: 30, 15 ou 7 dias).");
  } else {
    const invalid = policy.alertThresholdsDays.some((d) => !Number.isFinite(d) || d < 1 || d > 180);
    if (invalid) {
      errors.push("Cada janela de anteced\xEAncia deve estar entre 1 e 180 dias.");
    }
  }
  if (!Number.isFinite(policy.cooldownDays) || policy.cooldownDays < 1 || policy.cooldownDays > 60) {
    errors.push("O intervalo anti-spam (cooldown) deve estar entre 1 e 60 dias.");
  }
  if (!isValidScheduleTime(policy.scheduleTime)) {
    errors.push("Informe um hor\xE1rio v\xE1lido no formato HH:MM (ex.: 09:00).");
  }
  if (!policy.includeCaseDocuments && !policy.includePassports && !policy.includeVisaAndResidence) {
    errors.push("Ative ao menos uma categoria monitorada (Documentos, Passaportes ou Vistos/Resid\xEAncias).");
  }
  if (!isValidOptionalEmail(policy.copyCustomEmail)) {
    errors.push("O e-mail adicional em c\xF3pia (CC) informado \xE9 inv\xE1lido.");
  }
  if (!policy.subjectTemplate || policy.subjectTemplate.trim().length < 5) {
    errors.push("Defina um modelo de assunto com ao menos 5 caracteres.");
  }
  if (!policy.introTemplate || policy.introTemplate.trim().length < 15) {
    errors.push("Defina um texto introdut\xF3rio com ao menos 15 caracteres.");
  }
  return errors;
}
function getMaxAlertWindowDays(policy) {
  const normalized = normalizeAlertThresholds(policy.alertThresholdsDays);
  return Math.max(...normalized, 30);
}
function getTimezoneUtcOffsetHours(tz) {
  const found = EMAIL_REMINDER_TIMEZONE_OPTIONS.find((item) => item.id === tz);
  return found ? found.utcOffsetHours : -3;
}
function computeNextReminderRunIso(policy, now = /* @__PURE__ */ new Date()) {
  const match = TIME_RE.exec((policy.scheduleTime || "09:00").trim());
  const targetHour = match ? Number(match[1]) : 9;
  const targetMinute = match ? Number(match[2]) : 0;
  const offsetHours = getTimezoneUtcOffsetHours(policy.timezone);
  const offsetMs = offsetHours * 3600 * 1e3;
  const localNowMs = now.getTime() + offsetMs;
  const localNow = new Date(localNowMs);
  const buildLocalCandidateUtc = (year, month, day, hour, minute) => Date.UTC(year, month, day, hour, minute, 0, 0) - offsetMs;
  if (policy.frequency === "every_12h") {
    const firstSlot = buildLocalCandidateUtc(
      localNow.getUTCFullYear(),
      localNow.getUTCMonth(),
      localNow.getUTCDate(),
      targetHour,
      targetMinute
    );
    const secondHour = (targetHour + 12) % 24;
    const secondDayOffset = targetHour + 12 >= 24 ? 1 : 0;
    const secondSlot = buildLocalCandidateUtc(
      localNow.getUTCFullYear(),
      localNow.getUTCMonth(),
      localNow.getUTCDate() + secondDayOffset,
      secondHour,
      targetMinute
    );
    const nextDaySlot = buildLocalCandidateUtc(
      localNow.getUTCFullYear(),
      localNow.getUTCMonth(),
      localNow.getUTCDate() + 1,
      targetHour,
      targetMinute
    );
    const candidates = [firstSlot, secondSlot, nextDaySlot].sort((a, b) => a - b);
    const chosen = candidates.find((ts) => ts > now.getTime() + 3e4) ?? nextDaySlot;
    return new Date(chosen).toISOString();
  }
  let dayOffset = 0;
  for (let i = 0; i < 8; i++) {
    const candidateUtc = buildLocalCandidateUtc(
      localNow.getUTCFullYear(),
      localNow.getUTCMonth(),
      localNow.getUTCDate() + dayOffset,
      targetHour,
      targetMinute
    );
    const candidateLocal = new Date(candidateUtc + offsetMs);
    const weekday = candidateLocal.getUTCDay();
    const isWeekdayOk = policy.frequency !== "weekdays" || weekday >= 1 && weekday <= 5;
    if (candidateUtc > now.getTime() + 3e4 && isWeekdayOk) {
      return new Date(candidateUtc).toISOString();
    }
    dayOffset += 1;
  }
  const fallback = buildLocalCandidateUtc(
    localNow.getUTCFullYear(),
    localNow.getUTCMonth(),
    localNow.getUTCDate() + 1,
    targetHour,
    targetMinute
  );
  return new Date(fallback).toISOString();
}
function renderEmailTemplatePreview(params) {
  const daysText = params.daysRemaining === null ? "\u2014" : params.daysRemaining <= 0 ? "0" : String(params.daysRemaining);
  const replaceTokens = (raw) => raw.replace(/\{\{\s*cliente\s*\}\}/gi, params.clientName || "Cliente").replace(/\{\{\s*documento\s*\}\}/gi, params.documentName || "Documento").replace(/\{\{\s*dias\s*\}\}/gi, daysText).replace(/\{\{\s*validade\s*\}\}/gi, params.expirationDateBR || "\u2014").replace(/\{\{\s*processo\s*\}\}/gi, params.caseTitle || "Processo Migrat\xF3rio").replace(/\{\{\s*empresa\s*\}\}/gi, params.brandName || "D&M Integra Chile");
  return {
    subject: replaceTokens(params.subjectTemplate || DEFAULT_EMAIL_REMINDER_POLICY.subjectTemplate).replace(/[\r\n]+/g, " ").trim(),
    intro: replaceTokens(params.introTemplate || DEFAULT_EMAIL_REMINDER_POLICY.introTemplate).trim()
  };
}

// server/emailReminderService.ts
function getSmtpConfigFromEnv(env = process.env) {
  const host = (env.SMTP_HOST || "").trim();
  const portRaw = Number(env.SMTP_PORT || "587");
  const port = Number.isFinite(portRaw) && portRaw > 0 ? portRaw : 587;
  const secureEnv = (env.SMTP_SECURE || "").trim().toLowerCase();
  const secure = secureEnv === "true" || secureEnv === "1" || port === 465;
  const user = (env.SMTP_USER || "").trim();
  const pass = (env.SMTP_PASS || "").trim();
  const from = (env.SMTP_FROM || (user ? `D&M Integra Chile <${user}>` : "D&M Integra Chile <noreply@dmintegrachile.com>")).trim();
  const replyTo = (env.SMTP_REPLY_TO || "").trim() || void 0;
  const alertRaw = Number(env.EXPIRATION_ALERT_DAYS || "30");
  const alertDays = Number.isFinite(alertRaw) && alertRaw >= 1 && alertRaw <= 180 ? Math.round(alertRaw) : 30;
  const cooldownRaw = Number(env.EXPIRATION_EMAIL_COOLDOWN_DAYS || "7");
  const cooldownDays = Number.isFinite(cooldownRaw) && cooldownRaw >= 1 ? Math.round(cooldownRaw) : 7;
  const missingVars = [];
  if (!host) missingVars.push("SMTP_HOST");
  if (!user) missingVars.push("SMTP_USER");
  if (!pass) missingVars.push("SMTP_PASS");
  const configured = missingVars.length === 0;
  return {
    host,
    port,
    secure,
    user,
    pass,
    from,
    replyTo,
    alertDays,
    cooldownDays,
    configured,
    missingVars
  };
}
function isValidEmailAddress(email) {
  if (!email) return false;
  const trimmed = email.trim();
  if (/[\r\n]/.test(trimmed) || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}
function sanitizeHeaderLine(raw) {
  return String(raw || "").replace(/[\r\n]+/g, " ").trim();
}
function sanitizeHttpUrl(raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}
function escapeHtml(raw) {
  return String(raw || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function isReminderInEmailCooldown(params) {
  const {
    docId,
    caseId,
    nomeDocumento,
    severity,
    communicationLogs,
    cooldownDays = 7,
    now = /* @__PURE__ */ new Date()
  } = params;
  const effectiveCooldownDays = severity === "vencido" || severity === "critico" ? Math.min(cooldownDays, 2) : cooldownDays;
  const matching = communicationLogs.filter((log) => {
    if (log.canal !== "E-mail") return false;
    if (log.documentId && log.documentId === docId) return true;
    if (caseId && nomeDocumento && log.caseId === caseId && (log.assunto || "").includes("Vencimento") && (log.assunto || "").includes(nomeDocumento)) {
      return true;
    }
    return false;
  }).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  const latest = matching[0];
  if (!latest?.createdAt) {
    return { inCooldown: false, effectiveCooldownDays };
  }
  const parsedMs = Date.parse(latest.createdAt);
  if (!Number.isFinite(parsedMs)) {
    return { inCooldown: false, effectiveCooldownDays };
  }
  const diffDays = (now.getTime() - parsedMs) / 864e5;
  return {
    inCooldown: diffDays < effectiveCooldownDays,
    lastSentAt: latest.createdAt,
    effectiveCooldownDays
  };
}
function buildExpirationEmailTemplate(params) {
  const {
    brandName,
    clientName,
    caseTitle,
    items,
    portalUrl = "",
    replyTo,
    alertDays = 30,
    subjectTemplate,
    introTemplate
  } = params;
  const safeBrand = escapeHtml(brandName || "D&M Integra Chile \u2013 Relocation & Assessoria");
  const safeClient = escapeHtml(clientName || "Cliente");
  const safeCase = escapeHtml(caseTitle || "Processo Migrat\xF3rio");
  const cleanPortalUrl = sanitizeHttpUrl(portalUrl);
  const hasUrgent = items.some((i) => i.severity === "vencido" || i.severity === "critico");
  const hasVisaItem = items.some((i) => i.itemKind === "visto" || i.itemKind === "prazo_visto");
  const cleanBrandLine = sanitizeHeaderLine(brandName || "D&M Integra Chile");
  const subjectPrefix = hasUrgent ? "[URGENTE] " : hasVisaItem ? "[ALERTA DE VISTO \xB7 30 DIAS] " : "";
  const renderedCustom = subjectTemplate || introTemplate ? renderEmailTemplatePreview({
    subjectTemplate: subjectTemplate || "",
    introTemplate: introTemplate || "",
    clientName: clientName || "Cliente",
    documentName: items.length === 1 ? items[0].nomeDocumento : `${items.length} documentos/itens monitorados`,
    daysRemaining: items[0]?.daysRemaining ?? alertDays,
    expirationDateBR: items[0]?.dataValidadeBR || "\u2014",
    caseTitle: caseTitle || "Processo Migrat\xF3rio",
    brandName: cleanBrandLine
  }) : null;
  const subject = sanitizeHeaderLine(
    subjectTemplate && renderedCustom?.subject ? `${hasUrgent && !renderedCustom.subject.toUpperCase().includes("URGENTE") ? "[URGENTE] " : ""}${renderedCustom.subject}` : items.length === 1 ? `${subjectPrefix}Lembrete de Vencimento: ${items[0].nomeDocumento} \u2014 ${cleanBrandLine}` : `${subjectPrefix}Lembrete de Vencimento (${items.length} itens \u2264 ${alertDays} dias) \u2014 ${cleanBrandLine}`
  );
  const rowsHtml = items.map((item) => {
    const badgeColor = item.severity === "vencido" || item.severity === "critico" ? "#A61C2B" : "#8C6D14";
    const badgeBg = item.severity === "vencido" || item.severity === "critico" ? "#FEF2F2" : "#FEF9EC";
    const kindLabel = item.itemKind === "visto" ? "Visto / Resid\xEAncia" : item.itemKind === "prazo_visto" ? "Prazo Migrat\xF3rio" : item.obrigatorio ? "Documento Obrigat\xF3rio" : "Documento Complementar";
    const emissaoBr = item.dataEmissao ? formatDateBR(item.dataEmissao) : "\u2014";
    return `
        <tr>
          <td style="padding:12px 14px;border-bottom:1px solid #E5DFD2;vertical-align:top;">
            <div style="font-size:10px;letter-spacing:0.8px;text-transform:uppercase;color:${item.itemKind === "visto" || item.itemKind === "prazo_visto" ? "#146B43" : "#8C6D14"};font-weight:700;margin-bottom:3px;">${escapeHtml(kindLabel)}</div>
            <div style="font-weight:700;color:#0B1F33;font-size:14px;">${escapeHtml(item.nomeDocumento)}</div>
            <div style="font-size:12px;color:#4A5A6D;margin-top:2px;">Titular/Pessoa: ${escapeHtml(item.pessoa)}</div>
          </td>
          <td style="padding:12px 14px;border-bottom:1px solid #E5DFD2;font-size:13px;color:#334155;white-space:nowrap;vertical-align:top;">
            <div>Emiss\xE3o/Ref.: ${escapeHtml(emissaoBr)}</div>
            <div style="font-weight:700;color:#0B1F33;margin-top:2px;">Validade: ${escapeHtml(item.dataValidadeBR)}</div>
          </td>
          <td style="padding:12px 14px;border-bottom:1px solid #E5DFD2;vertical-align:top;text-align:right;">
            <span style="display:inline-block;padding:4px 9px;border-radius:6px;background:${badgeBg};color:${badgeColor};font-weight:700;font-size:12px;white-space:nowrap;border:1px solid ${badgeColor}33;">
              ${escapeHtml(item.statusLabel)}
            </span>
          </td>
        </tr>
      `;
  }).join("");
  const portalSectionHtml = cleanPortalUrl ? `<div style="margin:24px 0 8px 0;">
        <a href="${escapeHtml(cleanPortalUrl)}" style="display:inline-block;background:#0B1F33;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:8px;border-bottom:2px solid #C8A236;">
          Acessar Portal do Cliente
        </a>
      </div>` : "";
  const introContext = introTemplate && renderedCustom?.intro ? escapeHtml(renderedCustom.intro).replace(/\n/g, "<br />") : hasVisaItem ? `Identificamos no processo <strong>${safeCase}</strong> alerta(s) cr\xEDtico(s) de vencimento de visto, resid\xEAncia ou documento dentro da janela preventiva de <strong>${alertDays} dias</strong>. Recomendamos iniciar imediatamente os procedimentos de prorroga\xE7\xE3o, emiss\xE3o ou envio no Portal do Cliente para preservar sua regularidade junto ao SERMIG (Chile).` : `Identificamos no processo <strong>${safeCase}</strong> ${items.length === 1 ? `um documento exigido com validade vencida ou expirando dentro de ${alertDays} dias` : `${items.length} documentos exigidos com validade vencida ou expirando dentro de ${alertDays} dias`}. Recomendamos providenciar a reemiss\xE3o ou o envio da vers\xE3o atualizada para evitar atrasos junto ao SERMIG.`;
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background:#F7F5F0;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;color:#0B1523;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F7F5F0;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="620" cellspacing="0" cellpadding="0" style="max-width:620px;width:100%;background:#FFFFFF;border-radius:12px;overflow:hidden;border:1px solid #E5DFD2;">
          <tr>
            <td style="height:5px;background:linear-gradient(90deg,#146B43 0%,#146B43 24%,#C8A236 24%,#C8A236 42%,#0B1F33 42%,#0B1F33 78%,#A61C2B 78%,#A61C2B 100%);font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:24px 28px;border-bottom:1px solid #1C324B;background:#0B1F33;color:#FFFFFF;">
              <div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#E5C76B;font-weight:700;">
                Alerta Preventivo Autom\xE1tico \xB7 Janela de ${alertDays} Dias
              </div>
              <div style="font-size:21px;font-weight:800;margin-top:4px;color:#FFFFFF;font-family:Georgia,serif;">
                ${safeBrand}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;">
              <p style="margin:0 0 12px 0;font-size:15px;line-height:1.5;">
                Ol\xE1, <strong>${safeClient}</strong>,
              </p>
              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#334155;">
                ${introContext}
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E5DFD2;border-radius:8px;overflow:hidden;border-collapse:collapse;">
                <thead>
                  <tr style="background:#FAF9F6;border-bottom:1px solid #E5DFD2;">
                    <th align="left" style="padding:10px 14px;font-size:11px;text-transform:uppercase;letter-spacing:0.6px;color:#4A5A6D;">Item / Documento</th>
                    <th align="left" style="padding:10px 14px;font-size:11px;text-transform:uppercase;letter-spacing:0.6px;color:#4A5A6D;">Datas</th>
                    <th align="right" style="padding:10px 14px;font-size:11px;text-transform:uppercase;letter-spacing:0.6px;color:#4A5A6D;">Prazo</th>
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml}
                </tbody>
              </table>

              ${portalSectionHtml}

              <p style="margin:18px 0 0 0;font-size:12.5px;line-height:1.5;color:#4A5A6D;">
                Caso voc\xEA j\xE1 tenha renovado, reemitido ou apostilado ${items.length === 1 ? "este item" : "estes itens"}, basta anexar o novo arquivo diretamente no Portal do Cliente${replyTo ? ` ou responder a este e-mail (${escapeHtml(replyTo)})` : ""}.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 28px;background:#FAF9F6;border-top:1px solid #E5DFD2;font-size:11px;color:#64748B;">
              ${safeBrand} \xB7 Monitoramento autom\xE1tico de vistos e prazos migrat\xF3rios (SERMIG \xB7 Ley N\xBA 21.325).
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  const lines = [
    `${brandName} \u2014 Alerta Preventivo de Vencimento (\u2264 ${alertDays} dias)`,
    "",
    `Ol\xE1, ${clientName || "Cliente"},`,
    `No processo "${caseTitle || "Processo Migrat\xF3rio"}", identificamos o(s) seguinte(s) visto(s)/documento(s) com vencimento em at\xE9 ${alertDays} dias ou vencidos:`,
    "",
    ...items.map(
      (i) => `- [${i.itemKind === "visto" ? "VISTO" : i.itemKind === "prazo_visto" ? "PRAZO" : "DOC"}] ${i.nomeDocumento} (${i.pessoa}): ${i.statusLabel} | Validade: ${i.dataValidadeBR}`
    ),
    "",
    cleanPortalUrl ? `Envie a atualiza\xE7\xE3o pelo Portal do Cliente: ${cleanPortalUrl}` : "Envie a atualiza\xE7\xE3o pelo Portal do Cliente."
  ];
  return { subject, html, text: lines.join("\n") };
}
function createNodemailerTransporter(config) {
  let innerPromise = null;
  const getInner = async () => {
    if (!innerPromise) {
      innerPromise = import("nodemailer").then((mod) => {
        const nm = mod.default ?? mod;
        return nm.createTransport({
          host: config.host,
          port: config.port,
          secure: config.secure,
          auth: {
            user: config.user,
            pass: config.pass
          },
          connectionTimeout: 1e4,
          greetingTimeout: 1e4,
          socketTimeout: 15e3
        });
      });
    }
    return innerPromise;
  };
  return {
    async verify() {
      const t = await getInner();
      if (typeof t.verify === "function") {
        return t.verify();
      }
      return true;
    },
    async sendMail(mailOptions) {
      const t = await getInner();
      return t.sendMail(mailOptions);
    }
  };
}
async function verifySmtpConnection(params) {
  const smtp = params?.smtpOverride ?? getSmtpConfigFromEnv();
  const hostLabel = smtp.host ? `${smtp.host}:${smtp.port}` : "N\xE3o configurado";
  if (!smtp.configured && !params?.transporterOverride) {
    return {
      ok: false,
      smtpConfigured: false,
      hostLabel,
      port: smtp.port,
      secure: smtp.secure,
      alertDays: smtp.alertDays,
      cooldownDays: smtp.cooldownDays,
      message: "Defina SMTP_HOST, SMTP_USER e SMTP_PASS nos segredos do servidor (conforme .env.example) para habilitar o envio real pelo Nodemailer."
    };
  }
  const transporter = params?.transporterOverride ?? createNodemailerTransporter(smtp);
  try {
    if (typeof transporter.verify === "function") {
      await transporter.verify();
    }
    return {
      ok: true,
      smtpConfigured: true,
      hostLabel,
      port: smtp.port,
      secure: smtp.secure,
      alertDays: smtp.alertDays,
      cooldownDays: smtp.cooldownDays,
      message: `Conex\xE3o SMTP validada com sucesso (${hostLabel}). Alertas autom\xE1ticos configurados para \u2264 ${smtp.alertDays} dias antes do vencimento.`
    };
  } catch (err) {
    return {
      ok: false,
      smtpConfigured: smtp.configured,
      hostLabel,
      port: smtp.port,
      secure: smtp.secure,
      alertDays: smtp.alertDays,
      cooldownDays: smtp.cooldownDays,
      message: err instanceof Error ? `Falha na autentica\xE7\xE3o/conex\xE3o SMTP: ${err.message}` : "N\xE3o foi poss\xEDvel validar a conex\xE3o com o servidor SMTP."
    };
  }
}
async function sendTestExpirationEmail(params) {
  const smtp = params.smtpOverride ?? getSmtpConfigFromEnv();
  const effectiveAlertDays = typeof params.alertDays === "number" && Number.isFinite(params.alertDays) ? Math.min(180, Math.max(1, Math.round(params.alertDays))) : smtp.alertDays;
  if (!isValidEmailAddress(params.toEmail)) {
    return {
      ok: false,
      smtpConfigured: smtp.configured,
      message: "Informe um endere\xE7o de e-mail v\xE1lido para receber o teste."
    };
  }
  if (!smtp.configured && !params.transporterOverride) {
    return {
      ok: false,
      smtpConfigured: false,
      message: "SMTP do Nodemailer n\xE3o configurado no ambiente (defina SMTP_HOST, SMTP_USER e SMTP_PASS nos segredos do servidor)."
    };
  }
  const sampleDate = new Date(Date.now() + effectiveAlertDays * 864e5);
  const sampleIso = sampleDate.toISOString().slice(0, 10);
  const sampleItems = [
    {
      docId: "test_visa_30d",
      itemKind: "visto",
      caseId: "case_test",
      caseTitle: "Teste de Alerta Autom\xE1tico \u2014 Resid\xEAncia Temporal Mercosul",
      clientId: "cli_test",
      clientName: "Teste Administrativo",
      clientEmail: params.toEmail.trim(),
      nomeDocumento: "Visto / Resid\xEAncia Temporal (Subcategoria 15 \u2014 Mercosul)",
      pessoa: "Titular",
      obrigatorio: true,
      status: "Aprovado",
      severity: "atencao",
      daysRemaining: effectiveAlertDays,
      dataValidadeEfetiva: sampleIso,
      dataValidadeBR: formatDateBR(sampleIso),
      statusLabel: `Expira em ${effectiveAlertDays} dias`
    }
  ];
  const tpl = buildExpirationEmailTemplate({
    brandName: params.brandName || "D&M Integra Chile \u2013 Relocation & Assessoria",
    clientName: "Equipe / Teste de Automa\xE7\xE3o",
    caseTitle: "Valida\xE7\xE3o de Envio Autom\xE1tico (Nodemailer SMTP)",
    items: sampleItems,
    portalUrl: params.portalUrl,
    replyTo: smtp.replyTo,
    alertDays: effectiveAlertDays,
    subjectTemplate: params.subjectTemplate,
    introTemplate: params.introTemplate
  });
  const transporter = params.transporterOverride ?? createNodemailerTransporter(smtp);
  try {
    const info = await transporter.sendMail({
      from: smtp.from,
      to: params.toEmail.trim(),
      replyTo: smtp.replyTo,
      subject: `[TESTE SMTP] ${tpl.subject}`,
      text: tpl.text,
      html: tpl.html
    });
    return {
      ok: true,
      smtpConfigured: true,
      messageId: info.messageId,
      message: `E-mail de teste enviado com sucesso para ${params.toEmail.trim()} via Nodemailer.`
    };
  } catch (err) {
    return {
      ok: false,
      smtpConfigured: true,
      message: err instanceof Error ? `Erro SMTP ao enviar teste: ${err.message}` : "Falha ao enviar e-mail de teste."
    };
  }
}
async function persistCommunicationLogViaRest(params) {
  const { log, rawToken, projectId, databaseId } = params;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/communicationLogs?documentId=${encodeURIComponent(log.id)}`;
  const fields = {
    id: { stringValue: log.id },
    canal: { stringValue: "E-mail" },
    assunto: { stringValue: log.assunto.slice(0, 250) },
    mensagem: { stringValue: log.mensagem.slice(0, 5e3) },
    lidaPelaEquipe: { booleanValue: true },
    lidaPeloCliente: { booleanValue: false },
    createdAt: { stringValue: log.createdAt }
  };
  if (log.clientId) fields.clientId = { stringValue: log.clientId };
  if (log.caseId) fields.caseId = { stringValue: log.caseId };
  if (log.autorNome) fields.autorNome = { stringValue: log.autorNome.slice(0, 200) };
  if (log.origem) fields.origem = { stringValue: log.origem };
  if (log.remetenteUid) fields.remetenteUid = { stringValue: log.remetenteUid };
  if (log.documentId) fields.documentId = { stringValue: log.documentId };
  if (log.documentNome) fields.documentNome = { stringValue: log.documentNome.slice(0, 250) };
  try {
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${rawToken}`
      },
      body: JSON.stringify({ fields })
    });
    return resp.ok;
  } catch {
    return false;
  }
}
async function dispatchExpirationReminderEmails(input) {
  const now = input.now ?? /* @__PURE__ */ new Date();
  const smtp = input.smtpOverride ?? getSmtpConfigFromEnv();
  const effectiveAlertDays = typeof input.alertDaysOverride === "number" && Number.isFinite(input.alertDaysOverride) ? Math.min(180, Math.max(1, Math.round(input.alertDaysOverride))) : smtp.alertDays;
  const effectiveCooldownDays = typeof input.cooldownDaysOverride === "number" && Number.isFinite(input.cooldownDaysOverride) ? Math.min(60, Math.max(1, Math.round(input.cooldownDaysOverride))) : smtp.cooldownDays;
  const brandName = (input.brandName || "D&M Integra Chile \u2013 Relocation & Assessoria").trim();
  const communicationLogs = input.communicationLogs || [];
  const eligibleItems = input.items.filter(
    (i) => i.severity === "vencido" || i.severity === "critico" || i.severity === "atencao" || typeof i.daysRemaining === "number" && i.daysRemaining <= effectiveAlertDays
  );
  const outcomes = [];
  const toSend = [];
  let skippedCooldown = 0;
  let skippedNoEmail = 0;
  for (const item of eligibleItems) {
    if (!isValidEmailAddress(item.clientEmail)) {
      skippedNoEmail += 1;
      outcomes.push({
        docId: item.docId,
        clientEmail: item.clientEmail || "",
        status: "skipped_no_email",
        reason: "Cliente sem e-mail v\xE1lido cadastrado."
      });
      continue;
    }
    if (!input.forceSend && !input.previewOnly) {
      const cd = isReminderInEmailCooldown({
        docId: item.docId,
        caseId: item.caseId,
        nomeDocumento: item.nomeDocumento,
        severity: item.severity,
        communicationLogs,
        cooldownDays: effectiveCooldownDays,
        now
      });
      if (cd.inCooldown) {
        skippedCooldown += 1;
        outcomes.push({
          docId: item.docId,
          clientEmail: item.clientEmail,
          status: "skipped_cooldown",
          reason: `Lembrete j\xE1 enviado recentemente (intervalo de ${cd.effectiveCooldownDays} dias).`
        });
        continue;
      }
    }
    toSend.push(item);
  }
  const grouped = /* @__PURE__ */ new Map();
  for (const item of toSend) {
    const key = `${item.clientEmail.trim().toLowerCase()}::${item.caseId}`;
    const bucket = grouped.get(key) || [];
    bucket.push(item);
    grouped.set(key, bucket);
  }
  if (input.previewOnly) {
    const previewSource = toSend.length > 0 ? Array.from(grouped.values())[0] : eligibleItems.slice(0, 3);
    if (previewSource.length === 0) {
      return {
        ok: false,
        smtpConfigured: smtp.configured,
        alertDays: smtp.alertDays,
        sentEmails: 0,
        coveredDocs: 0,
        skippedCooldown,
        skippedNoEmail,
        failedCount: 0,
        warning: `N\xE3o h\xE1 vistos ou documentos com vencimento em at\xE9 ${smtp.alertDays} dias para pr\xE9-visualizar.`,
        outcomes,
        createdLogs: []
      };
    }
    const tpl = buildExpirationEmailTemplate({
      brandName,
      clientName: previewSource[0].clientName,
      caseTitle: previewSource[0].caseTitle,
      items: previewSource,
      portalUrl: input.portalUrl,
      replyTo: smtp.replyTo,
      alertDays: effectiveAlertDays,
      subjectTemplate: input.subjectTemplate,
      introTemplate: input.introTemplate
    });
    return {
      ok: true,
      smtpConfigured: smtp.configured,
      alertDays: effectiveAlertDays,
      sentEmails: 0,
      coveredDocs: previewSource.length,
      skippedCooldown,
      skippedNoEmail,
      failedCount: 0,
      previewHtml: tpl.html,
      previewSubject: tpl.subject,
      previewTo: previewSource[0].clientEmail || "(sem e-mail cadastrado)",
      outcomes: previewSource.map((i) => ({
        docId: i.docId,
        clientEmail: i.clientEmail,
        status: "preview"
      })),
      createdLogs: []
    };
  }
  if (toSend.length === 0) {
    return {
      ok: true,
      smtpConfigured: smtp.configured,
      alertDays: smtp.alertDays,
      sentEmails: 0,
      coveredDocs: 0,
      skippedCooldown,
      skippedNoEmail,
      failedCount: 0,
      warning: skippedCooldown > 0 ? "Todos os lembretes eleg\xEDveis j\xE1 receberam e-mail recentemente dentro da janela de controle." : "Nenhum visto ou documento eleg\xEDvel com e-mail v\xE1lido para envio neste momento.",
      outcomes,
      createdLogs: []
    };
  }
  if (!smtp.configured && !input.transporterOverride) {
    return {
      ok: false,
      smtpConfigured: false,
      alertDays: smtp.alertDays,
      sentEmails: 0,
      coveredDocs: 0,
      skippedCooldown,
      skippedNoEmail,
      failedCount: 0,
      warning: 'Servi\xE7o SMTP do Nodemailer ainda n\xE3o configurado no ambiente (defina SMTP_HOST, SMTP_USER e SMTP_PASS nos segredos do servidor). Use "Pr\xE9-visualizar E-mail" para validar o modelo.',
      outcomes,
      createdLogs: []
    };
  }
  const transporter = input.transporterOverride ?? createNodemailerTransporter(smtp);
  const createdLogs = [];
  let sentEmails = 0;
  let coveredDocs = 0;
  let failedCount = 0;
  for (const [, groupItems] of grouped.entries()) {
    const first = groupItems[0];
    const tpl = buildExpirationEmailTemplate({
      brandName,
      clientName: first.clientName,
      caseTitle: first.caseTitle,
      items: groupItems,
      portalUrl: input.portalUrl,
      replyTo: smtp.replyTo,
      alertDays: effectiveAlertDays,
      subjectTemplate: input.subjectTemplate,
      introTemplate: input.introTemplate
    });
    try {
      const ccList = [];
      const clientLower = first.clientEmail.trim().toLowerCase();
      for (const candidate of [input.copyConsultantEmail, input.copyCustomEmail]) {
        if (candidate && isValidEmailAddress(candidate) && candidate.trim().toLowerCase() !== clientLower && !ccList.includes(candidate.trim().toLowerCase())) {
          ccList.push(candidate.trim());
        }
      }
      const ccTarget = ccList.length > 0 ? ccList.join(", ") : void 0;
      const info = await transporter.sendMail({
        from: smtp.from,
        to: first.clientEmail.trim(),
        cc: ccTarget,
        replyTo: smtp.replyTo,
        subject: tpl.subject,
        text: tpl.text,
        html: tpl.html
      });
      sentEmails += 1;
      coveredDocs += groupItems.length;
      const nowIso = now.toISOString();
      for (const item of groupItems) {
        outcomes.push({
          docId: item.docId,
          clientEmail: item.clientEmail,
          status: "sent",
          messageId: info.messageId
        });
        const logId = `comm_email_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const kindTag = item.itemKind === "visto" ? `Alerta de Visto (\u2264 ${effectiveAlertDays}d)` : item.itemKind === "prazo_visto" ? "Alerta de Prazo Migrat\xF3rio" : "Lembrete de Vencimento";
        const logEntry = {
          id: logId,
          clientId: item.clientId,
          caseId: item.caseId,
          canal: "E-mail",
          assunto: `${kindTag}: ${item.nomeDocumento}`,
          mensagem: `E-mail autom\xE1tico enviado via Nodemailer para ${item.clientEmail} (${item.statusLabel} \xB7 Validade: ${item.dataValidadeBR}).`,
          autorNome: input.staffName || "Automa\xE7\xE3o de E-mails (Nodemailer)",
          origem: "equipe",
          remetenteUid: input.staffUid,
          documentId: item.docId,
          documentNome: item.nomeDocumento,
          lidaPelaEquipe: true,
          lidaPeloCliente: false,
          createdAt: nowIso
        };
        if (input.rawToken && input.projectId && input.databaseId) {
          await persistCommunicationLogViaRest({
            log: logEntry,
            rawToken: input.rawToken,
            projectId: input.projectId,
            databaseId: input.databaseId
          });
        }
        createdLogs.push(logEntry);
      }
    } catch (err) {
      failedCount += groupItems.length;
      const reason = err instanceof Error ? err.message : "Falha SMTP ao enviar lembrete.";
      for (const item of groupItems) {
        outcomes.push({
          docId: item.docId,
          clientEmail: item.clientEmail,
          status: "failed",
          reason
        });
      }
    }
  }
  return {
    ok: failedCount === 0,
    smtpConfigured: true,
    alertDays: effectiveAlertDays,
    sentEmails,
    coveredDocs,
    skippedCooldown,
    skippedNoEmail,
    failedCount,
    outcomes,
    createdLogs
  };
}
async function dispatchClientSelfExpirationAlert(input) {
  const smtp = input.smtpOverride ?? getSmtpConfigFromEnv();
  const safeAlertDays = Math.min(180, Math.max(1, Math.round(Number(input.alertDays) || smtp.alertDays || 30)));
  const recipientEmail = (input.recipientEmail || "").trim().toLowerCase();
  if (!isValidEmailAddress(recipientEmail)) {
    return {
      ok: false,
      mode: input.mode,
      smtpConfigured: smtp.configured,
      sent: false,
      alertDays: safeAlertDays,
      recipientEmail,
      eligibleCount: 0,
      subject: "",
      previewHtml: "",
      message: "Sua conta n\xE3o possui um e-mail v\xE1lido verificado para receber alertas."
    };
  }
  const eligible = (input.items || []).slice(0, 30).filter((item) => typeof item.daysRemaining === "number" && item.daysRemaining <= safeAlertDays).map((item) => ({
    ...item,
    clientEmail: recipientEmail,
    clientName: (input.clientName || item.clientName || "Cliente").slice(0, 140)
  }));
  if (eligible.length === 0) {
    return {
      ok: true,
      mode: input.mode,
      smtpConfigured: smtp.configured,
      sent: false,
      alertDays: safeAlertDays,
      recipientEmail,
      eligibleCount: 0,
      subject: "",
      previewHtml: "",
      message: `Nenhum visto ou documento com vencimento dentro dos pr\xF3ximos ${safeAlertDays} dias.`
    };
  }
  const tpl = buildExpirationEmailTemplate({
    brandName: (input.brandName || "D&M Integra Chile \u2013 Assessoria de Imigra\xE7\xE3o").trim(),
    clientName: (input.clientName || "Cliente").trim().slice(0, 140),
    caseTitle: (input.caseTitle || "Acompanhamento de Visto e RUT").trim().slice(0, 180),
    items: eligible,
    portalUrl: input.portalUrl,
    replyTo: smtp.replyTo,
    alertDays: safeAlertDays
  });
  if (input.mode === "preview") {
    return {
      ok: true,
      mode: "preview",
      smtpConfigured: smtp.configured,
      sent: false,
      alertDays: safeAlertDays,
      recipientEmail,
      eligibleCount: eligible.length,
      subject: tpl.subject,
      previewHtml: tpl.html,
      message: `Pr\xE9via pronta com ${eligible.length} item(ns) na janela de ${safeAlertDays} dias.`
    };
  }
  if (!smtp.configured && !input.transporterOverride) {
    return {
      ok: false,
      mode: input.mode,
      smtpConfigured: false,
      sent: false,
      alertDays: safeAlertDays,
      recipientEmail,
      eligibleCount: eligible.length,
      subject: tpl.subject,
      previewHtml: tpl.html,
      message: "O servidor de e-mail (SMTP) ainda n\xE3o foi ativado pelo administrador. Voc\xEA j\xE1 pode visualizar a pr\xE9via do alerta aqui no painel."
    };
  }
  const transporter = input.transporterOverride ?? createNodemailerTransporter(smtp);
  try {
    const info = await transporter.sendMail({
      from: smtp.from,
      to: recipientEmail,
      replyTo: smtp.replyTo,
      subject: tpl.subject,
      text: tpl.text,
      html: tpl.html
    });
    return {
      ok: true,
      mode: input.mode,
      smtpConfigured: true,
      sent: true,
      alertDays: safeAlertDays,
      recipientEmail,
      eligibleCount: eligible.length,
      subject: tpl.subject,
      previewHtml: tpl.html,
      messageId: info.messageId,
      message: `Alerta enviado via SMTP para ${recipientEmail} (${eligible.length} item(ns) com vencimento em at\xE9 ${safeAlertDays} dias).`
    };
  } catch (err) {
    return {
      ok: false,
      mode: input.mode,
      smtpConfigured: true,
      sent: false,
      alertDays: safeAlertDays,
      recipientEmail,
      eligibleCount: eligible.length,
      subject: tpl.subject,
      previewHtml: tpl.html,
      message: err instanceof Error ? `Falha ao enviar alerta por e-mail: ${err.message}` : "N\xE3o foi poss\xEDvel concluir o envio SMTP no momento."
    };
  }
}
var EmailReminderScheduler = class {
  constructor() {
    this.policy = normalizeEmailReminderPolicy(DEFAULT_EMAIL_REMINDER_POLICY);
    this.queuedItems = [];
    this.communicationLogs = [];
    this.brandName = "D&M Integra Chile \u2013 Relocation & Assessoria";
    this.portalUrl = "";
    this.syncedAt = null;
    this.nextRunAt = null;
    this.lastRunAt = null;
    this.lastRunStatus = "idle";
    this.lastRunSummary = "Aguardando sincroniza\xE7\xE3o do painel administrativo.";
    this.totalRuns = 0;
    this.recentRuns = [];
    this.timer = null;
    this.running = false;
  }
  syncSchedule(params) {
    const now = params.now ?? /* @__PURE__ */ new Date();
    this.policy = normalizeEmailReminderPolicy(params.policy);
    this.queuedItems = (params.items || []).slice(0, 150);
    this.communicationLogs = (params.communicationLogs || []).slice(0, 500);
    if (params.brandName) this.brandName = params.brandName.trim().slice(0, 140);
    if (params.portalUrl) this.portalUrl = sanitizeHttpUrl(params.portalUrl);
    this.copyConsultantEmail = params.copyConsultantEmail && isValidEmailAddress(params.copyConsultantEmail) ? params.copyConsultantEmail.trim() : void 0;
    this.syncedAt = now.toISOString();
    this.nextRunAt = this.policy.enabled ? computeNextReminderRunIso(this.policy, now) : null;
    if (this.lastRunStatus === "idle") {
      this.lastRunSummary = this.policy.enabled ? `Agendado (${this.policy.scheduleTime} \xB7 ${this.policy.timezone}) com ${this.queuedItems.length} item(ns) na fila.` : "Agendamento pausado pelo administrador.";
    }
    return this.getStatus();
  }
  getStatus() {
    return {
      active: Boolean(this.timer),
      enabled: this.policy.enabled,
      scheduleTime: this.policy.scheduleTime,
      timezone: this.policy.timezone,
      frequency: this.policy.frequency,
      alertThresholdsDays: [...this.policy.alertThresholdsDays],
      cooldownDays: this.policy.cooldownDays,
      queuedCount: this.queuedItems.length,
      nextRunAt: this.nextRunAt,
      lastRunAt: this.lastRunAt,
      lastRunStatus: this.lastRunStatus,
      lastRunSummary: this.lastRunSummary,
      syncedAt: this.syncedAt,
      totalRuns: this.totalRuns,
      recentRuns: [...this.recentRuns]
    };
  }
  async checkDueAndRun(opts) {
    const now = opts?.now ?? /* @__PURE__ */ new Date();
    if (this.running || !this.policy.enabled || !this.nextRunAt) {
      return { ran: false, status: this.getStatus() };
    }
    const nextMs = Date.parse(this.nextRunAt);
    if (!Number.isFinite(nextMs) || now.getTime() < nextMs) {
      return { ran: false, status: this.getStatus() };
    }
    this.running = true;
    try {
      const smtp = opts?.smtpOverride ?? getSmtpConfigFromEnv();
      const maxWindow = getMaxAlertWindowDays(this.policy);
      if (!smtp.configured && !opts?.transporterOverride) {
        this.recordRun({
          ranAt: now.toISOString(),
          trigger: "scheduled",
          status: "skipped",
          sentEmails: 0,
          coveredDocs: 0,
          failedCount: 0,
          summary: `Execu\xE7\xE3o adiada: vari\xE1veis ausentes no .env (${smtp.missingVars.join(", ")}).`
        });
      } else if (this.queuedItems.length === 0) {
        this.recordRun({
          ranAt: now.toISOString(),
          trigger: "scheduled",
          status: "skipped",
          sentEmails: 0,
          coveredDocs: 0,
          failedCount: 0,
          summary: "Nenhum documento eleg\xEDvel na fila agendada para este ciclo."
        });
      } else {
        const result = await dispatchExpirationReminderEmails({
          items: this.queuedItems,
          communicationLogs: this.communicationLogs,
          brandName: this.brandName,
          portalUrl: this.portalUrl,
          copyConsultantEmail: this.policy.copyConsultant ? this.copyConsultantEmail : void 0,
          copyCustomEmail: this.policy.copyCustomEmail,
          alertDaysOverride: maxWindow,
          cooldownDaysOverride: this.policy.cooldownDays,
          subjectTemplate: this.policy.subjectTemplate,
          introTemplate: this.policy.introTemplate,
          staffName: "Agendador Autom\xE1tico SMTP (.env)",
          now,
          smtpOverride: opts?.smtpOverride,
          transporterOverride: opts?.transporterOverride
        });
        if (result.createdLogs.length > 0) {
          this.communicationLogs = [...result.createdLogs, ...this.communicationLogs].slice(0, 500);
        }
        const status = result.failedCount > 0 ? "failed" : result.sentEmails > 0 ? "sent" : "skipped";
        const summary = result.sentEmails > 0 ? `${result.sentEmails} e-mail(s) agendado(s) enviado(s) cobrindo ${result.coveredDocs} item(ns).` : result.warning || "Nenhum envio necess\xE1rio (itens em cooldown ou sem e-mail v\xE1lido).";
        this.recordRun({
          ranAt: now.toISOString(),
          trigger: "scheduled",
          status,
          sentEmails: result.sentEmails,
          coveredDocs: result.coveredDocs,
          failedCount: result.failedCount,
          summary
        });
      }
      this.nextRunAt = computeNextReminderRunIso(this.policy, new Date(now.getTime() + 6e4));
      return { ran: true, status: this.getStatus() };
    } finally {
      this.running = false;
    }
  }
  recordRun(entry) {
    this.lastRunAt = entry.ranAt;
    this.lastRunStatus = entry.status;
    this.lastRunSummary = entry.summary;
    this.totalRuns += 1;
    this.recentRuns = [entry, ...this.recentRuns].slice(0, 15);
  }
  start(intervalMs = 6e4) {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.checkDueAndRun().catch(() => void 0);
    }, Math.max(1e4, intervalMs));
    if (typeof this.timer.unref === "function") {
      this.timer.unref();
    }
  }
  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
};

// server/imagePreprocessor.ts
import fs3 from "node:fs";
import path3 from "node:path";
var cachedSharp = null;
async function getSharp() {
  if (!cachedSharp) {
    const mod = await import("sharp");
    cachedSharp = mod.default;
  }
  return cachedSharp;
}
var RASTER_IMAGE_EXTENSIONS = /* @__PURE__ */ new Set([".jpg", ".jpeg", ".png", ".webp"]);
var CONVERTIBLE_RASTER_MIMES = /* @__PURE__ */ new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
var MAX_INPUT_PIXELS = 64e6;
function assertPathInsideBaseDir(targetPath, baseDir) {
  const resolvedBase = path3.resolve(baseDir);
  const resolvedTarget = path3.resolve(targetPath);
  if (resolvedTarget !== resolvedBase && !resolvedTarget.startsWith(resolvedBase + path3.sep)) {
    throw new Error("Caminho de arquivo fora do diret\xF3rio permitido.");
  }
  return resolvedTarget;
}
function isRasterImageUpload(mimeType, filename) {
  const normalizedMime = (mimeType || "").trim().toLowerCase();
  const ext = path3.extname(filename || "").toLowerCase();
  return CONVERTIBLE_RASTER_MIMES.has(normalizedMime) || RASTER_IMAGE_EXTENSIONS.has(ext);
}
function getCompanionMobileWebpFilename(filename) {
  const safeName = path3.basename(filename || "");
  if (!safeName.toLowerCase().endsWith(".webp") || safeName.toLowerCase().endsWith("-640w.webp")) {
    return null;
  }
  const base = safeName.slice(0, -5);
  return `${base}-640w.webp`;
}
async function preprocessUploadedImageToWebp(params) {
  const uploadDir = path3.resolve(params.uploadDir);
  const resolvedInput = assertPathInsideBaseDir(params.inputPath, uploadDir);
  const maxWidth = params.maxWidth ?? 1280;
  const mobileWidth = params.mobileWidth ?? 640;
  const quality = params.quality ?? 82;
  const mobileQuality = params.mobileQuality ?? 80;
  if (!fs3.existsSync(resolvedInput)) {
    throw new Error("Arquivo de imagem enviado n\xE3o encontrado para pr\xE9-processamento.");
  }
  const originalStat = fs3.statSync(resolvedInput);
  const originalSizeBytes = originalStat.size;
  const inputExt = path3.extname(resolvedInput).toLowerCase();
  const baseName = path3.basename(resolvedInput, inputExt).replace(/-640w$/i, "");
  const finalFilename = `${baseName}.webp`;
  const finalOutputPath = assertPathInsideBaseDir(path3.join(uploadDir, finalFilename), uploadDir);
  const tempOutputPath = assertPathInsideBaseDir(
    path3.join(uploadDir, `${baseName}.tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`),
    uploadDir
  );
  let mobileFilename;
  let mobileOutputPath;
  try {
    const sharp = await getSharp();
    const probe = sharp(resolvedInput, { limitInputPixels: MAX_INPUT_PIXELS });
    const meta = await probe.metadata();
    const allowedFormats = /* @__PURE__ */ new Set(["jpeg", "png", "webp"]);
    if (!meta.format || !allowedFormats.has(meta.format)) {
      throw new Error("O conte\xFAdo do arquivo n\xE3o corresponde a uma imagem v\xE1lida (JPG, PNG ou WebP).");
    }
    const desktopInfo = await sharp(resolvedInput, { limitInputPixels: MAX_INPUT_PIXELS }).rotate().resize({
      width: maxWidth,
      withoutEnlargement: true,
      fit: "inside"
    }).webp({
      quality,
      alphaQuality: 92,
      effort: 4,
      smartSubsample: true
    }).toFile(tempOutputPath);
    if (desktopInfo.width > mobileWidth) {
      mobileFilename = `${baseName}-640w.webp`;
      mobileOutputPath = assertPathInsideBaseDir(path3.join(uploadDir, mobileFilename), uploadDir);
      await sharp(resolvedInput, { limitInputPixels: MAX_INPUT_PIXELS }).rotate().resize({
        width: mobileWidth,
        withoutEnlargement: true,
        fit: "inside"
      }).webp({
        quality: mobileQuality,
        alphaQuality: 90,
        effort: 4,
        smartSubsample: true
      }).toFile(mobileOutputPath);
    }
    fs3.renameSync(tempOutputPath, finalOutputPath);
    if (resolvedInput !== finalOutputPath && fs3.existsSync(resolvedInput)) {
      fs3.unlinkSync(resolvedInput);
    }
    const finalStat = fs3.statSync(finalOutputPath);
    const savedPercent = originalSizeBytes > 0 ? Math.max(0, Math.round((originalSizeBytes - finalStat.size) / originalSizeBytes * 100)) : 0;
    return {
      outputFilename: finalFilename,
      outputPath: finalOutputPath,
      url: `/uploads/${finalFilename}`,
      mobileFilename,
      mobilePath: mobileOutputPath,
      mobileUrl: mobileFilename ? `/uploads/${mobileFilename}` : void 0,
      width: desktopInfo.width,
      height: desktopInfo.height,
      sizeBytes: finalStat.size,
      originalSizeBytes,
      savedPercent,
      mimeType: "image/webp",
      convertedToWebp: true
    };
  } catch (err) {
    for (const candidate of [tempOutputPath, mobileOutputPath, resolvedInput]) {
      if (candidate && fs3.existsSync(candidate)) {
        try {
          fs3.unlinkSync(candidate);
        } catch {
        }
      }
    }
    throw err instanceof Error ? err : new Error("Falha ao converter imagem enviada para WebP.");
  }
}

// server/partnerSynergyService.ts
import { GoogleGenAI as GoogleGenAI2, ThinkingLevel as ThinkingLevel2, Type as Type2 } from "@google/genai";
var LOCAL_SYNERGY_ENGINE_MODEL = "motor-local-gratuito";
var VALID_PRIORITIES = /* @__PURE__ */ new Set(["Essencial", "Recomendado", "Complementar"]);
function sanitizeSynergyInput(body) {
  const rawProfile = body.profile && typeof body.profile === "object" ? body.profile : null;
  const rawPartners = Array.isArray(body.partners) ? body.partners : null;
  if (!rawProfile) {
    return { ok: false, error: "Informe o perfil do cliente para an\xE1lise de sinergia." };
  }
  if (!rawPartners || rawPartners.length === 0) {
    return { ok: false, error: "N\xE3o h\xE1 parceiros homologados dispon\xEDveis para an\xE1lise." };
  }
  const locale = rawProfile.locale === "es-CL" ? "es-CL" : "pt-BR";
  const objetivo = typeof rawProfile.objetivo === "string" ? rawProfile.objetivo.trim().slice(0, 160) : "";
  const etapaAtual = typeof rawProfile.etapaAtual === "string" ? rawProfile.etapaAtual.trim().slice(0, 160) : "";
  const composicaoFamiliar = typeof rawProfile.composicaoFamiliar === "string" ? rawProfile.composicaoFamiliar.trim().slice(0, 120) : "";
  const urgencia = typeof rawProfile.urgencia === "string" ? rawProfile.urgencia.trim().slice(0, 120) : "";
  const paisAtual = typeof rawProfile.paisAtual === "string" ? rawProfile.paisAtual.trim().slice(0, 80) : "";
  const necessidadesExtras = typeof rawProfile.necessidadesExtras === "string" ? rawProfile.necessidadesExtras.trim().slice(0, 600) : "";
  if (!objetivo || !etapaAtual) {
    return {
      ok: false,
      error: locale === "es-CL" ? "Selecciona tu objetivo principal y etapa actual antes de analizar la sinergia." : "Selecione o objetivo principal e a etapa atual antes de analisar a sinergia."
    };
  }
  const seenIds = /* @__PURE__ */ new Set();
  const partners = [];
  for (const item of rawPartners.slice(0, 40)) {
    if (!item || typeof item !== "object") continue;
    const rec = item;
    const id = typeof rec.id === "string" ? rec.id.trim().slice(0, 128) : "";
    const nome = typeof rec.nome === "string" ? rec.nome.trim().slice(0, 160) : "";
    if (!id || !nome || seenIds.has(id)) continue;
    seenIds.add(id);
    partners.push({
      id,
      nome,
      categoria: typeof rec.categoria === "string" ? rec.categoria.trim().slice(0, 100) : "Outro",
      pais: typeof rec.pais === "string" ? rec.pais.trim().slice(0, 60) : "Chile",
      cidadeRegiao: typeof rec.cidadeRegiao === "string" ? rec.cidadeRegiao.trim().slice(0, 140) : "",
      avaliacao: typeof rec.avaliacao === "number" && Number.isFinite(rec.avaliacao) ? Math.min(5, Math.max(1, Number(rec.avaliacao.toFixed(1)))) : 5,
      descricaoPublica: typeof rec.descricaoPublica === "string" ? rec.descricaoPublica.trim().slice(0, 500) : ""
    });
  }
  if (partners.length === 0) {
    return {
      ok: false,
      error: locale === "es-CL" ? "No se encontraron aliados v\xE1lidos para realizar la evaluaci\xF3n." : "Nenhum parceiro v\xE1lido foi enviado para an\xE1lise."
    };
  }
  return {
    ok: true,
    profile: {
      objetivo,
      etapaAtual,
      composicaoFamiliar: composicaoFamiliar || (locale === "es-CL" ? "Individual" : "Individual"),
      urgencia: urgencia || (locale === "es-CL" ? "1 a 3 meses" : "1 a 3 meses"),
      paisAtual: paisAtual || void 0,
      necessidadesExtras: necessidadesExtras || void 0,
      locale
    },
    partners
  };
}
function normalizePriority(raw) {
  if (typeof raw === "string") {
    const clean = raw.trim();
    if (VALID_PRIORITIES.has(clean)) {
      return clean;
    }
    const lower = clean.toLowerCase();
    if (lower.includes("essenc") || lower.includes("esenc") || lower.includes("alta") || lower.includes("crit")) {
      return "Essencial";
    }
    if (lower.includes("recom") || lower.includes("m\xE9d") || lower.includes("med")) {
      return "Recomendado";
    }
  }
  return "Complementar";
}
function buildPartnerSynergySchema() {
  return {
    type: Type2.OBJECT,
    properties: {
      resumoEstrategico: { type: Type2.STRING },
      etapaSugerida: { type: Type2.STRING },
      recomendacoes: {
        type: Type2.ARRAY,
        items: {
          type: Type2.OBJECT,
          properties: {
            partnerId: { type: Type2.STRING },
            scoreSinergia: { type: Type2.NUMBER },
            prioridade: { type: Type2.STRING },
            justificativa: { type: Type2.STRING },
            momentoIdeal: { type: Type2.STRING },
            proximoPasso: { type: Type2.STRING }
          },
          required: [
            "partnerId",
            "scoreSinergia",
            "prioridade",
            "justificativa",
            "momentoIdeal",
            "proximoPasso"
          ]
        }
      }
    },
    required: ["resumoEstrategico", "etapaSugerida", "recomendacoes"]
  };
}
function normalizeLookupKey(raw) {
  return raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}
function parseSynergyScore(raw) {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const match = raw.trim().match(/^(\d+(?:[.,]\d+)?)/);
    if (match) {
      const parsed = Number(match[1].replace(",", "."));
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}
function validateAndGroundSynergyResponse(parsed, catalogPartners) {
  const unwrapped = parsed.data && typeof parsed.data === "object" && !Array.isArray(parsed.data) ? parsed.data : parsed.analise && typeof parsed.analise === "object" && !Array.isArray(parsed.analise) ? parsed.analise : parsed.resultado && typeof parsed.resultado === "object" && !Array.isArray(parsed.resultado) ? parsed.resultado : parsed;
  const rawResumo = unwrapped.resumoEstrategico ?? unwrapped.resumo_estrategico ?? unwrapped.resumo;
  const rawEtapa = unwrapped.etapaSugerida ?? unwrapped.etapa_sugerida ?? unwrapped.etapa;
  const rawRecs = unwrapped.recomendacoes ?? unwrapped.recommendations;
  const resumoEstrategico = typeof rawResumo === "string" ? rawResumo.trim().slice(0, 900) : "";
  const etapaSugerida = typeof rawEtapa === "string" ? rawEtapa.trim().slice(0, 180) : "";
  if (!resumoEstrategico || !Array.isArray(rawRecs)) {
    return null;
  }
  const partnerIdByExact = /* @__PURE__ */ new Map();
  const partnerIdByLower = /* @__PURE__ */ new Map();
  const partnerIdByName = /* @__PURE__ */ new Map();
  for (const p of catalogPartners) {
    partnerIdByExact.set(p.id, p.id);
    partnerIdByLower.set(p.id.toLowerCase(), p.id);
    partnerIdByName.set(normalizeLookupKey(p.nome), p.id);
  }
  const seen = /* @__PURE__ */ new Set();
  const grounded = [];
  for (const item of rawRecs) {
    if (!item || typeof item !== "object") continue;
    const rec = item;
    const rawCandidateId = typeof (rec.partnerId ?? rec.partner_id ?? rec.id) === "string" ? String(rec.partnerId ?? rec.partner_id ?? rec.id).trim() : "";
    const rawCandidateName = typeof (rec.nome ?? rec.partnerName ?? rec.parceiro) === "string" ? String(rec.nome ?? rec.partnerName ?? rec.parceiro).trim() : "";
    const resolvedPartnerId = partnerIdByExact.get(rawCandidateId) || partnerIdByLower.get(rawCandidateId.toLowerCase()) || partnerIdByName.get(normalizeLookupKey(rawCandidateId)) || (rawCandidateName ? partnerIdByName.get(normalizeLookupKey(rawCandidateName)) : void 0);
    if (!resolvedPartnerId || seen.has(resolvedPartnerId)) continue;
    const rawScore = parseSynergyScore(rec.scoreSinergia ?? rec.score_sinergia ?? rec.score);
    if (rawScore === null) continue;
    const rawJust = rec.justificativa ?? rec.motivo ?? rec.razao;
    const rawMomento = rec.momentoIdeal ?? rec.momento_ideal;
    const rawProximo = rec.proximoPasso ?? rec.proximo_passo;
    const justificativa = typeof rawJust === "string" ? rawJust.trim().slice(0, 420) : "";
    const momentoIdeal = typeof rawMomento === "string" ? rawMomento.trim().slice(0, 140) : "";
    const proximoPasso = typeof rawProximo === "string" ? rawProximo.trim().slice(0, 220) : "";
    if (!justificativa) continue;
    seen.add(resolvedPartnerId);
    grounded.push({
      partnerId: resolvedPartnerId,
      scoreSinergia: Math.round(Math.min(100, Math.max(0, rawScore))),
      prioridade: normalizePriority(rec.prioridade),
      justificativa,
      momentoIdeal: momentoIdeal || "Imediato",
      proximoPasso: proximoPasso || "Solicitar or\xE7amento inicial"
    });
  }
  if (grounded.length === 0) {
    return null;
  }
  grounded.sort((a, b) => b.scoreSinergia - a.scoreSinergia);
  return {
    resumoEstrategico,
    etapaSugerida: etapaSugerida || "Planejamento e Execu\xE7\xE3o",
    recomendacoes: grounded.slice(0, 6)
  };
}
function detectPartnerBucket(partner) {
  const combined = normalizeLookupKey(`${partner.categoria} ${partner.nome} ${partner.descricaoPublica}`);
  if (/tradut|traducc|jurament/.test(combined)) return "traducao";
  if (/cartor|apostil|notari|haia|haya/.test(combined)) return "cartorio";
  if (/contab|empresa|spa|tribut|sii|invest|fiscal/.test(combined)) return "contabilidade";
  if (/imob|inmob|reloc|alugu|arriend|apartament|morad|viviend|depto/.test(combined)) return "imobiliaria";
  if (/advoc|abog|jurid|legal|direit|derech/.test(combined)) return "juridico";
  if (/segur|saud|salud|isapre|fonasa|medic|plan/.test(combined)) return "saude";
  if (/escol|coleg|univers|educ|idiom|espanhol|espanol/.test(combined)) return "educacao";
  if (/cambi|remess|banco|financ/.test(combined)) return "cambio";
  return "geral";
}
function buildLocalPartnerSynergyAnalysis(profile, partners) {
  const isEs = profile.locale === "es-CL";
  const objNorm = normalizeLookupKey(profile.objetivo);
  const etapaNorm = normalizeLookupKey(profile.etapaAtual);
  const famNorm = normalizeLookupKey(profile.composicaoFamiliar);
  const urgNorm = normalizeLookupKey(profile.urgencia);
  const extrasNorm = normalizeLookupKey(profile.necessidadesExtras || "");
  const isEntrepreneur = /empreend|empres|spa|negoc|invest/.test(objNorm) || /spa|empres|sii|cnpj|rut invest/.test(extrasNorm);
  const isWork = /trabalh|trabaj|contrat|laboral/.test(objNorm);
  const isStudy = /estud|pos|postgrad|univers/.test(objNorm);
  const isRetire = /aposent|jubil|rentist|renda/.test(objNorm);
  const isFamilyRelocation = /reloc|famil|filh|hij|escol|coleg/.test(`${objNorm} ${famNorm} ${extrasNorm}`);
  const hasKids = /filh|hij|menor|escol|coleg/.test(`${famNorm} ${extrasNorm}`);
  const isCouple = /casal|parej|conjuge|conyuge/.test(famNorm);
  const isEarlyBrazil = /brasil|planej|planif|inicial/.test(etapaNorm);
  const isDocsStage = /document|apostil|traduc/.test(etapaNorm);
  const isArrivingSoon = /chegad|llegad|30|90/.test(etapaNorm);
  const isAlreadyInChile = /ja estou no chile|ya estoy en chile|instalac|regulariz/.test(etapaNorm);
  const isUrgent = /imediat|inmediat|30 dias/.test(urgNorm);
  const SHORT_DOMAIN_TERMS = /* @__PURE__ */ new Set(["spa", "sii", "rut", "pdi", "cnj", "pet"]);
  const extraTokens = extrasNorm.split(/[^a-z0-9]+/).filter((tok) => tok.length >= 4 || SHORT_DOMAIN_TERMS.has(tok));
  const scored = partners.map((partner) => {
    const bucket = detectPartnerBucket(partner);
    const partnerText = normalizeLookupKey(
      `${partner.nome} ${partner.categoria} ${partner.pais} ${partner.cidadeRegiao} ${partner.descricaoPublica}`
    );
    const partnerWords = partnerText.split(/[^a-z0-9]+/).filter(Boolean);
    let rawScore = 66 + Math.round((partner.avaliacao - 4) * 4);
    if (isEarlyBrazil || isDocsStage) {
      if (bucket === "traducao" || bucket === "cartorio") rawScore += 14;
      if (bucket === "juridico") rawScore += 10;
      if (bucket === "imobiliaria") rawScore += 6;
    }
    if (isArrivingSoon || isAlreadyInChile) {
      if (bucket === "imobiliaria") rawScore += 18;
      if (bucket === "saude") rawScore += 14;
      if (bucket === "contabilidade") rawScore += 10;
      if (bucket === "juridico") rawScore += 10;
      if (bucket === "traducao") rawScore += 8;
    }
    if (isEntrepreneur) {
      if (bucket === "contabilidade") rawScore += 30;
      if (bucket === "juridico") rawScore += 12;
      if (bucket === "traducao") rawScore += 4;
    }
    if (isWork) {
      if (bucket === "traducao" || bucket === "cartorio") rawScore += 12;
      if (bucket === "imobiliaria") rawScore += 12;
      if (bucket === "saude") rawScore += 10;
    }
    if (isStudy) {
      if (bucket === "educacao") rawScore += 28;
      if (bucket === "traducao" || bucket === "cartorio") rawScore += 12;
      if (bucket === "imobiliaria") rawScore += 10;
    }
    if (isRetire) {
      if (bucket === "traducao" || bucket === "cartorio") rawScore += 14;
      if (bucket === "saude") rawScore += 18;
      if (bucket === "imobiliaria") rawScore += 12;
    }
    if (isFamilyRelocation || hasKids) {
      if (bucket === "educacao") rawScore += hasKids ? 22 : 8;
      if (bucket === "imobiliaria") rawScore += 14;
      if (bucket === "saude") rawScore += 12;
    } else if (isCouple) {
      if (bucket === "imobiliaria") rawScore += 8;
    }
    for (const tok of extraTokens) {
      const matched = tok.length <= 4 ? partnerWords.includes(tok) : partnerWords.some((w) => w.startsWith(tok.slice(0, tok.length - 1)));
      if (matched) {
        rawScore += 7;
      }
    }
    const isBrazilPartner = /brasil/i.test(partner.pais);
    const isChilePartner = /chile/i.test(partner.pais);
    if ((isEarlyBrazil || isDocsStage) && isBrazilPartner) rawScore += 4;
    if ((isArrivingSoon || isAlreadyInChile) && isChilePartner) rawScore += 4;
    return {
      partner,
      bucket,
      rawScore,
      score: Math.min(96, Math.max(65, Math.round(rawScore)))
    };
  });
  scored.sort((a, b) => b.rawScore - a.rawScore || b.partner.avaliacao - a.partner.avaliacao);
  const selected = scored.slice(0, Math.min(4, scored.length));
  const buildBucketTexts = (item, idx) => {
    const { partner, bucket } = item;
    const regionSuffix = partner.cidadeRegiao ? ` (${partner.cidadeRegiao})` : "";
    if (bucket === "traducao") {
      return isEs ? {
        justificativa: `${partner.nome} agiliza traducciones oficiales exigidas por el SERMIG y organismos chilenos para tu objetivo (${profile.objetivo}), evitando rechazos por formato documental.`,
        momentoIdeal: isAlreadyInChile ? "Inmediato para regularizaci\xF3n" : "Antes de cargar el expediente en SERMIG",
        proximoPasso: "Enviar PDFs legibles de tus certificados para cotizaci\xF3n por p\xE1gina y plazo."
      } : {
        justificativa: `${partner.nome} agiliza tradu\xE7\xF5es juramentadas aceitas pelo SERMIG e \xF3rg\xE3os chilenos para o seu objetivo (${profile.objetivo}), evitando exig\xEAncias ou retrabalho documental.`,
        momentoIdeal: isAlreadyInChile ? "Imediato para regulariza\xE7\xE3o" : "Antes do protocolo no SERMIG",
        proximoPasso: "Enviar os PDFs das certid\xF5es para or\xE7amento de prazo e valor por p\xE1gina."
      };
    }
    if (bucket === "cartorio") {
      return isEs ? {
        justificativa: `${partner.nome} facilita la emisi\xF3n actualizada y Apostilla de La Haya en Brasil, etapa cr\xEDtica para mantener la vigencia de antecedentes y actas civiles.`,
        momentoIdeal: "En la etapa documental en Brasil",
        proximoPasso: "Validar la lista de certificados que requieren apostilla f\xEDsica o digital."
      } : {
        justificativa: `${partner.nome} facilita emiss\xF5es atualizadas e Apostila de Haia no Brasil, etapa cr\xEDtica para preservar a validade de certid\xF5es civis e antecedentes criminais.`,
        momentoIdeal: "Na prepara\xE7\xE3o documental no Brasil",
        proximoPasso: "Confirmar quais certid\xF5es precisam de 2\xAA via atualizada antes do apostilamento."
      };
    }
    if (bucket === "contabilidade") {
      return isEs ? {
        justificativa: `${partner.nome}${regionSuffix} ofrece soporte especializado para estructurar SpA, RUT de inversionista y cumplimiento tributario ante el SII alineado a ${profile.objetivo}.`,
        momentoIdeal: isEntrepreneur ? "En paralelo a tu tr\xE1mite migratorio" : "Al iniciar actividades econ\xF3micas en Chile",
        proximoPasso: "Agendar reuni\xF3n inicial para definir giro comercial, capital y r\xE9gimen tributario."
      } : {
        justificativa: `${partner.nome}${regionSuffix} apoia na estrutura\xE7\xE3o societ\xE1ria (SpA), RUT de investidor e enquadramento tribut\xE1rio no SII alinhados ao seu objetivo (${profile.objetivo}).`,
        momentoIdeal: isEntrepreneur ? "Em paralelo ao planejamento do visto" : "Ao estruturar renda ou empresa no Chile",
        proximoPasso: "Agendar alinhamento inicial sobre objeto social, capital e obriga\xE7\xF5es no SII."
      };
    }
    if (bucket === "imobiliaria") {
      return isEs ? {
        justificativa: `${partner.nome}${regionSuffix} reduce el riesgo al arrendar sin historial crediticio local, adaptando barrios y contratos a tu perfil (${profile.composicaoFamiliar}).`,
        momentoIdeal: isAlreadyInChile || isUrgent ? "Inmediato" : "30 a 45 d\xEDas antes del viaje",
        proximoPasso: "Definir comunas prioritarias, presupuesto mensual y requisitos de garant\xEDa."
      } : {
        justificativa: `${partner.nome}${regionSuffix} reduz riscos ao alugar sem hist\xF3rico local no Chile, adequando bairros e garantias ao perfil ${profile.composicaoFamiliar.toLowerCase()}.`,
        momentoIdeal: isAlreadyInChile || isUrgent ? "Imediato" : "30 a 45 dias antes do embarque",
        proximoPasso: "Alinhar bairros desejados, or\xE7amento mensal em CLP/UF e documenta\xE7\xE3o de loca\xE7\xE3o."
      };
    }
    if (bucket === "saude") {
      return isEs ? {
        justificativa: `${partner.nome} cubre la protecci\xF3n m\xE9dica inicial y transici\xF3n al sistema de salud en Chile (Isapre/Fonasa o seguro internacional) para ${profile.composicaoFamiliar}.`,
        momentoIdeal: isAlreadyInChile ? "Durante tu instalaci\xF3n en Chile" : "Antes de emitir pasajes",
        proximoPasso: "Solicitar comparativo de coberturas para el periodo de llegada y residencia."
      } : {
        justificativa: `${partner.nome} garante prote\xE7\xE3o m\xE9dica na chegada e apoio na transi\xE7\xE3o para o sistema de sa\xFAde chileno (Fonasa/Isapre ou seguro internacional) para perfil ${profile.composicaoFamiliar.toLowerCase()}.`,
        momentoIdeal: isAlreadyInChile ? "Durante a instala\xE7\xE3o no Chile" : "Antes do embarque",
        proximoPasso: "Solicitar comparativo de cobertura inicial e car\xEAncias para o seu n\xFAcleo familiar."
      };
    }
    if (bucket === "educacao") {
      return isEs ? {
        justificativa: `${partner.nome}${regionSuffix} acompa\xF1a la inserci\xF3n acad\xE9mica o b\xFAsqueda de colegios y convalidaciones clave para ${profile.composicaoFamiliar}.`,
        momentoIdeal: "60 a 90 d\xEDas antes del inicio del semestre escolar",
        proximoPasso: "Consultar calendario de admisi\xF3n y certificados escolares apostillados requeridos."
      } : {
        justificativa: `${partner.nome}${regionSuffix} apoia na matr\xEDcula escolar/acad\xEAmica e orienta\xE7\xE3o sobre documenta\xE7\xE3o estudantil para ${profile.composicaoFamiliar.toLowerCase()}.`,
        momentoIdeal: "60 a 90 dias antes do per\xEDodo letivo",
        proximoPasso: "Verificar calend\xE1rio de admiss\xE3o e hist\xF3ricos escolares que exigem apostila."
      };
    }
    if (bucket === "juridico") {
      return isEs ? {
        justificativa: `${partner.nome}${regionSuffix} aporta respaldo legal especializado en contratos, poderes o situaciones complejas vinculadas a ${profile.objetivo}.`,
        momentoIdeal: idx === 0 ? "Desde el inicio de tu planificaci\xF3n" : "Al revisar contratos o poderes bilaterales",
        proximoPasso: "Compartir tu escenario para validar si requieres representaci\xF3n o poderes espec\xEDficos."
      } : {
        justificativa: `${partner.nome}${regionSuffix} oferece respaldo jur\xEDdico especializado para contratos, procura\xE7\xF5es ou valida\xE7\xF5es bilaterais ligadas ao objetivo (${profile.objetivo}).`,
        momentoIdeal: idx === 0 ? "Desde o in\xEDcio do planejamento" : "Na revis\xE3o de contratos e procura\xE7\xF5es",
        proximoPasso: "Apresentar seu cen\xE1rio para confirmar necessidade de procura\xE7\xE3o ou revis\xE3o contratual."
      };
    }
    return isEs ? {
      justificativa: `${partner.nome} (${partner.categoria}) complementa tu transici\xF3n a Chile con foco pr\xE1ctico en ${profile.objetivo} y etapa ${profile.etapaAtual}.`,
      momentoIdeal: isUrgent ? "Corto plazo" : "Seg\xFAn avance de tu cronograma",
      proximoPasso: "Solicitar una orientaci\xF3n inicial indicando tu fecha estimada de llegada."
    } : {
      justificativa: `${partner.nome} (${partner.categoria}) complementa sua mudan\xE7a para o Chile com ader\xEAncia ao objetivo (${profile.objetivo}) e \xE0 etapa atual.`,
      momentoIdeal: isUrgent ? "Curto prazo" : "Conforme avan\xE7o do seu cronograma",
      proximoPasso: "Solicitar contato inicial informando seu objetivo e janela prevista de mudan\xE7a."
    };
  };
  const recomendacoes = selected.map((item, idx) => {
    const prioridade = idx === 0 || item.score >= 86 ? "Essencial" : item.score >= 76 ? "Recomendado" : "Complementar";
    const texts = buildBucketTexts(item, idx);
    return {
      partnerId: item.partner.id,
      scoreSinergia: item.score,
      prioridade,
      ...texts
    };
  });
  const etapaSugerida = isAlreadyInChile ? isEs ? "Instalaci\xF3n, vivienda y regularizaci\xF3n en Chile" : "Instala\xE7\xE3o, moradia e regulariza\xE7\xE3o no Chile" : isEntrepreneur ? isEs ? "Documentaci\xF3n base y estructura societaria (SpA)" : "Documenta\xE7\xE3o base e estrutura\xE7\xE3o societ\xE1ria (SpA)" : isDocsStage ? isEs ? "Apostilla, traducciones y protocolo SERMIG" : "Apostilamento, tradu\xE7\xF5es e protocolo SERMIG" : isEs ? "Planificaci\xF3n documental y preparaci\xF3n de llegada" : "Planejamento documental e prepara\xE7\xE3o da chegada";
  const topNames = selected.slice(0, 2).map((s) => s.partner.nome).join(isEs ? " y " : " e ");
  const resumoEstrategico = isEs ? `Para tu perfil (${profile.objetivo} \xB7 ${profile.composicaoFamiliar}) en la etapa "${profile.etapaAtual}", priorizamos ${selected.length} aliados homologados comenzando por ${topNames}, ordenados para evitar retrasos documentales y costos duplicados.` : `Para o seu perfil (${profile.objetivo} \xB7 ${profile.composicaoFamiliar}) na etapa "${profile.etapaAtual}", priorizamos ${selected.length} parceiros homologados come\xE7ando por ${topNames}, na ordem mais segura para evitar retrabalho documental e custos duplicados.`;
  return {
    resumoEstrategico,
    etapaSugerida,
    recomendacoes
  };
}
async function analyzePartnerSynergy(options) {
  const { profile, partners } = options;
  const isEs = profile.locale === "es-CL";
  const isLiveExecution = !options.generateFn;
  const allowLocalFallback = options.allowLocalFallback ?? isLiveExecution;
  const shouldRecordTelemetry = options.recordTelemetry ?? isLiveExecution;
  const silentConsole = !isLiveExecution;
  const traceId = createAiTraceId();
  const startedAtMs = Date.now();
  const sleep = options.sleepFn ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const rng = options.rngFn ?? Math.random;
  const maxAttemptsPerModel = Math.max(1, Math.min(4, options.maxAttemptsPerModel ?? 2));
  const baseDelayMs = options.baseDelayMs ?? (isLiveExecution ? 600 : 0);
  const model = resolveGeminiModelFromEnv(
    options.model ?? process.env.GEMINI_MODEL_PRIMARY,
    DEFAULT_GEMINI_PRIMARY_MODEL
  );
  const fallbackModel = resolveGeminiModelFromEnv(
    options.fallbackModel ?? process.env.GEMINI_MODEL_FALLBACK,
    DEFAULT_GEMINI_FALLBACK_MODEL
  );
  const timeoutMs = Math.max(2e3, Math.min(45e3, options.timeoutMs ?? 3e4));
  logAiLifecycleEvent({
    traceId,
    route: "/api/ai/parceiros-sinergia",
    phase: "request_start",
    level: "info",
    model,
    detail: `backup=${fallbackModel} timeoutMs=${timeoutMs} maxAttemptsPerModel=${maxAttemptsPerModel}`,
    silentConsole
  });
  const recordOutcome = (outcome, usedModel, attempts, statusCode2, reason) => {
    if (!shouldRecordTelemetry) return;
    recordAiCallOutcome({
      route: "/api/ai/parceiros-sinergia",
      traceId,
      outcome,
      model: usedModel,
      latencyMs: Date.now() - startedAtMs,
      attempts,
      statusCode: statusCode2,
      reason
    });
  };
  const languageDirective = isEs ? "Responde EXCLUSIVAMENTE en espa\xF1ol de Chile (es-CL), tono ejecutivo, claro y pr\xE1ctico." : "Responda EXCLUSIVAMENTE em portugu\xEAs do Brasil (pt-BR), em tom executivo, claro e objetivo.";
  const systemInstruction = [
    "Voc\xEA \xE9 um especialista s\xEAnior em imigra\xE7\xE3o Brasil-Chile e relocation corporativo da D&M Integra Chile.",
    languageDirective,
    "Sua tarefa \xE9 analisar o perfil migrat\xF3rio do cliente e cruzar com a lista de parceiros homologados fornecida em JSON.",
    "REGRAS OBRIGAT\xD3RIAS:",
    '1. Recomende SOMENTE parceiros cujo "partnerId" exista exatamente no array "partners" enviado na entrada. Nunca invente parceiros ou IDs.',
    "2. Selecione at\xE9 4 parceiros com maior sinergia real para o momento e objetivo do cliente, ordenados do maior scoreSinergia (0 a 100) para o menor.",
    '3. O campo "prioridade" deve ser exatamente um destes valores: "Essencial", "Recomendado" ou "Complementar".',
    '4. Justifique de forma personalizada por que cada parceiro ajuda esse perfil espec\xEDfico (ex.: tradu\xE7\xE3o juramentada, apostilamento no Brasil, abertura de empresa no Chile, im\xF3vel, seguro sa\xFAde, assessoria jur\xEDdica), indicando "momentoIdeal" e "proximoPasso" pr\xE1ticos.',
    "5. Nunca invente pre\xE7os, leis n\xE3o citadas ou garantias de aprova\xE7\xE3o de visto."
  ].join("\n");
  const contents = JSON.stringify({
    clientProfile: {
      objetivo: profile.objetivo,
      etapaAtual: profile.etapaAtual,
      composicaoFamiliar: profile.composicaoFamiliar,
      urgencia: profile.urgencia,
      paisAtual: profile.paisAtual || "",
      necessidadesExtras: profile.necessidadesExtras || ""
    },
    partners
  });
  const buildLocalFallbackOutcome = (reason, attemptsSoFar) => {
    const localData = buildLocalPartnerSynergyAnalysis(profile, partners);
    logAiLifecycleEvent({
      traceId,
      route: "/api/ai/parceiros-sinergia",
      phase: "fallback_rules",
      level: "info",
      model: LOCAL_SYNERGY_ENGINE_MODEL,
      tier: "regras",
      latencyMs: Date.now() - startedAtMs,
      statusCode: 200,
      reason,
      silentConsole
    });
    recordOutcome("fallback_rules", LOCAL_SYNERGY_ENGINE_MODEL, attemptsSoFar, 200, reason);
    return {
      ok: true,
      traceId,
      usedFallbackModel: true,
      localFallback: true,
      data: {
        ...localData,
        modeloUsado: LOCAL_SYNERGY_ENGINE_MODEL,
        analisadoEm: (/* @__PURE__ */ new Date()).toISOString(),
        traceId
      }
    };
  };
  const tryAlternativeCloudProviders = async (attemptsSoFar) => {
    if (!isLiveExecution) return null;
    const altProviders = resolveAlternativeAiProvidersFromEnv();
    for (const provider of altProviders) {
      const altStart = Date.now();
      const altResp = await callOpenAiCompatibleProvider({
        provider,
        systemInstruction,
        responseSchema: buildPartnerSynergySchema(),
        contents,
        validateJson: (parsed) => validateAndGroundSynergyResponse(parsed, partners),
        timeoutMs: Math.min(timeoutMs, 18e3)
      });
      if (altResp.ok) {
        logAiLifecycleEvent({
          traceId,
          route: "/api/ai/parceiros-sinergia",
          phase: "attempt_success",
          level: "info",
          model: provider.model,
          tier: "reserva",
          latencyMs: Date.now() - altStart,
          reason: `alt_${provider.id}_ok`,
          silentConsole
        });
        recordOutcome("alt_provider_success", provider.model, attemptsSoFar + 1, 200, `alt_${provider.id}_ok`);
        return {
          ok: true,
          traceId,
          usedFallbackModel: true,
          localFallback: false,
          data: {
            ...altResp.data,
            modeloUsado: provider.model,
            analisadoEm: (/* @__PURE__ */ new Date()).toISOString(),
            traceId
          }
        };
      }
      logAiLifecycleEvent({
        traceId,
        route: "/api/ai/parceiros-sinergia",
        phase: "attempt_error",
        level: "warn",
        model: provider.model,
        tier: "reserva",
        latencyMs: Date.now() - altStart,
        reason: altResp.reason,
        silentConsole
      });
    }
    return null;
  };
  let generateFn = options.generateFn;
  if (!generateFn) {
    const apiKey = normalizeGeminiApiKey(options.apiKey ?? resolveGeminiApiKeyFromEnv());
    if (!apiKey) {
      const altResult = await tryAlternativeCloudProviders(0);
      if (altResult) return altResult;
      if (allowLocalFallback) {
        return buildLocalFallbackOutcome("missing_api_key_local_rules", 0);
      }
      logAiLifecycleEvent({
        traceId,
        route: "/api/ai/parceiros-sinergia",
        phase: "request_failed",
        level: "warn",
        model,
        statusCode: 503,
        reason: "missing_api_key",
        silentConsole
      });
      recordOutcome("error", model, 0, 503, "missing_api_key");
      return {
        ok: false,
        statusCode: 503,
        code: "missing_api_key",
        traceId,
        error: isEs ? "El m\xF3dulo de inteligencia artificial a\xFAn no tiene clave configurada en el servidor. Intenta nuevamente m\xE1s tarde." : "O m\xF3dulo de intelig\xEAncia artificial ainda n\xE3o possui chave configurada no servidor. Tente novamente mais tarde."
      };
    }
    const ai = new GoogleGenAI2({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
    generateFn = (args) => ai.models.generateContent({
      model: args.model,
      contents: args.contents,
      config: args.config
    });
  }
  const candidateModels = fallbackModel && fallbackModel !== model ? [model, fallbackModel] : [model];
  let lastClassified = null;
  let totalAttempts = 0;
  for (let idx = 0; idx < candidateModels.length; idx += 1) {
    const activeModel = candidateModels[idx];
    const tier = idx === 0 ? "principal" : "reserva";
    const hasMoreCandidates = idx + 1 < candidateModels.length;
    const isGemini4 = /^gemini-4-/i.test(activeModel);
    const attemptTimeoutMs = hasMoreCandidates && isLiveExecution ? Math.min(timeoutMs, 2e4) : timeoutMs;
    let omitThinkingConfig = false;
    let retriedWithoutThinking = false;
    let malformedRetriesLeft = 1;
    let transientAttempt = 0;
    while (true) {
      totalAttempts += 1;
      const attemptStartedAt = Date.now();
      logAiLifecycleEvent({
        traceId,
        route: "/api/ai/parceiros-sinergia",
        phase: "attempt_start",
        level: "info",
        model: activeModel,
        tier,
        attempt: transientAttempt + 1,
        maxAttempts: maxAttemptsPerModel,
        silentConsole
      });
      const controller = new AbortController();
      let timer;
      let settled = false;
      try {
        const timeoutPromise = new Promise((_resolve, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            reject(new Error(`Timeout after ${attemptTimeoutMs}ms`));
          }, attemptTimeoutMs);
        });
        const callPromise = generateFn({
          model: activeModel,
          contents,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: buildPartnerSynergySchema(),
            ...isGemini4 && !omitThinkingConfig ? { thinkingConfig: { thinkingLevel: ThinkingLevel2.LOW } } : {},
            abortSignal: controller.signal
          }
        });
        callPromise.catch((lateErr) => {
          if (settled) {
            logAiLifecycleEvent({
              traceId,
              route: "/api/ai/parceiros-sinergia",
              phase: "late_promise_rejection",
              level: "warn",
              model: activeModel,
              tier,
              reason: "late_rejection_after_timeout",
              detail: lateErr,
              silentConsole
            });
          }
        });
        const response = await Promise.race([callPromise, timeoutPromise]);
        settled = true;
        const extracted = extractAndValidateJson(
          response,
          (parsed) => validateAndGroundSynergyResponse(parsed, partners)
        );
        if (!extracted.ok) {
          if (extracted.blocked) {
            logAiLifecycleEvent({
              traceId,
              route: "/api/ai/parceiros-sinergia",
              phase: "request_failed",
              level: "warn",
              model: activeModel,
              tier,
              latencyMs: Date.now() - attemptStartedAt,
              statusCode: 400,
              reason: "response_blocked",
              silentConsole
            });
            recordOutcome("error", activeModel, totalAttempts, 400, "response_blocked");
            return {
              ok: false,
              statusCode: 400,
              code: "response_blocked",
              traceId,
              error: isEs ? "La consulta fue bloqueada por filtros de seguridad. Ajusta la descripci\xF3n e intenta nuevamente." : "A an\xE1lise foi bloqueada pelos filtros de seguran\xE7a. Ajuste a descri\xE7\xE3o e tente novamente."
            };
          }
          if (malformedRetriesLeft > 0) {
            malformedRetriesLeft -= 1;
            logAiLifecycleEvent({
              traceId,
              route: "/api/ai/parceiros-sinergia",
              phase: "malformed_json_retry",
              level: "warn",
              model: activeModel,
              tier,
              latencyMs: Date.now() - attemptStartedAt,
              reason: "malformed_json",
              silentConsole
            });
            continue;
          }
          if (hasMoreCandidates) {
            logAiLifecycleEvent({
              traceId,
              route: "/api/ai/parceiros-sinergia",
              phase: "model_failover",
              level: "warn",
              model: activeModel,
              tier,
              latencyMs: Date.now() - attemptStartedAt,
              reason: "malformed_json",
              detail: `failover_to=${candidateModels[idx + 1]}`,
              silentConsole
            });
            break;
          }
          recordOutcome("error", activeModel, totalAttempts, 502, "invalid_ai_response");
          return {
            ok: false,
            statusCode: 502,
            code: "invalid_ai_response",
            traceId,
            error: isEs ? "La IA devolvi\xF3 una respuesta incompleta. Intenta analizar nuevamente en unos segundos." : "A IA retornou uma resposta incompleta. Tente analisar novamente em alguns segundos."
          };
        }
        logAiLifecycleEvent({
          traceId,
          route: "/api/ai/parceiros-sinergia",
          phase: "attempt_success",
          level: "info",
          model: activeModel,
          tier,
          attempt: transientAttempt + 1,
          maxAttempts: maxAttemptsPerModel,
          latencyMs: Date.now() - attemptStartedAt,
          reason: tier === "principal" ? "ok" : "ok_reserva",
          silentConsole
        });
        recordOutcome(
          tier === "principal" ? "primary_success" : "backup_success",
          activeModel,
          totalAttempts,
          200,
          tier === "principal" ? "ok" : "ok_reserva"
        );
        return {
          ok: true,
          traceId,
          usedFallbackModel: tier === "reserva",
          data: {
            ...extracted.data,
            modeloUsado: activeModel,
            analisadoEm: (/* @__PURE__ */ new Date()).toISOString(),
            traceId
          }
        };
      } catch (err) {
        settled = true;
        const classified2 = classifyGeminiError(err);
        lastClassified = classified2;
        logAiLifecycleEvent({
          traceId,
          route: "/api/ai/parceiros-sinergia",
          phase: "attempt_error",
          level: "error",
          model: activeModel,
          tier,
          attempt: transientAttempt + 1,
          maxAttempts: maxAttemptsPerModel,
          latencyMs: Date.now() - attemptStartedAt,
          statusCode: classified2.statusCode,
          reason: classified2.safeReason,
          detail: redactSensitiveAiText(err, 180),
          silentConsole
        });
        if (isGemini4 && classified2.statusCode === 400 && !retriedWithoutThinking) {
          omitThinkingConfig = true;
          retriedWithoutThinking = true;
          logAiLifecycleEvent({
            traceId,
            route: "/api/ai/parceiros-sinergia",
            phase: "thinking_config_retry",
            level: "warn",
            model: activeModel,
            tier,
            statusCode: 400,
            reason: "retry_without_thinking_config",
            silentConsole
          });
          continue;
        }
        const shouldBackoffSameModel = classified2.retryable && classified2.kind !== "timeout" && transientAttempt + 1 < maxAttemptsPerModel && (!hasMoreCandidates || !classified2.isHighDemand);
        if (shouldBackoffSameModel) {
          transientAttempt += 1;
          const delayMs = computeExponentialBackoffMs({
            attempt: transientAttempt,
            baseDelayMs,
            maxDelayMs: 6e3,
            retryAfterMs: classified2.retryAfterMs,
            rng
          });
          logAiLifecycleEvent({
            traceId,
            route: "/api/ai/parceiros-sinergia",
            phase: "retry_backoff",
            level: "warn",
            model: activeModel,
            tier,
            attempt: transientAttempt + 1,
            maxAttempts: maxAttemptsPerModel,
            delayMs,
            statusCode: classified2.statusCode,
            reason: classified2.safeReason,
            silentConsole
          });
          if (delayMs > 0) {
            await sleep(delayMs);
          }
          continue;
        }
        if ((classified2.retryable || classified2.statusCode === 404 || classified2.statusCode === 400 || isGemini4 && classified2.statusCode === 403) && hasMoreCandidates) {
          logAiLifecycleEvent({
            traceId,
            route: "/api/ai/parceiros-sinergia",
            phase: "model_failover",
            level: "warn",
            model: activeModel,
            tier,
            statusCode: classified2.statusCode,
            reason: classified2.safeReason,
            detail: `failover_to=${candidateModels[idx + 1]}`,
            silentConsole
          });
          break;
        }
        idx = candidateModels.length;
        break;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
  }
  if (isLiveExecution) {
    const altResult = await tryAlternativeCloudProviders(totalAttempts);
    if (altResult) return altResult;
  }
  if (allowLocalFallback) {
    return buildLocalFallbackOutcome(lastClassified?.safeReason || "cloud_error_local_fallback", totalAttempts);
  }
  const classified = lastClassified || {
    kind: "temporary",
    isHighDemand: false,
    retryable: true,
    safeReason: "transient_unknown"
  };
  const statusCode = classified.kind === "timeout" ? 504 : classified.statusCode === 429 ? 429 : classified.statusCode === 401 || classified.statusCode === 403 ? 502 : classified.statusCode === 400 ? 400 : 502;
  const isAuthError = classified.statusCode === 401 || classified.statusCode === 403 || classified.safeReason === "auth_api_error";
  const errorMessage = isAuthError ? isEs ? "No fue posible autenticar en el servicio de IA. Verifica la clave configurada en el servidor." : "N\xE3o foi poss\xEDvel autenticar no servi\xE7o de IA. Verifique a chave configurada no servidor." : classified.isHighDemand || statusCode === 429 || statusCode === 504 ? isEs ? "El servicio de IA est\xE1 con alta demanda en este momento. Intenta nuevamente en unos segundos." : "O servi\xE7o de IA est\xE1 com alta demanda no momento. Tente novamente em alguns segundos." : isEs ? "No fue posible completar el an\xE1lisis de sinergia con IA en este momento." : "N\xE3o foi poss\xEDvel concluir a an\xE1lise de sinergia com IA no momento.";
  logAiLifecycleEvent({
    traceId,
    route: "/api/ai/parceiros-sinergia",
    phase: "request_failed",
    level: "error",
    model: candidateModels[candidateModels.length - 1],
    latencyMs: Date.now() - startedAtMs,
    statusCode: classified.statusCode ?? statusCode,
    reason: classified.safeReason,
    silentConsole
  });
  recordOutcome(
    "error",
    candidateModels[candidateModels.length - 1],
    totalAttempts,
    classified.statusCode ?? statusCode,
    classified.safeReason
  );
  return {
    ok: false,
    statusCode,
    code: classified.safeReason,
    traceId,
    error: errorMessage
  };
}

// server/faqLegalService.ts
import { GoogleGenAI as GoogleGenAI3, ThinkingLevel as ThinkingLevel3, Type as Type3 } from "@google/genai";
var LOCAL_FAQ_ENGINE_MODEL = "motor-local-gratuito";
function sanitizeFaqLegalInput(body) {
  const locale = body.locale === "es-CL" ? "es-CL" : "pt-BR";
  const rawQuestion = typeof body.question === "string" ? body.question.trim().replace(/\s+/g, " ") : "";
  if (rawQuestion.length < 4) {
    return {
      ok: false,
      error: locale === "es-CL" ? "Escribe una pregunta de al menos 4 caracteres para consultar la Base Legal." : "Digite uma d\xFAvida com pelo menos 4 caracteres para consultar a Base Legal."
    };
  }
  const question = rawQuestion.slice(0, 420);
  const rawSources = Array.isArray(body.legalSources) ? body.legalSources : [];
  const seenSourceIds = /* @__PURE__ */ new Set();
  const legalSources = [];
  for (const item of rawSources.slice(0, 32)) {
    if (!item || typeof item !== "object") continue;
    const rec = item;
    const id = typeof rec.id === "string" ? rec.id.trim().slice(0, 128) : "";
    const titulo = typeof rec.titulo === "string" ? rec.titulo.trim().slice(0, 260) : "";
    if (!id || !titulo || seenSourceIds.has(id)) continue;
    seenSourceIds.add(id);
    const statusVigencia = typeof rec.statusVigencia === "string" ? rec.statusVigencia.trim().slice(0, 40) : "Vigente";
    if (statusVigencia === "Revogada") continue;
    const resumoRaw = typeof rec.explicacaoCliente === "string" && rec.explicacaoCliente.trim() || typeof rec.resumoPortugues === "string" && rec.resumoPortugues.trim() || typeof rec.resumo === "string" && rec.resumo.trim() || "";
    legalSources.push({
      id,
      titulo,
      tipo: typeof rec.tipo === "string" ? rec.tipo.trim().slice(0, 60) : "Norma",
      pais: typeof rec.pais === "string" ? rec.pais.trim().slice(0, 40) : "Chile",
      numeroAno: typeof rec.numeroAno === "string" ? rec.numeroAno.trim().slice(0, 100) : "",
      orgaoEmissor: typeof rec.orgaoEmissor === "string" ? rec.orgaoEmissor.trim().slice(0, 160) : "SERMIG",
      artigos: typeof rec.artigos === "string" ? rec.artigos.trim().slice(0, 260) : void 0,
      resumo: resumoRaw.slice(0, 900),
      versao: typeof rec.versao === "string" ? rec.versao.trim().slice(0, 40) : void 0,
      statusVigencia,
      ultimaVerificacao: typeof rec.ultimaVerificacao === "string" ? rec.ultimaVerificacao.trim().slice(0, 40) : void 0,
      linkOficial: typeof rec.linkOficial === "string" ? rec.linkOficial.trim().slice(0, 400) : void 0
    });
  }
  const rawVisas = Array.isArray(body.visaCategories) ? body.visaCategories : [];
  const seenVisaCodes = /* @__PURE__ */ new Set();
  const visaCategories = [];
  for (const item of rawVisas.slice(0, 24)) {
    if (!item || typeof item !== "object") continue;
    const rec = item;
    if (rec.ativo === false) continue;
    const codigo = typeof rec.codigo === "string" ? rec.codigo.trim().slice(0, 24) : "";
    const nomePortugues = typeof rec.nomePortugues === "string" ? rec.nomePortugues.trim().slice(0, 180) : "";
    if (!codigo || !nomePortugues || seenVisaCodes.has(codigo)) continue;
    seenVisaCodes.add(codigo);
    visaCategories.push({
      codigo,
      nomePortugues,
      nomeEspanhol: typeof rec.nomeEspanhol === "string" ? rec.nomeEspanhol.trim().slice(0, 180) : nomePortugues,
      permiteDentroChile: typeof rec.permiteDentroChile === "string" ? rec.permiteDentroChile.trim().slice(0, 30) : "Condicional",
      vigenciaMeses: typeof rec.vigenciaMeses === "number" && Number.isFinite(rec.vigenciaMeses) ? rec.vigenciaMeses : 24,
      levaDefinitiva: Boolean(rec.levaDefinitiva),
      permiteTrabalhar: Boolean(rec.permiteTrabalhar),
      exigeRenda: Boolean(rec.exigeRenda),
      ultimaVerificacao: typeof rec.ultimaVerificacao === "string" ? rec.ultimaVerificacao.trim().slice(0, 40) : void 0
    });
  }
  if (legalSources.length === 0 && visaCategories.length === 0) {
    return {
      ok: false,
      error: locale === "es-CL" ? "La Base Legal interna a\xFAn no est\xE1 cargada para responder consultas." : "A Base Legal interna ainda n\xE3o est\xE1 carregada para responder d\xFAvidas."
    };
  }
  const ultimaRevisaoNormativa = typeof body.ultimaRevisaoNormativa === "string" ? body.ultimaRevisaoNormativa.trim().slice(0, 40) : void 0;
  return {
    ok: true,
    input: {
      question,
      locale,
      legalSources,
      visaCategories,
      ultimaRevisaoNormativa
    }
  };
}
function buildFaqLegalSchema() {
  return {
    type: Type3.OBJECT,
    properties: {
      resposta: { type: Type3.STRING },
      cobertura: { type: Type3.STRING },
      citedSourceIds: {
        type: Type3.ARRAY,
        items: { type: Type3.STRING }
      },
      citedVisaCodes: {
        type: Type3.ARRAY,
        items: { type: Type3.STRING }
      },
      alertaImportante: { type: Type3.STRING },
      proximoPassoSugerido: { type: Type3.STRING }
    },
    required: ["resposta", "cobertura", "citedSourceIds", "citedVisaCodes", "proximoPassoSugerido"]
  };
}
function normalizeCoverage(raw) {
  if (typeof raw === "string") {
    const clean = raw.trim().toLowerCase();
    if (clean === "coberto" || clean === "covered") return "coberto";
    if (clean === "parcial" || clean === "partial") return "parcial";
    if (clean === "fora_da_base" || clean.includes("fora") || clean.includes("fuera")) return "fora_da_base";
  }
  return "parcial";
}
function normalizeNextStep(raw) {
  if (typeof raw === "string") {
    const clean = raw.trim().toLowerCase();
    if (clean === "diagnostico") return "diagnostico";
    if (clean === "atendimento") return "atendimento";
    if (clean === "leitura") return "leitura";
  }
  return "diagnostico";
}
function resolveLatestLegalBaseDate(sources, visas, fallbackDate) {
  const candidates = [];
  if (fallbackDate && /^\d{4}-\d{2}-\d{2}/.test(fallbackDate)) {
    candidates.push(fallbackDate.slice(0, 10));
  }
  for (const src of sources) {
    if (src.ultimaVerificacao && /^\d{4}-\d{2}-\d{2}/.test(src.ultimaVerificacao)) {
      candidates.push(src.ultimaVerificacao.slice(0, 10));
    }
  }
  for (const visa of visas) {
    if (visa.ultimaVerificacao && /^\d{4}-\d{2}-\d{2}/.test(visa.ultimaVerificacao)) {
      candidates.push(visa.ultimaVerificacao.slice(0, 10));
    }
  }
  if (candidates.length === 0) {
    return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  }
  candidates.sort((a, b) => b.localeCompare(a));
  return candidates[0];
}
function normalizeMatchKey(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function unwrapFaqEnvelope(raw) {
  if (typeof raw.resposta === "string") return raw;
  for (const key of ["data", "resultado", "faq", "result"]) {
    const nested = raw[key];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      return nested;
    }
  }
  return raw;
}
function validateAndGroundFaqResponse(rawParsed, input) {
  const parsed = unwrapFaqEnvelope(rawParsed);
  const resposta = typeof parsed.resposta === "string" ? parsed.resposta.trim().slice(0, 1800) : "";
  if (!resposta) {
    return null;
  }
  const sourceMap = new Map(input.legalSources.map((s) => [s.id, s]));
  const sourceByLowerId = new Map(input.legalSources.map((s) => [s.id.toLowerCase(), s]));
  const sourceByNumeroOrTitle = /* @__PURE__ */ new Map();
  for (const s of input.legalSources) {
    if (s.numeroAno) {
      sourceByNumeroOrTitle.set(normalizeMatchKey(s.numeroAno), s);
    }
    sourceByNumeroOrTitle.set(normalizeMatchKey(s.titulo), s);
  }
  const visaMap = new Map(input.visaCategories.map((v) => [v.codigo, v]));
  const visaByLowerCode = new Map(input.visaCategories.map((v) => [v.codigo.toLowerCase(), v]));
  const visaByName = /* @__PURE__ */ new Map();
  for (const v of input.visaCategories) {
    visaByName.set(normalizeMatchKey(v.nomePortugues), v);
    if (v.nomeEspanhol) {
      visaByName.set(normalizeMatchKey(v.nomeEspanhol), v);
    }
  }
  const rawCitedIds = Array.isArray(parsed.citedSourceIds) ? parsed.citedSourceIds : Array.isArray(parsed.cited_source_ids) ? parsed.cited_source_ids : [];
  const seenIds = /* @__PURE__ */ new Set();
  const normasCitadas = [];
  for (const rawId of rawCitedIds) {
    if (typeof rawId !== "string") continue;
    const cleanId = rawId.trim();
    if (!cleanId) continue;
    const src = sourceMap.get(cleanId) ?? sourceByLowerId.get(cleanId.toLowerCase()) ?? sourceByNumeroOrTitle.get(normalizeMatchKey(cleanId));
    if (!src || seenIds.has(src.id)) continue;
    seenIds.add(src.id);
    normasCitadas.push({
      id: src.id,
      titulo: src.titulo,
      numeroAno: src.numeroAno || src.tipo,
      orgaoEmissor: src.orgaoEmissor,
      ultimaVerificacao: src.ultimaVerificacao || input.ultimaRevisaoNormativa || "Vigente",
      statusVigencia: src.statusVigencia,
      linkOficial: src.linkOficial
    });
    if (normasCitadas.length >= 4) break;
  }
  const rawVisaCodes = Array.isArray(parsed.citedVisaCodes) ? parsed.citedVisaCodes : Array.isArray(parsed.cited_visa_codes) ? parsed.cited_visa_codes : [];
  const seenVisaCodes = /* @__PURE__ */ new Set();
  const subcategoriasRelacionadas = [];
  for (const rawCode of rawVisaCodes) {
    if (typeof rawCode !== "string") continue;
    const cleanCode = rawCode.trim();
    if (!cleanCode) continue;
    const visa = visaMap.get(cleanCode) ?? visaByLowerCode.get(cleanCode.toLowerCase()) ?? visaByName.get(normalizeMatchKey(cleanCode));
    if (!visa || seenVisaCodes.has(visa.codigo)) continue;
    seenVisaCodes.add(visa.codigo);
    const label = input.locale === "es-CL" ? visa.nomeEspanhol : visa.nomePortugues;
    subcategoriasRelacionadas.push(`${visa.codigo} \u2014 ${label}`);
    if (subcategoriasRelacionadas.length >= 4) break;
  }
  let cobertura = normalizeCoverage(parsed.cobertura);
  if (cobertura === "coberto" && normasCitadas.length === 0 && subcategoriasRelacionadas.length === 0) {
    cobertura = "parcial";
  }
  const rawAlert = parsed.alertaImportante ?? parsed.alerta_importante;
  const alertaImportante = typeof rawAlert === "string" && rawAlert.trim() ? rawAlert.trim().slice(0, 320) : void 0;
  return {
    resposta,
    cobertura,
    normasCitadas,
    subcategoriasRelacionadas,
    alertaImportante,
    proximoPassoSugerido: normalizeNextStep(
      parsed.proximoPassoSugerido ?? parsed.proximo_passo_sugerido
    ),
    dataBaseLegal: resolveLatestLegalBaseDate(
      input.legalSources,
      input.visaCategories,
      input.ultimaRevisaoNormativa
    )
  };
}
var FAQ_STOPWORDS = /* @__PURE__ */ new Set([
  "a",
  "o",
  "os",
  "as",
  "um",
  "uma",
  "uns",
  "umas",
  "de",
  "da",
  "do",
  "das",
  "dos",
  "em",
  "no",
  "na",
  "nos",
  "nas",
  "para",
  "pra",
  "por",
  "com",
  "sem",
  "que",
  "qual",
  "quais",
  "como",
  "quando",
  "onde",
  "posso",
  "pode",
  "podem",
  "preciso",
  "precisa",
  "precisam",
  "meu",
  "minha",
  "meus",
  "minhas",
  "seu",
  "sua",
  "seus",
  "suas",
  "eu",
  "voce",
  "nos",
  "eles",
  "elas",
  "esta",
  "estar",
  "estou",
  "estando",
  "ja",
  "se",
  "ou",
  "e",
  "ao",
  "aos",
  "ter",
  "tenho",
  "tem",
  "fazer",
  "pedir",
  "solicitar",
  "el",
  "la",
  "los",
  "las",
  "un",
  "una",
  "unos",
  "unas",
  "del",
  "al",
  "en",
  "con",
  "sin",
  "por",
  "para",
  "que",
  "cual",
  "cuales",
  "como",
  "cuando",
  "donde",
  "puedo",
  "puede",
  "pueden",
  "necesito",
  "necesita",
  "mi",
  "mis",
  "tu",
  "tus",
  "yo",
  "soy",
  "estoy",
  "esta",
  "estan",
  "ya",
  "si",
  "o",
  "y",
  "tener",
  "hacer",
  "visto",
  "visa",
  "chile",
  "brasileiro",
  "brasileiros",
  "brasileno",
  "brasilenos",
  "brasil"
]);
var FAQ_DOMAIN_TOPICS = [
  {
    id: "mercosul",
    triggers: ["mercosul", "mercosur", "acordo", "acuerdo", "177"],
    boostTerms: ["mercosul", "mercosur", "177", "acordo", "acuerdo", "residencia"]
  },
  {
    id: "turista_dentro_chile",
    triggers: ["turista", "dentro", "fronteira", "frontera", "transitoria", "permanencia", "entrar", "consulado", "fora", "fuera"],
    boostTerms: ["fora", "fuera", "dentro", "transitoria", "turista", "21325", "21 325", "177", "consulado", "plataforma"]
  },
  {
    id: "definitiva_prazo",
    triggers: ["definitiva", "permanente", "24", "meses", "tempo", "dura", "duracao", "duracion", "prazo", "plazo", "renovacao", "prorroga", "vigencia", "cuanto", "quanto"],
    boostTerms: ["definitiva", "permanente", "temporal", "24", "prorroga", "renovacao", "vigencia", "21325", "21 325"]
  },
  {
    id: "apostila_docs",
    triggers: ["apostila", "apostilla", "haia", "haya", "antecedentes", "policia", "federal", "certidao", "certificado", "traducao", "traduccion", "juramentada", "documento", "documentos", "60", "passaporte", "pasaporte"],
    boostTerms: ["apostila", "apostilla", "haia", "haya", "antecedentes", "certidao", "traducao", "documento", "cnj", "policia"]
  },
  {
    id: "trabalho_nomade",
    triggers: ["trabalho", "trabalhar", "trabajar", "trabajo", "emprego", "empleo", "contrato", "autonomo", "freelancer", "nomade", "nomada", "digital", "remoto", "empresa", "empreender", "emprender", "spa", "investidor", "inversionista"],
    boostTerms: ["trabalho", "trabajo", "laboral", "remunerada", "atividade", "licita", "autonomo", "empreender", "inversion", "mercosul"]
  },
  {
    id: "familia",
    triggers: ["familia", "conjuge", "conyuge", "esposa", "marido", "casamento", "matrimonio", "filho", "filhos", "hijo", "hijos", "menor", "menores", "reunificacao", "reunificacion", "dependente", "dependiente", "uniao", "estavel"],
    boostTerms: ["familia", "reunificacao", "reunificacion", "vinculo", "dependente", "conjuge", "filho"]
  },
  {
    id: "estudo",
    triggers: ["estudo", "estudar", "estudios", "estudiar", "estudante", "estudiante", "universidade", "universidad", "faculdade", "pos", "postgrado", "mestrado", "doutorado", "graduacao"],
    boostTerms: ["estudante", "estudiante", "estudo", "estudios", "educacao", "academico"]
  },
  {
    id: "renda_aposentado",
    triggers: ["renda", "rentista", "aposentado", "aposentadoria", "jubilado", "jubilacion", "passiva", "pasiva", "financeiro", "salario", "comprovar"],
    boostTerms: ["renda", "rentista", "aposentado", "jubilado", "subsistencia", "financeira"]
  },
  {
    id: "rut_pos_chegada",
    triggers: ["rut", "run", "cedula", "carnet", "estampado", "pdi", "registro", "civil", "sermig", "clave", "unica", "multa", "irregular"],
    boostTerms: ["rut", "cedula", "estampado", "pdi", "registro", "civil", "sermig", "multa", "sancion"]
  }
];
function tokenizeFaqText(raw) {
  return normalizeMatchKey(raw).split(/\s+/).filter((token) => token.length >= 2 && !FAQ_STOPWORDS.has(token));
}
function tokenMatches(needle, haystack) {
  const words = haystack.split(" ");
  const needleWords = needle.split(" ");
  if (needleWords.length > 1) {
    return ` ${haystack} `.includes(` ${needle} `);
  }
  if (needle.length <= 4) {
    return words.includes(needle);
  }
  const stem = needle.length >= 6 ? needle.slice(0, needle.length - 1) : needle;
  return words.some((w) => w === needle || w.startsWith(needle) || stem.length >= 5 && w.startsWith(stem));
}
function buildLocalFaqLegalAnswer(input) {
  const isEs = input.locale === "es-CL";
  const normalizedQ = normalizeMatchKey(input.question);
  const qTokens = tokenizeFaqText(input.question);
  const activeTopics = /* @__PURE__ */ new Set();
  const expandedTerms = new Set(qTokens);
  for (const topic of FAQ_DOMAIN_TOPICS) {
    if (topic.triggers.some((trig) => tokenMatches(trig, normalizedQ))) {
      activeTopics.add(topic.id);
      for (const b of topic.boostTerms) {
        expandedTerms.add(b);
      }
    }
  }
  const scoredSources = input.legalSources.map((src) => {
    const titleNorm = normalizeMatchKey(`${src.titulo} ${src.numeroAno} ${src.artigos || ""}`);
    const bodyNorm = normalizeMatchKey(`${src.resumo} ${src.orgaoEmissor} ${src.tipo} ${src.pais}`);
    const fullNorm = `${titleNorm} ${bodyNorm}`;
    let score = 0;
    for (const tok of qTokens) {
      if (tokenMatches(tok, titleNorm)) score += 6;
      else if (tokenMatches(tok, bodyNorm)) score += 3;
    }
    for (const term of expandedTerms) {
      if (qTokens.includes(term)) continue;
      if (tokenMatches(term, titleNorm)) score += 3;
      else if (tokenMatches(term, bodyNorm)) score += 1.5;
    }
    if (activeTopics.has("mercosul") && /mercosul|mercosur|177/.test(fullNorm)) score += 8;
    if (activeTopics.has("turista_dentro_chile") && /fora do chile|fuera de chile|21 325|21325|177|transitoria/.test(fullNorm)) score += 6;
    if (activeTopics.has("apostila_docs") && /apostil|haia|haya|antecedente|traduc|cnj/.test(fullNorm)) score += 8;
    if (activeTopics.has("definitiva_prazo") && /definitiv|permanen|24|prorroga|temporal/.test(fullNorm)) score += 6;
    if (activeTopics.has("rut_pos_chegada") && /rut|cedula|pdi|estampado|registro civil|sermig/.test(fullNorm)) score += 6;
    return { src, score };
  }).filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score);
  const scoredVisas = input.visaCategories.map((visa) => {
    const nameNorm = normalizeMatchKey(`${visa.codigo} ${visa.nomePortugues} ${visa.nomeEspanhol}`);
    let score = 0;
    for (const tok of qTokens) {
      if (tokenMatches(tok, nameNorm)) score += 7;
    }
    for (const term of expandedTerms) {
      if (qTokens.includes(term)) continue;
      if (tokenMatches(term, nameNorm)) score += 2.5;
    }
    if (activeTopics.has("mercosul") && /mercosul|mercosur/.test(nameNorm)) score += 10;
    if (activeTopics.has("trabalho_nomade") && visa.permiteTrabalhar) score += 3;
    if (activeTopics.has("trabalho_nomade") && /trabalh|laboral|nomad|autonom|atividades|actividades|empreend|invest/.test(nameNorm)) score += 7;
    if (activeTopics.has("estudo") && /estud/.test(nameNorm)) score += 10;
    if (activeTopics.has("familia") && /famil|reunif|vincul/.test(nameNorm)) score += 10;
    if (activeTopics.has("renda_aposentado") && (visa.exigeRenda || /aposent|jubil|rentist|renda/.test(nameNorm))) score += 8;
    if (activeTopics.has("definitiva_prazo") && visa.levaDefinitiva) score += 2;
    if (activeTopics.has("turista_dentro_chile") && visa.permiteDentroChile) score += 2;
    return { visa, score };
  }).filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score);
  const topSources = scoredSources.slice(0, 3).map((e) => e.src);
  const topVisas = scoredVisas.slice(0, 3).map((e) => e.visa);
  const bestScore = Math.max(scoredSources[0]?.score ?? 0, scoredVisas[0]?.score ?? 0);
  const normasCitadas = topSources.map((src) => ({
    id: src.id,
    titulo: src.titulo,
    numeroAno: src.numeroAno || src.tipo,
    orgaoEmissor: src.orgaoEmissor,
    ultimaVerificacao: src.ultimaVerificacao || input.ultimaRevisaoNormativa || "Vigente",
    statusVigencia: src.statusVigencia,
    linkOficial: src.linkOficial
  }));
  const subcategoriasRelacionadas = topVisas.map((visa) => {
    const label = isEs ? visa.nomeEspanhol : visa.nomePortugues;
    return `${visa.codigo} \u2014 ${label}`;
  });
  const dataBaseLegal = resolveLatestLegalBaseDate(
    input.legalSources,
    input.visaCategories,
    input.ultimaRevisaoNormativa
  );
  if (topSources.length === 0 && topVisas.length === 0) {
    return {
      resposta: isEs ? "Este tema espec\xEDfico no figura de manera directa en las normas resumidas de nuestra Base Legal interna actual. Para evitar interpretaciones imprecisas, te recomendamos realizar el Diagn\xF3stico Gratuito o validar tu situaci\xF3n directamente con nuestro equipo consultor." : "Este tema espec\xEDfico n\xE3o consta de forma direta nas normas resumidas da nossa Base Legal interna atual. Para evitar interpreta\xE7\xF5es imprecisas, recomendamos realizar o Diagn\xF3stico Gratuito ou validar sua situa\xE7\xE3o diretamente com nossa equipe consultora.",
      cobertura: "fora_da_base",
      normasCitadas: [],
      subcategoriasRelacionadas: [],
      alertaImportante: isEs ? "Las reglas del SERMIG pueden variar seg\xFAn historial migratorio, plazos vigentes y subcategor\xEDa aplicable." : "As exig\xEAncias do SERMIG podem variar conforme hist\xF3rico migrat\xF3rio, prazos vigentes e subcategoria aplic\xE1vel.",
      proximoPassoSugerido: "atendimento",
      dataBaseLegal
    };
  }
  const sentences = [];
  const primarySrc = topSources[0];
  if (primarySrc) {
    const refLabel = primarySrc.numeroAno ? `${primarySrc.titulo} (${primarySrc.numeroAno})` : primarySrc.titulo;
    const cleanResumo = primarySrc.resumo.trim().replace(/\s+/g, " ");
    if (cleanResumo) {
      const normalizedResumo = /[.!?]$/.test(cleanResumo) ? cleanResumo : `${cleanResumo}.`;
      sentences.push(
        isEs ? `Seg\xFAn nuestra Base Legal interna (${refLabel}): ${normalizedResumo}` : `Conforme nossa Base Legal interna (${refLabel}): ${normalizedResumo}`
      );
    } else {
      sentences.push(
        isEs ? `La referencia aplicable en nuestra Base Legal es ${refLabel}, emitida por ${primarySrc.orgaoEmissor}.` : `A refer\xEAncia aplic\xE1vel em nossa Base Legal \xE9 ${refLabel}, emitida por ${primarySrc.orgaoEmissor}.`
      );
    }
  }
  if (topSources.length > 1 && scoredSources[1].score >= 6) {
    const secondSrc = topSources[1];
    const secondResumo = secondSrc.resumo.trim().replace(/\s+/g, " ");
    if (secondResumo) {
      const ref2 = secondSrc.numeroAno ? `${secondSrc.titulo} (${secondSrc.numeroAno})` : secondSrc.titulo;
      const truncated = secondResumo.length > 220 ? `${secondResumo.slice(0, 217).trim()}...` : secondResumo;
      sentences.push(
        isEs ? `De forma complementaria, ${ref2} se\xF1ala: ${truncated}` : `De forma complementar, ${ref2} estabelece: ${truncated}`
      );
    }
  }
  const primaryVisa = topVisas[0];
  if (primaryVisa) {
    const visaName = isEs ? primaryVisa.nomeEspanhol : primaryVisa.nomePortugues;
    const insideNorm = normalizeMatchKey(primaryVisa.permiteDentroChile);
    const allowsInsideText = insideNorm === "nao" || insideNorm === "no" ? isEs ? "requiere solicitud inicial fuera de Chile (plataforma SERMIG)" : "exige protocolo inicial fora do Chile (plataforma SERMIG)" : insideNorm === "sim" || insideNorm === "si" ? isEs ? "admite solicitud dentro de Chile seg\xFAn requisitos vigentes" : "admite pedido dentro do Chile conforme requisitos vigentes" : isEs ? "depende de excepciones o condiciones espec\xEDficas para tramitar dentro de Chile" : "depende de exce\xE7\xF5es ou condi\xE7\xF5es espec\xEDficas para protocolo dentro do Chile";
    const workText = primaryVisa.permiteTrabalhar ? isEs ? "permite realizar actividades remuneradas" : "permite exercer atividade remunerada" : isEs ? "no habilita trabajo remunerado por defecto" : "n\xE3o habilita trabalho remunerado por padr\xE3o";
    const definitivaText = primaryVisa.levaDefinitiva ? isEs ? "habilita postular a Residencia Definitiva cumpliendo el plazo legal" : "permite evoluir para Resid\xEAncia Definitiva cumprido o prazo legal" : isEs ? "no conduce directamente a Residencia Definitiva" : "n\xE3o conduz diretamente \xE0 Resid\xEAncia Definitiva";
    const incomeText = primaryVisa.exigeRenda ? isEs ? " y exige acreditaci\xF3n de ingresos o sustento econ\xF3mico" : " e exige comprova\xE7\xE3o de renda ou sustento econ\xF4mico" : "";
    sentences.push(
      isEs ? `En la subcategor\xEDa ${visaName} (${primaryVisa.codigo}): vigencia referencial de ${primaryVisa.vigenciaMeses} meses, ${allowsInsideText}, ${workText} y ${definitivaText}${incomeText}.` : `Na subcategoria ${visaName} (${primaryVisa.codigo}): vig\xEAncia referencial de ${primaryVisa.vigenciaMeses} meses, ${allowsInsideText}, ${workText} e ${definitivaText}${incomeText}.`
    );
  }
  let alertaImportante;
  if (activeTopics.has("turista_dentro_chile") && primaryVisa && /^n[aã]o|^no/i.test(primaryVisa.permiteDentroChile)) {
    alertaImportante = isEs ? "Atenci\xF3n: ingresar como turista sin validar la regla de solicitud fuera de Chile puede obligarte a salir del pa\xEDs para iniciar el tr\xE1mite. Confirma tu ruta antes de viajar." : "Aten\xE7\xE3o: entrar como turista sem validar a regra de pedido fora do Chile pode exigir sa\xEDda do pa\xEDs para protocolar a resid\xEAncia. Confirme sua rota antes de viajar.";
  } else if (activeTopics.has("apostila_docs")) {
    alertaImportante = isEs ? "Recuerda verificar la vigencia de los antecedentes (frecuentemente 60 d\xEDas corridos desde la emisi\xF3n) antes de apostillar o protocolar en el SERMIG." : "Lembre-se de respeitar a janela de validade dos antecedentes criminais (em regra 60 dias da emiss\xE3o) antes de apostilar e protocolar no SERMIG.";
  } else {
    alertaImportante = isEs ? "Orientaci\xF3n generada sobre nuestra Base Legal interna verificada (SERMIG/BCN). La aprobaci\xF3n final depende siempre del an\xE1lisis oficial del SERMIG." : "Orienta\xE7\xE3o gerada sobre a nossa Base Legal interna verificada (SERMIG/BCN). A aprova\xE7\xE3o final depende sempre da an\xE1lise oficial do SERMIG.";
  }
  const cobertura = bestScore >= 7 ? "coberto" : "parcial";
  const proximoPassoSugerido = activeTopics.has("rut_pos_chegada") && /multa|irregular/.test(normalizedQ) ? "atendimento" : cobertura === "coberto" ? "diagnostico" : "atendimento";
  return {
    resposta: sentences.join("\n\n"),
    cobertura,
    normasCitadas,
    subcategoriasRelacionadas,
    alertaImportante,
    proximoPassoSugerido,
    dataBaseLegal
  };
}
async function answerFaqFromLegalBase(options) {
  const { input } = options;
  const isEs = input.locale === "es-CL";
  const isLiveExecution = !options.generateFn;
  const allowLocalFallback = options.allowLocalFallback ?? isLiveExecution;
  const shouldRecordTelemetry = options.recordTelemetry ?? isLiveExecution;
  const silentConsole = !isLiveExecution;
  const traceId = createAiTraceId();
  const startedAtMs = Date.now();
  const sleep = options.sleepFn ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const rng = options.rngFn ?? Math.random;
  const maxAttemptsPerModel = Math.max(1, Math.min(4, options.maxAttemptsPerModel ?? 2));
  const baseDelayMs = options.baseDelayMs ?? (isLiveExecution ? 600 : 0);
  const model = resolveGeminiModelFromEnv(
    options.model ?? process.env.GEMINI_MODEL_PRIMARY,
    DEFAULT_GEMINI_PRIMARY_MODEL
  );
  const timeoutMs = Math.max(2e3, Math.min(5e4, options.timeoutMs ?? 3e4));
  const fallbackModel = resolveGeminiModelFromEnv(
    options.fallbackModel ?? process.env.GEMINI_MODEL_FALLBACK,
    DEFAULT_GEMINI_FALLBACK_MODEL
  );
  logAiLifecycleEvent({
    traceId,
    route: "/api/ai/faq",
    phase: "request_start",
    level: "info",
    model,
    detail: `backup=${fallbackModel} timeoutMs=${timeoutMs} maxAttemptsPerModel=${maxAttemptsPerModel}`,
    silentConsole
  });
  const recordOutcome = (outcome, usedModel, attempts, statusCode2, reason) => {
    if (!shouldRecordTelemetry) return;
    recordAiCallOutcome({
      route: "/api/ai/faq",
      traceId,
      outcome,
      model: usedModel,
      latencyMs: Date.now() - startedAtMs,
      attempts,
      statusCode: statusCode2,
      reason
    });
  };
  const languageDirective = isEs ? "Responde EXCLUSIVAMENTE en espa\xF1ol de Chile (es-CL), de forma clara, ejecutiva y directa." : "Responda EXCLUSIVAMENTE em portugu\xEAs do Brasil (pt-BR), em linguagem clara, executiva e direta.";
  const systemInstruction = [
    "Voc\xEA \xE9 o Assistente Jur\xEDdico-Informativo da D&M Integra Chile respons\xE1vel pelo FAQ Inteligente da p\xE1gina inicial.",
    languageDirective,
    "MODO ESTRITO \u2014 BASE LEGAL INTERNA EXCLUSIVA:",
    '1. Responda APENAS utilizando as normas em "legalSources" e subcategorias em "visaCategories" enviadas no JSON de entrada. \xC9 PROIBIDO usar conhecimento externo, suposi\xE7\xF5es ou citar leis/valores que n\xE3o constem no JSON recebido.',
    '2. Cite no array "citedSourceIds" somente os IDs exatos presentes em "legalSources" usados na resposta.',
    '3. Cite no array "citedVisaCodes" somente os c\xF3digos exatos presentes em "visaCategories" relevantes \xE0 pergunta.',
    '4. Defina "cobertura" como:',
    '   - "coberto": a d\xFAvida \xE9 respondida diretamente pelas normas/subcategorias internas fornecidas.',
    '   - "parcial": h\xE1 base geral nas normas internas, mas depende de an\xE1lise individual do caso.',
    '   - "fora_da_base": o tema perguntado n\xE3o est\xE1 coberto nas normas internas fornecidas (explique com transpar\xEAncia que o tema n\xE3o consta na Base Legal interna atual e recomende valida\xE7\xE3o com a equipe ou Diagn\xF3stico).',
    '5. Defina "proximoPassoSugerido" como "diagnostico", "atendimento" ou "leitura".',
    "6. Seja objetivo (entre 2 e 5 frases na resposta) e nunca garanta aprova\xE7\xE3o de visto pelo SERMIG."
  ].join("\n");
  const contents = JSON.stringify({
    question: input.question,
    ultimaRevisaoNormativa: input.ultimaRevisaoNormativa || "",
    legalSources: input.legalSources,
    visaCategories: input.visaCategories
  });
  const buildLocalFallbackOutcome = (reason, attemptsSoFar) => {
    const localData = buildLocalFaqLegalAnswer(input);
    logAiLifecycleEvent({
      traceId,
      route: "/api/ai/faq",
      phase: "fallback_rules",
      level: "info",
      model: LOCAL_FAQ_ENGINE_MODEL,
      tier: "regras",
      latencyMs: Date.now() - startedAtMs,
      statusCode: 200,
      reason,
      silentConsole
    });
    recordOutcome("fallback_rules", LOCAL_FAQ_ENGINE_MODEL, attemptsSoFar, 200, reason);
    return {
      ok: true,
      traceId,
      usedFallbackModel: true,
      localFallback: true,
      data: {
        ...localData,
        modeloUsado: LOCAL_FAQ_ENGINE_MODEL,
        respondidoEm: (/* @__PURE__ */ new Date()).toISOString(),
        traceId
      }
    };
  };
  const tryAlternativeCloudProviders = async (attemptsSoFar) => {
    if (!isLiveExecution) return null;
    const altProviders = resolveAlternativeAiProvidersFromEnv();
    for (const provider of altProviders) {
      const altStart = Date.now();
      const altResp = await callOpenAiCompatibleProvider({
        provider,
        systemInstruction,
        responseSchema: buildFaqLegalSchema(),
        contents,
        validateJson: (parsed) => validateAndGroundFaqResponse(parsed, input),
        timeoutMs: Math.min(timeoutMs, 18e3)
      });
      if (altResp.ok) {
        logAiLifecycleEvent({
          traceId,
          route: "/api/ai/faq",
          phase: "attempt_success",
          level: "info",
          model: provider.model,
          tier: "reserva",
          latencyMs: Date.now() - altStart,
          reason: `alt_${provider.id}_ok`,
          silentConsole
        });
        recordOutcome("alt_provider_success", provider.model, attemptsSoFar + 1, 200, `alt_${provider.id}_ok`);
        return {
          ok: true,
          traceId,
          usedFallbackModel: true,
          localFallback: false,
          data: {
            ...altResp.data,
            modeloUsado: provider.model,
            respondidoEm: (/* @__PURE__ */ new Date()).toISOString(),
            traceId
          }
        };
      }
      logAiLifecycleEvent({
        traceId,
        route: "/api/ai/faq",
        phase: "attempt_error",
        level: "warn",
        model: provider.model,
        tier: "reserva",
        latencyMs: Date.now() - altStart,
        reason: altResp.reason,
        silentConsole
      });
    }
    return null;
  };
  let generateFn = options.generateFn;
  if (!generateFn) {
    const apiKey = normalizeGeminiApiKey(options.apiKey ?? resolveGeminiApiKeyFromEnv());
    if (!apiKey) {
      const altResult = await tryAlternativeCloudProviders(0);
      if (altResult) return altResult;
      if (allowLocalFallback) {
        return buildLocalFallbackOutcome("missing_api_key_local_rules", 0);
      }
      logAiLifecycleEvent({
        traceId,
        route: "/api/ai/faq",
        phase: "request_failed",
        level: "warn",
        model,
        statusCode: 503,
        reason: "missing_api_key",
        silentConsole
      });
      recordOutcome("error", model, 0, 503, "missing_api_key");
      return {
        ok: false,
        statusCode: 503,
        code: "missing_api_key",
        traceId,
        error: isEs ? "El asistente de Base Legal a\xFAn no tiene clave configurada en el servidor." : "O assistente da Base Legal ainda n\xE3o possui chave configurada no servidor."
      };
    }
    const ai = new GoogleGenAI3({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
    generateFn = (args) => ai.models.generateContent({
      model: args.model,
      contents: args.contents,
      config: args.config
    });
  }
  const candidateModels = fallbackModel && fallbackModel !== model ? [model, fallbackModel] : [model];
  const invokeModelOnce = async (activeModel, attemptTimeoutMs, includeThinkingConfig) => {
    const controller = new AbortController();
    let timer;
    let settled = false;
    try {
      const timeoutPromise = new Promise((_resolve, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error(`Timeout after ${attemptTimeoutMs}ms`));
        }, attemptTimeoutMs);
      });
      const callPromise = generateFn({
        model: activeModel,
        contents,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: buildFaqLegalSchema(),
          ...includeThinkingConfig ? { thinkingConfig: { thinkingLevel: ThinkingLevel3.LOW } } : {},
          abortSignal: controller.signal
        }
      });
      callPromise.catch((lateErr) => {
        if (settled) {
          logAiLifecycleEvent({
            traceId,
            route: "/api/ai/faq",
            phase: "late_promise_rejection",
            level: "warn",
            model: activeModel,
            reason: "late_rejection_after_timeout",
            detail: lateErr,
            silentConsole
          });
        }
      });
      const res = await Promise.race([callPromise, timeoutPromise]);
      settled = true;
      return res;
    } catch (err) {
      settled = true;
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
  let lastClassified = null;
  let lastMalformed = false;
  let totalAttempts = 0;
  for (let idx = 0; idx < candidateModels.length; idx += 1) {
    const activeModel = candidateModels[idx];
    const tier = idx === 0 ? "principal" : "reserva";
    const hasMoreCandidates = idx + 1 < candidateModels.length;
    const isGemini4 = /^gemini-4-/i.test(activeModel);
    const attemptTimeoutMs = hasMoreCandidates && isLiveExecution ? Math.min(timeoutMs, 2e4) : timeoutMs;
    let includeThinkingConfig = isGemini4;
    let retriedWithoutThinking = false;
    let retriedMalformedJson = false;
    let transientAttempt = 0;
    while (true) {
      totalAttempts += 1;
      const attemptStartedAt = Date.now();
      logAiLifecycleEvent({
        traceId,
        route: "/api/ai/faq",
        phase: "attempt_start",
        level: "info",
        model: activeModel,
        tier,
        attempt: transientAttempt + 1,
        maxAttempts: maxAttemptsPerModel,
        silentConsole
      });
      try {
        const response = await invokeModelOnce(activeModel, attemptTimeoutMs, includeThinkingConfig);
        const extracted = extractAndValidateJson(
          response,
          (parsed) => validateAndGroundFaqResponse(parsed, input)
        );
        if (!extracted.ok) {
          if (extracted.blocked) {
            logAiLifecycleEvent({
              traceId,
              route: "/api/ai/faq",
              phase: "request_failed",
              level: "warn",
              model: activeModel,
              tier,
              latencyMs: Date.now() - attemptStartedAt,
              statusCode: 400,
              reason: "response_blocked",
              silentConsole
            });
            recordOutcome("error", activeModel, totalAttempts, 400, "response_blocked");
            return {
              ok: false,
              statusCode: 400,
              code: "response_blocked",
              traceId,
              error: isEs ? "La consulta fue bloqueada por filtros de seguridad. Reformula tu pregunta." : "A consulta foi bloqueada pelos filtros de seguran\xE7a. Reformule sua pergunta."
            };
          }
          lastMalformed = true;
          if (!retriedMalformedJson && isLiveExecution) {
            retriedMalformedJson = true;
            logAiLifecycleEvent({
              traceId,
              route: "/api/ai/faq",
              phase: "malformed_json_retry",
              level: "warn",
              model: activeModel,
              tier,
              latencyMs: Date.now() - attemptStartedAt,
              reason: "malformed_json",
              silentConsole
            });
            continue;
          }
          if (hasMoreCandidates) {
            logAiLifecycleEvent({
              traceId,
              route: "/api/ai/faq",
              phase: "model_failover",
              level: "warn",
              model: activeModel,
              tier,
              latencyMs: Date.now() - attemptStartedAt,
              reason: "malformed_json",
              detail: `failover_to=${candidateModels[idx + 1]}`,
              silentConsole
            });
            break;
          }
          recordOutcome("error", activeModel, totalAttempts, 502, "invalid_ai_response");
          return {
            ok: false,
            statusCode: 502,
            code: "invalid_ai_response",
            traceId,
            error: isEs ? "No fue posible estructurar la respuesta de la Base Legal. Intenta nuevamente." : "N\xE3o foi poss\xEDvel estruturar a resposta da Base Legal. Tente novamente."
          };
        }
        logAiLifecycleEvent({
          traceId,
          route: "/api/ai/faq",
          phase: "attempt_success",
          level: "info",
          model: activeModel,
          tier,
          attempt: transientAttempt + 1,
          maxAttempts: maxAttemptsPerModel,
          latencyMs: Date.now() - attemptStartedAt,
          reason: tier === "principal" ? "ok" : "ok_reserva",
          silentConsole
        });
        recordOutcome(
          tier === "principal" ? "primary_success" : "backup_success",
          activeModel,
          totalAttempts,
          200,
          tier === "principal" ? "ok" : "ok_reserva"
        );
        return {
          ok: true,
          traceId,
          usedFallbackModel: tier === "reserva",
          data: {
            ...extracted.data,
            modeloUsado: activeModel,
            respondidoEm: (/* @__PURE__ */ new Date()).toISOString(),
            traceId
          }
        };
      } catch (err) {
        const classified2 = classifyGeminiError(err);
        lastClassified = classified2;
        logAiLifecycleEvent({
          traceId,
          route: "/api/ai/faq",
          phase: "attempt_error",
          level: "error",
          model: activeModel,
          tier,
          attempt: transientAttempt + 1,
          maxAttempts: maxAttemptsPerModel,
          latencyMs: Date.now() - attemptStartedAt,
          statusCode: classified2.statusCode,
          reason: classified2.safeReason,
          detail: redactSensitiveAiText(err, 180),
          silentConsole
        });
        if (classified2.statusCode === 400 && includeThinkingConfig && !retriedWithoutThinking) {
          retriedWithoutThinking = true;
          includeThinkingConfig = false;
          logAiLifecycleEvent({
            traceId,
            route: "/api/ai/faq",
            phase: "thinking_config_retry",
            level: "warn",
            model: activeModel,
            tier,
            statusCode: 400,
            reason: "retry_without_thinking_config",
            silentConsole
          });
          continue;
        }
        const shouldBackoffSameModel = classified2.retryable && classified2.kind !== "timeout" && transientAttempt + 1 < maxAttemptsPerModel && (!hasMoreCandidates || !classified2.isHighDemand);
        if (shouldBackoffSameModel) {
          transientAttempt += 1;
          const delayMs = computeExponentialBackoffMs({
            attempt: transientAttempt,
            baseDelayMs,
            maxDelayMs: 6e3,
            retryAfterMs: classified2.retryAfterMs,
            rng
          });
          logAiLifecycleEvent({
            traceId,
            route: "/api/ai/faq",
            phase: "retry_backoff",
            level: "warn",
            model: activeModel,
            tier,
            attempt: transientAttempt + 1,
            maxAttempts: maxAttemptsPerModel,
            delayMs,
            statusCode: classified2.statusCode,
            reason: classified2.safeReason,
            silentConsole
          });
          if (delayMs > 0) {
            await sleep(delayMs);
          }
          continue;
        }
        if ((classified2.retryable || classified2.statusCode === 404 || classified2.statusCode === 400 || isGemini4 && classified2.statusCode === 403) && hasMoreCandidates) {
          logAiLifecycleEvent({
            traceId,
            route: "/api/ai/faq",
            phase: "model_failover",
            level: "warn",
            model: activeModel,
            tier,
            statusCode: classified2.statusCode,
            reason: classified2.safeReason,
            detail: `failover_to=${candidateModels[idx + 1]}`,
            silentConsole
          });
          break;
        }
        idx = candidateModels.length;
        break;
      }
    }
  }
  if (isLiveExecution) {
    const altResult = await tryAlternativeCloudProviders(totalAttempts);
    if (altResult) return altResult;
  }
  if (allowLocalFallback) {
    const fallbackReason = lastMalformed && !lastClassified ? "invalid_ai_response_local_fallback" : lastClassified?.safeReason || "cloud_error_local_fallback";
    return buildLocalFallbackOutcome(fallbackReason, totalAttempts);
  }
  if (lastMalformed && !lastClassified) {
    logAiLifecycleEvent({
      traceId,
      route: "/api/ai/faq",
      phase: "request_failed",
      level: "error",
      model: candidateModels[candidateModels.length - 1],
      latencyMs: Date.now() - startedAtMs,
      statusCode: 502,
      reason: "invalid_ai_response",
      silentConsole
    });
    recordOutcome("error", candidateModels[candidateModels.length - 1], totalAttempts, 502, "invalid_ai_response");
    return {
      ok: false,
      statusCode: 502,
      code: "invalid_ai_response",
      traceId,
      error: isEs ? "No fue posible estructurar la respuesta de la Base Legal. Intenta nuevamente." : "N\xE3o foi poss\xEDvel estruturar a resposta da Base Legal. Tente novamente."
    };
  }
  const classified = lastClassified || {
    kind: "temporary",
    isHighDemand: false,
    retryable: true,
    safeReason: "transient_unknown"
  };
  const statusCode = classified.kind === "timeout" ? 504 : classified.statusCode === 429 ? 429 : classified.statusCode === 401 || classified.statusCode === 403 ? 502 : classified.statusCode === 400 ? 400 : 502;
  const errorMessage = classified.statusCode === 401 || classified.statusCode === 403 ? isEs ? "Error de autenticaci\xF3n en el servicio de IA en el servidor. Verifica la clave configurada." : "Falha de autentica\xE7\xE3o no servi\xE7o de IA do servidor. Verifique a chave configurada." : classified.isHighDemand || statusCode === 429 || statusCode === 504 ? isEs ? "El asistente de Base Legal est\xE1 con alta demanda. Intenta nuevamente en unos segundos." : "O assistente da Base Legal est\xE1 com alta demanda no momento. Tente novamente em alguns segundos." : isEs ? "No fue posible consultar la Base Legal en este momento." : "N\xE3o foi poss\xEDvel consultar a Base Legal neste momento.";
  logAiLifecycleEvent({
    traceId,
    route: "/api/ai/faq",
    phase: "request_failed",
    level: "error",
    model: candidateModels[candidateModels.length - 1],
    latencyMs: Date.now() - startedAtMs,
    statusCode: classified.statusCode ?? statusCode,
    reason: classified.safeReason,
    silentConsole
  });
  recordOutcome(
    "error",
    candidateModels[candidateModels.length - 1],
    totalAttempts,
    classified.statusCode ?? statusCode,
    classified.safeReason
  );
  return {
    ok: false,
    statusCode,
    code: classified.safeReason,
    traceId,
    error: errorMessage
  };
}

// server/testimonialVideoService.ts
import crypto2 from "node:crypto";
import fs4 from "node:fs";
import path4 from "node:path";
var MAX_TESTIMONIAL_VIDEO_BYTES = 8 * 1024 * 1024;
var ALLOWED_VIDEO_MIMES = /* @__PURE__ */ new Set([
  "video/webm",
  "video/mp4",
  "video/quicktime"
]);
function normalizeVideoMimeType(rawMime) {
  return (rawMime || "").split(";")[0].trim().toLowerCase();
}
function isAllowedTestimonialVideoMime(rawMime) {
  return ALLOWED_VIDEO_MIMES.has(normalizeVideoMimeType(rawMime));
}
function detectVideoContainerByMagicBytes(header, declaredMime) {
  if (!header || header.length < 12) {
    return { ok: false, error: "Arquivo de v\xEDdeo incompleto ou corrompido." };
  }
  const normalizedMime = normalizeVideoMimeType(declaredMime);
  if (!ALLOWED_VIDEO_MIMES.has(normalizedMime)) {
    return {
      ok: false,
      error: "Formato de v\xEDdeo n\xE3o suportado. Grave via webcam ou envie WebM/MP4 at\xE9 8 MB."
    };
  }
  const isEbml = header[0] === 26 && header[1] === 69 && header[2] === 223 && header[3] === 163;
  if (isEbml) {
    return {
      ok: true,
      ext: ".webm",
      canonicalMime: "video/webm"
    };
  }
  const boxType = header.subarray(4, 8).toString("ascii");
  if (boxType === "ftyp") {
    const brand = header.subarray(8, 12).toString("ascii").toLowerCase();
    if (brand === "qt  " || normalizedMime === "video/quicktime") {
      return {
        ok: true,
        ext: ".mov",
        canonicalMime: "video/quicktime"
      };
    }
    return {
      ok: true,
      ext: ".mp4",
      canonicalMime: "video/mp4"
    };
  }
  return {
    ok: false,
    error: "O conte\xFAdo do arquivo n\xE3o corresponde a um v\xEDdeo WebM ou MP4 v\xE1lido."
  };
}
function saveValidatedTestimonialVideo(params) {
  const { buffer, declaredMime, uploadDir } = params;
  if (!buffer || buffer.length === 0) {
    return { ok: false, error: "Nenhum v\xEDdeo foi recebido.", statusCode: 400 };
  }
  if (buffer.length > MAX_TESTIMONIAL_VIDEO_BYTES) {
    return {
      ok: false,
      error: "O v\xEDdeo excede o limite de 8 MB. Grave um depoimento curto de at\xE9 30 segundos.",
      statusCode: 413
    };
  }
  const detected = detectVideoContainerByMagicBytes(buffer.subarray(0, 32), declaredMime);
  if (!detected.ok) {
    return { ok: false, error: detected.error, statusCode: 400 };
  }
  const testimonialsDir = assertPathInsideBaseDir(
    path4.join(uploadDir, "testimonials"),
    uploadDir
  );
  fs4.mkdirSync(testimonialsDir, { recursive: true });
  const randomToken = crypto2.randomBytes(6).toString("hex");
  const filename = `depoimento_${Date.now()}_${randomToken}${detected.ext}`;
  const targetPath = assertPathInsideBaseDir(
    path4.join(testimonialsDir, filename),
    testimonialsDir
  );
  fs4.writeFileSync(targetPath, buffer);
  return {
    ok: true,
    url: `/uploads/testimonials/${filename}`,
    filename,
    mimeType: detected.canonicalMime,
    size: buffer.length
  };
}

// server/explainerVideoService.ts
import crypto3 from "node:crypto";
import fs5 from "node:fs";
import path5 from "node:path";
var MAX_EXPLAINER_VIDEO_BYTES = 25 * 1024 * 1024;
function isAllowedExplainerVideoMime(rawMime) {
  return isAllowedTestimonialVideoMime(rawMime);
}
function saveValidatedExplainerVideo(params) {
  const { buffer, declaredMime, uploadDir } = params;
  if (!buffer || buffer.length === 0) {
    return { ok: false, error: "Nenhum arquivo de v\xEDdeo foi enviado.", statusCode: 400 };
  }
  if (buffer.length > MAX_EXPLAINER_VIDEO_BYTES) {
    return {
      ok: false,
      error: "O v\xEDdeo excede o limite de 25 MB. Comprima ou grave um clipe de at\xE9 90 segundos.",
      statusCode: 413
    };
  }
  const detected = detectVideoContainerByMagicBytes(buffer.subarray(0, 32), declaredMime);
  if (!detected.ok) {
    return { ok: false, error: detected.error, statusCode: 400 };
  }
  const explainersDir = assertPathInsideBaseDir(
    path5.join(uploadDir, "explainers"),
    uploadDir
  );
  fs5.mkdirSync(explainersDir, { recursive: true });
  const randomToken = crypto3.randomBytes(6).toString("hex");
  const filename = `guia_${Date.now()}_${randomToken}${detected.ext}`;
  const targetPath = assertPathInsideBaseDir(
    path5.join(explainersDir, filename),
    explainersDir
  );
  fs5.writeFileSync(targetPath, buffer);
  return {
    ok: true,
    url: `/uploads/explainers/${filename}`,
    filename,
    mimeType: detected.canonicalMime,
    size: buffer.length
  };
}
function deleteValidatedExplainerVideo(params) {
  const safeName = path5.basename(params.filename || "");
  if (!safeName || safeName !== params.filename || safeName.includes("..")) {
    throw new Error("Nome de arquivo de v\xEDdeo inv\xE1lido.");
  }
  const explainersDir = assertPathInsideBaseDir(
    path5.join(params.uploadDir, "explainers"),
    params.uploadDir
  );
  const fullPath = assertPathInsideBaseDir(path5.join(explainersDir, safeName), explainersDir);
  if (!fs5.existsSync(fullPath)) {
    return false;
  }
  fs5.unlinkSync(fullPath);
  return true;
}

// server.ts
var firebaseConfig2 = loadFirebaseServerConfig();
var IS_VERCEL = Boolean(process.env.VERCEL);
var PORT = Number(process.env.PORT || 3e3);
var PROJECT_ID = firebaseConfig2.projectId;
var DATABASE_ID = firebaseConfig2.firestoreDatabaseId || "(default)";
var UPLOAD_DIR = IS_VERCEL ? path6.join(os.tmpdir(), "dm-integra-uploads") : path6.resolve(process.cwd(), "uploads");
try {
  fs6.mkdirSync(UPLOAD_DIR, { recursive: true });
} catch {
}
function getAdminEmails() {
  const raw = process.env.ADMIN_EMAILS || "";
  const list = raw.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  list.push("deivisonjoaquim@gmail.com");
  return new Set(list);
}
var FirebaseCertFetchError = class extends Error {
  constructor(message = "N\xE3o foi poss\xEDvel obter os certificados p\xFAblicos do Firebase Auth.") {
    super(message);
    this.statusCode = 503;
    this.name = "FirebaseCertFetchError";
  }
};
var cachedCerts = null;
async function getFirebasePublicCerts(forceRefresh = false) {
  if (!forceRefresh && cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const certUrl = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6e3);
    try {
      const resp = await fetch(certUrl, { signal: controller.signal });
      if (!resp.ok) {
        lastErr = new Error(`HTTP ${resp.status}`);
        if (resp.status >= 500 && attempt < 2) {
          await new Promise((r) => setTimeout(r, 300 * Math.pow(2, attempt)));
          continue;
        }
        throw new FirebaseCertFetchError();
      }
      const cacheControl = resp.headers.get("cache-control") || "";
      const maxAgeMatch = /max-age=(\d+)/.exec(cacheControl);
      const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1e3 : 3600 * 1e3;
      const certs = await resp.json();
      cachedCerts = { certs, expiresAt: Date.now() + maxAgeMs };
      return certs;
    } catch (err) {
      if (err instanceof FirebaseCertFetchError) throw err;
      lastErr = err;
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 300 * Math.pow(2, attempt)));
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }
  if (cachedCerts && Object.keys(cachedCerts.certs).length > 0) {
    console.warn("[AUTH] Usando cache de certificados Firebase durante instabilidade tempor\xE1ria:", lastErr instanceof Error ? lastErr.message : lastErr);
    return cachedCerts.certs;
  }
  console.error("[AUTH] Falha ao obter certificados p\xFAblicos do Firebase Auth:", lastErr instanceof Error ? lastErr.message : lastErr);
  throw new FirebaseCertFetchError();
}
async function verifyFirebaseIdToken(idToken) {
  const parts = idToken.split(".");
  if (parts.length !== 3) {
    throw new Error("Sess\xE3o inv\xE1lida ou expirada. Fa\xE7a login novamente.");
  }
  const [headerB64, payloadB64, sigB64] = parts;
  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    throw new Error("Sess\xE3o inv\xE1lida ou expirada. Fa\xE7a login novamente.");
  }
  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Sess\xE3o inv\xE1lida ou expirada. Fa\xE7a login novamente.");
  }
  let certs = await getFirebasePublicCerts(false);
  let cert = certs[header.kid];
  if (!cert) {
    certs = await getFirebasePublicCerts(true);
    cert = certs[header.kid];
  }
  if (!cert) {
    throw new Error("Chave de assinatura do token n\xE3o encontrada. Fa\xE7a login novamente.");
  }
  const verifier = crypto4.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = Buffer.from(sigB64, "base64url");
  if (!verifier.verify(cert, signature)) {
    throw new Error("Assinatura do token inv\xE1lida. Fa\xE7a login novamente.");
  }
  const nowSec = Math.floor(Date.now() / 1e3);
  if (payload.aud !== PROJECT_ID) {
    throw new Error("Audi\xEAncia do token incompat\xEDvel.");
  }
  if (payload.iss !== `https://securetoken.google.com/${PROJECT_ID}`) {
    throw new Error("Emissor do token inv\xE1lido.");
  }
  if (!payload.sub || !payload.exp || payload.exp < nowSec - 120) {
    throw new Error("Token expirado ou sem identificador de usu\xE1rio.");
  }
  return {
    uid: payload.sub,
    email: (payload.email || "").toLowerCase(),
    email_verified: Boolean(payload.email_verified),
    name: payload.name,
    picture: payload.picture
  };
}
async function fetchUserRoleFromFirestore(uid, idToken) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/users/${encodeURIComponent(uid)}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6e3);
    try {
      const resp = await fetch(url, {
        headers: { Authorization: `Bearer ${idToken}` },
        signal: controller.signal
      });
      if (!resp.ok) {
        console.warn(`[Auth] Firestore REST lookup users/${uid} retornou HTTP ${resp.status} (tentativa ${attempt + 1}/2).`);
        if (resp.status >= 500 && attempt === 0) {
          await new Promise((r) => setTimeout(r, 250));
          continue;
        }
        return null;
      }
      const doc = await resp.json();
      return {
        role: (doc.fields?.role?.stringValue || "cliente").trim().toLowerCase(),
        status: (doc.fields?.status?.stringValue || "pendente").trim().toLowerCase()
      };
    } catch {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Autentica\xE7\xE3o obrigat\xF3ria. Fa\xE7a login com Google para utilizar este recurso." });
    return;
  }
  const token = authHeader.slice(7).trim();
  try {
    const decoded = await verifyFirebaseIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: "E-mail n\xE3o verificado pela conta Google." });
      return;
    }
    const adminEmails = getAdminEmails();
    const userDoc = await fetchUserRoleFromFirestore(decoded.uid, token);
    const role = adminEmails.has(decoded.email) ? "admin" : userDoc?.role || "cliente";
    const status = adminEmails.has(decoded.email) ? "ativo" : userDoc?.status || "pendente";
    req.authUser = { ...decoded, role, status, rawToken: token };
    next();
  } catch (err) {
    const isTransientCertFailure = err instanceof FirebaseCertFetchError;
    const message = err instanceof Error ? err.message : "Sess\xE3o inv\xE1lida ou expirada.";
    console.warn(`[AUTH] Falha na verifica\xE7\xE3o de token em ${req.path}: ${message}`);
    res.status(isTransientCertFailure ? 503 : 401).json({ error: message });
  }
}
function requireRole(allowed) {
  return (req, res, next) => {
    const role = req.authUser?.role || "";
    const status = req.authUser?.status || "";
    if (status === "inativo") {
      res.status(403).json({ error: "Usu\xE1rio inativo. Contate o administrador." });
      return;
    }
    if (!allowed.includes(role)) {
      res.status(403).json({ error: "Seu papel de acesso n\xE3o possui permiss\xE3o para esta opera\xE7\xE3o." });
      return;
    }
    next();
  };
}
async function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    next();
    return;
  }
  const token = authHeader.slice(7).trim();
  try {
    const decoded = await verifyFirebaseIdToken(token);
    if (decoded.email_verified) {
      const adminEmails = getAdminEmails();
      const userDoc = await fetchUserRoleFromFirestore(decoded.uid, token);
      const role = adminEmails.has(decoded.email) ? "admin" : userDoc?.role || "cliente";
      const status = adminEmails.has(decoded.email) ? "ativo" : userDoc?.status || "pendente";
      req.authUser = { ...decoded, role, status, rawToken: token };
    }
  } catch {
  }
  next();
}
function createBoundedRateLimiter(options) {
  const buckets = /* @__PURE__ */ new Map();
  const maxEntries = options.maxEntries ?? 2e3;
  return (req, res, next) => {
    const key = options.keyFn(req);
    const now = Date.now();
    const limit = typeof options.maxReqs === "function" ? options.maxReqs(req) : options.maxReqs;
    const hits = (buckets.get(key) || []).filter((ts) => now - ts < options.windowMs);
    if (hits.length >= limit) {
      res.status(429).json({ error: options.errorMessage });
      return;
    }
    hits.push(now);
    buckets.set(key, hits);
    if (buckets.size > maxEntries) {
      for (const [bucketKey, timestamps] of buckets.entries()) {
        const fresh = timestamps.filter((ts) => now - ts < options.windowMs);
        if (fresh.length === 0) {
          buckets.delete(bucketKey);
        }
        if (buckets.size <= maxEntries) break;
      }
      while (buckets.size > maxEntries) {
        const oldest = buckets.keys().next().value;
        if (!oldest) break;
        buckets.delete(oldest);
      }
    }
    next();
  };
}
var aiRateLimit = createBoundedRateLimiter({
  windowMs: 5 * 60 * 1e3,
  maxReqs: 25,
  keyFn: (req) => req.authUser?.uid || req.ip || "anon",
  errorMessage: "Limite tempor\xE1rio de requisi\xE7\xF5es de IA atingido. Aguarde alguns minutos."
});
var publicDiagnosticoRateLimit = createBoundedRateLimiter({
  windowMs: 5 * 60 * 1e3,
  maxReqs: (req) => req.authUser?.uid ? 25 : 15,
  keyFn: (req) => req.authUser?.uid ? `uid:${req.authUser.uid}` : `ip:${req.ip || "anon_diag"}`,
  errorMessage: "Limite tempor\xE1rio de requisi\xE7\xF5es de IA atingido. Aguarde alguns minutos."
});
var publicSynergyRateLimit = createBoundedRateLimiter({
  windowMs: 5 * 60 * 1e3,
  maxReqs: 15,
  keyFn: (req) => req.ip || "anon_synergy",
  errorMessage: "Limite tempor\xE1rio de an\xE1lises de sinergia atingido. Aguarde alguns minutos e tente novamente."
});
var publicFaqRateLimit = createBoundedRateLimiter({
  windowMs: 5 * 60 * 1e3,
  maxReqs: 20,
  keyFn: (req) => req.ip || "anon_faq",
  errorMessage: "Limite tempor\xE1rio de consultas ao FAQ Jur\xEDdico atingido. Aguarde alguns minutos e tente novamente."
});
var publicAiStatusRateLimit = createBoundedRateLimiter({
  windowMs: 60 * 1e3,
  maxReqs: 60,
  keyFn: (req) => req.ip || "anon_ai_status",
  errorMessage: "Limite tempor\xE1rio de verifica\xE7\xF5es de status da IA atingido."
});
var testimonialVideoRateLimit = createBoundedRateLimiter({
  windowMs: 15 * 60 * 1e3,
  maxReqs: 6,
  keyFn: (req) => req.ip || "anon_video",
  errorMessage: "Limite tempor\xE1rio de envio de v\xEDdeos atingido. Aguarde alguns minutos e tente novamente."
});
var uploadRateLimit = createBoundedRateLimiter({
  windowMs: 15 * 60 * 1e3,
  maxReqs: 30,
  keyFn: (req) => req.authUser?.uid || req.ip || "anon_upload",
  errorMessage: "Limite tempor\xE1rio de envios de arquivos atingido. Aguarde alguns minutos."
});
var uploadTestimonialVideo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_TESTIMONIAL_VIDEO_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedTestimonialVideoMime(file.mimetype)) {
      cb(new Error("Formato de v\xEDdeo inv\xE1lido. Use WebM ou MP4 de at\xE9 8 MB."));
      return;
    }
    cb(null, true);
  }
});
var uploadExplainerVideo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_EXPLAINER_VIDEO_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedExplainerVideoMime(file.mimetype)) {
      cb(new Error("Formato de v\xEDdeo inv\xE1lido. Envie MP4, WebM ou MOV de at\xE9 25 MB."));
      return;
    }
    cb(null, true);
  }
});
var aiRouteDeps = {
  uploadDir: UPLOAD_DIR,
  projectId: PROJECT_ID,
  databaseId: DATABASE_ID
};
var storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path6.extname(file.originalname).toLowerCase();
    const safeBase = path6.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48);
    cb(null, `${Date.now()}_${safeBase}${ext}`);
  }
});
var upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/svg+xml",
      "image/x-icon",
      "image/vnd.microsoft.icon"
    ];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error("Formato inv\xE1lido. Envie PDF, PNG, JPG, WEBP, SVG ou ICO at\xE9 10 MB."));
      return;
    }
    cb(null, true);
  }
});
function sanitizeSvgContent(raw) {
  let clean = raw;
  let prev = "";
  let passes = 0;
  while (clean !== prev && passes < 5) {
    prev = clean;
    clean = clean.replace(/<(script|foreignObject|iframe|object|embed|animate|set)[\s\S]*?>[\s\S]*?<\/\1>/gi, "").replace(/<(script|foreignObject|iframe|object|embed|animate|set)[^>]*\/?>/gi, "").replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, "").replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, "").replace(/(?:xlink:)?href\s*=\s*(['"]?)\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^'">\s]*\1/gi, "").replace(/javascript:/gi, "").replace(/vbscript:/gi, "");
    passes += 1;
  }
  return clean;
}
var app = express();
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "geolocation=(), payment=()");
  next();
});
app.use((req, res, next) => {
  const acceptEncoding = String(req.headers["accept-encoding"] || "");
  if (IS_VERCEL || !acceptEncoding.includes("gzip") || req.headers["x-ai-progress"] === "1") {
    next();
    return;
  }
  const origJson = res.json.bind(res);
  res.json = ((body) => {
    try {
      const payload = Buffer.from(JSON.stringify(body), "utf8");
      if (payload.length >= 1024 && !res.headersSent) {
        const compressed = zlib.gzipSync(payload, { level: 6 });
        res.setHeader("Content-Encoding", "gzip");
        res.setHeader("Vary", "Accept-Encoding");
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Content-Length", String(compressed.length));
        return res.send(compressed);
      }
    } catch {
    }
    return origJson(body);
  });
  next();
});
app.use(express.json({ limit: "12mb" }));
app.use(
  "/uploads",
  express.static(UPLOAD_DIR, {
    maxAge: "365d",
    setHeaders: (res, filePath) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      if (/\.svg$/i.test(filePath)) {
        res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
      }
      if (/\.(webp|svg|png|jpe?g|ico)$/i.test(filePath)) {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      } else if (/\.(webm|mp4|mov)$/i.test(filePath)) {
        res.setHeader("Cache-Control", "public, max-age=604800");
        res.setHeader("Content-Disposition", "inline");
      }
    }
  })
);
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
});
app.get("/sitemap.xml", (req, res) => {
  const forwardedProto = (req.get("x-forwarded-proto") || req.protocol || "https").split(",")[0].trim();
  const host = (req.get("x-forwarded-host") || req.get("host") || "dmintegrachile.com").split(",")[0].trim();
  const safeBase = `${forwardedProto === "http" || forwardedProto === "https" ? forwardedProto : "https"}://${host.replace(/[^\w.:-]/g, "")}`;
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const publicRoutes = [
    { path: "/", changefreq: "weekly", priority: "1.0" },
    { path: "/diagnostico", changefreq: "weekly", priority: "0.95" },
    { path: "/ferramentas", changefreq: "weekly", priority: "0.95" },
    { path: "/quem-somos", changefreq: "monthly", priority: "0.8" },
    { path: "/videos", changefreq: "weekly", priority: "0.8" },
    { path: "/parceiros", changefreq: "weekly", priority: "0.8" },
    { path: "/seja-parceiro", changefreq: "monthly", priority: "0.75" },
    { path: "/acompanhar", changefreq: "monthly", priority: "0.7" }
  ];
  const urlsXml = publicRoutes.map(
    (r) => `  <url>
    <loc>${safeBase}${r.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  ).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}
</urlset>
`;
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.status(200).send(xml);
});
var FALLBACK_CHILE_INDICATORS = {
  brlToClp: 186,
  clpToBrl: Number((1 / 186).toFixed(6)),
  clp1000ToBrl: Number((1e3 / 186).toFixed(2)),
  ufClp: 39500,
  usdClp: 1020,
  usdBrl: 5.55,
  changePct: null,
  provider: "Refer\xEAncia base 2026",
  isLive: false,
  sources: ["Refer\xEAncia base 2026"],
  marketDate: null
};
var chileIndicatorsCache = null;
var lastForcedIndicatorRefreshMs = 0;
var INDICATORS_CACHE_TTL_MS = 10 * 60 * 1e3;
var INDICATORS_REFRESH_COOLDOWN_MS = 15 * 1e3;
function isValidNumberInRange(val, min, max) {
  return typeof val === "number" && Number.isFinite(val) && val >= min && val <= max;
}
function parseNumericStringInRange(val, min, max) {
  const num = typeof val === "number" ? val : typeof val === "string" ? Number(val.replace(",", ".")) : NaN;
  return isValidNumberInRange(num, min, max) ? num : null;
}
async function fetchJsonWithTimeout(url, timeoutMs = 4500) {
  try {
    const resp = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs)
    });
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  }
}
async function loadLiveChileEconomicIndicators() {
  const [awesomeFeed, brlFeed, clfFeed, dolarFeed] = await Promise.all([
    fetchJsonWithTimeout("https://economia.awesomeapi.com.br/json/last/BRL-CLP,USD-BRL"),
    fetchJsonWithTimeout("https://open.er-api.com/v6/latest/BRL"),
    fetchJsonWithTimeout("https://open.er-api.com/v6/latest/CLF"),
    fetchJsonWithTimeout("https://cl.dolarapi.com/v1/cotizaciones/usd")
  ]);
  let brlToClp = FALLBACK_CHILE_INDICATORS.brlToClp;
  let ufClp = FALLBACK_CHILE_INDICATORS.ufClp;
  let usdClp = FALLBACK_CHILE_INDICATORS.usdClp;
  let usdBrl = FALLBACK_CHILE_INDICATORS.usdBrl;
  let changePct = null;
  let provider = FALLBACK_CHILE_INDICATORS.provider;
  const sources = [];
  let marketDate = null;
  let fxLive = false;
  let liveHits = 0;
  const awesomeBid = parseNumericStringInRange(awesomeFeed?.BRLCLP?.bid, 50, 500);
  const awesomeAsk = parseNumericStringInRange(awesomeFeed?.BRLCLP?.ask, 50, 500);
  const awesomeBrlClp = awesomeBid !== null && awesomeAsk !== null ? (awesomeBid + awesomeAsk) / 2 : awesomeBid ?? awesomeAsk;
  if (awesomeBrlClp !== null) {
    brlToClp = Number(awesomeBrlClp.toFixed(2));
    fxLive = true;
    liveHits += 1;
    provider = "AwesomeAPI (Mercado Comercial)";
    sources.push("AwesomeAPI (BRL/CLP)");
    const pct = parseNumericStringInRange(awesomeFeed?.BRLCLP?.pctChange, -50, 50);
    if (pct !== null) {
      changePct = Number(pct.toFixed(2));
    }
    if (awesomeFeed?.BRLCLP?.create_date) {
      marketDate = awesomeFeed.BRLCLP.create_date;
    }
  }
  const awesomeUsdBrl = parseNumericStringInRange(awesomeFeed?.USDBRL?.bid, 2, 12);
  if (awesomeUsdBrl !== null) {
    usdBrl = Number(awesomeUsdBrl.toFixed(2));
  }
  if (brlFeed?.result === "success" && brlFeed.rates) {
    const rawBrlClp = brlFeed.rates.CLP;
    const rawBrlUsd = brlFeed.rates.USD;
    if (!fxLive && isValidNumberInRange(rawBrlClp, 50, 500)) {
      brlToClp = Number(rawBrlClp.toFixed(2));
      fxLive = true;
      liveHits += 1;
      provider = "ExchangeRate API (Open ER)";
      sources.push("ExchangeRate API (BRL/CLP)");
    }
    if (awesomeUsdBrl === null && isValidNumberInRange(rawBrlUsd, 0.05, 1) && isValidNumberInRange(1 / rawBrlUsd, 2, 12)) {
      usdBrl = Number((1 / rawBrlUsd).toFixed(2));
    }
    if (!marketDate && brlFeed.time_last_update_utc) {
      marketDate = brlFeed.time_last_update_utc;
    }
  }
  if (!fxLive) {
    const fawazFeed = await fetchJsonWithTimeout("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/brl.json");
    const rawFawazClp = fawazFeed?.brl?.clp;
    if (isValidNumberInRange(rawFawazClp, 50, 500)) {
      brlToClp = Number(rawFawazClp.toFixed(2));
      fxLive = true;
      liveHits += 1;
      provider = "Currency API (CDN P\xFAblico)";
      sources.push("Currency API (BRL/CLP)");
      if (!marketDate && fawazFeed?.date) {
        marketDate = fawazFeed.date;
      }
    }
  }
  let ufLive = false;
  if (clfFeed?.result === "success" && clfFeed.rates) {
    const rawUfClp = clfFeed.rates.CLP;
    if (isValidNumberInRange(rawUfClp, 25e3, 9e4)) {
      ufClp = Math.round(rawUfClp);
      ufLive = true;
      liveHits += 1;
      sources.push("UF Oficial (CLF/CLP)");
    }
    if (!marketDate && clfFeed.time_last_update_utc) {
      marketDate = clfFeed.time_last_update_utc;
    }
  }
  if (!ufLive) {
    const mindicadorUf = await fetchJsonWithTimeout("https://mindicador.cl/api/uf", 3500);
    const firstUf = mindicadorUf?.serie?.[0]?.valor;
    if (isValidNumberInRange(firstUf, 25e3, 9e4)) {
      ufClp = Math.round(firstUf);
      ufLive = true;
      liveHits += 1;
      sources.push("Mindicador.cl (UF Banco Central)");
    }
  }
  if (dolarFeed) {
    const compra = dolarFeed.compra;
    const venta = dolarFeed.venta;
    const mid = isValidNumberInRange(compra, 400, 2e3) && isValidNumberInRange(venta, 400, 2e3) ? (compra + venta) / 2 : isValidNumberInRange(venta, 400, 2e3) ? venta : isValidNumberInRange(compra, 400, 2e3) ? compra : null;
    if (mid !== null) {
      usdClp = Math.round(mid);
      liveHits += 1;
      sources.push("DolarAPI Chile");
      if (!marketDate && dolarFeed.fechaActualizacion) {
        marketDate = dolarFeed.fechaActualizacion;
      }
    }
  }
  if (liveHits === 0 && chileIndicatorsCache?.data.isLive) {
    return chileIndicatorsCache.data;
  }
  const clpToBrl = Number((1 / brlToClp).toFixed(6));
  const clp1000ToBrl = Number((1e3 / brlToClp).toFixed(2));
  return {
    brlToClp,
    clpToBrl,
    clp1000ToBrl,
    ufClp,
    usdClp,
    usdBrl,
    changePct,
    provider: liveHits > 0 ? provider : FALLBACK_CHILE_INDICATORS.provider,
    isLive: liveHits > 0,
    sources: liveHits > 0 ? sources : FALLBACK_CHILE_INDICATORS.sources,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    marketDate
  };
}
async function resolveChileEconomicIndicators(wantsRefresh) {
  const now = Date.now();
  if (chileIndicatorsCache && !wantsRefresh && now - chileIndicatorsCache.fetchedAtMs < INDICATORS_CACHE_TTL_MS) {
    return chileIndicatorsCache.data;
  }
  if (wantsRefresh && chileIndicatorsCache && now - lastForcedIndicatorRefreshMs < INDICATORS_REFRESH_COOLDOWN_MS) {
    return chileIndicatorsCache.data;
  }
  if (wantsRefresh) {
    lastForcedIndicatorRefreshMs = now;
  }
  const data = await loadLiveChileEconomicIndicators();
  chileIndicatorsCache = { data, fetchedAtMs: Date.now() };
  return data;
}
app.get("/api/chile-economic-indicators", async (req, res) => {
  const wantsRefresh = req.query.refresh === "1" || req.query.refresh === "true";
  const data = await resolveChileEconomicIndicators(wantsRefresh);
  res.setHeader("Cache-Control", wantsRefresh ? "no-cache" : "public, max-age=180");
  return res.json(data);
});
app.get("/api/exchange-rate/clp-brl", async (req, res) => {
  const wantsRefresh = req.query.refresh === "1" || req.query.refresh === "true";
  const data = await resolveChileEconomicIndicators(wantsRefresh);
  res.setHeader("Cache-Control", wantsRefresh ? "no-cache" : "public, max-age=180");
  return res.json({
    pair: "CLP/BRL",
    ...data
  });
});
app.get("/api/ai/status", publicAiStatusRateLimit, (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.json(getAiPublicRuntimeStatus());
});
app.get(
  "/api/ai/health",
  requireAuth,
  requireRole(["admin", "consultor", "assistente"]),
  (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.json(getAiEngineHealthStatus());
  }
);
app.get(
  "/api/notifications/health",
  requireAuth,
  requireRole(["admin", "consultor", "assistente"]),
  (_req, res) => {
    res.json({
      ok: true,
      vapidEnvConfigured: Boolean((process.env.VITE_FIREBASE_VAPID_KEY || "").trim()),
      projectId: PROJECT_ID
    });
  }
);
app.post(
  "/api/notifications/process-update",
  requireAuth,
  requireRole(["admin", "consultor", "assistente"]),
  async (req, res) => {
    const body = req.body || {};
    if (!body.clientId || !body.titulo || !body.mensagem) {
      res.status(400).json({ error: "Campos clientId, titulo e mensagem s\xE3o obrigat\xF3rios." });
      return;
    }
    const result = await dispatchProcessPushNotification({
      clientId: body.clientId,
      caseId: body.caseId,
      notificationId: body.notificationId,
      tipo: body.tipo || "geral",
      titulo: body.titulo,
      mensagem: body.mensagem,
      etapaPipeline: body.etapaPipeline,
      statusSermig: body.statusSermig,
      targetUrl: body.targetUrl || "/portal"
    });
    res.json(result);
  }
);
var emailReminderScheduler = new EmailReminderScheduler();
if (!IS_VERCEL) {
  emailReminderScheduler.start(6e4);
}
app.get(
  "/api/emails/health",
  requireAuth,
  requireRole(["admin", "consultor", "assistente"]),
  (_req, res) => {
    const smtp = getSmtpConfigFromEnv();
    res.json({
      ok: true,
      smtpConfigured: smtp.configured,
      hostConfigured: Boolean(smtp.host),
      host: smtp.host || "",
      port: smtp.port,
      secure: smtp.secure,
      from: smtp.from,
      replyTo: smtp.replyTo || "",
      missingVars: smtp.missingVars,
      alertDays: smtp.alertDays,
      cooldownDays: smtp.cooldownDays,
      scheduler: emailReminderScheduler.getStatus()
    });
  }
);
app.post(
  "/api/emails/schedule",
  requireAuth,
  requireRole(["admin"]),
  (req, res) => {
    const body = req.body || {};
    if (!body.policy || typeof body.policy !== "object") {
      res.status(400).json({ error: "Informe a pol\xEDtica de agendamento de lembretes." });
      return;
    }
    const normalizedPolicy = normalizeEmailReminderPolicy(body.policy);
    const validationErrors = validateEmailReminderPolicy(normalizedPolicy);
    if (validationErrors.length > 0) {
      res.status(400).json({ error: validationErrors[0], errors: validationErrors });
      return;
    }
    const appUrl = (process.env.APP_URL || "").trim().replace(/\/$/, "");
    const portalUrl = body.portalUrl || (appUrl ? `${appUrl}/portal` : "");
    const status = emailReminderScheduler.syncSchedule({
      policy: normalizedPolicy,
      items: Array.isArray(body.items) ? body.items.slice(0, 150) : [],
      communicationLogs: Array.isArray(body.communicationLogs) ? body.communicationLogs.slice(0, 500) : [],
      brandName: typeof body.brandName === "string" ? body.brandName.slice(0, 140) : void 0,
      portalUrl,
      copyConsultantEmail: req.authUser?.email
    });
    res.json({
      ok: true,
      smtpConfigured: getSmtpConfigFromEnv().configured,
      scheduler: status
    });
  }
);
app.post(
  "/api/emails/verify-smtp",
  requireAuth,
  requireRole(["admin", "consultor"]),
  async (_req, res) => {
    const result = await verifySmtpConnection();
    res.json(result);
  }
);
app.post(
  "/api/emails/test",
  requireAuth,
  requireRole(["admin", "consultor"]),
  async (req, res) => {
    const body = req.body || {};
    const targetEmail = (body.toEmail || req.authUser?.email || "").trim();
    const appUrl = (process.env.APP_URL || "").trim().replace(/\/$/, "");
    const portalUrl = body.portalUrl || (appUrl ? `${appUrl}/portal` : "");
    const result = await sendTestExpirationEmail({
      toEmail: targetEmail,
      brandName: body.brandName,
      portalUrl,
      subjectTemplate: typeof body.subjectTemplate === "string" ? body.subjectTemplate.slice(0, 200) : void 0,
      introTemplate: typeof body.introTemplate === "string" ? body.introTemplate.slice(0, 1500) : void 0,
      alertDays: typeof body.alertDays === "number" ? body.alertDays : void 0
    });
    res.status(result.ok ? 200 : 400).json(result);
  }
);
app.post(
  "/api/emails/expiration-reminders",
  requireAuth,
  requireRole(["admin", "consultor", "assistente"]),
  async (req, res) => {
    const body = req.body || {};
    if (!Array.isArray(body.items)) {
      res.status(400).json({ error: "Informe a lista de documentos para verifica\xE7\xE3o de vencimento." });
      return;
    }
    const appUrl = (process.env.APP_URL || "").trim().replace(/\/$/, "");
    const portalUrl = body.portalUrl || (appUrl ? `${appUrl}/portal` : "");
    const result = await dispatchExpirationReminderEmails({
      items: body.items.slice(0, 100),
      communicationLogs: Array.isArray(body.communicationLogs) ? body.communicationLogs.slice(0, 500) : [],
      brandName: body.brandName,
      portalUrl,
      copyConsultantEmail: body.copyConsultant ? req.authUser?.email : void 0,
      copyCustomEmail: typeof body.copyCustomEmail === "string" ? body.copyCustomEmail.trim().slice(0, 200) : void 0,
      forceSend: Boolean(body.forceSend),
      previewOnly: Boolean(body.previewOnly),
      alertDaysOverride: typeof body.alertDaysOverride === "number" ? body.alertDaysOverride : void 0,
      cooldownDaysOverride: typeof body.cooldownDaysOverride === "number" ? body.cooldownDaysOverride : void 0,
      subjectTemplate: typeof body.subjectTemplate === "string" ? body.subjectTemplate.slice(0, 200) : void 0,
      introTemplate: typeof body.introTemplate === "string" ? body.introTemplate.slice(0, 1500) : void 0,
      staffUid: req.authUser?.uid,
      staffName: req.authUser?.name || req.authUser?.email || "Equipe D&M Integra Chile",
      rawToken: req.authUser?.rawToken,
      projectId: PROJECT_ID,
      databaseId: DATABASE_ID
    });
    res.json(result);
  }
);
var clientEmailAutoCooldowns = /* @__PURE__ */ new Map();
var clientEmailAlertRateLimit = createBoundedRateLimiter({
  windowMs: 60 * 60 * 1e3,
  maxReqs: 15,
  keyFn: (req) => req.authUser?.uid || req.ip || "anon",
  errorMessage: "Limite tempor\xE1rio de solicita\xE7\xF5es de alerta por e-mail atingido. Tente novamente em breve."
});
app.get(
  "/api/portal/expiration-alerts/status",
  requireAuth,
  (req, res) => {
    const smtp = getSmtpConfigFromEnv();
    res.json({
      ok: true,
      smtpConfigured: smtp.configured,
      defaultAlertDays: smtp.alertDays,
      cooldownDays: smtp.cooldownDays,
      clientEmail: req.authUser?.email || ""
    });
  }
);
app.post(
  "/api/portal/expiration-alerts/dispatch",
  requireAuth,
  clientEmailAlertRateLimit,
  async (req, res) => {
    const body = req.body || {};
    if (!Array.isArray(body.items)) {
      res.status(400).json({ error: "Informe a lista de prazos/documentos para gerar o alerta." });
      return;
    }
    const mode = body.mode === "preview" || body.mode === "auto" || body.mode === "manual" ? body.mode : "preview";
    const verifiedEmail = (req.authUser?.email || "").trim().toLowerCase();
    const safeAlertDays = Math.min(180, Math.max(1, Math.round(Number(body.alertDays) || 30)));
    const safeItems = body.items.slice(0, 30);
    if (mode === "auto") {
      const fp = `${req.authUser?.uid || verifiedEmail}::${safeAlertDays}::${safeItems.map((i) => `${i.docId}:${i.dataValidadeEfetiva}`).sort().join("|")}`;
      const lastSent = clientEmailAutoCooldowns.get(fp) || 0;
      if (Date.now() - lastSent < 12 * 60 * 60 * 1e3) {
        res.json({
          ok: true,
          mode: "auto",
          smtpConfigured: getSmtpConfigFromEnv().configured,
          sent: false,
          skippedCooldown: true,
          alertDays: safeAlertDays,
          recipientEmail: verifiedEmail,
          eligibleCount: safeItems.filter((i) => typeof i.daysRemaining === "number" && i.daysRemaining <= safeAlertDays).length,
          subject: "",
          previewHtml: "",
          message: "Alerta autom\xE1tico j\xE1 enviado recentemente para estes prazos."
        });
        return;
      }
    }
    const appUrl = (process.env.APP_URL || "").trim().replace(/\/$/, "");
    const portalUrl = body.portalUrl || (appUrl ? `${appUrl}/portal` : "");
    const result = await dispatchClientSelfExpirationAlert({
      recipientEmail: verifiedEmail,
      clientName: String(body.clientName || req.authUser?.name || "Cliente").slice(0, 140),
      caseTitle: typeof body.caseTitle === "string" ? body.caseTitle.slice(0, 180) : void 0,
      brandName: typeof body.brandName === "string" ? body.brandName.slice(0, 140) : void 0,
      portalUrl,
      alertDays: safeAlertDays,
      mode,
      items: safeItems
    });
    if (mode === "auto" && result.sent) {
      const fp = `${req.authUser?.uid || verifiedEmail}::${safeAlertDays}::${safeItems.map((i) => `${i.docId}:${i.dataValidadeEfetiva}`).sort().join("|")}`;
      clientEmailAutoCooldowns.set(fp, Date.now());
      if (clientEmailAutoCooldowns.size > 1e3) {
        const oldestKey = clientEmailAutoCooldowns.keys().next().value;
        if (oldestKey) clientEmailAutoCooldowns.delete(oldestKey);
      }
    }
    res.json({ ...result, skippedCooldown: false });
  }
);
app.post("/api/auth/check-admin", requireAuth, (req, res) => {
  const adminEmails = getAdminEmails();
  const isAdminEmail = Boolean(req.authUser && adminEmails.has(req.authUser.email));
  res.json({
    isAdminEmail,
    email: req.authUser?.email || ""
  });
});
app.post("/api/upload", requireAuth, uploadRateLimit, (req, res) => {
  if (req.authUser?.status === "inativo") {
    res.status(403).json({ error: "Usu\xE1rio inativo. Contate o administrador." });
    return;
  }
  upload.single("file")(req, res, async (err) => {
    if (err) {
      const msg = err instanceof Error ? err.message : "Falha no upload do arquivo.";
      res.status(400).json({ error: msg });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: "Nenhum arquivo enviado." });
      return;
    }
    if (req.file.mimetype === "image/svg+xml" || req.file.originalname.toLowerCase().endsWith(".svg")) {
      try {
        const safeSvgPath = assertPathInsideBaseDir(req.file.path, UPLOAD_DIR);
        const rawSvg = fs6.readFileSync(safeSvgPath, "utf8");
        fs6.writeFileSync(safeSvgPath, sanitizeSvgContent(rawSvg), "utf8");
      } catch {
      }
      res.json({
        url: `/uploads/${req.file.filename}`,
        filename: req.file.originalname,
        size: req.file.size,
        mimeType: req.file.mimetype,
        convertedToWebp: false
      });
      return;
    }
    if (isRasterImageUpload(req.file.mimetype, req.file.originalname)) {
      try {
        const processed = await preprocessUploadedImageToWebp({
          inputPath: req.file.path,
          uploadDir: UPLOAD_DIR
        });
        const originalBase = path6.basename(req.file.originalname, path6.extname(req.file.originalname));
        res.json({
          url: processed.url,
          mobileUrl: processed.mobileUrl,
          filename: `${originalBase}.webp`,
          size: processed.sizeBytes,
          originalSize: processed.originalSizeBytes,
          savedPercent: processed.savedPercent,
          width: processed.width,
          height: processed.height,
          mimeType: processed.mimeType,
          convertedToWebp: true
        });
        return;
      } catch (conversionErr) {
        const msg = conversionErr instanceof Error ? conversionErr.message : "Falha ao pr\xE9-processar a imagem enviada para WebP.";
        res.status(400).json({ error: msg });
        return;
      }
    }
    res.json({
      url: `/uploads/${req.file.filename}`,
      filename: req.file.originalname,
      size: req.file.size,
      mimeType: req.file.mimetype,
      convertedToWebp: false
    });
  });
});
app.get("/api/media", requireAuth, requireRole(["admin", "consultor", "assistente"]), (_req, res) => {
  try {
    const entries = fs6.readdirSync(UPLOAD_DIR, { withFileTypes: true });
    const items = entries.filter(
      (e) => e.isFile() && /\.(png|jpe?g|webp|svg|ico)$/i.test(e.name) && !e.name.toLowerCase().endsWith("-640w.webp")
    ).map((e) => {
      const st = fs6.statSync(assertPathInsideBaseDir(path6.join(UPLOAD_DIR, e.name), UPLOAD_DIR));
      return {
        filename: e.name,
        url: `/uploads/${e.name}`,
        size: st.size,
        createdAt: st.mtime.toISOString(),
        updatedAt: st.mtime.toISOString()
      };
    }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    res.json({ items, files: items });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Erro ao listar m\xEDdias." });
  }
});
function deleteUploadedFileWithCompanion(rawFilename) {
  const safeName = path6.basename(rawFilename || "");
  if (!safeName || safeName.includes("..") || safeName !== rawFilename) {
    throw new Error("Nome de arquivo inv\xE1lido.");
  }
  const fullPath = assertPathInsideBaseDir(path6.join(UPLOAD_DIR, safeName), UPLOAD_DIR);
  if (!fs6.existsSync(fullPath)) {
    return false;
  }
  fs6.unlinkSync(fullPath);
  const companion = getCompanionMobileWebpFilename(safeName);
  if (companion) {
    const companionPath = assertPathInsideBaseDir(path6.join(UPLOAD_DIR, companion), UPLOAD_DIR);
    if (fs6.existsSync(companionPath)) {
      fs6.unlinkSync(companionPath);
    }
  }
  return true;
}
app.delete("/api/media/:filename", requireAuth, requireRole(["admin"]), (req, res) => {
  try {
    const deleted = deleteUploadedFileWithCompanion(req.params.filename || "");
    if (!deleted) {
      res.status(404).json({ error: "Arquivo n\xE3o encontrado." });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Nome de arquivo inv\xE1lido." });
  }
});
app.delete("/api/uploads/:filename", requireAuth, requireRole(["admin", "consultor"]), (req, res) => {
  try {
    const deleted = deleteUploadedFileWithCompanion(req.params.filename || "");
    res.json({ ok: true, deleted });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Nome de arquivo inv\xE1lido." });
  }
});
app.post("/api/ai/diagnostico", optionalAuth, publicDiagnosticoRateLimit, async (req, res) => {
  const body = req.body || {};
  const rawSize = Buffer.byteLength(JSON.stringify(body), "utf8");
  if (rawSize > 256 * 1024) {
    res.status(413).json({ error: "Carga de dados do diagn\xF3stico excede o limite m\xE1ximo permitido (256 KB)." });
    return;
  }
  if (!body.answers || !Array.isArray(body.regrasAcionadas)) {
    res.status(400).json({ error: "Dados do diagn\xF3stico incompletos." });
    return;
  }
  const wantsStream = req.headers["x-ai-progress"] === "1";
  const effectiveUser = req.authUser || {
    uid: `anon_${crypto4.createHash("sha256").update(String(req.ip || "public")).digest("hex").slice(0, 12)}`,
    email: "public@dm-integra.local",
    role: "cliente"
  };
  await runAiRouteExecution(effectiveUser, wantsStream, res, buildDiagnosticoSpec(body), aiRouteDeps);
});
app.post(
  "/api/ai/parecer",
  requireAuth,
  requireRole(["admin", "consultor"]),
  aiRateLimit,
  async (req, res) => {
    const body = req.body || {};
    const wantsStream = req.headers["x-ai-progress"] === "1";
    await runAiRouteExecution(req.authUser, wantsStream, res, buildParecerSpec(body), aiRouteDeps);
  }
);
app.post(
  "/api/ai/analisar-documento",
  requireAuth,
  requireRole(["admin", "consultor", "assistente"]),
  aiRateLimit,
  async (req, res) => {
    const rawBody = req.body || {};
    const body = await enrichBodyWithRemoteAttachment(rawBody);
    const wantsStream = req.headers["x-ai-progress"] === "1";
    await runAiRouteExecution(req.authUser, wantsStream, res, buildAnalisarDocumentoSpec(body, UPLOAD_DIR), aiRouteDeps);
  }
);
app.post(
  "/api/ai/custos",
  requireAuth,
  requireRole(["admin", "consultor"]),
  aiRateLimit,
  async (req, res) => {
    const body = req.body || {};
    const wantsStream = req.headers["x-ai-progress"] === "1";
    await runAiRouteExecution(req.authUser, wantsStream, res, buildCustosSpec(body), aiRouteDeps);
  }
);
app.post(
  "/api/ai/proposta",
  requireAuth,
  requireRole(["admin", "consultor"]),
  aiRateLimit,
  async (req, res) => {
    const body = req.body || {};
    const wantsStream = req.headers["x-ai-progress"] === "1";
    await runAiRouteExecution(req.authUser, wantsStream, res, buildPropostaSpec(body), aiRouteDeps);
  }
);
app.post(
  "/api/ai/norma",
  requireAuth,
  requireRole(["admin", "consultor"]),
  aiRateLimit,
  async (req, res) => {
    const rawBody = req.body || {};
    const body = await enrichBodyWithRemoteAttachment(rawBody);
    const wantsStream = req.headers["x-ai-progress"] === "1";
    await runAiRouteExecution(req.authUser, wantsStream, res, buildNormaSpec(body, UPLOAD_DIR), aiRouteDeps);
  }
);
app.post(
  "/api/ai/norma-verificar",
  requireAuth,
  requireRole(["admin", "consultor"]),
  aiRateLimit,
  async (req, res) => {
    const body = req.body || {};
    if (!body.currentSource || typeof body.currentSource !== "object") {
      res.status(400).json({ error: "Informe a norma atual para consulta oficial." });
      return;
    }
    const wantsStream = req.headers["x-ai-progress"] === "1";
    await runAiRouteExecution(req.authUser, wantsStream, res, buildNormaVerificarSpec(body), aiRouteDeps);
  }
);
app.post("/api/ai/parceiros-sinergia", publicSynergyRateLimit, async (req, res) => {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const rawSize = Buffer.byteLength(JSON.stringify(body), "utf8");
  if (rawSize > 64 * 1024) {
    res.status(413).json({ error: "Dados enviados excedem o limite permitido (64 KB)." });
    return;
  }
  const sanitized = sanitizeSynergyInput(body);
  if (!sanitized.ok) {
    res.status(400).json({ error: sanitized.error });
    return;
  }
  const outcome = await analyzePartnerSynergy({
    profile: sanitized.profile,
    partners: sanitized.partners
  });
  res.setHeader("X-AI-Trace-Id", outcome.traceId);
  if (!outcome.ok) {
    res.setHeader("X-AI-Mode", "error");
    res.status(outcome.statusCode).json({ error: outcome.error, code: outcome.code, traceId: outcome.traceId });
    return;
  }
  res.setHeader(
    "X-AI-Mode",
    outcome.localFallback ? "fallback_rules" : outcome.usedFallbackModel ? "reserva" : "principal"
  );
  res.status(200).json(outcome.data);
});
app.post("/api/ai/faq", publicFaqRateLimit, async (req, res) => {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const rawSize = Buffer.byteLength(JSON.stringify(body), "utf8");
  if (rawSize > 64 * 1024) {
    res.status(413).json({ error: "Dados enviados excedem o limite permitido (64 KB)." });
    return;
  }
  const sanitized = sanitizeFaqLegalInput(body);
  if (!sanitized.ok) {
    res.status(400).json({ error: sanitized.error });
    return;
  }
  const outcome = await answerFaqFromLegalBase({
    input: sanitized.input
  });
  res.setHeader("X-AI-Trace-Id", outcome.traceId);
  if (!outcome.ok) {
    res.setHeader("X-AI-Mode", "error");
    res.status(outcome.statusCode).json({ error: outcome.error, code: outcome.code, traceId: outcome.traceId });
    return;
  }
  res.setHeader(
    "X-AI-Mode",
    outcome.localFallback ? "fallback_rules" : outcome.usedFallbackModel ? "reserva" : "principal"
  );
  res.status(200).json(outcome.data);
});
app.post("/api/testimonials/upload-video", testimonialVideoRateLimit, (req, res) => {
  uploadTestimonialVideo.single("video")(req, res, (err) => {
    if (err) {
      const msg = err instanceof Error ? err.message : "Falha ao enviar o v\xEDdeo do depoimento.";
      const statusCode = msg.toLowerCase().includes("large") ? 413 : 400;
      res.status(statusCode).json({ error: msg });
      return;
    }
    if (!req.file || !req.file.buffer) {
      res.status(400).json({ error: "Nenhum arquivo de v\xEDdeo enviado." });
      return;
    }
    const saved = saveValidatedTestimonialVideo({
      buffer: req.file.buffer,
      declaredMime: req.file.mimetype,
      uploadDir: UPLOAD_DIR
    });
    if (!saved.ok) {
      res.status(saved.statusCode).json({ error: saved.error });
      return;
    }
    res.status(201).json({
      url: saved.url,
      filename: saved.filename,
      mimeType: saved.mimeType,
      size: saved.size
    });
  });
});
app.post(
  "/api/explainer-videos/upload",
  requireAuth,
  requireRole(["admin", "consultor"]),
  (req, res) => {
    uploadExplainerVideo.single("video")(req, res, (err) => {
      if (err) {
        const msg = err instanceof Error ? err.message : "Falha ao enviar o v\xEDdeo explicativo.";
        const statusCode = msg.toLowerCase().includes("large") ? 413 : 400;
        res.status(statusCode).json({ error: msg });
        return;
      }
      if (!req.file || !req.file.buffer) {
        res.status(400).json({ error: "Nenhum arquivo de v\xEDdeo enviado." });
        return;
      }
      const saved = saveValidatedExplainerVideo({
        buffer: req.file.buffer,
        declaredMime: req.file.mimetype,
        uploadDir: UPLOAD_DIR
      });
      if (!saved.ok) {
        res.status(saved.statusCode).json({ error: saved.error });
        return;
      }
      res.status(201).json({
        url: saved.url,
        filename: saved.filename,
        mimeType: saved.mimeType,
        size: saved.size
      });
    });
  }
);
app.delete(
  "/api/explainer-videos/:filename",
  requireAuth,
  requireRole(["admin", "consultor"]),
  (req, res) => {
    try {
      const deleted = deleteValidatedExplainerVideo({
        filename: req.params.filename || "",
        uploadDir: UPLOAD_DIR
      });
      if (!deleted) {
        res.status(404).json({ error: "V\xEDdeo n\xE3o encontrado." });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Nome de arquivo de v\xEDdeo inv\xE1lido."
      });
    }
  }
);
app.post(
  "/api/legal/sermig-check",
  requireAuth,
  requireRole(["admin", "consultor"]),
  async (req, res) => {
    const body = req.body || {};
    if (!Array.isArray(body.sources) || body.sources.length === 0) {
      res.status(400).json({ error: "Informe ao menos uma norma oficial para verifica\xE7\xE3o." });
      return;
    }
    const cleanSources = body.sources.filter((item) => Boolean(item && typeof item === "object")).map((item) => ({
      id: typeof item.id === "string" ? item.id.slice(0, 128) : "",
      titulo: typeof item.titulo === "string" ? item.titulo.slice(0, 240) : "Norma oficial",
      url: typeof item.url === "string" ? item.url.slice(0, 600) : ""
    })).filter((item) => Boolean(item.id));
    if (cleanSources.length === 0) {
      res.status(400).json({ error: "Nenhuma norma v\xE1lida encontrada na solicita\xE7\xE3o." });
      return;
    }
    try {
      const report = await runBatchOfficialLegalCheck(cleanSources);
      res.json(report);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Erro ao verificar disponibilidade das fontes SERMIG/BCN."
      });
    }
  }
);
app.get("/api/legal/sermig-check/health", (_req, res) => {
  res.json({ ok: true, mode: IS_VERCEL ? "vercel-serverless" : "node-server" });
});
app.all("/api/*", (_req, res) => {
  res.status(404).json({ error: "Rota de API n\xE3o encontrada." });
});
app.use("/api", (err, _req, res, next) => {
  const e = err;
  if (e?.type === "entity.too.large" || e?.status === 413 || e?.statusCode === 413) {
    res.status(413).json({ error: "Os dados ou arquivo enviados excedem o limite permitido pelo servidor (12 MB)." });
    return;
  }
  if (err instanceof SyntaxError && (e?.status === 400 || e?.statusCode === 400)) {
    res.status(400).json({ error: "Formato JSON inv\xE1lido na solicita\xE7\xE3o enviada." });
    return;
  }
  if (!res.headersSent && err) {
    res.status(e?.status || 500).json({ error: "Falha interna ao processar a solicita\xE7\xE3o na API." });
    return;
  }
  next(err);
});
async function startServer() {
  const httpServer = http.createServer(app);
  if (process.env.NODE_ENV !== "production") {
    const vitePkg = "vite";
    const { createServer: createViteServer } = await import(
      /* @vite-ignore */
      vitePkg
    );
    const disableHmr = process.env.DISABLE_HMR === "true";
    const vite = await createViteServer({
      plugins: disableHmr ? [
        {
          name: "disable-vite-client-ws-when-hmr-off",
          transform(code, id) {
            if (id.includes("vite/dist/client/client.mjs")) {
              return code.replace("await wsTransport.connect(handlers);", "return;").replace("await wsTransport.disconnect();", "return;").replace("wsTransport.send(data);", "return;");
            }
            return null;
          }
        }
      ] : [],
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: disableHmr ? false : { server: httpServer }
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path6.resolve(process.cwd(), "dist");
    app.use(
      express.static(distDir, {
        maxAge: "365d",
        immutable: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(".html")) {
            res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
          } else if (/\.(webp|svg|png|jpe?g|woff2|js|css)$/i.test(filePath)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        }
      })
    );
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.sendFile(path6.join(distDir, "index.html"));
    });
  }
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Servidor D&M Integra Chile ativo em http://localhost:${PORT}`);
  });
}
if (!IS_VERCEL && process.env.NODE_ENV !== "test" && process.env.DM_SKIP_LISTEN !== "1") {
  void startServer();
}
var server_default = app;
export {
  app,
  server_default as default
};
