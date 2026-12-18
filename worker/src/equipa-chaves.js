/* A entrada da equipa com chave de acesso (KAN-514)
   -------------------------------------------------
   As contas da equipa nascem por convite do master; entra-se com uma chave de
   acesso (passkey) presa ao host da equipa; os cargos vivem na base
   (equipa_membros, migração 0041) e é o master quem os gere, no back office; o
   master recupera o acesso por um email de uso único para um endereço fixo (o
   segredo EQUIPA_RECUPERACAO_EMAIL). O caminho do Discord continua ao lado,
   igual, até ao KAN-516. As decisões são do Martinho (2026-12-15); o desenho de
   segurança, ponto a ponto contra o porquê da entrada só pelo Discord
   (equipa.js, o comentário do topo), é este:

   · Não há página de criar conta: um membro só nasce do convite do master
     (rotasChavesDaEquipa, POST /api/equipa/membros) ou do arranque do master que
     entra hoje pelo Discord («A tua chave de acesso»). As rotas sem sessão só
     usam convites e recuperações que já existem.
   · Não se revela quem existe: chaves descobríveis (residentKey required) e
     entrada sem nome — as opções não levam lista de chaves. Uma chave
     desconhecida, de um membro removido, com a assinatura errada, um desafio
     gasto ou um contador que recua dão a mesma resposta (RECUSA); a razão vai
     só para o rasto. O convite e a recuperação inválidos dizem uma frase só, e
     o «Perdi a minha chave de acesso» responde sempre o mesmo.
   · Limites por IP (lib/limites.js: eqip:, eqconv:, eqrecip:), e nenhum
     global que tranque a equipa fora: o eqg: conta só as recusas e é um
     alarme (o ticket de segurança), e o eqdes: é um teto largo só para a
     tabela dos desafios. O «Perdi» tem 1 por hora por IP, 3 por hora e 6 por
     dia de todos (eqrecip:, eqrec:, eqrecd:), e enquanto houver uma ligação
     viva não manda outra nem a apaga.
   · Desafios de 32 bytes, de uso único, 5 minutos e presos à finalidade
     (entrada, registo, recuperacao, chave) e ao membro ou convite. Na D1 e não
     no KV: gastar é um UPDATE atómico (lib/equipa-membros.js:gastarDesafio), e
     o KV leva tempo a concordar entre regiões (o porquê do team_links).
   · userVerification e residentKey obrigatórios, atestação none; a
     verificação exige a presença e a verificação da pessoa.
   · O contador de cada chave; um contador que recua é um clone possível:
     recusa e equipa.chave.clone no rasto.
   · O RP ID é o host da equipa (lib/endereco-unico.js:hostDaEquipa) e a origem
     https://<host>; sem host da equipa (testes, servidor local), os do pedido.
     Em produção e no dev sem host da equipa, as chaves não abrem (503).
   · A sessão de 8 horas é a de sempre (equipa.js), com origem 'chave', e o
     getEquipa relê o membro e a chave na base em cada pedido; sem a base, não
     vale nesse pedido. As sessões do Discord de quem tem membro também seguem
     a base (removido fecha, os cargos são os dos dois lados), e um membro
     removido não volta pelo arranque.
   · O rasto de cada entrada, recusa, convite, mudança de cargos, membro
     removido, chave adicionada ou removida e recuperação. Nas ações do master
     o rasto vem primeiro: sem ele, a ação não acontece.
   · O último master não se remove nem perde o cargo (a contagem na mesma
     instrução, lib/equipa-membros.js:mudarCargos e removerMembro).
   · O convite: 32 bytes, só o hash na base, 24 horas, uso único, preso ao
     membro. A recuperação: igual, 30 minutos, para o membro master mais antigo.
     Cada chave guarda como nasceu (o convite de quem, a recuperação, o
     arranque, o próprio), que o dono e o master veem.

   A biblioteca (@simplewebauthn/server, fixada à versão e ao byte) carrega-se
   com import() só aqui, nas rotas que verificam: o resto do worker não a
   paga. Usa o WebCrypto (globalThis.crypto), que os Workers têm sem o
   nodejs_compat. */

import { json, err, body, clientIp } from './lib/http.js';
import { auditar } from './lib/auditoria.js';
import { rateLimit } from './lib/limites.js';
import { papeisDoAmbiente, recusaDoAmbiente, nomeDoPapel } from './lib/papeis.js';
import { hostDaEquipa } from './lib/endereco-unico.js';
import { fecharVistasDeQuem, fecharSeJaNaoAbre } from './lib/sessao-leitura.js';
import {
  cargosDoAmbiente, cargosPedidos, cargosDaLinha, nomeLimpo, idDeEquipa, aleatorioHex,
  membroAtivo, membroDoDiscord, criarMembro, listarMembros, chavesDe, chaveComMembro, chavePublica,
  guardarChave, chaveUsada, removerChave, mudarCargos, removerMembro, criarConvite, verConvite,
  gastarConvite, criarDesafio, gastarDesafio, masterDaRecuperacao, recuperacaoViva, nomesDaEquipa,
  seguirABase, hashDoToken,
} from './lib/equipa-membros.js';

