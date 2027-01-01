/* O correio do Rendorium, pelo Resend.
   ------------------------------------
   Três remetentes, três papéis:

   no-reply@rendorium.com   o que a máquina diz sozinha (reset de password,
                            avisos) — com Reply-To para o support, porque
                            as pessoas respondem na mesma e alguém tem de ler
   support@rendorium.com    os pedidos de ajuda, e qualquer email que peça
                            para responder: quem vê «no-reply» não responde
   general@rendorium.com    o resto (contacto, anúncios)

   Sem RESEND_API_KEY definido, tudo isto é um no-op que diz que não enviou
   — a app funciona na mesma, como sempre foi a regra com o Discord. Fora
   de produção o assunto leva o prefixo do ambiente, para um teste nunca
   se confundir com um email a sério. */

import '../../../web/legal.js';   // põe o LEGAL no globalThis, como em legal-vista.js

const DOMINIO = 'rendorium.com';
// Quanto se espera pelo Resend. Um envio pendurado segurava quem esperasse
// por ele — o pedido de repor a palavra-passe, ou o fim de um waitUntil —
// até a plataforma o matar; passado isto, desiste e diz porquê.
const PRAZO_CORREIO_MS = 5000;
export const REMETENTES = {
  maquina: { de: 'Rendorium <no-reply@' + DOMINIO + '>', responderA: 'support@' + DOMINIO },
  suporte: { de: 'Rendorium <support@' + DOMINIO + '>', responderA: 'support@' + DOMINIO },
  geral: { de: 'Rendorium <general@' + DOMINIO + '>', responderA: 'general@' + DOMINIO },
};

/* ------------------------------ o molde ---------------------------------- */

/* Um email não é uma página: não há CSP, mas há o Gmail, o Outlook e o Apple
   Mail, cada um com a sua ideia de CSS. Daí as regras do molde:
   - estilos em linha. O <style> do cabeçalho só ACRESCENTA o escuro e o
     telemóvel a quem os souber ler; sem ele, o email fica claro e inteiro;
   - tabelas para a estrutura, com 560 px de largura no máximo (o Outlook do
     Windows não conhece max-width: leva uma tabela de 560 só para ele);
   - nada de fora: nem imagens, nem letras do Google. A pilha das letras põe
     a Geist à frente e cai no sistema onde ela não estiver instalada;
   - a marca é uma tabela cobalto com dois arcos de contorno (o
     radial-gradient da app não chega ao correio); o Outlook do Windows, que
     não desenha cantos redondos, fica com o quadrado cobalto liso.
   As cores são as do contrato do redesign (os tokens de web/estilos.css),
   escritas por extenso porque um email não lê variáveis de CSS. */
const COR = {
  fundo: '#F2F3F6',        // --bg
  cartao: '#FFFFFF',       // --card
  tinta: '#121826',        // --ink
  secundario: '#4F586B',   // --muted
  terciario: '#687083',    // --faint: o rodapé
  contorno: '#E2E5EB',     // --line
  cobalto: '#2952D9',      // --accent: a marca e o botão
  sobreCobalto: '#FFFFFF', // --accent-ink
  suave: '#E9EEFC',        // --accent-soft: o fundo do assunto citado
  suaveTinta: '#1D3FB0',   // --accent-text
};
// Os mesmos papéis no escuro (os tokens de :root.dark), para os clientes que
// respeitam o prefers-color-scheme (o Apple Mail, o Outlook do Mac).
const COR_ESCURO = {
  fundo: '#0B111E', cartao: '#141C2C', tinta: '#E9EDF5', secundario: '#AEB7C9',
  terciario: '#8C96AB', contorno: '#253049', cobalto: '#7C9BFF', sobreCobalto: '#0B111E',
  suave: '#1E2A4D', suaveTinta: '#B5C6FF',
};
const LETRA = "'Geist',system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const LETRA_TITULO = "'Bricolage Grotesque'," + LETRA;
// O aviso do fim dos emails de pedidos, que saem todos do support@.
const RODAPE_PEDIDO = 'Se responderes a este email, a resposta chega ao suporte.';
// Quanto da resposta da equipa vai no email (o resto lê-se na app).
const RESPOSTA_MAX = 1500;

/* Os <style> do cabeçalho: o telemóvel (margens mais curtas) e o escuro.
   Tudo com !important, porque tem de vencer os estilos em linha — e tudo
   opcional: o Gmail na web ignora o escuro e fica com o claro, que é o
   desenho de base. Dois blocos e não um, porque o Gmail deita fora um
   <style> inteiro quando tropeça numa regra que não conhece: assim o do
   escuro (:root, prefers-color-scheme) não leva o do telemóvel consigo.
   As classes rd-* são só ganchos para isto. */
const ESTILO = '<style>' +
  '@media (max-width:480px){' +
  '.rd-moldura{padding:16px!important}' +
  '.rd-corpo{padding:22px 20px 20px!important}' +
  '.rd-rodape{padding:14px 20px 18px!important}}' +
  '</style><style>' +
  ':root{color-scheme:light dark;supported-color-schemes:light dark}' +
  '@media (prefers-color-scheme:dark){' +
  '.rd-fundo{background:' + COR_ESCURO.fundo + '!important}' +
  '.rd-cartao{background:' + COR_ESCURO.cartao + '!important;border-color:' + COR_ESCURO.contorno + '!important}' +
  '.rd-tinta{color:' + COR_ESCURO.tinta + '!important}' +
  '.rd-sec{color:' + COR_ESCURO.secundario + '!important}' +
  '.rd-rodape{color:' + COR_ESCURO.terciario + '!important;border-color:' + COR_ESCURO.contorno + '!important}' +
  '.rd-rodape a,.rd-lig{color:' + COR_ESCURO.cobalto + '!important}' +
  '.rd-caixa{border-color:' + COR_ESCURO.contorno + '!important}' +
  '.rd-botao-sec{border-color:' + COR_ESCURO.terciario + '!important}' +
  '.rd-cit{background:' + COR_ESCURO.suave + '!important;color:' + COR_ESCURO.suaveTinta + '!important}' +
  '.rd-botao{background:' + COR_ESCURO.cobalto + '!important}' +
  '.rd-botao a{color:' + COR_ESCURO.sobreCobalto + '!important}}' +
  '</style>';

/* Escapa o que vai para dentro do HTML de um email: o assunto que a pessoa
   escreveu, a resposta da equipa, uma ligação num href. HTML de email não é
   sítio para surpresas, venha o texto de quem vier.
   Recebe: t — o texto (null e undefined dão '').
   Devolve: o texto com & < > " ' trocados pelas entidades. */
export function escaparHtml(t) {
  return String(t == null ? '' : t)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* O endereço da app para o botão dos emails de pedidos: o mesmo critério do
   bot (discord.js) — fora de produção há ENV_NAME, e a app é a do dev.
   Recebe: env — o ambiente do worker.
   Devolve: 'https://app.rendorium.com', ou 'https://dev.rendorium.com' fora de produção. */
export function enderecoDaApp(env) {
  return 'https://' + (env && env.ENV_NAME ? 'dev.' : 'app.') + DOMINIO;
}

/* A versão em texto simples: as mesmas partes do HTML, pela mesma ordem,
   separadas por uma linha em branco (as vazias saem).
   Recebe: partes — array de textos (ou falsos, que se saltam).
   Devolve: o corpo em texto simples. */
function textoDoEmail(partes) {
  return partes.filter(Boolean).join('\n\n');
}

/* Um parágrafo do corpo. O 'sub' é a nota pequena em cinzento (o «se o botão
   não abrir», a referência do pedido); o 'num' alinha os algarismos.
   Recebe: html — o conteúdo, já em HTML (escapado por quem chama); tipo
   (opcional) — 'sub', 'num' ou 'sub num'.
   Devolve: o <p> com os estilos em linha. */
function paragrafo(html, tipo) {
  const sub = /\bsub\b/.test(tipo || '');
  const num = /\bnum\b/.test(tipo || '') ? 'font-variant-numeric:tabular-nums;' : '';
  return '<p class="' + (sub ? 'rd-sec' : 'rd-tinta') + '" style="margin:0;font-family:' + LETRA + ';' +
    (sub ? 'font-size:13px;line-height:1.5;color:' + COR.secundario
      : 'font-size:15px;line-height:1.5;color:' + COR.tinta) +
    ';' + num + 'overflow-wrap:anywhere;word-break:break-word">' + html + '</p>';
}

/* O assunto do pedido citado num bloco suave cobalto (o .qt da prancheta).
   Recebe: html — o assunto, já escapado.
   Devolve: a tabela do bloco. */
function citacao(html) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;border-spacing:0">' +
    '<tr><td class="rd-cit" bgcolor="' + COR.suave + '" style="padding:14px 16px;border-radius:12px;background:' + COR.suave +
    ';color:' + COR.suaveTinta + ';font-family:' + LETRA + ';font-size:14.5px;line-height:1.5;overflow-wrap:anywhere;word-break:break-word">' +
    html + '</td></tr></table>';
}

