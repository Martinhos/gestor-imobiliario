// Worker do Rendorium (nome interno: gestor-imobiliario): /api/* vai para a API (D1 + KV);
// tudo o resto é servido pelos assets estáticos (a PWA em web/).

import { handleApi, recordReport } from './api.js';
import { mascararTokens, registarErro } from './lib/relatos.js';
import { medirPedido, pulsar } from './lib/medidas.js';
import { CSP_ANEXO, CSP_ESTRITA } from './lib/http.js';
import { CRON_DIARIO } from './lib/auditoria.js';
import { limparLimites } from './lib/limites.js';
import { varrerAnexos } from './files.js';
import { cloudflareUsage, dailyReport, watchLimits } from './notify.js';
import { copiar } from './salvaguarda.js';
import { recursoDePagina } from './paginas-recursos.js';
import { CAMINHOS_DE_IDENTIDADE, identidadeDeDev } from './lib/identidade.js';
import { assetLinksDoDev, portaDoDev } from './teste.js';
import { CABECALHO_LEITURA } from './auth.js';
import { caminhoDaApp, caminhoDaEquipa, enderecoUnico, noHostDaEquipa, origemDaApp } from './lib/endereco-unico.js';

/* Os dois scripts em linha do web/index.html — a armadilha de erros e a cura
   do arranque — têm de correr antes de qualquer ficheiro, e por isso não podem
   sair para um .js. Entram na política pelo sha256 do texto exato entre as
   etiquetas, com fins de linha LF, que é como o ficheiro vai para produção.
   Sem o «unsafe-inline» nenhum outro script ou folha em linha corre: o CSS da
   app vive no web/estilos.css e os eventos em data-click (web/app/eventos.js).
   O testes/csp.test.js confere que estes hashes continuam a bater com o
   ficheiro, aqui e no web/_headers, que tem de ficar igual. */
const HASHES_EM_LINHA = "'sha256-c4UA1V+48Fe1JESBNvW0EoXCeYe6ELM2ka4toVHOtm4=' " +
  "'sha256-dOWyPmDWCNjOauaFadEMzAWiQMAhldb2MQT5bP86V3A='";
/* A app não carrega nada de fora, tirando o botão de entrada com Google e as
   estatísticas do Cloudflare Web Analytics: o Cloudflare injeta em cada página
   o beacon.min.js (static.cloudflareinsights.com), que manda as visitas para
   cloudflareinsights.com. Sem cookies; recusado aqui, não registava nada e
   ainda disparava a cura do arranque (index.html:deFora). */
const CSP = [
  "default-src 'self'",
  "script-src 'self' " + HASHES_EM_LINHA + " https://accounts.google.com/gsi/client https://static.cloudflareinsights.com",
  /* Os três sha256 não são nossos: são da folha que o botão de entrada com
     Google injeta na página (<style id="googleidentityservice_button_styles">,
     escrita pelo accounts.google.com/gsi/client), que o Google serve em três
     variantes conforme o browser — medido a 2026-12-03, a mesma em pt e en:
       88Qph… Chrome (computador e Android), Safari, a WebView do Android;
       RU4sU… Samsung Internet, Edge, Opera, e quem não diz que browser é;
       XK7Rz… Firefox.
     Sem o da variante dele, o browser recusa-a e o «G» do botão estica à
     largura do ecrã (de 18px para 344px num telemóvel de 384, e o botão de
     40px para 393px — o KAN-194). Um hash é o preço mais baixo: cada um deixa
     passar um texto exato e mais nada, ao contrário do «unsafe-inline». Em
     troca, é de um terceiro: quando o Google mudar a biblioteca, o hash
     caduca e o botão volta a crescer. Quem o apanha é o percurso da
     interface: a recusa da folha na consola (testes/ui/percorrer.js:RUIDO_DE_FORA
     só desculpa a de um atributo) e o tamanho do botão (testes/ui/percorrer.js:botaoGoogle).
     O remédio é o hash novo, que a mensagem da consola traz escrito; a
     variante de cada browser lê-se pedindo o gsi/client com o user agent dele. */
  "style-src 'self' 'sha256-88QphsXJQwxKP9xXR175ZSMzpaq6Swzj9u3QQ+G2Wig=' 'sha256-RU4sU0AaS8IBGZx8XrGt/pa9A5SLA3dQszGeqT5L3Kw=' 'sha256-XK7RzFyLTTNIa7i/q0MboN4v9nTZbxnn4RyrujogKrg=' https://accounts.google.com",
  "img-src 'self' data: blob: https://*.googleusercontent.com",
  "connect-src 'self' https://accounts.google.com https://cloudflareinsights.com",
  "frame-src https://accounts.google.com",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",   // sem clickjacking
].join('; ');

const SECURITY_HEADERS = {
  'Content-Security-Policy': CSP,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=(), payment=(), interest-cohort=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',   // o popup do Google precisa
};

/* O que uma resposta pode apertar por sua conta, e só isso.

   A regra continua a ser que os cabeçalhos de segurança se impõem por cima
   do que veio de baixo. A exceção é para apertar, nunca para afrouxar: a
   página que troca a ligação da equipa tem um token no endereço e pede
   'no-referrer', e com um `set` cego ficava com a política geral, que deixa
   sair a origem. E um anexo (GET /api/files/:id) vai com a CSP_ANEXO — a
   geral apertada, mais `sandbox` —, porque é conteúdo de terceiros servido
   nesta origem. As páginas que o worker escreve (landing, legais, docs,
   back office, entrada de teste) vão com a CSP_ESTRITA — a geral sem os três
   hashes: os dois dos scripts em linha da app e o da folha do Google, que
   nenhuma delas tem nem desenha. A lista é
   de valores exactos de propósito — assim uma
   rota não consegue afrouxar nada, mesmo por engano. */
const PODE_APERTAR = { 'Referrer-Policy': ['no-referrer'], 'Content-Security-Policy': [CSP_ANEXO, CSP_ESTRITA] };