// o nome que o aparelho mostra ao criar a chave
const NOME_DO_RP = 'Rendorium Equipa';
// a frase de todas as recusas de uma entrada com chave: não diz qual das razões foi
export const RECUSA = 'Esta chave de acesso não serve aqui.';
// a frase de um convite ou de uma recuperação que já não servem, seja porquê
const CONVITE_GASTO = 'Este convite já não serve: foi usado, expirou ou não existe. Pede outro a quem te convidou.';
const RECUPERACAO_GASTA = 'Esta ligação já não serve: foi usada, expirou ou não existe. Pede outra na página de entrada.';
// o que a página diz sempre depois do «Perdi a minha chave de acesso»
export const FRASE_RECUPERAR = 'Se a recuperação estiver configurada, enviámos uma ligação para o email da recuperação. Vale 30 minutos e serve uma vez.';
// os algoritmos das chaves: EdDSA, ES256 e RS256 (os que o WebCrypto dos Workers confirma)
const ALGORITMOS = [-8, -7, -257];
// quanto tempo o browser espera pela pessoa (ms)
const ESPERA = 120000;
// o teto de entradas com chave por IP em 15 min; o alarme das recusas de todos numa hora (não tranca)
const TETO_IP = 30, ALARME_RECUSAS = 300;
// os desafios de entrada pedidos por hora, de todos: só pela tabela, não se atinge a trabalhar
const TETO_DESAFIOS = 5000;
// convites e recuperações abertos ou usados por IP em 15 min
const TETO_CONVITE_IP = 20;
// emails de recuperação: por IP numa hora, de todos numa hora, de todos num dia
const TETO_RECUPERAR_IP = 1, TETO_RECUPERAR = 3, TETO_RECUPERAR_DIA = 6;
// a frase de um back office de produção ou do dev sem o host da equipa (rpDe)
const SEM_HOST = 'As chaves de acesso não estão configuradas neste endereço.';
// chaves adicionadas por um membro com sessão, num dia
const TETO_CHAVES_DIA = 10;

// a origem de um servidor local de provas: http, localhost ou um *.localhost, e uma porta
const ORIGEM_LOCAL = /^http:\/\/((?:[a-z0-9-]+\.)*localhost)(?::\d{2,5})?$/;

/* O RP ID e a origem que as chaves desta equipa levam: o host da equipa e
   https://<host> (equipa.rendorium.com, equipa-dev.rendorium.com); sem host da
   equipa, o host e a origem do próprio pedido (os testes). O servidor local
   (ENV_NAME percurso) é a exceção: o wrangler dev reescreve o host de cada
   pedido para a primeira route (app.rendorium.com), e o browser assina com a
   origem verdadeira; aí vale a variável EQUIPA_ORIGEM_LOCAL (--var
   EQUIPA_ORIGEM_LOCAL:http://localhost:8792), só se for um localhost. Fora
   do percurso a variável não conta. Em produção (sem ENV_NAME) e no dev,
   sem o host da equipa não há RP ID: um deploy que perdesse o EQUIPA_HOST
   aceitaria chaves criadas noutro endereço (o *.workers.dev), e assim falha
   fechado.
   Recebe: env — o ambiente do worker; url — o URL do pedido.
   Devolve: {rpID, origem}, ou null em produção e no dev sem host da equipa. */
export function rpDe(env, url) {
  const host = hostDaEquipa(env);
  if (host) return { rpID: host, origem: 'https://' + host };
  if (!env || !env.ENV_NAME || env.ENV_NAME === 'dev') return null;
  const local = env && env.ENV_NAME === 'percurso' && ORIGEM_LOCAL.exec(String(env.EQUIPA_ORIGEM_LOCAL || ''));
  if (local) return { rpID: local[1], origem: local[0] };
  return { rpID: url.hostname, origem: url.origin };
}

/* base64url para bytes, para os desafios e os ids que vão à biblioteca.
   Recebe: s — o texto em base64url.
   Devolve: o Uint8Array. */