/* A resposta da equipa numa caixa com contorno, para se distinguir do que o
   email diz à volta dela.
   Recebe: html — a resposta, já escapada e com as quebras em <br>.
   Devolve: a tabela da caixa. */
function caixa(html) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;border-spacing:0">' +
    '<tr><td class="rd-caixa rd-tinta" style="padding:16px;border:1px solid ' + COR.contorno + ';border-radius:12px;color:' + COR.tinta +
    ';font-family:' + LETRA + ';font-size:15px;line-height:1.5;overflow-wrap:anywhere;word-break:break-word">' +
    html + '</td></tr></table>';
}

/* O botão: cobalto, texto branco, 48 px de altura (14 + 20 + 14), raio 12.
   O Outlook do Windows não dá padding a um <a>: o mso-padding-alt dá-o à
   célula, e o botão fica com a mesma altura lá também.
   Recebe: href — o endereço (é escapado aqui); rotulo — o texto do botão.
   Devolve: a tabela do botão. */
function botao(href, rotulo) {
  return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;border-spacing:0">' +
    '<tr><td class="rd-botao" bgcolor="' + COR.cobalto + '" style="border-radius:12px;background:' + COR.cobalto + ';mso-padding-alt:14px 22px">' +
    '<a href="' + escaparHtml(href) + '" target="_blank" style="display:inline-block;padding:14px 22px;border-radius:12px;font-family:' + LETRA +
    ';font-size:15px;line-height:20px;font-weight:600;color:' + COR.sobreCobalto + ';text-decoration:none">' +
    escaparHtml(rotulo) + '</a></td></tr></table>';
}

/* O botão secundário: só o contorno e a letra na cor da tinta, com a altura do
   outro (13 + 20 + 13, mais o contorno), para não se confundir com o que se
   pede. Hoje é o «Não fui eu» do email de confirmar.
   Recebe: href — o endereço (é escapado aqui); rotulo — o texto do botão.
   Devolve: a tabela do botão. */
function botaoSecundario(href, rotulo) {
  return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;border-spacing:0">' +
    '<tr><td class="rd-botao-sec" style="border:1px solid ' + COR.terciario + ';border-radius:12px;mso-padding-alt:13px 21px">' +
    '<a class="rd-tinta" href="' + escaparHtml(href) + '" target="_blank" style="display:inline-block;padding:13px 21px;border-radius:12px;font-family:' + LETRA +
    ';font-size:15px;line-height:20px;font-weight:600;color:' + COR.tinta + ';text-decoration:none">' +
    escaparHtml(rotulo) + '</a></td></tr></table>';
}

/* A marca: o quadrado cobalto de 28 px, raio 8, com dois arcos brancos em
   cantos opostos. Na app é um radial-gradient; aqui é uma tabela 2×2 de
   células de 14 px, e cada arco é um quarto de círculo feito de contorno (3
   px, raio 12, centrado no canto). Os arcos vão dentro de um comentário
   condicional: o Outlook do Windows, que os desenharia como esquadros, não
   os vê. É decorativa: aria-hidden.
   Devolve: a tabela da marca. */
function marca() {
  const celula = 'width:14px;height:14px;padding:0;font-size:0;line-height:0';
  const arco = (lados, canto, margem) => '<!--[if !mso]><!--><div style="width:9px;height:9px;margin:' + margem + ';' +
    lados.map((l) => 'border-' + l + ':3px solid ' + COR.sobreCobalto).join(';') +
    ';border-' + canto + '-radius:12px;font-size:0;line-height:0"></div><!--<![endif]-->';
  return '<table role="presentation" aria-hidden="true" width="28" height="28" cellpadding="0" cellspacing="0" border="0" bgcolor="' + COR.cobalto +
    '" style="width:28px;height:28px;background:' + COR.cobalto + ';border-radius:8px;border-collapse:separate;border-spacing:0;table-layout:fixed">' +
    '<tr><td width="14" height="14" valign="top" style="' + celula + '">' + arco(['right', 'bottom'], 'bottom-right', '0') + '</td>' +
    '<td width="14" height="14" style="' + celula + '"></td></tr>' +
    '<tr><td width="14" height="14" style="' + celula + '"></td>' +
    '<td width="14" height="14" valign="top" style="' + celula + '">' + arco(['left', 'top'], 'top-left', '2px 0 0 2px') + '</td></tr></table>';
}

/* O molde de todos os emails, vestido como a prancheta D-Emails: fundo
   cinzento-claro, um cartão branco de 560 px no máximo com a marca, o
   título, os blocos do corpo (16 px entre eles) e, por baixo de um filete, o
   rodapé pequeno. A versão em texto escreve-a quem chama (textoDoEmail).
   Recebe: opcoes — { assunto: o assunto do email (vai para o <title>);
   titulo: o título dentro do cartão; blocos: array de HTML (parágrafos,
   citação, caixa, botão; os falsos saltam-se); rodape: o texto
   pequeno do fim, que cada email escreve à sua medida: o que fazer se não foi
   a pessoa, ou porque o recebeu; rodapeHtml
   (opcional): o mesmo rodapé já em HTML (escapado por quem chama), para
   quando leva uma ligação — ganha ao rodape }.
   Devolve: o HTML completo do email, como texto. */
export function molde({ assunto, titulo, blocos, rodape, rodapeHtml }) {
  const linhas = (blocos || []).filter(Boolean)
    .map((b) => '<tr><td style="padding:16px 0 0">' + b + '</td></tr>').join('');
  return '<!doctype html><html lang="pt-PT"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="x-apple-disable-message-reformatting">' +
    '<meta name="format-detection" content="telephone=no,date=no,address=no,email=no">' +
    '<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">' +
    '<title>' + escaparHtml(assunto || titulo) + '</title>' + ESTILO + '</head>' +
    '<body class="rd-fundo" style="margin:0;padding:0;background:' + COR.fundo + ';-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%">' +
    '<table role="presentation" class="rd-fundo" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="' + COR.fundo + '" style="background:' + COR.fundo + '">' +
    '<tr><td class="rd-moldura" align="center" style="padding:32px 16px">' +
    '<!--[if mso]><table role="presentation" align="center" width="560" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->' +
    '<table role="presentation" class="rd-cartao" align="center" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="' + COR.cartao +
    '" style="width:100%;max-width:560px;margin:0 auto;background:' + COR.cartao + ';border:1px solid ' + COR.contorno +
    ';border-radius:16px;border-collapse:separate;border-spacing:0">' +
    '<tr><td class="rd-corpo" style="padding:28px 28px 24px">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">' +
    '<tr><td><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tr>' +
    '<td width="28" valign="middle">' + marca() + '</td>' +
    '<td class="rd-tinta" valign="middle" style="padding:0 0 0 10px;font-family:' + LETRA_TITULO + ';font-size:18px;line-height:28px;font-weight:700;letter-spacing:-0.015em;color:' + COR.tinta + '">Rendorium</td>' +
    '</tr></table></td></tr>' +
    '<tr><td style="padding:16px 0 0"><h1 class="rd-tinta" style="margin:0;font-family:' + LETRA_TITULO +
    ';font-size:22px;line-height:1.25;font-weight:700;letter-spacing:-0.015em;color:' + COR.tinta + '">' + escaparHtml(titulo) + '</h1></td></tr>' +
    linhas + '</table></td></tr>' +
    '<tr><td class="rd-rodape" style="padding:16px 28px 22px;border-top:1px solid ' + COR.contorno + ';font-family:' + LETRA +
    ';font-size:12.5px;line-height:1.5;color:' + COR.terciario + '">' + (rodapeHtml || escaparHtml(rodape)) + '</td></tr>' +
    '</table>' +
    '<!--[if mso]></td></tr></table><![endif]-->' +
    '</td></tr></table></body></html>';
}

// Qualquer endereço no domínio da casa — rendorium.com ou um subdomínio.
// Serve o registo (ninguém cria contas com o nosso nome) e o correio que
// entra (o test@ só aceita o que a própria casa envia).
// Recebe: email — o endereço a examinar (o que não parecer um email dá falso).
// Devolve: verdadeiro se o domínio for rendorium.com ou um subdomínio dele.
export function dominioDaCasa(email) {
  const d = String(email || '').toLowerCase().split('@')[1] || '';
  return d === DOMINIO || d.endsWith('.' + DOMINIO);
}