// Veste uma resposta com os cabeçalhos de segurança antes de sair; só os
// valores exactos em PODE_APERTAR escapam a ser substituídos. Devolve uma
// Response nova — a original não se volta a usar.
// Recebe: res — a Response acabada de produzir por uma rota.
// Devolve: uma Response nova com os cabeçalhos de segurança postos — a
// original não se volta a usar.
function harden(res) {
  const out = new Response(res.body, res);
  Object.keys(SECURITY_HEADERS).forEach((k) => {
    const posto = out.headers.get(k);
    const permitidos = PODE_APERTAR[k] || [];
    if (posto && permitidos.indexOf(posto) > -1) return;   // a resposta apertou; fica
    out.headers.set(k, SECURITY_HEADERS[k]);
  });
  return out;
}

// O caminho do APK até à 27.0; desde a 28.0 é o /Rendorium.apk (KAN-193).
const CAMINHO_APK_ANTIGO = '/gestor-imobiliario.apk';

/* O caminho antigo do APK leva ao novo, no mesmo host: 301, sem cache pelo
   caminho (um 301 guardado não se desfazia se o nome voltasse a mudar).
   Recebe: url — o URL do pedido.
   Devolve: a Response do redirecionamento (ainda por vestir com o harden). */
function apkAntigoParaONovo(url) {
  return new Response(null, {
    status: 301,
    headers: { Location: new URL('/Rendorium.apk', url).href, 'Cache-Control': 'no-store' },
  });
}

/* A conta da sessão de quem pede uma página pública, para a pílula do QA.
   Em produção (sem env.ENV_NAME) nem se lê a sessão: a pílula não existe lá.
   Uma falha do KV ou da D1 conta como sem conta — a pílula não aparece, e a
   página serve-se na mesma.
   Recebe: env — o ambiente do worker; request — o pedido.
   Devolve: promessa de {id, name, email} ou null. */
async function contaDaPagina(env, request) {
  if (!env.ENV_NAME) return null;
  try {
    const { getSessionUser } = await import('./auth.js');
    return (await getSessionUser(env, request)) || null;
  } catch (e) {
    registarErro('conta da página', e);
    return null;
  }
}

/* A consulta de uma calculadora que vai por POST (guia-vista.js:calculadoraPorPost):
   o corpo do formulário, application/x-www-form-urlencoded, até 4 KB. Um GET,
   um corpo maior ou de outro tipo dão uma consulta vazia: a página volta sem
   resultado, e o endereço nunca conta.
   Recebe: request — o pedido. Devolve: promessa de URLSearchParams. */
async function consultaDoCorpo(request) {
  if (request.method !== 'POST') return new URLSearchParams();
  const tipo = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (tipo !== 'application/x-www-form-urlencoded') return new URLSearchParams();
  if (Number(request.headers.get('content-length') || 0) > 4096) return new URLSearchParams();
  const texto = await request.text();
  return texto.length > 4096 ? new URLSearchParams() : new URLSearchParams(texto);
}

/* O HTML da pílula do QA para a montra e o guia (equipa-qa.js:pilulaDasPaginas):
   '' na raiz (a montra de produção, que se guarda em cache) e fora do dev.
   Recebe: env; request; naRaiz — true no rendorium.com.
   Devolve: promessa do texto ('' sem pílula). */
async function pilulaDaPagina(env, request, naRaiz) {
  if (naRaiz || !env.ENV_NAME) return '';
  const conta = await contaDaPagina(env, request);
  if (!conta) return '';
  const { pilulaDasPaginas } = await import('./equipa-qa.js');
  return pilulaDasPaginas(env, conta);
}