function bytesDeB64(s) {
  const b = atob(String(s || '').replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s || '').length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

/* Bytes para base64url, sem o preenchimento.
   Recebe: a — o Uint8Array.
   Devolve: o texto. */
function b64DeBytes(a) {
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/* Os bytes do id de um membro (32 hexadecimais): é o user.id do WebAuthn, e
   volta como userHandle em cada entrada.
   Recebe: id — o id do membro.
   Devolve: o Uint8Array de 16 bytes. */
function bytesDoMembro(id) {
  return Uint8Array.from(String(id).match(/../g), (h) => parseInt(h, 16));
}

/* O desafio que a resposta do browser assinou, lido do clientDataJSON (a
   biblioteca confere depois que é o mesmo que se gastou).
   Recebe: resposta — o JSON da resposta do browser.
   Devolve: o desafio (base64url), ou '' quando a resposta não tem forma. */
function desafioDaResposta(resposta) {
  try {
    const cd = JSON.parse(new TextDecoder().decode(bytesDeB64(resposta.response.clientDataJSON)));
    return typeof cd.challenge === 'string' ? cd.challenge : '';
  } catch (e) {
    return '';
  }
}

/* A resposta do browser tem a forma mínima de uma credencial?
   Recebe: r — o que veio no corpo; registo — true para a de criar.
   Devolve: true ou false. */
function respostaComForma(r, registo) {
  const b64 = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{1,20000}$/.test(v);
  if (!r || typeof r !== 'object' || !b64(r.id) || r.type !== 'public-key' || !r.response) return false;
  if (!b64(r.response.clientDataJSON)) return false;
  return registo ? b64(r.response.attestationObject)
    : b64(r.response.authenticatorData) && b64(r.response.signature);
}

/* O nome do aparelho, tirado do User-Agent no registo, só para cada um
   reconhecer as suas chaves na lista («Android · Samsung Internet»).
   Recebe: ua — o User-Agent.
   Devolve: o texto, curto ('' quando não se percebe). */
export function aparelhoDe(ua) {
  const u = String(ua || '');
  const sistema = /Android/.test(u) ? 'Android' : /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad'
    : /Windows/.test(u) ? 'Windows' : /Mac OS X|Macintosh/.test(u) ? 'Mac' : /CrOS/.test(u) ? 'ChromeOS' : /Linux/.test(u) ? 'Linux' : '';
  const browser = /SamsungBrowser/.test(u) ? 'Samsung Internet' : /Edg\//.test(u) ? 'Edge' : /Firefox\//.test(u) ? 'Firefox'
    : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : '';
  return [sistema, browser].filter(Boolean).join(' · ');
}

/* As opções de criar uma chave para um membro (o generateRegistrationOptions
   da biblioteca), com o desafio já guardado: chave descobrível e
   verificação da pessoa obrigatórias, atestação none, e as chaves que o
   membro já tem de fora (o aparelho não cria duas).
   Recebe: env; url; membro — {id, nome} (o id pode ser o de um membro por
   criar, no arranque); desafio — o desafio (base64url); existentes — as linhas
   das chaves do membro.
   Devolve: promessa das opções (o JSON que o browser recebe). */
async function opcoesDeRegisto(env, url, membro, desafio, existentes) {
  const { generateRegistrationOptions } = await import('@simplewebauthn/server');
  const rp = rpDe(env, url);
  return generateRegistrationOptions({
    rpName: NOME_DO_RP, rpID: rp.rpID,
    userName: membro.nome || 'Equipa', userDisplayName: membro.nome || 'Equipa',
    userID: bytesDoMembro(membro.id), challenge: bytesDeB64(desafio), timeout: ESPERA,
    attestationType: 'none',
    authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'required' },
    excludeCredentials: (existentes || []).map((c) => ({ id: c.id, transports: c.transportes ? c.transportes.split(',') : undefined })),
    supportedAlgorithmIDs: ALGORITMOS,
  });
}

/* Confere a resposta de criar uma chave (verifyRegistrationResponse) contra o
   desafio gasto, o RP ID e a origem, com a verificação da pessoa obrigatória.
   Recebe: env; url; resposta — o JSON do browser; desafio — o desafio gasto.
   Devolve: promessa de {id, chavePublica, contador, transportes} quando vale,
   ou de {erro} com a razão (para o rasto). */
async function conferirRegisto(env, url, resposta, desafio) {
  const { verifyRegistrationResponse } = await import('@simplewebauthn/server');
  const rp = rpDe(env, url);
  try {
    const v = await verifyRegistrationResponse({
      response: resposta, expectedChallenge: desafio, expectedOrigin: rp.origem, expectedRPID: rp.rpID,
      requireUserPresence: true, requireUserVerification: true, supportedAlgorithmIDs: ALGORITMOS,
    });
    if (!v.verified || !v.registrationInfo) return { erro: 'o registo não se confirmou' };
    const c = v.registrationInfo.credential;
    return {
      id: c.id, chavePublica: b64DeBytes(c.publicKey), contador: c.counter,
      transportes: Array.isArray(resposta.response.transports) ? resposta.response.transports : (c.transports || []),
    };
  } catch (e) {
    return { erro: String((e && e.message) || e).slice(0, 200) };
  }
}

/* Escreve uma recusa no rasto e devolve a frase de sempre (401): quem tenta
   não sabe qual das razões foi.
   Cada recusa conta no alarme global (eqg:): passar o teto abre o ticket de
   segurança, mas não tranca ninguém (o resultado ignora-se de propósito);
   trancar todos deixava quem ataca pôr a equipa inteira fora.
   Recebe: env; quem — o membro (a linha) quando se sabe, ou null; razao — o
   texto para o rasto; acao (opcional) — 'equipa.chave.clone' para o contador.
   Devolve: promessa da Response 401. */
async function recusar(env, quem, razao, acao) {
  const eu = quem ? { discordId: idDeEquipa(quem), nome: quem.nome, papeis: cargosDaLinha(quem.papeis) } : { discordId: '?', nome: '' };
  await auditar(env, eu, acao || 'equipa.recusado', quem ? quem.id : null, 'chave de acesso: ' + razao);
  await rateLimit(env, 'eqg:', ALARME_RECUSAS, 3600);
  return err(401, RECUSA);
}

/* Abre a sessão de chave de um membro, depois de a chave se confirmar: os
   cargos deste ambiente (lib/papeis.js:papeisDoAmbiente), a linha
   equipa.entrar no rasto — sem ela não se entra —, e o cookie.
   Recebe: env; membro — a linha; chave — {id, aparelho}; detalhe — o texto do
   rasto; s — a sessão de equipa.js (abrirSessaoDeChave, cookieDaEquipa).
   Devolve: promessa da Response: 200 com {ok, depois} e o Set-Cookie, 403
   quando o cargo não entra aqui, 503 sem rasto. */
async function entrarComChave(env, membro, chave, detalhe, s) {
  const todos = cargosDaLinha(membro.papeis);
  const papeis = papeisDoAmbiente(env, todos);
  const eu = { discordId: idDeEquipa(membro), nome: membro.nome, papeis: todos };
  if (!papeis.length) {
    await auditar(env, eu, 'equipa.recusado', membro.id, 'chave de acesso: o cargo (' + nomeDoPapel(todos) + ') não entra no back office deste ambiente');
    return err(403, recusaDoAmbiente(env, todos).replace(/: corre o \/entrar do bot[^.]*\./, '.'));
  }
  const registado = await auditar(env, eu, 'equipa.entrar', membro.id, detalhe + (chave.aparelho ? ' (' + chave.aparelho + ')' : ''));
  if (!registado) return err(503, 'A auditoria não está a escrever: sem rasto não se entra. Tenta outra vez.');
  const token = await s.abrirSessaoDeChave(env, membro, chave.id, papeis);
  return new Response(JSON.stringify({ ok: true, depois: '/equipa' }), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
      'Set-Cookie': s.cookieDaEquipa(token),
    },
  });
}