/* Envia um email pelo Resend. Devolve sempre { enviado, motivo } e nunca
   lança: sem RESEND_API_KEY é um no-op, e um erro de rede ou do Resend vem
   como motivo — quem chama decide se isso trava alguma coisa. `remetente` é
   uma chave de REMETENTES ('maquina' por omissão); `html` e `texto` são as
   duas versões do corpo, e manda-se as que existirem.
   Recebe: env — o ambiente do worker (RESEND_API_KEY, ENV_NAME e, para o
   desvio das contas de teste, DB e SESSIONS); para — o endereço de destino;
   assunto — o assunto (cortado a 200 caracteres); html (opcional) — o corpo
   em HTML; texto (opcional) — o corpo em texto simples; remetente (opcional)
   — chave de REMETENTES ('maquina' por omissão); chave (opcional) — a
   Idempotency-Key: durante 24 horas, o Resend não manda outra vez o que já
   aceitou com ela; cabecalhos (opcional) — outros cabeçalhos do email, como o
   List-Unsubscribe das novidades.
   Devolve: promessa de { enviado, motivo } — o motivo só vem quando não foi —,
   com incerto: true quando ficou sem resposta (o email pode ter saído). */
export async function enviarEmail(env, { para, assunto, html, texto, remetente, chave, cabecalhos }) {
  if (!env.RESEND_API_KEY) return { enviado: false, motivo: 'sem RESEND_API_KEY' };
  /* O correio de uma conta de teste não vai para o endereço dela (não
     existe, só daria bounces): vai para o email do DEV que a criou — o que
     ele registou pela ligação do /test — ou, sem registo, para a caixa da
     casa (test@). A conta original fica no assunto, para se saber de que
     sessão veio. */
  if (/@teste\.rendorium\.com$/i.test(String(para || ''))) {
    const contaDeTeste = String(para).toLowerCase();
    assunto = String(assunto || '') + ' · ' + contaDeTeste.split('@')[0];
    para = 'test@' + DOMINIO;
    try {
      const u = env.DB && await env.DB.prepare('SELECT test_owner FROM users WHERE email = ?')
        .bind(contaDeTeste).first();
      const proprio = u && u.test_owner && env.SESSIONS &&
        await env.SESSIONS.get('teste:email:' + u.test_owner);
      if (proprio) para = proprio;
    } catch (e) { /* sem pista do dono, fica a caixa da casa */ }
  }
  if (!para || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(para))) {
    return { enviado: false, motivo: 'destinatário inválido' };
  }
  const quem = REMETENTES[remetente || 'maquina'] || REMETENTES.maquina;
  const prefixo = env.ENV_NAME ? '[' + env.ENV_NAME + '] ' : '';
  const corta = typeof AbortController === 'function' ? new AbortController() : null;
  const prazo = corta ? setTimeout(() => { try { corta.abort(); } catch (e) {} }, PRAZO_CORREIO_MS) : null;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + env.RESEND_API_KEY,
        'Content-Type': 'application/json',
        ...(chave ? { 'Idempotency-Key': chave } : {}),
      },
      body: JSON.stringify({
        from: quem.de,
        to: [String(para)],
        reply_to: quem.responderA,
        subject: prefixo + String(assunto).slice(0, 200),
        html: html || undefined,
        text: texto || undefined,
        headers: cabecalhos || undefined,
      }),
      signal: corta ? corta.signal : undefined,
    });
    if (!r.ok) {
      const corpo = await r.text().catch(() => '');
      return { enviado: false, motivo: 'resend ' + r.status + ': ' + corpo.slice(0, 200) };
    }
    return { enviado: true };
  } catch (e) {
    if (corta && corta.signal.aborted) {
      return { enviado: false, incerto: true, motivo: 'o Resend não respondeu dentro do prazo (' + PRAZO_CORREIO_MS / 1000 + ' s)' };
    }
    return { enviado: false, incerto: true, motivo: String((e && e.message) || e) };
  } finally {
    if (prazo) clearTimeout(prazo);
  }
}

/* -------------------- os emails concretos que a app manda ---------------- */

/* O número de um pedido: os primeiros 8 caracteres do id, em maiúsculas.
   É o mesmo prefixo que o /pedido do Discord e a procura do back office
   aceitam — quem cita o número do email encontra o pedido em todo o lado.
   Recebe: id — o id do pedido (o UUID inteiro; os hífenes não contam).
   Devolve: o número curto, tipo "#1A2B3C4D". */
export function numeroPedido(id) {
  return '#' + String(id || '').replace(/-/g, '').slice(0, 8).toUpperCase();
}

/* A confirmação de que um pedido de ajuda ficou registado, com o número que
   a pessoa pode citar em qualquer canal: o assunto dela citado, o número, e
   o botão para a app (onde o pedido se acompanha).
   Recebe: env — o ambiente do worker (dá o endereço da app); id — o id do
   pedido (dá o número); assunto — o assunto que a pessoa escreveu.
   Devolve: { assunto, html, texto } — o email pronto a enviar. */
export function cartaPedidoRecebido(env, id, assunto) {
  const num = numeroPedido(id);
  const pedido = String(assunto || '').trim();
  const app = enderecoDaApp(env);
  const titulo = 'Recebemos o teu pedido';
  const registado = 'Ficou registado com o número ' + num + '. Vamos responder-te por email.';
  const naApp = 'Podes acompanhar o pedido e acrescentar o que faltar na app, em Definições → Ajuda e sugestões.';
  return {
    assunto: titulo + ' ' + num,
    texto: textoDoEmail([titulo, pedido && '«' + pedido + '»', registado, naApp, 'Abrir a app: ' + app, RODAPE_PEDIDO]),
    html: molde({
      assunto: titulo + ' ' + num,
      titulo,
      blocos: [
        pedido && citacao(escaparHtml(pedido)),
        paragrafo('Ficou registado com o número <strong>' + escaparHtml(num) + '</strong>. Vamos responder-te por email.', 'num'),
        paragrafo(escaparHtml(naApp)),
        botao(app, 'Abrir a app'),
      ],
      rodape: RODAPE_PEDIDO,
    }),
  };
}

// A confirmação automática de que um pedido de ajuda ficou registado (a
// cartaPedidoRecebido), enviada do support@ porque pede para responder. Devolve o resultado do enviarEmail.
// Recebe: env — o ambiente do worker; para — o email da pessoa; id — o id do
// pedido (dá o número); assunto — o assunto que a pessoa escreveu.
// Devolve: promessa de { enviado, motivo } — o que o enviarEmail disser.
export async function emailPedidoRecebido(env, para, id, assunto) {
  const c = cartaPedidoRecebido(env, id, assunto);
  return enviarEmail(env, { para, remetente: 'suporte', assunto: c.assunto, html: c.html, texto: c.texto });
}

/* O email de repor a palavra-passe: entrega a `ligacao` já pronta, no botão e
   escrita por extenso para quem tiver de a copiar. O «vale 1 hora e serve uma
   vez» é garantido por quem a criou — aqui só se escreve o envelope.
   Recebe: ligacao — o URL de reposição, completo e já assinado.
   Devolve: { assunto, html, texto } — o email pronto a enviar. */
export function cartaReporPassword(ligacao) {
  const titulo = 'Repor a tua palavra-passe';
  const pedido = 'Alguém pediu para repor a palavra-passe desta conta. A ligação vale 1 hora e serve uma vez.';
  const ignora = 'Se não pediste isto, ignora este email: a palavra-passe fica como está.';
  const url = String(ligacao || '');
  return {
    assunto: titulo,
    texto: textoDoEmail([titulo, pedido, 'Definir palavra-passe nova:\n' + url, ignora]),
    html: molde({
      assunto: titulo,
      titulo,
      blocos: [
        paragrafo(escaparHtml(pedido)),
        botao(url, 'Definir palavra-passe nova'),
        paragrafo('Se o botão não abrir, copia esta ligação:<br><span class="rd-tinta" style="color:' + COR.tinta +
          ';word-break:break-all">' + escaparHtml(url) + '</span>', 'sub'),
      ],
      rodape: ignora,
    }),
  };
}