export default {
  // Uma vez por dia: cópia da base para o R2 e resumo do consumo. A cópia
  // vai primeiro para o resumo do mesmo dia já poder dizer se correu bem —
  // uma cópia que deixa de acontecer só dá nas vistas quando é precisa.
  async scheduled(event, env, ctx) {
    // Dois horários. À hora certa olha-se para os limites, que é barato, e
    // (a partir das 9h em Lisboa) mandam-se os avisos dos planeados em
    // atraso, aos poucos; a cópia e o resumo são o trabalho pesado e ficam
    // uma vez por dia. O
    // diário reconhece-se pelo horário exato que o wrangler.toml agenda
    // (CRON_DIARIO) — um teste confere que os dois batem.
    const diario = event.cron === CRON_DIARIO;
    ctx.waitUntil((async () => {
      /* Cada execução deixa uma linha no op_log. O alarme não é uma linha
         com erro — é a ausência de linhas novas, que era o que ninguém via
         quando o cron morria de todo. */
      const { registarOp } = await import('./lib/auditoria.js');
      if (!diario) {
        /* O consumo da Cloudflare pede-se uma vez por hora e serve os dois:
           os avisos da vigia e a amostra do histórico (cloudflareUsage nunca
           lança; sem token ou sem resposta, null). */
        const uso = await cloudflareUsage(env).catch(() => null);
        try {
          // os contadores do travão cuja janela acabou (nunca lança)
          await limparLimites(env);
          await watchLimits(env, ctx, uso);
          await registarOp(env, 'vigia', true);
          /* O batimento para fora, e só depois de a vigia ter corrido: o
             alarme da casa é a ausência de linhas no op_log, mas quem deteta
             a ausência é este cron. Se ele morrer, ninguém dá por isso — o
             URL vive num segredo (HEARTBEAT_URL); sem ele, não bate. */
          await pulsar(env.HEARTBEAT_URL);
        } catch (e) {
          await registarOp(env, 'vigia', false, String((e && e.message) || e));
          await recordReport(env, ctx, 'infra', 'Vigia dos limites falhou',
            String((e && e.stack) || (e && e.message) || e).slice(0, 800));
        }
        /* A amostra do consumo para os gráficos da Operação (KAN-144,
           lib/consumo-serie.js:amostraDaVigia, que nunca lança): depois da
           vigia e do batimento, à parte deles — um histórico que falha não
           cala os avisos. Só uma falha deixa linha no op_log; a amostra em si
           já é a prova de que correu. */
        try {
          const { amostraDaVigia } = await import('./lib/consumo-serie.js');
          const a = await amostraDaVigia(env, uso, event.scheduledTime || Date.now());
          if (a.erros.length) await registarOp(env, 'consumo', false, a.erros.join(' · '));
        } catch (e) {
          await registarOp(env, 'consumo', false, String((e && e.message) || e));
        }
        /* O email dos planeados em atraso (lib/avisos-atraso.js, que nunca
           lança), depois da vigia e do batimento: a partir das 9h em Lisboa,
           com um número fixo de consultas e no máximo 20 emails por hora —
           o que fica vai na hora seguinte. Não vive no diário porque a cópia
           já gasta lá a sua parte das consultas que o plano gratuito deixa
           fazer numa invocação. A hora é a do agendamento (scheduledTime).
           Os lugares que sobram desses 20 são, de manhã, do email da versão
           nova dos Termos e, a seguir, do email das novidades da app
           (lib/avisos-termos.js e lib/avisos-novidades.js, só em produção),
           que só deixam linha no op_log quando mandaram ou falharam. Os 20
           são para os três juntos: o plano gratuito dá 50 pedidos para fora por
           invocação, e a vigia também gasta alguns. */
        try {
          const { resumoDosAtrasos, horaDosAvisos, MAX_EMAILS_POR_EXECUCAO } = await import('./lib/avisos-atraso.js');
          const agora = event.scheduledTime || Date.now();
          if (horaDosAvisos(agora)) {
            const a = await resumoDosAtrasos(env, agora);
            await registarOp(env, 'atrasos', a.ok, a.detalhe);
            const { avisarTermos, horaDosTermos } = await import('./lib/avisos-termos.js');
            if (horaDosTermos(agora)) {
              const t = await avisarTermos(env, agora, MAX_EMAILS_POR_EXECUCAO - a.pessoas);
              if (t.tentados || !t.ok) await registarOp(env, 'termos', t.ok, t.detalhe);
              const { avisarNovidades } = await import('./lib/avisos-novidades.js');
              const n = await avisarNovidades(env, agora, MAX_EMAILS_POR_EXECUCAO - a.pessoas - t.tentados);
              if (n.tentados || !n.ok) await registarOp(env, 'novidades', n.ok, n.detalhe);
            }
          }
        } catch (e) {
          await registarOp(env, 'atrasos', false, String((e && e.message) || e));
        }
        /* As vistas só de leitura da equipa que passaram o fim (os 30
           minutos, a autorização acabada, o bilhete por usar) fecham com a
           hora certa, mesmo sem mais nenhum pedido delas
           (lib/sessao-leitura.js:varrerVistas, KAN-527). Uma falha fica
           no op_log. */
        try {
          const { varrerVistas } = await import('./lib/sessao-leitura.js');
          await varrerVistas(env, event.scheduledTime || Date.now());
        } catch (e) {
          await registarOp(env, 'vistas', false, String((e && e.message) || e));
        }
        /* Na produção, os erros que o dev vê no back office dele: aplica o que
           lá se pediu e acerta as linhas da base da equipa
           (lib/erros-de-producao.js, KAN-507). Só deixa linha no op_log quando
           mexeu ou falhou. */
        try {
          const { acertarErrosDeProducao } = await import('./lib/erros-de-producao.js');
          const a = await acertarErrosDeProducao(env, event.scheduledTime || Date.now());
          if (a && (a.acertos || a.tirados || a.falhas)) {
            await registarOp(env, 'erros-do-dev', !a.falhas, a.acertos + ' acertados, ' + a.tirados + ' removidos, ' + a.falhas + ' por acertar');
          }
        } catch (e) {
          await registarOp(env, 'erros-do-dev', false, String((e && e.message) || e));
        }
        /* No dev, a coluna de cada cartão para o back office de produção
           (lib/cartoes-da-equipa.js, KAN-504): os que o scripts/kanban.mjs moveu
           não passaram pelo worker. */
        try {
          const { passarCartoes } = await import('./lib/cartoes-da-equipa.js');
          await passarCartoes(env, event.scheduledTime || Date.now());
        } catch (e) {
          await registarOp(env, 'cartoes', false, String((e && e.message) || e));
        }
        /* Os avisos da equipa (lib/avisos-equipa.js:rotinaDosAvisos, KAN-513,
           que nunca lança): os emails que se juntaram e os prazos dos pedidos
           sobre os dados pessoais. Só deixa linha quando fez alguma coisa ou
           falhou. */
        const { rotinaDosAvisos } = await import('./lib/avisos-equipa.js');
        const av = await rotinaDosAvisos(env, event.scheduledTime || Date.now());
        if (av.feitos || !av.ok) await registarOp(env, 'avisos-equipa', av.ok, av.detalhe);
        return;
      }
      let copiaOk = false;
      try {
        const r = await copiar(env);
        copiaOk = !r.erro;
        await registarOp(env, 'copia', !r.erro, JSON.stringify(r).slice(0, 490));
        if (r.erro) await recordReport(env, ctx, 'infra', 'Cópia de segurança falhou', r.erro);
      } catch (e) {
        await registarOp(env, 'copia', false, String((e && e.message) || e));
        await recordReport(env, ctx, 'infra', 'Cópia de segurança falhou',
          String((e && e.stack) || (e && e.message) || e).slice(0, 800));
      }
      // os anexos que já não pertencem a nada (files.js:varrerAnexos) —
      // depois da cópia; se falhar, fica um relato e o resumo segue
      try {
        await varrerAnexos(env);
      } catch (e) {
        await recordReport(env, ctx, 'infra', 'Varredura dos anexos falhou',
          String((e && e.stack) || (e && e.message) || e).slice(0, 800));
      }
      /* o rasto das pessoas vive 90 dias (lib/rasto.js:podarRasto, que nunca
         lança): os eventos mais velhos e os pids anónimos que ficaram vazios */
      try {
        const { podarRasto } = await import('./lib/rasto.js');
        const p = await podarRasto(env);
        await registarOp(env, 'rasto', p.ok,
          p.ok ? p.eventos + ' eventos e ' + p.pids + ' pseudónimos podados' : p.erro);
      } catch (e) {
        await registarOp(env, 'rasto', false, String((e && e.message) || e));
      }
      /* a autorização da equipa para ver a conta e as vistas dela ficam um ano
         depois de a autorização acabar (lib/autorizacao-equipa.js:podarAutorizacoes,
         que nunca lança) */
      try {
        const { podarAutorizacoes } = await import('./lib/autorizacao-equipa.js');
        const p = await podarAutorizacoes(env, event.scheduledTime || Date.now());
        await registarOp(env, 'autorizacoes', p.ok, p.ok ? p.autorizacoes + ' autorizações podadas' : 'a poda falhou');
      } catch (e) {
        await registarOp(env, 'autorizacoes', false, String((e && e.message) || e));
      }
      /* o registo das ações vive 2 anos, e as contas apagadas não deixam lá o
         nome (lib/auditoria.js:podarRegisto e limparRegistoDasApagadas, que
         nunca lançam, KAN-542) */
      try {
        const { podarRegisto, limparRegistoDasApagadas } = await import('./lib/auditoria.js');
        const p = await podarRegisto(env, event.scheduledTime || Date.now());
        const l = await limparRegistoDasApagadas(env);
        await registarOp(env, 'registo', p.ok && l.ok, (p.ok ? p.apagadas + ' linhas podadas' : 'a poda falhou') + ' · ' +
          (l.ok ? l.linhas + ' limpas de contas apagadas' : 'a limpeza das contas apagadas falhou'));
      } catch (e) {
        await registarOp(env, 'registo', false, String((e && e.message) || e));
      }
      // as sessões fechadas há mais tempo do que podiam durar (auth.js, KAN-590), e os telemóveis que ficaram de sessões que já não valem
      try {
        const { podarSessoesFechadas } = await import('./auth.js');
        const { podarAparelhos } = await import('./lib/push.js');
        const t = event.scheduledTime || Date.now();
        await registarOp(env, 'sessoes', true, (await podarSessoesFechadas(env, t)) + ' sessões fechadas podadas · ' +
          (await podarAparelhos(env, t)) + ' telemóveis sem sessão');
      } catch (e) {
        await registarOp(env, 'sessoes', false, String((e && e.message) || e));
      }
      /* as atualizações do sino vivem 90 dias (lib/notificacoes.js:podarNotificacoes,
         que nunca lança e tem um teto por passagem) */
      try {
        const { podarNotificacoes } = await import('./lib/notificacoes.js');
        const p = await podarNotificacoes(env, event.scheduledTime || Date.now());
        await registarOp(env, 'notificacoes', p.ok, p.ok ? p.apagadas + ' atualizações do sino podadas' : 'a poda falhou');
      } catch (e) {
        await registarOp(env, 'notificacoes', false, String((e && e.message) || e));
      }
      /* as capturas dos pedidos de ajuda que nunca foram enviadas, ou que
         ficaram de um pedido ou de uma conta que já não existe
         (lib/anexos-pedidos.js:podarCapturas, que nunca lança, KAN-533) */
      try {
        const { podarCapturas } = await import('./lib/anexos-pedidos.js');
        const p = await podarCapturas(env, event.scheduledTime || Date.now());
        await registarOp(env, 'capturas', p.ok, p.ok ? p.apagadas + ' capturas podadas' : 'a poda falhou');
      } catch (e) {
        await registarOp(env, 'capturas', false, String((e && e.message) || e));
      }
      /* as cópias dos dados que se enviaram a quem as pediu, passados os 7
         dias (lib/copia-dos-dados.js:podarCopias, que nunca lança, KAN-523) */
      try {
        const { podarCopias } = await import('./lib/copia-dos-dados.js');
        const p = await podarCopias(env, event.scheduledTime || Date.now());
        await registarOp(env, 'copias-dos-dados', p.ok, p.ok ? p.apagadas + ' cópias dos dados podadas' : 'a poda falhou');
      } catch (e) {
        await registarOp(env, 'copias-dos-dados', false, String((e && e.message) || e));
      }
      /* o conteúdo do que se apagou na app há mais de 30 dias
         (lib/esvaziar-apagados.js, que nunca lança e tem um teto por dia, KAN-595) */
      try {
        const { esvaziarApagados } = await import('./lib/esvaziar-apagados.js');
        const p = await esvaziarApagados(env, event.scheduledTime || Date.now());
        await registarOp(env, 'apagados', p.ok, p.ok ? p.esvaziados + (p.esvaziados === 1 ? ' linha apagada há mais de 30 dias ficou' : ' linhas apagadas há mais de 30 dias ficaram') + ' sem conteúdo' + (p.falta ? '; o resto fica para amanhã' : '') : 'não se esvaziaram');
      } catch (e) {
        await registarOp(env, 'apagados', false, String((e && e.message) || e));
      }
      // o resultado é o do envio a sério: um resumo que não chegou a lado
      // nenhum registado como verde era o batimento a mentir
      let entregue = null;
      try { entregue = await dailyReport(env, ctx); } catch (e) { entregue = false; }
      await registarOp(env, 'resumo', entregue !== false,
        entregue === null ? 'sem canal configurado' : null);
      // o batimento do dia: só com a cópia feita E o resumo entregue
      if (copiaOk && entregue !== false) await pulsar(env.HEARTBEAT_COPIA_URL);
    })());
  },

  /* O correio que ENTRA (a regra do test@rendorium.com aponta para aqui).
     Só se aceita o que a própria casa envia — o envelope do Resend vem de
     send.rendorium.com, e é o envelope que se verifica. O resto é recusado
     à porta, antes de existir caixa: test@ não é um endereço público. */
  async email(message, env, ctx) {
    const { dominioDaCasa } = await import('./lib/correio.js');
    const destino = env.DESTINO_CORREIO_TESTE;
    if (!destino || !dominioDaCasa(message.from)) {
      return message.setReject('Este endereço só aceita correio do próprio Rendorium.');
    }
    await message.forward(destino);
  },

  // Recebe: request — o pedido; env — as bindings do worker; ctx — o contexto (waitUntil).
  // Devolve: promessa da Response, já vestida pelo harden.
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    /* A porta do dev (teste.js:portaDoDev): no dev.rendorium.com, sem a sessão de
       uma conta de teste — a de uma ligação do /test —, tudo é um 404 seco,
       tirando a ligação, o Discord, o back office e o /versao.json do deploy.
       Antes de tudo o resto, para nenhuma rota abaixo responder primeiro.
       Fora do dev (produção, percurso) devolve null sem ler nada. No host da
       equipa (equipa-dev.rendorium.com) não se mete: esse host só serve o
       back office, que a porta já deixa passar, e quem decide lá é a porta
       da equipa, logo a seguir. */
    const naEquipa = noHostDaEquipa(env, url);
    const fechada = naEquipa ? null : await portaDoDev(env, request, url);
    if (fechada) return harden(fechada);

    /* A guarda central de escrita da vista só de leitura da equipa
       (lib/sessao-leitura.js:guardaDeLeitura, KAN-527): um pedido com o cabeçalho da
       leitura só lê, em qualquer caminho e host, tirando o «Sair». Logo a
       seguir à porta, antes de qualquer rota que escreva (o /consentimento,
       o /rasto, os anexos, a API). O módulo só se carrega com o cabeçalho. */
    if (request.headers.has(CABECALHO_LEITURA)) {
      const { guardaDeLeitura } = await import('./lib/sessao-leitura.js');
      const soLer = guardaDeLeitura(request, url);
      if (soLer) return harden(soLer);
    }

    /* O host da equipa (equipa.js:portaDaEquipa, KAN-467): o back office vive
       só em equipa.rendorium.com (equipa-dev.rendorium.com no dev), e esse
       host só serve o back office. No host da app, a API da equipa é um 404 e
       um GET das páginas dela vai para o host da equipa (no dev, com a sessão
       de teste, por um bilhete). Antes de qualquer outra rota, para nenhuma
       servir nada da app no host da equipa. Só se carrega o módulo quando o
       pedido é do host da equipa ou do caminho dela; sem EQUIPA_HOST não faz
       nada. */
    if (naEquipa || caminhoDaEquipa(url.pathname)) {
      const { portaDaEquipa } = await import('./equipa.js');
      const daEquipa = await portaDaEquipa(env, request, url);
      if (daEquipa) return harden(daEquipa);
    }

    /* O /.well-known/assetlinks.json do dev (teste.js:assetLinksDoDev), que
       o Android lê sem cookies para a APK de dev abrir as ligações do /test.
       Logo DEPOIS da porta, e não antes: a porta continua a ser a primeira
       coisa de todas, e o que ela deixa passar sem sessão fica dito num sítio
       só (teste.js:SEM_SESSAO), onde o caminho está. Fora do dev, null. */
    const ligacoes = await assetLinksDoDev(env, request, url);
    if (ligacoes) return harden(ligacoes);

    /* O APK chamou-se gestor-imobiliario.apk até à 27.0, e desde a 28.0 é o
       Rendorium.apk (KAN-193): o caminho antigo leva ao novo, para nenhuma
       ligação antiga partir. Depois da porta, que no dev continua a guardá-lo;
       em produção o ficheiro antigo já não está nos assets, e cai aqui. */
    if (url.pathname === CAMINHO_APK_ANTIGO) return harden(apkAntigoParaONovo(url));

    const caminho = url.pathname.replace(/^\/|\/$/g, '');
    const naRaiz = url.hostname === 'rendorium.com' || url.hostname === 'www.rendorium.com';

    /* O consentimento do rasto (o formulário da faixa da montra, sem JS) e a
       recolha da montra (o sendBeacon dela), em qualquer host e ANTES do
       reencaminhamento da raiz para a app: a montra vive em rendorium.com e é
       lá que os pede (lib/rasto.js). Depois da porta do dev, que fica
       primeiro. */
    if (request.method === 'POST' && (url.pathname === '/consentimento' || url.pathname === '/rasto')) {
      const { rotaConsentimento, rotaRastoDaMontra } = await import('./lib/rasto.js');
      return harden(url.pathname === '/consentimento'
        ? await rotaConsentimento(env, request, url)
        : await rotaRastoDaMontra(env, request, url));
    }

    /* A saída dos emails das novidades (KAN-581): a ligação vai no email e
       abre sem sessão; o POST é o botão da página e o do Gmail. */
    if (url.pathname === '/sem-novidades') {
      const { rotaSemNovidades } = await import('./rotas/novidades.js');
      return harden(await rotaSemNovidades(env, request, url));
    }

    /* O robots.txt e o sitemap.xml (landing.js): na raiz abrem a montra e o
       guia aos motores de busca, fora dela fecham tudo. Antes do
       reencaminhamento da raiz para a app, que os engolia. */
    if (url.pathname === '/robots.txt' || url.pathname === '/sitemap.xml') {
      const { robotsTxt, sitemapXml } = await import('./landing.js');
      return harden(url.pathname === '/robots.txt' ? robotsTxt({ raiz: naRaiz }) : sitemapXml());
    }

    /* Um endereço só para cada página (lib/endereco-unico.js, KAN-253): na
       raiz, o www e o http reencaminham com um 301 para https://rendorium.com,
       e uma página pública com a barra no fim para a mesma sem ela. Depois do
       robots.txt e do sitemap.xml, que cada host continua a servir (o Google
       lê o robots de cada um), e só nos GET e nos HEAD. */
    const unico = enderecoUnico(url, request.method, naRaiz);
    if (unico) return unico;

    /* A pílula do QA nas páginas públicas (equipa-qa.js): o /paginas/qa.js e
       o /paginas/qa.css, antes do recursoDePagina, que não os conhece. Só fora
       de produção — em produção o recurso dá 404 sem ler a sessão. */
    if (url.pathname === '/paginas/qa.js' || url.pathname === '/paginas/qa.css') {
      const { recursoDoQaDasPaginas } = await import('./equipa-qa.js');
      const r = await recursoDoQaDasPaginas(env, url, request.method, await contaDaPagina(env, request));
      if (r) return harden(r);
    }

    /* Os CSS e os JavaScript das páginas que o worker escreve, que vão com a
       CSP_ESTRITA e já não trazem nada em linha (paginas-recursos.js).
       Antes de tudo: a landing e os documentos legais também os pedem no
       domínio raiz, onde o resto é a 404 própria ou vai para a app. */
    const recurso = await recursoDePagina(url.pathname, request.method, async () => {
      const { getEquipa } = await import('./equipa.js');
      return !!(await getEquipa(env, request));
    });
    if (recurso) return harden(recurso);

    /* O manifest e os ícones do back office instalado (equipa-instalavel.js,
       KAN-512), sem sessão e conforme o ambiente (o nome e os ícones com DEV
       fora de produção). Debaixo do /equipa/, que o host da app já mandou
       para o host da equipa (equipa.js:portaDaEquipa): só lá se servem. */
    if (url.pathname.startsWith('/equipa/')) {
      const { recursoInstalavel } = await import('./equipa-instalavel.js');
      const instalavel = await recursoInstalavel(env, url.pathname, request.method);
      if (instalavel) return harden(instalavel);
    }

    /* Os documentos legais respondem em QUALQUER endereço. São os mesmos
       documentos em todo o lado, não colidem com nada (a app é uma página só,
       sem rotas), e sem isto não havia como os ver sem ser em produção. */
    if (caminho === 'termos' || caminho === 'privacidade') {
      const { paginaLegal } = await import('./legal-vista.js');
      return harden(paginaLegal(caminho, { raiz: naRaiz }));
    }
    /* E as versões de antes, pela data (/privacidade/2027-01-01): a anterior
       ainda vale 30 dias para quem já tinha conta, e o documento de agora liga
       para ela. Uma data que não está guardada é a 404 própria. */
    const deAntes = /^(termos|privacidade)\/(\d{4}-\d{2}-\d{2})$/.exec(caminho);
    if (deAntes) {
      const { paginaLegal, paginaNaoEncontrada } = await import('./legal-vista.js');
      return harden(paginaLegal(deAntes[1], { raiz: naRaiz, versao: deAntes[2] }) || paginaNaoEncontrada({ raiz: naRaiz }));
    }

    /* Os guias (guia-vista.js, com o registo em guias/indice.js), pelo mesmo
       motivo: em qualquer endereço, e antes do reencaminhamento da raiz para
       a app. O /guias é a lista dos destaques; o /guias/todos, todos os guias
       com a pesquisa por GET (KAN-254), que lê a consulta (q, tema, ordem),
       antes do guiaPorSlug, que não o conhece; cada /guias/<slug> é um guia,
       que recebe a consulta do endereço (a calculadora sem JavaScript lê-a lá). Um guia
       que não existe é a 404 própria (legal-vista.js:paginaNaoEncontrada),
       também na raiz: o /guias/… é dos guias, e
       um endereço antigo ou mal escrito não deve ir parar à app. */
    if (caminho === 'guias' || caminho.startsWith('guias/')) {
      const { GUIAS, guiaPorSlug } = await import('./guias/indice.js');
      const { paginaGuia, paginaGuias, paginaTodosOsGuias, calculadoraPorPost } = await import('./guia-vista.js');
      if (caminho === 'guias/todos') {
        if (request.method !== 'GET' && request.method !== 'HEAD') return harden(new Response('Método não permitido', { status: 405, headers: { Allow: 'GET' } }));
        const qa = await pilulaDaPagina(env, request, naRaiz);
        return harden(paginaTodosOsGuias({ raiz: naRaiz, qa, guias: GUIAS, consulta: url.searchParams }));
      }
      const guia = caminho === 'guias' ? null : guiaPorSlug(caminho.slice('guias/'.length));
      if (caminho !== 'guias' && !guia) {
        const { paginaNaoEncontrada } = await import('./legal-vista.js');
        return harden(paginaNaoEncontrada({ raiz: naRaiz }));
      }
      /* Uma calculadora com dados pessoais (o simulador do IRS, KAN-197) vai
         por POST: os valores chegam no corpo e não ficam no endereço nem no
         histórico; a consulta do endereço não conta nela, e a resposta não
         se guarda em cache. As outras ficam em GET. */
      const porPost = !!guia && calculadoraPorPost(guia);
      const consulta = porPost ? await consultaDoCorpo(request) : url.searchParams;
      if (request.method === 'POST' && !porPost) return harden(new Response('Método não permitido', { status: 405, headers: { Allow: 'GET' } }));
      const qa = await pilulaDaPagina(env, request, naRaiz);
      const resposta = harden(guia
        ? paginaGuia({ raiz: naRaiz, qa, guia, consulta, guias: GUIAS })
        : paginaGuias({ raiz: naRaiz, qa, guias: GUIAS }));
      if (request.method === 'POST') resposta.headers.set('Cache-Control', 'no-store');
      return resposta;
    }

    /* O servidor MCP (mcp.js): as calculadoras dos guias dentro dos
       assistentes, em rendorium.com/mcp (KAN-214). Em qualquer endereço e
       antes do reencaminhamento da raiz para a app: um 302 levava o Claude
       para outro host (perde o Authorization) e um POST passava a GET. No dev
       passa a porta sem sessão (teste.js:SEM_SESSAO). Uma exceção dá um 500
       em JSON-RPC e um relato só com o método HTTP: nunca o corpo, que traz
       os valores que o assistente mandou. */
    if (caminho === 'mcp') {
      try {
        const { rotaMcp } = await import('./mcp.js');
        return harden(await rotaMcp(request, env));
      } catch (e) {
        registarErro('mcp', e);
        ctx.waitUntil(recordReport(env, ctx, 'server', e && e.message,
          request.method + ' /mcp\n' + String((e && e.stack) || '').slice(0, 800)));
        return harden(new Response(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32603, message: 'Erro interno do servidor.' } }), {
          status: 500,
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
        }));
      }
    }

    /* A página dos assistentes (assistentes.js): o endereço do servidor MCP,
       como o adicionar ao Claude, o que se envia e o que não se guarda. A
       documentação pública que a Anthropic pede, como os guias: em qualquer
       endereço e antes do reencaminhamento da raiz. */
    if (caminho === 'assistentes') {
      const { paginaAssistentes } = await import('./assistentes.js');
      return harden(paginaAssistentes({ raiz: naRaiz, origem: url.origin, qa: await pilulaDaPagina(env, request, naRaiz) }));
    }

    /* A montra tem de poder ver-se ANTES de ser publicada. Fora do domínio
       raiz é o /montra que a serve — a raiz do dev continua a ser a app, que é
       para isso que esse ambiente serve. Em produção o /montra é só um atalho
       para o que já está em «/». */
    if (caminho === 'montra' || (naRaiz && url.pathname === '/')) {
      const { paginaLanding } = await import('./landing.js');
      // a escolha do rasto deste aparelho (o cookie rd_escolha): sem ela, a faixa
      const { lerCookiesDoRasto } = await import('./lib/rasto.js');
      return harden(paginaLanding({ raiz: naRaiz, escolha: lerCookiesDoRasto(request).escolha, qa: await pilulaDaPagina(env, request, naRaiz) }));
    }

    /* O domínio raiz é a montra; a app vive em app.rendorium.com. Na raiz, os
       caminhos que são da app (a API, o back office, a porta de teste, o
       manifesto: lib/endereco-unico.js:caminhoDaApp) continuam a ir para ela;
       os outros não existem, e dão a 404 própria (legal-vista.js:
       paginaNaoEncontrada) — antes iam também para a app, num 302 para um host
       que o robots.txt fecha, e uma ligação partida para o rendorium.com nunca
       se via partida (KAN-253). Os endereços antigos (workers.dev) continuam a
       servir a app diretamente, porque as instalações feitas lá não podem
       partir. */
    if (naRaiz) {
      if (caminhoDaApp(url.pathname)) return Response.redirect('https://app.rendorium.com' + url.pathname + url.search, 302);
      const { paginaNaoEncontrada } = await import('./legal-vista.js');
      return harden(paginaNaoEncontrada({ raiz: true }));
    }

    /* A vista só de leitura da equipa (leitura.js, KAN-527): a página do
       bilhete (GET mostra, POST entra) e o «Sair», que se identifica só pelo
       cookie de leitura (o sendBeacon do fecho da janela não manda o
       cabeçalho) e só fecha. Antes da API, que não os conhece. */
    if (url.pathname === '/leitura/entrar' || (url.pathname === '/api/leitura/sair' && request.method === 'POST')) {
      const { rotasLeitura } = await import('./leitura.js');
      const r = await rotasLeitura({ env, request, url });
      if (r) return harden(r);
    }

    /* A porta do ambiente de teste (/test no Discord ou o botão na
       Operação). Fora de produção, só: lá dentro a rota diz que não. */
    if (url.pathname === '/t/entrar' && request.method === 'GET') {
      const { rotaTeste } = await import('./teste.js');
      return harden(await rotaTeste({ env, url, request }));
    }

    // Interações do bot do Discord. A autenticação é a assinatura Ed25519
    // que o Discord envia — não há sessão nem cookies aqui. Uma exceção é
    // tratada como nas outras rotas da API: 500 com relato, em vez de um
    // erro do worker que o Discord mostra como «esta interação falhou» sem
    // ninguém saber porquê.
    if (url.pathname === '/api/discord' && request.method === 'POST') {
      try {
        const { handleInteraction } = await import('./discord.js');
        return await handleInteraction(request, env, ctx);
      } catch (e) {
        registarErro('discord', e);
        ctx.waitUntil(recordReport(env, ctx, 'server', e && e.message,
          'POST /api/discord\n' + String((e && e.stack) || '').slice(0, 800)));
        return new Response(JSON.stringify({ error: 'Erro interno do servidor.' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }
    }

    /* A ferramenta de equipa. Vive fora da API de quem usa a app e tem a sua
       própria sessão — quem entra aqui não tem casas nem movimentos, e uma
       sessão de cliente não abre nada disto. Com EQUIPA_HOST só se chega
       aqui pelo host da equipa (portaDaEquipa, lá em cima). No dev, as
       páginas (não a API) sem sessão de equipa passam, com a sessão de teste
       de quem tem cargo no Discord, por um bilhete
       (equipa.js:entrarPelaSessaoDeTeste, que fora do dev devolve null sem
       ler nada) — num worker sem EQUIPA_HOST é aqui, no mesmo host.
       A API da equipa confere de onde vem cada pedido, como a da app mais
       abaixo, e mais apertada (KAN-447): a Origin e o Sec-Fetch-Site à
       entrada (equipa.js:pedidoDeFora) e, depois da sessão, o cabeçalho do
       cliente do back office e o JSON nas escritas (equipa.js:escritaSemCliente). */
    if (url.pathname.startsWith('/equipa') || url.pathname.startsWith('/api/equipa/')) {
      const { rotasEquipa, getEquipa, entrarPelaSessaoDeTeste, pedidoDeFora, escritaSemCliente } = await import('./equipa.js');
      const c = { env, request, ctx, url, path: url.pathname.replace(/\/+$/, ''), method: request.method };
      try {
        if (url.pathname.startsWith('/api/equipa/')) {
          const fora = pedidoDeFora(request, url);
          if (fora) return harden(fora);
        }
        // a pílula do QA no back office do dev (equipa-qa.js): o guião e o CSS dela
        if (url.pathname === '/equipa/qa.js' || url.pathname === '/equipa/qa.css') {
          const { recursoDoQa } = await import('./equipa-qa.js');
          return harden(await recursoDoQa(env, url, request.method, await getEquipa(env, request)));
        }
        const r = await rotasEquipa(c);
        if (r) { r.headers.set('Cache-Control', 'no-store'); return harden(r); }
        if (url.pathname === '/equipa' || url.pathname === '/equipa/') {
          const { paginaEquipa } = await import('./equipa-vista.js');
          const eu = await getEquipa(env, request);
          const entrou = eu ? null : await entrarPelaSessaoDeTeste(env, request, url);
          if (entrou) return harden(entrou);
          /* a pílula só oferece a app e a montra a quem veio da app de teste
             (a sessão aberta pela passagem leva peloTeste): o cookie da
             sessão de teste é do host da app e não chega aqui, e quem entrou
             pelo /entrar levaria lá o 404 da porta. As idas levam a origem
             da app à frente (o back office vive noutro host). */
          const appAbre = !!eu && !!env.ENV_NAME && eu.peloTeste === true;
          return harden(paginaEquipa(eu, { qa: env.ENV_NAME || '', app: appAbre, appUrl: origemDaApp(env, url) }));
        }
        // a documentação da casa: gerada do código no deploy, para a equipa
        if (url.pathname === '/equipa/docs') {
          const eu = await getEquipa(env, request);
          if (!eu) {
            const entrou = await entrarPelaSessaoDeTeste(env, request, url);
            if (entrou) return harden(entrou);
            const { paginaEquipa } = await import('./equipa-vista.js');
            return harden(paginaEquipa(null, { qa: env.ENV_NAME || '' }));
          }
          const { paginaDocs } = await import('./docs-vista.js');
          return harden(paginaDocs());
        }
        const { rotasEquipaApi } = await import('./equipa-api.js');
        const eu = await getEquipa(env, request);
        if (!eu) {
          return new Response(JSON.stringify({ error: 'Sem sessão de equipa.' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
          });
        }
        const semCliente = escritaSemCliente(request, c.path);
        if (semCliente) return harden(semCliente);
        // os modelos de dados do Lab no back office do dev (rotas/modelos.js; 404 em produção), num
        // caminho seu: o /api/equipa/modelos é das respostas-tipo dos pedidos (equipa-api.js), e o
        // Lab nele deixava a produção sem abrir nenhum pedido (KAN-186)
        if (url.pathname === '/api/equipa/lab/modelos' || url.pathname.startsWith('/api/equipa/lab/modelos/')) {
          const { rotasModelosDaEquipa } = await import('./rotas/modelos.js');
          const rm = (await rotasModelosDaEquipa(Object.assign({}, c, { eu }))) || new Response(JSON.stringify({ error: 'Rota desconhecida.' }), { status: 404, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
          rm.headers.set('Cache-Control', 'no-store');
          return harden(rm);
        }
        const r2 = await rotasEquipaApi(Object.assign({}, c, { eu }));
        if (r2) { r2.headers.set('Cache-Control', 'no-store'); return harden(r2); }
      } catch (e) {
        registarErro('equipa', e);
        ctx.waitUntil(recordReport(env, ctx, 'server', e && e.message,
          'equipa ' + url.pathname + '\n' + String((e && e.stack) || '').slice(0, 800)));
        return new Response(JSON.stringify({ error: 'Erro interno do servidor.' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }
      return new Response('Não encontrado', { status: 404 });
    }
    /* O incidente que a app mostra no topo (rotas/incidente.js, KAN-526):
       público, sem sessão. Aqui, e não no handleApi, porque a seguir toda a
       API sai com no-store, e esta resposta guarda-se um minuto. */
    if (url.pathname === '/api/incidente') {
      const { rotaIncidente } = await import('./rotas/incidente.js');
      const ri = await rotaIncidente({ env, path: url.pathname, method: request.method });
      if (ri) return harden(ri);
    }
    if (url.pathname.startsWith('/api/')) {
      // a API é de uso próprio: nada de a chamar a partir de outro site
      const origin = request.headers.get('Origin');
      if (origin && origin !== url.origin) {
        return new Response(JSON.stringify({ error: 'Origem não autorizada.' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        });
      }
      const t0 = Date.now();
      try {
        const res = await handleApi(request, env, ctx);
        res.headers.set('Cache-Control', 'no-store');
        // um ponto por pedido: rota genérica, estado, duração — nunca o caminho tal e qual
        medirPedido(env, request.method, url.pathname, res.status, Date.now() - t0);
        return harden(res);
      } catch (e) {
        medirPedido(env, request.method, url.pathname, 500, Date.now() - t0);
        registarErro('API', e);
        // quem programa fica a saber, sem o utilizador ter de reportar — mas
        // o caminho de um convite ou da ligação de partilha leva o token, e
        // esse não pode ficar nos relatos
        ctx.waitUntil(recordReport(env, ctx, 'server', e && e.message,
          request.method + ' ' + mascararTokens(url.pathname) + '\n' + String((e && e.stack) || '').slice(0, 800)));
        // a app mostra esta frase tal e qual; no ecrã de entrada (/api/auth/) não há Ajuda para onde mandar
        const ajuda = url.pathname.startsWith('/api/auth/') ? '' : ' Se continuar, conta-nos em «Ajuda e sugestões».';
        return new Response(JSON.stringify({ error: 'O servidor teve um problema. Tenta daqui a pouco.' + ajuda }), {
          status: 500,
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }
    }
    /* Fora de produção a app chama-se «Rendorium DEV» e tem ícones âmbar
       (lib/identidade.js): o manifesto e a página «/» reescrevem-se ao
       passar, para a PWA de dev se instalar ao lado da de produção sem se
       confundirem. Os dois caminhos passam pelo worker nos dois ambientes
       (run_worker_first no wrangler.toml); em produção seguem direitos. O
       pedido inteiro vai ao identidadeDeDev, e não só a resposta: é ele que
       tira as condições antes de ir aos assets, senão um 304 deles saía
       sem reescrita e a PWA de dev ficava com a cara de produção. */
    if (env.ENV_NAME && CAMINHOS_DE_IDENTIDADE.indexOf(url.pathname) > -1) {
      return harden(await identidadeDeDev(env.ASSETS, request));
    }
    return harden(await env.ASSETS.fetch(request));
  },
};
