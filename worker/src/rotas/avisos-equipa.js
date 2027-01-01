/* As rotas dos avisos da equipa (KAN-513)
   ---------------------------------------
   /api/equipa/avisos…, com sessão da equipa e as guardas de sempre (index.js):
   o que a secção «Avisos» do back office lê e muda. Cada pessoa só mexe nos
   seus, seja qual for o cargo. Os avisos ligam-se a um membro da equipa: quem
   entra pelo Discord sem ter membro cria primeiro a chave de acesso.

   /api/equipa/deploy-falhou, sem sessão: é o deploy.yml que a chama quando um
   deploy falha (scripts/avisar-deploy.mjs), com uma assinatura feita com a
   TESTE_CHAVE, que o GitHub e os dois workers já têm. O segredo não viaja. */

import { json, err, body } from '../lib/http.js';
import { auditar } from '../lib/auditoria.js';
import { rateLimit } from '../lib/limites.js';
import { membroDaSessao, aparelhoDe } from '../equipa-chaves.js';
import { deB64, subscricaoLimpa } from '../lib/web-push.js';
import {
  avisarEquipa, avisoDeTeste, aparelhoVisto, confirmarEmail, escolher, estadoDosAvisos, guardarAparelho,
  pedirEmail, removerAparelho, removerEmail, tiposDe,
} from '../lib/avisos-equipa.js';

// quantos avisos de teste e quantos códigos pode cada pessoa pedir numa hora
const TESTES_HORA = 10, CODIGOS_HORA = 5;
const RE_EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
// quanto vale a assinatura de um deploy que falhou, e a forma do número da corrida
const DEPLOY_VALE_MS = 10 * 60 * 1000;
const RE_CORRIDA = /^[0-9]{1,12}$/;

/* As rotas da secção «Avisos».
   Recebe: c — o contexto do pedido ({env, request, path, method, eu}).
   Devolve: promessa da Response, ou de null quando o caminho não é daqui. */