// O email de repor a palavra-passe (a cartaReporPassword), enviado do no-reply.
// Recebe: env — o ambiente do worker; para — o email da conta; ligacao — o
// URL de reposição, completo e já assinado.
// Devolve: promessa de { enviado, motivo } — o que o enviarEmail disser.
export async function emailReporPassword(env, para, ligacao) {
  const c = cartaReporPassword(ligacao);
  return enviarEmail(env, { para, remetente: 'maquina', assunto: c.assunto, html: c.html, texto: c.texto });
}

/* O email da recuperação do master do back office (equipa-chaves.js,
   KAN-514): a ligação que cria uma chave de acesso nova, no botão e por
   extenso. Vai só para o endereço fixo da recuperação (o segredo
   EQUIPA_RECUPERACAO_EMAIL); o «vale 30 minutos e serve uma vez» garante-o
   quem a criou (lib/equipa-membros.js:criarConvite).
   Recebe: ligacao — o URL da recuperação, completo.
   Devolve: { assunto, html, texto } — o email pronto a enviar. */
export function cartaRecuperarEquipa(ligacao) {
  const titulo = 'Recuperar o acesso ao back office';
  const pedido = 'Alguém carregou em «Perdi a minha chave de acesso» na entrada do back office. Esta ligação cria uma chave de acesso nova para o master. Vale 30 minutos e serve uma vez.';
  const ignora = 'Se não foste tu, ignora este email: sem a ligação não se entra. As tuas chaves de acesso continuam a funcionar.';
  const url = String(ligacao || '');
  return {
    assunto: titulo,
    texto: textoDoEmail([titulo, pedido, 'Criar a chave de acesso nova:\n' + url, ignora]),
    html: molde({
      assunto: titulo,
      titulo,
      blocos: [
        paragrafo(escaparHtml(pedido)),
        botao(url, 'Criar a chave de acesso nova'),
        paragrafo('Se o botão não abrir, copia esta ligação:<br><span class="rd-tinta" style="color:' + COR.tinta +
          ';word-break:break-all">' + escaparHtml(url) + '</span>', 'sub'),
      ],
      rodape: ignora,
    }),
  };
}

// O email da recuperação do master (a cartaRecuperarEquipa), enviado do no-reply.
// Recebe: env — o ambiente do worker; para — o endereço fixo da recuperação;
// ligacao — o URL da recuperação.
// Devolve: promessa de { enviado, motivo } — o que o enviarEmail disser.
export async function emailRecuperarEquipa(env, para, ligacao) {
  const c = cartaRecuperarEquipa(ligacao);
  return enviarEmail(env, { para, remetente: 'maquina', assunto: c.assunto, html: c.html, texto: c.texto });
}

/* Um aviso da equipa por email (KAN-513): o título, uma frase e o botão que
   abre o back office no sítio certo. O texto vem feito de
   lib/avisos-equipa.js, que só lhe põe o tipo e o número do pedido.
   Recebe: a — { titulo, texto, ligacao (o URL completo) }.
   Devolve: { assunto, html, texto } — o email pronto a enviar. */
export function cartaAvisoDaEquipa(a) {
  const rodape = 'Recebes este email porque o ligaste em «Avisos», no back office. É lá que escolhes o que recebes.';
  return {
    assunto: a.titulo,
    texto: textoDoEmail([a.titulo, a.texto, 'Abrir no back office: ' + a.ligacao, rodape]),
    html: molde({
      assunto: a.titulo,
      titulo: a.titulo,
      blocos: [paragrafo(escaparHtml(a.texto), 'num'), botao(a.ligacao, 'Abrir no back office')],
      rodape,
    }),
  };
}

// Um aviso da equipa (a cartaAvisoDaEquipa), enviado do no-reply.
// Recebe: env — o ambiente do worker; para — o email confirmado do membro; a — o aviso.
// Devolve: promessa de { enviado, motivo } — o que o enviarEmail disser.
export async function emailAvisoDaEquipa(env, para, a) {
  const c = cartaAvisoDaEquipa(a);
  return enviarEmail(env, { para, remetente: 'maquina', assunto: c.assunto, html: c.html, texto: c.texto });
}

/* O código que confirma o email dos avisos da equipa (KAN-513).
   Recebe: codigo — os 6 algarismos.
   Devolve: { assunto, html, texto } — o email pronto a enviar. */
export function cartaCodigoDosAvisos(codigo) {
  const titulo = 'Confirma o email dos avisos';
  const pedido = 'Escreve este código em «Avisos», no back office. Vale 10 minutos.';
  const ignora = 'Se não pediste isto, ignora este email: sem o código, este endereço não recebe avisos.';
  return {
    assunto: titulo,
    texto: textoDoEmail([titulo, pedido, codigo, ignora]),
    html: molde({
      assunto: titulo,
      titulo,
      blocos: [paragrafo(escaparHtml(pedido)), paragrafo('<strong>' + escaparHtml(codigo) + '</strong>', 'num')],
      rodape: ignora,
    }),
  };
}

// O código do email dos avisos (a cartaCodigoDosAvisos), enviado do no-reply.
// Recebe: env — o ambiente do worker; para — o endereço por confirmar; codigo — os 6 algarismos.
// Devolve: promessa de { enviado, motivo } — o que o enviarEmail disser.
export async function emailCodigoDosAvisos(env, para, codigo) {
  const c = cartaCodigoDosAvisos(codigo);
  return enviarEmail(env, { para, remetente: 'maquina', assunto: c.assunto, html: c.html, texto: c.texto });
}

/* O email «Confirma o teu email», no molde do repor: o botão com a ligação,
   a ligação por extenso por baixo para quem a tiver de copiar, a validade
   (7 dias, a mesma janela em que a conta funciona sem confirmar) e, à parte, o
   «Não fui eu» para quem não criou a conta (KAN-394): um segundo botão, com a
   mesma chave da ligação de confirmar, que abre a página onde a conta se apaga
   (web/cloud/entrada.js:pintarNaoFuiEu). Abrir essa página não apaga nada. O
   «vale 7 dias e serve uma vez» é garantido por quem a criou
   (rotas/auth.js:pedirConfirmacao) — aqui só se escreve o envelope.
   Quando o email da conta foi mudado pela equipa (a ação «Mudar email» do
   back office, equipa-api.js), a carta diz isso e não «criaste uma conta», e
   não leva o «Não fui eu»: a conta é de outra pessoa, com os dados dela, e
   quem recebeu o email por engano responde. Como a conta já passou dos 7
   dias, a app pede a confirmação logo.
   Recebe: ligacao — o URL de confirmação, completo (…/?confirmar=<token>);
   mudou (opcional) — true quando o email acabou de mudar.
   Devolve: { assunto, html, texto } — o email pronto a enviar. */
export function cartaConfirmarEmail(ligacao, mudou) {
  const titulo = 'Confirma o teu email';
  const pedido = mudou
    ? 'O email da tua conta no Rendorium passou a ser este. Confirma que é teu para continuares a usar a app ' +
      'e a receber os avisos por email.'
    : 'Criaste uma conta no Rendorium com este email. Confirma que é teu para continuares a usar a app ' +
      'e a receber os avisos por email.';
  const validade = mudou
    ? 'A ligação vale 7 dias e serve uma vez. Até confirmares, a app pede-te para o fazer antes de continuar.'
    : 'A ligação vale 7 dias e serve uma vez. Passados os 7 dias, a app pede-te para confirmar antes de continuar.';
  const naoFoste = mudou
    ? 'Se não pediste esta mudança, responde a este email. A equipa revê a mudança e fala contigo.'
    : 'Se não foste tu a criar esta conta, toca em «Não fui eu». Abre-se uma página onde podes apagá-la logo.';
  const url = String(ligacao || '');
  const urlNao = mudou ? '' : url.replace('?confirmar=', '?nao-fui-eu=');
  const ajuda = mudou ? '' : 'Se os botões não abrirem, responde a este email e a equipa ajuda-te.';
  return {
    assunto: titulo,
    texto: textoDoEmail([titulo, pedido, 'Confirmar o email:\n' + url, validade, naoFoste, urlNao && 'Não fui eu:\n' + urlNao,
      ajuda && 'Se as ligações não abrirem, responde a este email e a equipa ajuda-te.']),
    html: molde({
      assunto: titulo,
      titulo,
      blocos: [
        paragrafo(escaparHtml(pedido)),
        botao(url, 'Confirmar o email'),
        paragrafo('Se o botão não abrir, copia esta ligação:<br><span class="rd-tinta" style="color:' + COR.tinta +
          ';word-break:break-all">' + escaparHtml(url) + '</span>', 'sub'),
        paragrafo(escaparHtml(validade)),
        urlNao && paragrafo(escaparHtml(naoFoste)),
        urlNao && botaoSecundario(urlNao, 'Não fui eu'),
      ],
      rodape: ajuda || naoFoste,
    }),
  };
}