/* As rotas sem sessão, no host da equipa: entrar com a chave, o convite, e a
   recuperação do master. Cada POST passa pelas duas guardas de pedidos de fora
   (equipa.js:pedidoDeFora, com a Origin null das páginas no-referrer, e
   equipa.js:escritaSemCliente: o cabeçalho do back office e o JSON). Essas
   e as da sessão chegam de equipa.js, que é quem chama: importá-las daqui
   fazia um ciclo (equipa.js carrega este ficheiro).
   Recebe: c — o contexto do pedido ({env, request, path, method, url, ctx});
   s — {pedidoDeFora, escritaSemCliente, abrirSessaoDeChave, cookieDaEquipa}.
   Devolve: promessa da Response, ou de null quando o caminho não é daqui. */
export async function rotasChavesDaEntrada(c, s) {
  const { env, request, path, method, url } = c;
  const convite = path === '/equipa/convite' || path.startsWith('/equipa/convite/');
  const recuperar = path === '/equipa/recuperar' || path.startsWith('/equipa/recuperar/');
  if (!convite && !recuperar && !path.startsWith('/equipa/chave/')) return null;
  if (!rpDe(env, url)) return err(503, SEM_HOST);
  const ip = clientIp(request);

  // as páginas da ligação do convite e da recuperação: abrir não gasta nada
  if ((path === '/equipa/convite' || path === '/equipa/recuperar') && method === 'GET') {
    if (!(await rateLimit(env, 'eqconv:' + ip, TETO_CONVITE_IP, 900))) return err(429, 'Muitas tentativas. Espera um pouco e tenta outra vez.');
    const tipo = convite ? 'convite' : 'recuperacao';
    const token = url.searchParams.get(convite ? 'c' : 'r') || '';
    const v = await verConvite(env, token, tipo);
    const { paginaChave } = await import('./equipa-vista.js');
    return paginaChave(convite ? 'convite' : 'recuperar', v ? { token, nome: v.membro.nome, papeis: cargosDaLinha(v.membro.papeis) } : null, env);
  }
  if (method !== 'POST') return err(405, 'Método não permitido.');
  const fora = s.pedidoDeFora(request, url, true) || s.escritaSemCliente(request, path);
  if (fora) return fora;
  const b = (await body(request)) || {};

  /* ---- entrar com a chave de acesso: as opções, e a resposta ---- */
  if (path === '/equipa/chave/opcoes' || path === '/equipa/chave/entrar') {
    if (!(await rateLimit(env, 'eqip:' + ip, TETO_IP, 900))) return err(429, 'Muitas tentativas. Espera um pouco e tenta outra vez.');
    if (path === '/equipa/chave/opcoes') {
      // só pela tabela dos desafios: a trabalhar não se chega lá
      if (!(await rateLimit(env, 'eqdes:', TETO_DESAFIOS, 3600))) return err(429, 'Muitas tentativas. Espera um pouco e tenta outra vez.');
      const { generateAuthenticationOptions } = await import('@simplewebauthn/server');
      const desafio = await criarDesafio(env, 'entrada');
      const opcoes = await generateAuthenticationOptions({
        rpID: rpDe(env, url).rpID, challenge: bytesDeB64(desafio), userVerification: 'required', timeout: ESPERA,
      });
      return json({ opcoes });
    }
    const resposta = b.resposta;
    if (!respostaComForma(resposta, false)) return recusar(env, null, 'resposta sem forma');
    const d = await gastarDesafio(env, desafioDaResposta(resposta), 'entrada');
    if (!d) return recusar(env, null, 'desafio gasto, expirado ou de outro fim');
    const achada = await chaveComMembro(env, resposta.id);
    if (!achada) return recusar(env, null, 'chave desconhecida');
    const { chave, membro } = achada;
    if (!membro || membro.removed_at) return recusar(env, membro, 'membro removido');
    const handle = resposta.response.userHandle;
    if (handle && handle !== b64DeBytes(bytesDoMembro(membro.id))) return recusar(env, membro, 'a chave não é deste membro');
    const { verifyAuthenticationResponse } = await import('@simplewebauthn/server');
    const rp = rpDe(env, url);
    let v;
    try {
      v = await verifyAuthenticationResponse({
        response: resposta, expectedChallenge: d.desafio, expectedOrigin: rp.origem, expectedRPID: rp.rpID,
        credential: {
          id: chave.id, publicKey: bytesDeB64(chave.chave_publica), counter: Number(chave.contador) || 0,
          transports: chave.transportes ? chave.transportes.split(',') : undefined,
        },
        requireUserVerification: true,
      });
    } catch (e) {
      const m = String((e && e.message) || e);
      if (/counter/i.test(m)) return recusar(env, membro, 'o contador recuou na chave ' + chave.id.slice(0, 12) + ': pode ser um clone', 'equipa.chave.clone');
      return recusar(env, membro, m.slice(0, 200));
    }
    if (!v.verified) return recusar(env, membro, 'a assinatura não se confirmou');
    await chaveUsada(env, chave.id, v.authenticationInfo.newCounter);
    return entrarComChave(env, membro, chave, 'com a chave de acesso', s);
  }

  /* ---- o convite e a recuperação: criar a chave e entrar ---- */
  if (convite || recuperar) {
    if (!(await rateLimit(env, 'eqconv:' + ip, TETO_CONVITE_IP, 900))) return err(429, 'Muitas tentativas. Espera um pouco e tenta outra vez.');
    if (path === '/equipa/recuperar') return pedirRecuperacao(c);
    const tipo = convite ? 'convite' : 'recuperacao';
    const fim = convite ? 'registo' : 'recuperacao';
    const gasto = convite ? CONVITE_GASTO : RECUPERACAO_GASTA;
    const opcoes = path === '/equipa/convite/opcoes' || path === '/equipa/recuperar/opcoes';
    const registar = path === '/equipa/convite/registar' || path === '/equipa/recuperar/registar';
    if (!opcoes && !registar) return err(404, 'Rota desconhecida.');
    const v = await verConvite(env, String(b.token || ''), tipo);
    if (!v) return err(410, gasto);
    if (opcoes) {
      const desafio = await criarDesafio(env, fim, v.membro.id, v.hash);
      return json({ opcoes: await opcoesDeRegisto(env, url, v.membro, desafio, await chavesDe(env, v.membro.id)) });
    }
    const resposta = b.resposta;
    const eu = { discordId: idDeEquipa(v.membro), nome: v.membro.nome, papeis: cargosDaLinha(v.membro.papeis) };
    const qual = convite ? 'convite' : 'recuperação';
    if (!respostaComForma(resposta, true)) {
      await auditar(env, eu, 'equipa.recusado', v.membro.id, qual + ': resposta sem forma');
      return err(400, 'O aparelho não mandou uma chave de acesso. Tenta outra vez.');
    }
    const d = await gastarDesafio(env, desafioDaResposta(resposta), fim);
    if (!d || d.membro_id !== v.membro.id || d.convite !== v.hash) {
      await auditar(env, eu, 'equipa.recusado', v.membro.id, qual + ': desafio gasto, expirado ou de outro membro ou convite');
      return err(400, 'O pedido expirou. Tenta outra vez.');
    }
    const r = await conferirRegisto(env, url, resposta, d.desafio);
    if (r.erro) {
      await auditar(env, eu, 'equipa.recusado', v.membro.id, qual + ': ' + r.erro);
      return err(400, 'O aparelho não criou uma chave de acesso que sirva. Tenta outra vez.');
    }
    if (!(await gastarConvite(env, v.hash, tipo))) return err(410, gasto);
    const aparelho = aparelhoDe(request.headers.get('User-Agent'));
    await guardarChave(env, {
      id: r.id, membroId: v.membro.id, chavePublica: r.chavePublica, contador: r.contador, transportes: r.transportes, aparelho, entrou: true,
      origem: convite ? 'convite:' + v.criadoPor : 'recuperacao',
    });
    await auditar(env, eu, 'equipa.chave.adicionar', v.membro.id, (convite ? 'pelo convite' : 'pela recuperação por email') + (aparelho ? ' (' + aparelho + ')' : ''));
    if (recuperar) await auditar(env, eu, 'equipa.recuperar', v.membro.id, 'chave nova criada pela ligação do email');
    return entrarComChave(env, v.membro, { id: r.id, aparelho }, convite ? 'com a chave de acesso, acabada de criar pelo convite' : 'com a chave de acesso, acabada de criar pela recuperação', s);
  }
  return err(404, 'Rota desconhecida.');
}