export async function rotasAvisos(c) {
  const { env, request, path, method } = c;
  const eu = c.eu, m = await membroDaSessao(env, eu), papeis = eu.papeis || [eu.papel], agora = Date.now();
  const sessao = { token: eu.token, chaveId: eu.chaveId };
  // o segredo que falta diz-se pelo nome, para quem o cria não ter de o adivinhar
  const estado = async () => ({ membro: true, segredo: env.ENV_NAME ? 'VAPID_CHAVES_DEV' : 'VAPID_CHAVES', ...(await estadoDosAvisos(env, m.id, papeis)) });

  if (path === '/api/equipa/avisos' && method === 'GET') {
    return json(m ? await estado() : { membro: false, podeCriar: eu.origem !== 'chave' && papeis.includes('master') });
  }
  if (method !== 'POST') return null;
  const b = (await body(request)) || {};

  // o back office abriu num browser com os avisos ligados: também quando quem entrou não é membro, para o aparelho de outra pessoa sair
  if (path === '/api/equipa/avisos/aparelhos/visto') return json({ id: await aparelhoVisto(env, m ? m.id : '', sessao, b.endereco, agora) });
  if (!m) return err(403, 'Os avisos ligam-se a um membro da equipa. Cria primeiro a tua chave de acesso.');

  /* O rasto primeiro: sem a linha, não se muda nada. Nunca leva o email nem o
     endereço do aparelho.
     Recebe: acao; detalhe. Devolve: promessa de null, ou da Response 500. */
  const semRasto = async (acao, detalhe) => ((await auditar(env, { discordId: eu.discordId, nome: eu.nome, papeis }, acao, m.id, detalhe))
    ? null : err(500, 'A auditoria não está a escrever: sem rasto não se mexe nos avisos.'));

  if (path === '/api/equipa/avisos/aparelhos') {
    const sub = await subscricaoLimpa(b.subscricao);
    if (!sub) return err(400, 'Este browser usa um serviço de avisos que o back office não conhece. Experimenta no Chrome, no Edge, no Firefox ou no Safari.');
    const nome = aparelhoDe(request.headers.get('User-Agent'));
    const sem = await semRasto('equipa.avisos.ligar', nome);
    if (sem) return sem;
    const id = await guardarAparelho(env, m.id, sessao, sub, nome, agora);
    return json({ ...(await estado()), id }, 201);
  }
  const ap = /^\/api\/equipa\/avisos\/aparelhos\/([a-f0-9]{32})\/remover$/.exec(path);
  if (ap) {
    const sem = await semRasto('equipa.avisos.desligar', ap[1].slice(0, 8));
    if (sem) return sem;
    if (!(await removerAparelho(env, m.id, ap[1]))) return err(404, 'Esse aparelho já não recebe avisos.');
    return json(await estado());
  }
  if (path === '/api/equipa/avisos/tipos') {
    if (!tiposDe(env, papeis).includes(b.tipo) || (b.por !== 'push' && b.por !== 'email') || typeof b.ligado !== 'boolean') return err(400, 'Esse aviso não existe para o teu cargo.');
    const sem = await semRasto('equipa.avisos.escolher', b.tipo + ' · ' + b.por + ' · ' + (b.ligado ? 'ligado' : 'desligado'));
    if (sem) return sem;
    await escolher(env, m.id, b.tipo, b.por, b.ligado, agora);
    return json({ ok: true });
  }
  if (path === '/api/equipa/avisos/email') {
    const email = String(b.email || '').trim();
    if (email.length > 254 || !RE_EMAIL.test(email)) return err(400, 'Escreve um email completo, como nome@exemplo.pt.');
    if (!(await rateLimit(env, 'eqcodigo:equipa:' + m.id, CODIGOS_HORA, 3600))) return err(429, 'Já pediste vários códigos. Espera uma hora.');
    const sem = await semRasto('equipa.avisos.email', 'pediu um código');
    if (sem) return sem;
    if (!(await pedirEmail(env, m.id, email, agora))) return err(502, 'O código não seguiu. Tenta outra vez daqui a pouco.');
    return json(await estado());
  }
  if (path === '/api/equipa/avisos/email/confirmar') {
    const codigo = String(b.codigo || '').replace(/\s/g, '');
    if (!/^\d{6}$/.test(codigo)) return err(400, 'O código tem 6 algarismos.');
    const sem = await semRasto('equipa.avisos.email', 'escreveu um código');
    if (sem) return sem;
    if (!(await confirmarEmail(env, m.id, codigo, agora))) return err(400, 'Este código não serve. Confirma-o no email, ou pede outro.');
    return json(await estado());
  }
  if (path === '/api/equipa/avisos/email/remover') {
    const sem = await semRasto('equipa.avisos.email', 'removeu o email');
    if (sem) return sem;
    await removerEmail(env, m.id, agora);
    return json(await estado());
  }
  if (path === '/api/equipa/avisos/teste') {
    if (!(await rateLimit(env, 'eqaviso:equipa:' + m.id, TESTES_HORA, 3600))) return err(429, 'Já pediste vários avisos de teste. Espera uma hora.');
    return json(await avisoDeTeste(env, m.id, agora));
  }
  return null;
}

/* O texto que o deploy assina: com o prefixo só deste uso (a TESTE_CHAVE
   assina também as ligações do /test) e com o host, para a assinatura de um
   ambiente não servir no outro.
   Recebe: host; corrida — o número da corrida; hora — em ms.
   Devolve: o texto. */
export const textoDoDeploy = (host, corrida, hora) => 'deploy-falhou:' + host + ':' + corrida + ':' + hora;

/* Um deploy falhou: avisa quem programa. Só aceita o pedido assinado dos
   últimos 10 minutos.
   Recebe: c — o contexto do pedido; o corpo é { corrida, hora, assinatura }.
   Devolve: promessa da Response: 200 com { ok }, 403 sem uma assinatura que
   sirva, 405 noutro método, 503 sem a TESTE_CHAVE. */
export async function rotaDoDeploy({ env, request, ctx, url, method }) {
  if (method !== 'POST') return err(405, 'Método não permitido.');
  if (!env.TESTE_CHAVE) return err(503, 'Falta a TESTE_CHAVE neste ambiente.');
  const b = (await body(request)) || {};
  const corrida = String(b.corrida || ''), hora = Number(b.hora), dada = deB64(b.assinatura), enc = new TextEncoder();
  if (!RE_CORRIDA.test(corrida) || !dada || !(Math.abs(Date.now() - hora) <= DEPLOY_VALE_MS)) return err(403, 'Assinatura inválida.');
  const chave = await crypto.subtle.importKey('raw', enc.encode(env.TESTE_CHAVE), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('HMAC', chave, dada, enc.encode(textoDoDeploy(url.host, corrida, hora))))) return err(403, 'Assinatura inválida.');
  const aviso = avisarEquipa(env, ctx, { tipo: 'deploy', alvo: corrida });
  if (!(ctx && ctx.waitUntil)) await aviso;
  return json({ ok: true });
}