// O email «Confirma o teu email» (a cartaConfirmarEmail), enviado do support@: pede
// para responder a quem não consegue abrir os botões, ou recebeu a mudança por engano.
// Uma conta de teste recebe-o no email do dev que a criou (enviarEmail).
// Recebe: env — o ambiente do worker; para — o email da conta; ligacao — o
// URL de confirmação, completo; mudou (opcional) — true quando o email
// acabou de mudar (a carta diz isso).
// Devolve: promessa de { enviado, motivo } — o que o enviarEmail disser.
export async function emailConfirmarEmail(env, para, ligacao, mudou) {
  const c = cartaConfirmarEmail(ligacao, mudou);
  return enviarEmail(env, { para, remetente: 'suporte', assunto: c.assunto, html: c.html, texto: c.texto });
}

/* O aviso ao endereço ANTIGO quando a equipa muda o email de uma conta (a
   ação «Mudar email» do back office, KAN-457): diz para onde passou, e que,
   se não foi a pessoa a pedir, responde a este email. É a única coisa que o
   dono verdadeiro recebe se alguém enganar o suporte, por isso não diz
   «ignora»: diz o que fazer. Sai do support@, porque pede para responder.
   Recebe: novo — o email novo da conta.
   Devolve: { assunto, html, texto } — o email pronto a enviar. */
export function cartaEmailMudou(novo) {
  const titulo = 'O email da tua conta mudou';
  const email = String(novo || '');
  const mudou = 'A pedido feito à equipa do Rendorium, o email da tua conta mudou deste endereço para ' + email +
    '. Daqui em diante, os avisos e as ligações para entrar vão para lá.';
  const naoFoste = 'Se não foste tu a pedir, responde a este email. A equipa revê a mudança e fala contigo.';
  const rodape = 'Recebeste este email porque era o endereço da tua conta no Rendorium.';
  return {
    assunto: titulo,
    texto: textoDoEmail([titulo, mudou, naoFoste, rodape]),
    html: molde({
      assunto: titulo,
      titulo,
      blocos: [
        paragrafo('A pedido feito à equipa do Rendorium, o email da tua conta mudou deste endereço para <strong>' +
          escaparHtml(email) + '</strong>. Daqui em diante, os avisos e as ligações para entrar vão para lá.'),
        caixa(escaparHtml(naoFoste)),
      ],
      rodape,
    }),
  };
}

// O aviso de que o email da conta mudou (a cartaEmailMudou), enviado do
// support@ para o endereço antigo; a resposta chega ao suporte.
// Recebe: env — o ambiente do worker; para — o email ANTIGO da conta; novo — o email novo.
// Devolve: promessa de { enviado, motivo } — o que o enviarEmail disser.
export async function emailEmailMudou(env, para, novo) {
  const c = cartaEmailMudou(novo);
  return enviarEmail(env, { para, remetente: 'suporte', assunto: c.assunto, html: c.html, texto: c.texto });
}

/* O aviso de que os Termos e a Política mudaram (KAN-364, lib/avisos-termos.js).
   O que mudou é a lista que a app mostra no ecrã que o diz, com as linhas de
   todas as versões depois da que vale para a pessoa (web/legal.js: mudaDesde),
   e a data é a da versão nova: o email não tem texto legal próprio. A quem já
   aceitou a regra do uso (KAN-582) diz o dia em que a nova passa a valer; aos
   outros, que a app lhes vai pedir que a aceitem. É um aviso do serviço, e
   por isso não traz como o desligar.
   Recebe: env — o ambiente do worker (dá o endereço da app); aceite
   (opcional) — a versão que vale para a pessoa; sem ela vão as linhas todas;
   vale (opcional) — o dia em que a nova passa a valer para ela (AAAA-MM-DD);
   vazio quando tem de a aceitar com um toque.
   Devolve: { assunto, html, texto } — o email pronto a enviar. */
export function cartaTermos(env, aceite, vale) {
  const L = globalThis.LEGAL;
  const muda = L.mudaDesde(aceite);
  const dia = (iso) => iso.split('-').reverse().join('/');
  const titulo = vale ? 'Os Termos do Rendorium mudam a ' + dia(vale) : 'Os Termos do Rendorium mudaram';
  const intro = 'Há uma nova versão dos Termos e da Política de Privacidade, de ' + dia(L.version) + '. ' + (vale
    ? 'Se continuares a usar a app a partir de ' + dia(vale) + ', passa a valer para ti. Até lá, vale a versão anterior.'
    : 'Da próxima vez que abrires a app, pedimos-te que a aceites para continuares.');
  const mudou = 'O que muda';
  const app = enderecoDaApp(env);
  const termos = 'https://' + DOMINIO + '/termos';
  const politica = 'https://' + DOMINIO + '/privacidade';
  const naoAceitas = vale
    ? 'Se não concordares, guarda uma cópia dos teus dados em Definições → Importar e cópias e apaga a conta em Definições → Segurança. Não tem custos.'
    : 'Se não aceitares, podes guardar uma cópia dos teus dados no ecrã que pede a aceitação e apagar a conta.';
  const rodape = 'Recebeste este email porque tens uma conta no Rendorium' + (vale ? '. ' : ' e ainda não aceitaste a nova versão. ') +
    'É um aviso sobre o serviço, e não publicidade.';
  const lig = (href, rotulo) => '<a class="rd-lig" href="' + escaparHtml(href) + '" target="_blank" style="color:' + COR.cobalto +
    ';text-decoration:underline">' + escaparHtml(rotulo) + '</a>';
  return {
    assunto: titulo,
    texto: textoDoEmail([titulo, intro, mudou + '\n' + muda.map((m) => '- ' + m).join('\n'), 'Abrir a app: ' + app,
      'Os textos completos:\nTermos e Condições: ' + termos + '\nPolítica de Privacidade: ' + politica, naoAceitas, rodape]),
    html: molde({
      assunto: titulo,
      titulo,
      blocos: [
        paragrafo(escaparHtml(intro)),
        '<h2 class="rd-tinta" style="margin:0 0 8px;font-family:' + LETRA_TITULO + ';font-size:16px;line-height:1.3;font-weight:700;color:' +
          COR.tinta + '">' + mudou + '</h2>' +
          '<ul class="rd-tinta" style="margin:0;padding:0 0 0 20px;font-family:' + LETRA + ';font-size:15px;line-height:1.5;color:' + COR.tinta + '">' +
          muda.map((m) => '<li style="margin:0 0 8px">' + escaparHtml(m) + '</li>').join('') + '</ul>',
        botao(app, 'Abrir a app'),
        paragrafo('Lê os textos completos: ' + lig(termos, 'Termos e Condições') + ' e ' + lig(politica, 'Política de Privacidade') + '.'),
        paragrafo(escaparHtml(naoAceitas)),
      ],
      rodape,
    }),
  };
}

// O aviso da versão nova dos Termos (a cartaTermos), enviado do no-reply.
// Recebe: env — o ambiente do worker; para — o email da pessoa; chave — a
// Idempotency-Key deste envio; aceite e vale — os da cartaTermos.
// Devolve: promessa de { enviado, motivo, incerto } — o que o enviarEmail disser.
export async function emailTermos(env, para, chave, aceite, vale) {
  const c = cartaTermos(env, aceite, vale);
  return enviarEmail(env, { para, remetente: 'maquina', assunto: c.assunto, html: c.html, texto: c.texto, chave });
}

// Quantos pontos de novidades um email leva por extenso; o resto vai só pelo
// título, para o email se ler de uma vez.
const MAX_PONTOS_DE_NOVIDADES = 12;

/* As novidades que vão por extenso e as que vão só pelo título: das mais
   recentes para trás, versões inteiras até MAX_PONTOS_DE_NOVIDADES. A mais
   recente vai sempre por extenso, mesmo que passe.
   Recebe: novas — as entradas, da mais recente para trás (avisos-novidades.js:
   novidadesDesde).
   Devolve: { inteiras, titulos } — duas listas de entradas. */
function partirNovidades(novas) {
  let pontos = 0, n = 0;
  for (const a of novas) {
    pontos += a.seccoes.reduce((s, x) => s + x.itens.length, 0);
    if (n && pontos > MAX_PONTOS_DE_NOVIDADES) break;
    n++;
  }
  return { inteiras: novas.slice(0, n), titulos: novas.slice(n) };
}