/* «Perdi a minha chave de acesso»: com o segredo EQUIPA_RECUPERACAO_EMAIL e um
   membro master, cria uma recuperação de 30 minutos para o master mais antigo
   e manda a ligação para esse endereço fixo (quem carrega não escolhe para
   onde vai). Enquanto houver uma ligação viva, não manda outra nem a apaga
   (quem carrega não estraga a que o master tem aberta), e isso vê-se antes
   dos limites, para não os gastar. Os limites: 1 por hora por IP, 3 por hora
   e 6 por dia de todos (eqrecip:, eqrec:, eqrecd:), que protegem também a
   conta do Resend que a app usa. A resposta é sempre a mesma frase e sai já:
   tudo o resto (os limites, a base, o email e o rasto) corre depois, no
   ctx.waitUntil, para o tempo de resposta também não dizer se há segredo,
   master, ligação viva ou limite. O rasto diz o que aconteceu. Um email que
   não sai anula a ligação que levava (ninguém a recebeu), para o «Perdi»
   seguinte poder mandar outra; e um erro no caminho fica no rasto e na
   consola, nunca engolido calado.
   Recebe: c — o contexto do pedido.
   Devolve: promessa da Response 200, sempre com a FRASE_RECUPERAR. */
async function pedirRecuperacao(c) {
  const { env, url, ctx, request } = c;
  const ip = clientIp(request);
  const trabalho = (async () => {
    let o = '', alvo = null;
    const m = env.EQUIPA_RECUPERACAO_EMAIL ? await masterDaRecuperacao(env) : null;
    if (!env.EQUIPA_RECUPERACAO_EMAIL) o = 'sem o segredo EQUIPA_RECUPERACAO_EMAIL: nada enviado';
    else if (!m) o = 'sem nenhum membro master: nada enviado';
    else if (await recuperacaoViva(env, m.id)) { alvo = m.id; o = 'já há uma ligação por usar: nada enviado'; }
    else if (!(await rateLimit(env, 'eqrecip:' + ip, TETO_RECUPERAR_IP, 3600)) ||
      !(await rateLimit(env, 'eqrec:', TETO_RECUPERAR, 3600)) ||
      !(await rateLimit(env, 'eqrecd:', TETO_RECUPERAR_DIA, 86400))) { alvo = m.id; o = 'limite atingido: nada enviado'; }
    else {
      alvo = m.id;
      const conv = await criarConvite(env, m.id, 'recuperacao', 'recuperacao');
      const ligacao = rpDe(env, url).origem + '/equipa/recuperar?r=' + conv.token;
      o = 'ligação enviada para o email da recuperação';
      const { emailRecuperarEquipa } = await import('./lib/correio.js');
      let r;
      try {
        r = await emailRecuperarEquipa(env, env.EQUIPA_RECUPERACAO_EMAIL, ligacao);
      } catch (e) {
        r = { enviado: false, motivo: String((e && e.message) || e) };
      }
      if (!r.enviado) {
        await gastarConvite(env, await hashDoToken(conv.token), 'recuperacao');
        o = 'o email não saiu: a ligação foi anulada';
        await auditar(env, { discordId: '?', nome: '' }, 'equipa.recuperar.falhou', alvo, String(r.motivo || '').slice(0, 200));
      }
    }
    await auditar(env, { discordId: '?', nome: '' }, 'equipa.recuperar.pedido', alvo, o);
  })().catch(async (e) => {
    const motivo = String((e && e.message) || e).slice(0, 200);
    console.error('equipa.recuperar: ' + motivo);
    try {
      await auditar(env, { discordId: '?', nome: '' }, 'equipa.recuperar.falhou', null, motivo);
    } catch (e2) {
      console.error('equipa.recuperar: sem rasto (' + String((e2 && e2.message) || e2).slice(0, 200) + ')');
    }
  });
  if (ctx && ctx.waitUntil) ctx.waitUntil(trabalho); else await trabalho;
  return json({ ok: true, mensagem: FRASE_RECUPERAR });
}