/* O email das novidades de uma versão (KAN-581): o que mudou na app desde o
   último, com o texto das Definições → Novidades (web/avisos.js), o botão para
   abrir a app e, à vista e não só no rodapé, porque se recebe, quem o envia e
   como deixar de o receber. Só leva novidades: nada de preços, convites nem
   parceiros. O texto novo dos Termos tem o email dele (cartaTermos).
   Recebe: env — o ambiente do worker (dá o endereço da app); novas — as
   entradas, da mais recente para trás; chave — a chave da ligação de saída
   (users.novidades_chave).
   Devolve: { assunto, html, texto, sair } — sair é o endereço de saída. */
export function cartaNovidades(env, novas, chave) {
  const { inteiras, titulos } = partirNovidades(novas);
  const titulo = 'O que há de novo no Rendorium';
  const app = enderecoDaApp(env);
  const sair = app + '/sem-novidades?c=' + chave;
  const intro = 'A app tem uma versão nova. Isto é o que mudou:';
  const outras = 'Mais novidades';
  const resto = 'Lê-as por extenso na app, em Definições → Novidades.';
  const porque = 'Recebes este email porque tens uma conta no Rendorium. Quem envia é ' + globalThis.LEGAL.operador + ', ' + globalThis.LEGAL.email + '.';
  const naoQueres = 'Não queres receber as novidades?';
  const deixar = 'Deixar de receber';
  const semCusto = 'Não precisas de iniciar sessão. Os avisos sobre a tua conta continuam a chegar.';
  const seccoes = inteiras.flatMap((a) => a.seccoes);
  const h2 = (t) => '<h2 class="rd-tinta" style="margin:0 0 8px;font-family:' + LETRA_TITULO + ';font-size:16px;line-height:1.3;font-weight:700;color:' +
    COR.tinta + '">' + escaparHtml(t) + '</h2>';
  const lista = (itens) => '<ul class="rd-tinta" style="margin:0;padding:0 0 0 20px;font-family:' + LETRA + ';font-size:15px;line-height:1.5;color:' + COR.tinta + '">' +
    itens.map((m) => '<li style="margin:0 0 8px">' + escaparHtml(m) + '</li>').join('') + '</ul>';
  return {
    assunto: titulo + ': ' + novas[0].titulo.charAt(0).toLowerCase() + novas[0].titulo.slice(1),
    sair,
    texto: textoDoEmail([titulo, intro, ...seccoes.map((s) => s.titulo + '\n' + s.itens.map((i) => '- ' + i).join('\n')),
      titulos.length && outras + '\n' + titulos.map((a) => '- ' + a.titulo).join('\n') + '\n' + resto,
      'Abrir a app: ' + app, porque, naoQueres + ' ' + deixar + ': ' + sair + '\n' + semCusto]),
    html: molde({
      assunto: titulo,
      titulo,
      blocos: [
        paragrafo(escaparHtml(intro)),
        ...seccoes.map((s) => h2(s.titulo) + lista(s.itens)),
        titulos.length && h2(outras) + lista(titulos.map((a) => a.titulo)) + paragrafo(escaparHtml(resto)),
        botao(app, 'Abrir a app'),
        paragrafo(escaparHtml(naoQueres) + ' <a class="rd-lig" href="' + escaparHtml(sair) + '" target="_blank" style="color:' + COR.cobalto +
          ';font-weight:600;text-decoration:underline">' + deixar + '</a>. ' + escaparHtml(semCusto)),
      ],
      rodape: porque,
    }),
  };
}

// O email das novidades (a cartaNovidades), enviado do no-reply. Os dois
// cabeçalhos põem o «Anular subscrição» do Gmail e de outros ao lado do
// remetente, e um toque lá faz o POST à página de saída (RFC 8058).
// Recebe: env — o ambiente do worker; para — o email da pessoa; chaveDoEnvio —
// a Idempotency-Key; novas — as entradas; chave — a chave de saída da conta.
// Devolve: promessa de { enviado, motivo, incerto } — o que o enviarEmail disser.
export async function emailNovidades(env, para, chaveDoEnvio, novas, chave) {
  const c = cartaNovidades(env, novas, chave);
  return enviarEmail(env, {
    para, remetente: 'maquina', assunto: c.assunto, html: c.html, texto: c.texto, chave: chaveDoEnvio,
    cabecalhos: { 'List-Unsubscribe': '<' + c.sair + '>', 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  });
}

/* A resposta da equipa a um pedido: o número e o assunto por cima, a
   resposta numa caixa, e o botão para a app. A resposta vai cortada a
   RESPOSTA_MAX caracteres nas DUAS versões (com reticências quando corta: o
   resto lê-se na app) e, no HTML, escapada — é texto da equipa, mas HTML de
   email não é sítio para surpresas.
   Recebe: env — o ambiente do worker (dá o endereço da app); assunto — o
   assunto do pedido original (cortado a 120 no assunto do email); resposta —
   o texto da equipa; id (opcional) — o id do pedido, para levar o número.
   Devolve: { assunto, html, texto } — o email pronto a enviar. */
export function cartaRespostaPedido(env, assunto, resposta, id) {
  const num = id ? numeroPedido(id) : '';
  const pedido = String(assunto || '').trim();
  const app = enderecoDaApp(env);
  const inteira = String(resposta || '').replace(/\r\n?/g, '\n');
  const corpo = inteira.length > RESPOSTA_MAX ? inteira.slice(0, RESPOSTA_MAX).trimEnd() + '…' : inteira;
  const referencia = [num, pedido].filter(Boolean).join(' · ');
  const titulo = 'Respondemos ao teu pedido';
  const naApp = 'Podes ver a conversa e responder na app, em Definições → Ajuda e sugestões.';
  const oAssunto = titulo + (num ? ' ' + [num, pedido.slice(0, 120)].filter(Boolean).join(' · ') : pedido && ': ' + pedido.slice(0, 120));
  return {
    assunto: oAssunto,
    texto: textoDoEmail([titulo, referencia, corpo, naApp, 'Ver na app: ' + app, RODAPE_PEDIDO]),
    html: molde({
      assunto: oAssunto,
      titulo,
      blocos: [
        referencia && paragrafo(escaparHtml(referencia), 'sub num'),
        corpo && caixa(escaparHtml(corpo).replace(/\n/g, '<br>')),
        paragrafo(escaparHtml(naApp)),
        botao(app, 'Ver na app'),
      ],
      rodape: RODAPE_PEDIDO,
    }),
  };
}

// A resposta da equipa a um pedido (a cartaRespostaPedido), enviada do
// support@: a pessoa responde na app, e quem responder ao email chega ao suporte.
// Recebe: env — o ambiente do worker; para — o email da pessoa; assunto — o
// assunto do pedido original; resposta — o texto da equipa; id (opcional) —
// o id do pedido, para levar o número.
// Devolve: promessa de { enviado, motivo } — o que o enviarEmail disser.
export async function emailRespostaPedido(env, para, assunto, resposta, id) {
  const c = cartaRespostaPedido(env, assunto, resposta, id);
  return enviarEmail(env, { para, remetente: 'suporte', assunto: c.assunto, html: c.html, texto: c.texto });
}

/* O pedido da equipa para ver a conta, para resolver um pedido de ajuda
   (KAN-528): o número e o assunto do pedido, o que a equipa pede (ver a
   conta só para ler), quanto tempo vale se a pessoa autorizar, que nada
   acontece sem a resposta dela, e o botão que abre esse pedido na app
   (?pedido=<id>, web/cloud/ajuda.js:ajPedidoDoEndereco), onde autoriza ou
   recusa. Com o motivo que a equipa escreveu ao pedir (KAN-527-7), logo a
   seguir ao número: «A equipa quer ver a tua conta para: …», escapado como
   o resto. O email não autoriza nada: não leva nenhuma ligação com poder.
   Recebe: env — o ambiente do worker (dá o endereço da app); id — o id do
   pedido; assunto — o assunto que a pessoa escreveu; motivo (opcional) — o
   da equipa.
   Devolve: { assunto, html, texto } — o email pronto a enviar. */
export function cartaPedidoVerConta(env, id, assunto, motivo) {
  const num = numeroPedido(id);
  const pedido = String(assunto || '').trim();
  const porque = String(motivo || '').trim().replace(/\s+/g, ' ');
  const paraQue = porque ? 'A equipa quer ver a tua conta para: ' + porque : '';
  const ligacao = enderecoDaApp(env) + '/?pedido=' + encodeURIComponent(String(id || ''));
  const titulo = 'A equipa pede para ver a tua conta';
  const referencia = [num, pedido].filter(Boolean).join(' · ');
  const oQue = 'Para resolver este pedido, a equipa do Rendorium pede para ver a tua conta, só para ler: não pode mudar nem apagar nada, nem ver a tua palavra-passe.';
  const prazo = 'Se autorizares, vale enquanto o pedido estiver aberto, até 7 dias, e podes remover a autorização quando quiseres. Nada acontece sem a tua resposta.';
  const onde = 'Autorizas ou recusas no próprio pedido, na app, em Definições → Ajuda e sugestões.';
  // um email «a equipa pede para ver a tua conta» é um molde que se imita
  const nunca = 'Nunca te pedimos a palavra-passe nem códigos por email.';
  const oAssunto = titulo + ' ' + num;
  return {
    assunto: oAssunto,
    texto: textoDoEmail([titulo, referencia, paraQue, oQue, prazo, onde, nunca, 'Ver o pedido: ' + ligacao, RODAPE_PEDIDO]),
    html: molde({
      assunto: oAssunto,
      titulo,
      blocos: [
        referencia && paragrafo(escaparHtml(referencia), 'sub num'),
        paraQue && paragrafo(escaparHtml(paraQue)),
        paragrafo(escaparHtml(oQue)),
        paragrafo(escaparHtml(prazo)),
        paragrafo(escaparHtml(onde)),
        paragrafo(escaparHtml(nunca), 'sub'),
        botao(ligacao, 'Ver o pedido'),
      ],
      rodape: RODAPE_PEDIDO,
    }),
  };
}

// O pedido da equipa para ver a conta (a cartaPedidoVerConta), enviado do
// support@: quem responder ao email chega ao suporte.
// Recebe: env — o ambiente do worker; para — o email da pessoa; id — o id do
// pedido; assunto — o assunto do pedido; motivo (opcional) — o da equipa.
// Devolve: promessa de { enviado, motivo } — o que o enviarEmail disser.
export async function emailPedidoVerConta(env, para, id, assunto, motivo) {
  const c = cartaPedidoVerConta(env, id, assunto, motivo);
  return enviarEmail(env, { para, remetente: 'suporte', assunto: c.assunto, html: c.html, texto: c.texto });
}

/* A cópia dos dados que a pessoa pediu está pronta (KAN-523). O email não a
   leva nem tem uma ligação para ela: o botão abre o pedido na app, e a cópia
   só se descarrega lá, com a sessão iniciada.
   Recebe: env — o ambiente do worker (dá o endereço da app); id — o id do
   pedido; ate — o último dia em que se descarrega, 'dd/mm/aaaa'.
   Devolve: { assunto, html, texto } — o email pronto a enviar. */
export function cartaCopiaPronta(env, id, ate) {
  const titulo = 'A cópia dos teus dados está pronta';
  const num = numeroPedido(id);
  const ligacao = enderecoDaApp(env) + '/?pedido=' + encodeURIComponent(String(id || ''));
  const onde = 'Descarrega-a na app, no teu pedido, em Definições → Ajuda e sugestões, até ' + ate + '. Depois disso apaga-se, e podes pedir outra.';
  const seguro = 'Só tu a podes abrir, com a sessão iniciada na tua conta. Por isso não vai neste email.';
  const oAssunto = titulo + ' ' + num;
  return {
    assunto: oAssunto,
    texto: textoDoEmail([titulo, num, onde, seguro, 'Ver o pedido: ' + ligacao, RODAPE_PEDIDO]),
    html: molde({
      assunto: oAssunto, titulo,
      blocos: [paragrafo(escaparHtml(num), 'sub num'), paragrafo(escaparHtml(onde)), paragrafo(escaparHtml(seguro)), botao(ligacao, 'Ver o pedido')],
      rodape: RODAPE_PEDIDO,
    }),
  };
}

// A cartaCopiaPronta, enviada do support@.
// Recebe: env; para — o email da pessoa; id — o pedido; ate — 'dd/mm/aaaa'.
// Devolve: promessa de { enviado, motivo } — o que o enviarEmail disser.
export async function emailCopiaPronta(env, para, id, ate) {
  const c = cartaCopiaPronta(env, id, ate);
  return enviarEmail(env, { para, remetente: 'suporte', assunto: c.assunto, html: c.html, texto: c.texto });
}

/* A conta foi apagada pela equipa, a pedido da pessoa (KAN-525): é a resposta
   ao pedido, que saiu com a conta. Não leva o número nem o que ela escreveu.
   Recebe: nada.
   Devolve: { assunto, html, texto } — o email pronto a enviar. */
export function cartaContaApagada() {
  const titulo = 'Apagámos a tua conta';
  const oQue = 'Como pediste, apagámos a tua conta no Rendorium e os dados que lá tinhas. Já não podes entrar com ela, e isto não se desfaz.';
  const copias = 'As cópias de segurança da base de dados ainda os têm, até 12 meses. Não se usam no dia a dia, e saem quando sai a última.';
  const engano = 'Se não foste tu a pedir, responde a este email.';
  return {
    assunto: titulo,
    texto: textoDoEmail([titulo, oQue, copias, engano, RODAPE_PEDIDO]),
    html: molde({ assunto: titulo, titulo, blocos: [paragrafo(escaparHtml(oQue)), paragrafo(escaparHtml(copias)), paragrafo(escaparHtml(engano))], rodape: RODAPE_PEDIDO }),
  };
}

// A cartaContaApagada, enviada do support@.
// Recebe: env — o ambiente do worker; para — o email que a conta tinha.
// Devolve: promessa de { enviado, motivo } — o que o enviarEmail disser.
export async function emailContaApagada(env, para) {
  const c = cartaContaApagada();
  return enviarEmail(env, { para, remetente: 'suporte', assunto: c.assunto, html: c.html, texto: c.texto });
}

/* --------------------- os avisos dos planeados em atraso ------------------ */

// O espaço fino dos milhares e do «€», o mesmo da app (web/app/formato.js:SP).
const ESPACO_FINO = ' ';
// O que cada sentido do dinheiro diz ao lado do montante.
const SENTIDO = { in: 'a receber', out: 'a pagar' };

/* Uma data AAAA-MM-DD como a app a escreve (web/app/formato.js:dPT).
   Recebe: iso — a data (só os 10 primeiros caracteres contam).
   Devolve: 'dd/mm/aaaa', ou '' quando não é uma data. */
export function dataDoAviso(iso) {
  const t = String(iso || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t.slice(8, 10) + '/' + t.slice(5, 7) + '/' + t.slice(0, 4) : '';
}

/* Um montante em euros como a app o escreve com duas casas
   (web/app/formato.js:money): milhares com espaço fino, vírgula decimal, o
   «€» no fim, e o menos tipográfico nos negativos.
   Recebe: v — o valor (número ou texto; o que não for número conta 0).
   Devolve: o texto, ex.: «1 250,50 €». */
export function montanteDoAviso(v) {
  const n = Number(v) || 0;
  const [inteira, decimal] = Math.abs(n).toFixed(2).split('.');
  return (n < 0 ? '−' : '') + inteira.replace(/\B(?=(\d{3})+(?!\d))/g, ESPACO_FINO) + ',' + decimal + ESPACO_FINO + '€';
}

/* O sentido de um atraso dito ao lado do montante.
   Recebe: fluxo — 'in', 'out' ou outro (uma transferência não tem sentido).
   Devolve: 'a receber', 'a pagar' ou ''. */
function sentidoDoAviso(fluxo) {
  return Object.prototype.hasOwnProperty.call(SENTIDO, fluxo) ? SENTIDO[fluxo] : '';
}

/* Os atrasos de uma secção agrupados por casa, pela ordem em que chegam
   (quem chama já os ordenou). Agrupa pelo id da casa quando o há — duas
   casas com o mesmo nome não se juntam —, senão pelo nome.
   Recebe: lista — [{ casa, casaId (opcional), descricao, data, montante,
   fluxo }], com casa já o nome a mostrar.
   Devolve: [{ casa, itens: [...] }]. */
function porCasa(lista) {
  const grupos = [];
  const onde = new Map();
  for (const a of lista || []) {
    const nome = String(a.casa || '');
    const chave = a.casaId != null ? 'id:' + a.casaId : 'nome:' + nome;
    if (!onde.has(chave)) { onde.set(chave, { casa: nome, itens: [] }); grupos.push(onde.get(chave)); }
    onde.get(chave).itens.push(a);
  }
  return grupos;
}

/* As datas por confirmar de um atraso, uma por período (três rendas do mesmo
   contrato são três).
   Recebe: a — o atraso ({ data, datas? }).
   Devolve: array de 'AAAA-MM-DD', com pelo menos uma. */
function datasDoAviso(a) {
  return a.datas && a.datas.length ? a.datas : [a.data];
}

/* As datas de um atraso escritas: até três por extenso, e daí em diante a
   primeira e quantas faltam.
   Recebe: a — o atraso.
   Devolve: «01/10/2026», «01/10/2026, 01/11/2026 e 01/12/2026» ou «01/10/2026 e mais 4 datas». */
function datasEscritas(a) {
  const ds = datasDoAviso(a).map(dataDoAviso);
  if (ds.length > 3) return ds[0] + ' e mais ' + (ds.length - 1) + ' datas';
  return ds.length > 1 ? ds.slice(0, -1).join(', ') + ' e ' + ds[ds.length - 1] : ds[0];
}

/* Uma linha de atraso em texto: a descrição, as datas e o montante com o
   sentido. Com várias datas, o montante é o total, e diz-se quanto é cada uma.
   Recebe: a — o atraso ({ descricao, data, datas?, montante, fluxo }).
   Devolve: a linha, ex.: «- Renda · previsto para 01/10/2026 · 750,00 € a receber». */
function linhaDoAviso(a) {
  const sentido = sentidoDoAviso(a.fluxo), n = datasDoAviso(a).length;
  return '- ' + String(a.descricao || '') + ' · previsto para ' + datasEscritas(a) + ' · ' +
    montanteDoAviso(a.montante * n) + (sentido ? ' ' + sentido : '') + (n > 1 ? ' (' + n + ' × ' + montanteDoAviso(a.montante) + ')' : '');
}

/* Uma casa da lista dos atrasos, em HTML: o nome por cima e uma linha por
   atraso — a descrição e as datas à esquerda, o montante e o sentido à direita
   —, numa caixa com contorno como a da resposta da equipa.
   Recebe: grupo — { casa, itens } (o de porCasa).
   Devolve: a tabela da casa. */
function casaDoAviso(grupo) {
  const sec = 'font-family:' + LETRA + ';font-size:13px;line-height:1.5;color:' + COR.secundario;
  const linhas = grupo.itens.map((a, i) => {
    const filete = i ? 'border-top:1px solid ' + COR.contorno + ';' : '';
    const sentido = sentidoDoAviso(a.fluxo), n = datasDoAviso(a).length;
    const pequeno = (t) => (t ? '<br><span class="rd-sec" style="' + sec + ';font-weight:400">' + escaparHtml(t) + '</span>' : '');
    return '<tr><td class="rd-caixa rd-tinta" valign="top" style="' + filete + 'padding:10px 16px;font-family:' + LETRA +
      ';font-size:15px;line-height:1.4;color:' + COR.tinta + ';overflow-wrap:anywhere;word-break:break-word">' +
      escaparHtml(a.descricao) + '<br><span class="rd-sec" style="' + sec + '">Previsto para ' + escaparHtml(datasEscritas(a)) + '</span></td>' +
      '<td class="rd-caixa rd-tinta" valign="top" align="right" style="' + filete + 'padding:10px 16px 10px 0;font-family:' + LETRA +
      ';font-size:15px;line-height:1.4;font-weight:600;color:' + COR.tinta + ';white-space:nowrap;font-variant-numeric:tabular-nums">' +
      escaparHtml(montanteDoAviso(a.montante * n)) + pequeno(sentido) +
      pequeno(n > 1 ? n + ' × ' + montanteDoAviso(a.montante) : '') + '</td></tr>';
  }).join('');
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="rd-caixa" style="border-collapse:separate;border-spacing:0;border:1px solid ' +
    COR.contorno + ';border-radius:12px">' +
    '<tr><td colspan="2" class="rd-sec" style="padding:12px 16px 2px;' + sec + ';font-weight:600;overflow-wrap:anywhere;word-break:break-word">' +
    escaparHtml(grupo.casa) + '</td></tr>' + linhas + '</table>';
}

/* O resumo diário dos movimentos planeados em atraso: os novos (os que nunca
   foram num email a esta pessoa) e, quando os há, os que continuam em atraso,
   cada secção agrupada por casa, com a descrição, a data em que devia ter
   acontecido e o montante; o botão «Abrir os Planeados» e, no rodapé, a
   ligação para desligar os avisos nas Definições. O assunto diz o que falta
   confirmar e desde quando («Falta confirmar 3 recebimentos, desde
   01/10/2026»), e nunca «tens … em atraso»: numa renda, quem se atrasou é o
   inquilino. Conta as datas, e não os planeados. Os títulos das secções
   concordam com esse número («Novo em atraso» / «Novos em atraso»).
   Recebe: env — o ambiente do worker (dá o endereço da app); novos e
   continuam — arrays de { casa (o nome a mostrar), casaId (opcional: agrupa
   por ele), descricao, data
   (AAAA-MM-DD), datas (opcional: as datas por confirmar, uma por período),
   montante (o de cada período, número), fluxo ('in', 'out' ou outro) }, já
   ordenados.
   Devolve: { assunto, html, texto } — o email pronto a enviar. */
export function cartaAtrasos(env, novos, continuam) {
  const lnovos = novos || [];
  const lcont = continuam || [];
  const quantos = (lista) => lista.reduce((s, a) => s + datasDoAviso(a).length, 0);
  const todos = [...lnovos, ...lcont];
  const n = quantos(todos);
  const sentidos = new Set(todos.map((a) => a.fluxo));
  const nome = sentidos.size !== 1 ? 'movimento' : sentidos.has('in') ? 'recebimento' : sentidos.has('out') ? 'pagamento' : 'movimento';
  const desde = dataDoAviso(todos.flatMap(datasDoAviso).sort()[0]);
  const assunto = 'Falta confirmar ' + n + ' ' + nome + (n === 1 ? ' de ' : 's, desde ') + desde;
  const app = enderecoDaApp(env);
  const planeados = app + '/?planeados';
  const avisos = app + '/?avisos';
  const intro = n === 1
    ? 'A data deste movimento planeado já passou, e a app ainda não sabe se aconteceu. Se já foi recebido ou pago, confirma-o nos Planeados.'
    : 'A data destes movimentos planeados já passou, e a app ainda não sabe se aconteceram. Confirma nos Planeados os que já foram recebidos ou pagos.';
  const seccoes = [
    { titulo: quantos(lnovos) === 1 ? 'Novo em atraso' : 'Novos em atraso', grupos: porCasa(lnovos) },
    { titulo: quantos(lcont) === 1 ? 'Continua em atraso' : 'Continuam em atraso', grupos: porCasa(lcont) },
  ].filter((s) => s.grupos.length);
  const pergunta = 'Não queres estes avisos?';
  const desliga = 'Desliga-os nas Definições';
  const tituloDe = (s) => '<strong class="rd-tinta" style="font-family:' + LETRA_TITULO + ';font-size:16px;color:' + COR.tinta + '">' +
    escaparHtml(s.titulo) + '</strong>';
  return {
    assunto,
    texto: textoDoEmail([
      assunto,
      intro,
      ...seccoes.map((s) => [s.titulo, ...s.grupos.map((g) => g.casa + '\n' + g.itens.map(linhaDoAviso).join('\n'))].join('\n\n')),
      'Abrir os Planeados: ' + planeados,
      pergunta + ' ' + desliga + ': ' + avisos,
    ]),
    html: molde({
      assunto,
      titulo: assunto,
      blocos: [
        paragrafo(escaparHtml(intro)),
        ...seccoes.flatMap((s) => [paragrafo(tituloDe(s)), ...s.grupos.map(casaDoAviso)]),
        botao(planeados, 'Abrir os Planeados'),
      ],
      rodapeHtml: escaparHtml(pergunta) + ' <a href="' + escaparHtml(avisos) + '" target="_blank" style="color:' + COR.cobalto +
        ';text-decoration:underline">' + escaparHtml(desliga) + '</a>.',
    }),
  };
}

// O resumo dos planeados em atraso (a cartaAtrasos), enviado do no-reply.
// Recebe: env — o ambiente do worker; para — o email da pessoa; novos e
// continuam — os atrasos, como a cartaAtrasos os recebe.
// Devolve: promessa de { enviado, motivo } — o que o enviarEmail disser.
export async function emailAtrasos(env, para, novos, continuam) {
  const c = cartaAtrasos(env, novos, continuam);
  return enviarEmail(env, { para, remetente: 'maquina', assunto: c.assunto, html: c.html, texto: c.texto });
}