/* -------------------------- com sessão de equipa -------------------------- */

// Recebe: eu — a sessão de equipa. Devolve: true se um dos papéis for master.
const eMaster = (eu) => ((eu.papeis || [eu.papel]).indexOf('master') > -1);

/* O membro da sessão: o da chave com que se entrou, ou, numa sessão do
   Discord, o membro ligado a essa pessoa (depois do arranque).
   Recebe: env; eu — a sessão de equipa.
   Devolve: promessa da linha, ou de null. */
async function membroDaSessao(env, eu) {
  if (eu.origem === 'chave') return membroAtivo(env, eu.membroId);
  return membroDoDiscord(env, eu.discordId);
}

/* O rasto primeiro, nas ações do master: sem a linha, a ação não acontece.
   Recebe: env; eu; acao; alvo; detalhe.
   Devolve: promessa de null quando escreveu, ou da Response 500. */
async function rastoPrimeiro(env, eu, acao, alvo, detalhe) {
  if (await auditar(env, eu, acao, alvo, detalhe)) return null;
  return err(500, 'A auditoria não está a escrever: sem rasto não se mexe na equipa.');
}

/* O motivo de uma ação do master: 5 a 300 caracteres, fica no rasto.
   Recebe: b — o corpo do pedido.
   Devolve: o motivo, ou '' quando falta. */
function motivoDe(b) {
  const m = String((b && b.motivo) || '').trim().slice(0, 300);
  return m.length >= 5 ? m : '';
}

/* As rotas com sessão: as tuas chaves (/api/equipa/chaves…, de todos) e a
   gestão da equipa (/api/equipa/membros…, só do master). Chegam aqui depois
   da sessão e das guardas de sempre (index.js: pedidoDeFora e escritaSemCliente).
   Recebe: c — o contexto do pedido ({env, request, path, method, url, eu}).
   Devolve: promessa da Response, ou de null quando o caminho não é daqui. */
export async function rotasChavesDaEquipa(c) {
  const { env, request, path, method, url, eu } = c;
  if (!rpDe(env, url)) return err(503, SEM_HOST);
  const quem = { discordId: eu.discordId, nome: eu.nome, papeis: eu.papeis || [eu.papel] };

  /* ---- a tua chave de acesso ---- */
  if (path === '/api/equipa/chaves' && method === 'GET') {
    const m = await membroDaSessao(env, eu);
    const nomes = m ? await nomesDaEquipa(env) : null;
    return json({
      membro: m ? { id: m.id, nome: m.nome, papeis: cargosDaLinha(m.papeis), discord: !!m.discord_id } : null,
      chaves: m ? (await chavesDe(env, m.id)).map((k) => chavePublica(k, nomes)) : [],
      origem: eu.origem === 'chave' ? 'chave' : 'discord', chaveDaSessao: eu.chaveId || null,
      podeCriar: !!m || eMaster(eu),
    });
  }
  if ((path === '/api/equipa/chaves/opcoes' || path === '/api/equipa/chaves') && method === 'POST') {
    const m = await membroDaSessao(env, eu);
    // o arranque: só o master que entra pelo Discord cria o seu membro; os outros pedem um convite
    if (!m && (eu.origem === 'chave' || !eMaster(eu))) return err(403, 'Pede um convite ao master para teres uma chave de acesso.');
    // e quem já foi membro e foi removido não volta por aqui: a remoção é do master
    if (!m) {
      const antes = await seguirABase(env, eu.discordId, quem.papeis);
      if (antes && antes.removido) return err(403, 'Foste removido da equipa do back office: pede um convite ao master.');
    }
    const b = (await body(request)) || {};
    if (path === '/api/equipa/chaves/opcoes') {
      if (!(await rateLimit(env, 'eqchave:equipa:' + (m ? m.id : eu.discordId), TETO_CHAVES_DIA, 86400))) {
        return err(429, 'Já adicionaste muitas chaves hoje. Tenta amanhã.');
      }
      const alvo = m || { id: aleatorioHex(16), nome: eu.nome };
      const preso = m ? m.id : 'discord:' + eu.discordId + ':' + alvo.id;
      const desafio = await criarDesafio(env, 'chave', preso);
      return json({ opcoes: await opcoesDeRegisto(env, url, alvo, desafio, m ? await chavesDe(env, m.id) : []) });
    }
    const resposta = b.resposta;
    if (!respostaComForma(resposta, true)) {
      await auditar(env, quem, 'equipa.recusado', m ? m.id : null, 'chave nova: resposta sem forma');
      return err(400, 'O aparelho não mandou uma chave de acesso. Tenta outra vez.');
    }
    const d = await gastarDesafio(env, desafioDaResposta(resposta), 'chave');
    const arranque = !m && d && d.membro_id.startsWith('discord:' + eu.discordId + ':');
    if (!d || (m ? d.membro_id !== m.id : !arranque)) {
      await auditar(env, quem, 'equipa.recusado', m ? m.id : null, 'chave nova: desafio gasto, expirado ou de outra pessoa');
      return err(400, 'O pedido expirou. Tenta outra vez.');
    }
    const r = await conferirRegisto(env, url, resposta, d.desafio);
    if (r.erro) {
      await auditar(env, quem, 'equipa.recusado', m ? m.id : null, 'chave nova: ' + r.erro);
      return err(400, 'O aparelho não criou uma chave de acesso que sirva. Tenta outra vez.');
    }
    let membro = m;
    if (!membro) {
      // o membro do master, ligado ao Discord, com os cargos que o Discord lhe dá agora (os deste ambiente);
      // o rasto primeiro, como nas outras ações do master: sem ele, o membro não nasce
      const papeis = cargosDoAmbiente(env).filter((p) => quem.papeis.indexOf(p) > -1);
      const id = d.membro_id.split(':').pop();
      const sem = await rastoPrimeiro(env, quem, 'equipa.convidar', id, 'arranque pelo Discord: ' + nomeLimpo(eu.nome) + ' (' + nomeDoPapel(papeis) + ')');
      if (sem) return sem;
      try {
        membro = await criarMembro(env, { id, nome: eu.nome, papeis, discordId: eu.discordId, criadoPor: eu.discordId });
      } catch (e) {
        return err(409, 'Já tens um membro da equipa. Recarrega a página.');
      }
    }
    const aparelho = aparelhoDe(request.headers.get('User-Agent'));
    await guardarChave(env, {
      id: r.id, membroId: membro.id, chavePublica: r.chavePublica, contador: r.contador, transportes: r.transportes, aparelho,
      origem: m ? 'propria' : 'arranque',
    });
    await auditar(env, quem, 'equipa.chave.adicionar', membro.id, 'a própria pessoa' + (aparelho ? ' (' + aparelho + ')' : ''));
    return json({ ok: true, chave: { id: r.id, aparelho } });
  }
  const mMinha = /^\/api\/equipa\/chaves\/([A-Za-z0-9_-]{16,1400})\/remover$/.exec(path);
  if (mMinha && method === 'POST') {
    const m = await membroDaSessao(env, eu);
    if (!m) return err(404, 'Não tens chaves de acesso.');
    const todas = await chavesDe(env, m.id);
    if (!todas.some((k) => k.id === mMinha[1])) return err(404, 'Essa chave já não existe.');
    // a última só sai a quem ainda entra pelo Discord (até ao KAN-516)
    if (todas.length <= 1 && !m.discord_id) return err(409, 'É a tua única chave de acesso: adiciona outra antes de remover esta.');
    const sem = await rastoPrimeiro(env, quem, 'equipa.chave.remover', m.id, 'a própria pessoa: ' + mMinha[1].slice(0, 12));
    if (sem) return sem;
    await removerChave(env, m.id, mMinha[1]);
    return json({ ok: true });
  }

  /* ---- a equipa: só do master ---- */
  if (path !== '/api/equipa/membros' && !path.startsWith('/api/equipa/membros/')) return null;
  if (!eMaster(eu)) return err(403, 'Gerir a equipa é só do master.');
  if (path === '/api/equipa/membros' && method === 'GET') {
    const m = await membroDaSessao(env, eu);
    return json({
      membros: await listarMembros(env), cargos: cargosDoAmbiente(env),
      recuperacao: !!env.EQUIPA_RECUPERACAO_EMAIL, eu: m ? m.id : null,
    });
  }
  const b = method === 'POST' ? ((await body(request)) || {}) : {};
  const ligacaoDe = (token) => rpDe(env, url).origem + '/equipa/convite?c=' + token;
  if (path === '/api/equipa/membros' && method === 'POST') {
    const nome = nomeLimpo(b.nome);
    if (!nome) return err(400, 'Escreve o nome de quem convidas.');
    const papeis = cargosPedidos(env, b.cargos);
    if (!papeis) return err(400, 'Escolhe os cargos entre os deste back office: ' + cargosDoAmbiente(env).join(', ') + '.');
    const id = aleatorioHex(16);
    const sem = await rastoPrimeiro(env, quem, 'equipa.convidar', id, nome + ' (' + nomeDoPapel(papeis) + ')');
    if (sem) return sem;
    const membro = await criarMembro(env, { id, nome, papeis, criadoPor: eu.discordId });
    const conv = await criarConvite(env, membro.id, 'convite', eu.discordId);
    return json({ membro: { id: membro.id, nome, papeis }, ligacao: ligacaoDe(conv.token), expira: conv.expira });
  }
  const mm = /^\/api\/equipa\/membros\/([a-f0-9]{32})(\/convite|\/cargos|\/remover|\/chaves\/([A-Za-z0-9_-]{16,1400})\/remover)$/.exec(path);
  if (!mm || method !== 'POST') return err(404, 'Rota desconhecida.');
  const alvo = await membroAtivo(env, mm[1]);
  if (!alvo) return err(404, 'Este membro já não existe.');
  const antes = cargosDaLinha(alvo.papeis);
  if (mm[2] === '/convite') {
    const sem = await rastoPrimeiro(env, quem, 'equipa.convidar', alvo.id, 'outra vez: ' + alvo.nome + ' (' + nomeDoPapel(antes) + ')');
    if (sem) return sem;
    const conv = await criarConvite(env, alvo.id, 'convite', eu.discordId);
    return json({ ligacao: ligacaoDe(conv.token), expira: conv.expira });
  }
  const motivo = motivoDe(b);
  if (!motivo) return err(400, 'Escreve o motivo, com 5 caracteres ou mais: fica no rasto.');
  if (mm[2] === '/cargos') {
    const papeis = cargosPedidos(env, b.cargos);
    if (!papeis) return err(400, 'Escolhe os cargos entre os deste back office: ' + cargosDoAmbiente(env).join(', ') + '.');
    const sem = await rastoPrimeiro(env, quem, 'equipa.cargos', alvo.id, alvo.nome + ': ' + nomeDoPapel(antes) + ' → ' + nomeDoPapel(papeis) + ' · ' + motivo);
    if (sem) return sem;
    const r = await mudarCargos(env, alvo.id, papeis);
    if (r !== 'ok') await auditar(env, quem, 'equipa.cargos.falhou', alvo.id, r === 'ultimo-master' ? 'o último master não perde o cargo' : 'o membro já não existe');
    if (r === 'ultimo-master') return err(409, 'É o último master da equipa: adiciona outro master antes.');
    if (r !== 'ok') return err(404, 'Este membro já não existe.');
    // sem um cargo que abra contas neste ambiente (no dev, só o master), as vistas só de leitura que tinha abertas fecham (KAN-527)
    await fecharSeJaNaoAbre(env, idDeEquipa(alvo), papeis, 'quem a abriu perdeu o cargo que abre contas (' + nomeDoPapel(papeis) + ')');
    return json({ ok: true, papeis });
  }
  if (mm[2] === '/remover') {
    const sem = await rastoPrimeiro(env, quem, 'equipa.membro.remover', alvo.id, alvo.nome + ' (' + nomeDoPapel(antes) + ') · ' + motivo);
    if (sem) return sem;
    const r = await removerMembro(env, alvo.id, eu.discordId);
    if (r !== 'ok') await auditar(env, quem, 'equipa.membro.remover.falhou', alvo.id, r === 'ultimo-master' ? 'o último master não se remove' : 'o membro já não existe');
    if (r === 'ultimo-master') return err(409, 'É o último master da equipa: adiciona outro master antes.');
    if (r !== 'ok') return err(404, 'Este membro já não existe.');
    // as vistas só de leitura que tinha abertas fecham com ele (KAN-527)
    await fecharVistasDeQuem(env, idDeEquipa(alvo), 'quem a abriu foi removido da equipa');
    return json({ ok: true });
  }
  // remover uma chave de um membro
  const sem = await rastoPrimeiro(env, quem, 'equipa.chave.remover', alvo.id, alvo.nome + ': ' + mm[3].slice(0, 12) + ' · ' + motivo);
  if (sem) return sem;
  if (!(await removerChave(env, alvo.id, mm[3]))) return err(404, 'Essa chave já não existe.');
  return json({ ok: true });
}
