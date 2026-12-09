/* O script da pesquisa dos guias e o índice que ele lê
   ----------------------------------------------------
   O pedido do Martinho (2026-12-09, KAN-254): os guias pesquisam-se por
   nome, data e tema em todas as páginas dos guias, e a pesquisa filtra
   enquanto se escreve. Sem JavaScript, os forms seguem por GET para a
   /guias/todos e o servidor faz a mesma pesquisa (guia-vista.js); este
   script só a adianta, letra a letra, sem recarregar.

   O script (/paginas/guias-pesquisa.js, carregado com defer em todas as
   páginas dos guias) leva as funções do núcleo (guias/pesquisa.js:
   FUNCOES_DO_CLIENTE) com .toString(), tal e qual, para dar exatamente o
   mesmo resultado que o servidor. O índice que lê é o de /paginas/guias.json
   (indiceEmJson), pedido uma vez só, no primeiro foco ou na primeira letra
   de um campo; se não chegar, a página fica como está sem JavaScript.

   Lê a marcação do contrato (.unlazy/guias-pesquisa/PLAN.md, escrita pelo
   guia-vista.js): cada form[data-pesquisa-guias] com o campo
   [data-campo-guias]; na /guias/todos a lista ul[data-lista-guias] com os
   <li data-slug>, a contagem [data-contagem-guias], o vazio
   [data-guias-vazio], os chips a[data-tema] e as ordens a[data-ordem]; nas
   outras páginas, a caixa das sugestões [data-sugestoes-guias] dentro do
   form, onde escreve ul.sugestoes-lista › li › a.sugestao (span.sugestao-nome
   e span.sugestao-tema), p.sugestoes-vazio e a.sugestoes-todos. Escreve
   sempre com createElement e textContent, e os estados por hidden e
   atributos, nunca por style (a CSP_ESTRITA). */

import { GUIAS } from './indice.js';
import { indiceDaPesquisa, FUNCOES_DO_CLIENTE } from './pesquisa.js';

/* O resto do script, depois das funções do núcleo: o índice, a lista da
   /guias/todos e as sugestões. Vive dentro da função que o
   GUIAO_PESQUISA_GUIAS abre, e chama o núcleo pelos nomes (procurar,
   termosDaPesquisa, normalizar). */
const RESTO_DO_GUIAO = String.raw`
  // espera depois da última letra, como a pesquisa da app (design.md)
  const ESPERA = 280;
  // quantas sugestões cabem por baixo do campo
  const SUGESTOES = 5;

  /* ---- o índice: pede-se uma vez, no primeiro foco ou na primeira letra.
     Sem fetch, com o pedido a falhar ou com um JSON que não é o índice, fica
     null, «falhou» passa a verdadeiro e tudo segue por GET, como sem JS. */
  let indice = null;
  let pedido = null;
  let falhou = false;

  // o JSON tem a forma do índice (pesquisa.js:indiceDaPesquisa)?
  function indiceValido(j) {
    return Array.isArray(j) && j.length > 0 && j.every(function (e) {
      return e && typeof e.slug === 'string' && e.campos && typeof e.campos.titulo === 'string' &&
        typeof e.campos.tema === 'string' && typeof e.campos.resto === 'string';
    });
  }

  // pede o índice, uma vez só; devolve a promessa dele (ou de null)
  function carregar() {
    if (pedido) return pedido;
    try {
      if (typeof fetch !== 'function') throw new Error('sem fetch');
      pedido = fetch('/paginas/guias.json', { credentials: 'same-origin' })
        .then(function (r) { return r && r.ok ? r.json() : null; })
        .then(function (j) { return indiceValido(j) ? j : null; }, function () { return null; })
        .then(function (j) { indice = j; falhou = !j; return j; });
    } catch (e) {
      falhou = true;
      pedido = Promise.resolve(null);
    }
    return pedido;
  }

  // corre fn(indice) já, ou quando ele chegar; se não chegar, corre senao()
  function comIndice(fn, senao) {
    if (indice) { fn(indice); return; }
    carregar().then(function (i) {
      if (i) fn(i);
      else if (senao) senao();
    });
  }

  /* ---- os apoios */

  // percorre uma NodeList (ou nada)
  function cada(lista, fn) { Array.prototype.forEach.call(lista || [], fn); }

  // o primeiro antepassado de el que passa no teste, ou null
  function acima(el, teste) {
    for (let n = el && el.parentNode; n; n = n.parentNode) if (teste(n)) return n;
    return null;
  }

  // o nome da etiqueta em minúsculas
  function etiqueta(el) { return String(el.tagName || el.nodeName || '').toLowerCase(); }

  // el tem a classe c?
  function temClasse(el, c) { return (' ' + (el.className || '') + ' ').indexOf(' ' + c + ' ') > -1; }

  // um elemento novo, com a classe e o texto (escrito como texto, nunca como HTML)
  function novo(nome, classe, texto) {
    const el = document.createElement(nome);
    if (classe) el.className = classe;
    if (texto != null) el.textContent = texto;
    return el;
  }

  // esvazia um elemento (replaceChildren, ou à mão num browser antigo)
  function esvaziar(el) {
    if (typeof el.replaceChildren === 'function') el.replaceChildren();
    else while (el.firstChild) el.removeChild(el.firstChild);
  }

  /* o endereço de uma pesquisa, como o servidor o escreve (guia-vista.js:
     enderecoDaLista): o q sem os espaços das pontas, o tema e a ordem, sem os
     vazios nem a ordem por omissão, codificados como um form os codifica */
  function endereco(caminho, q, tema, ordem) {
    const pares = [];
    q = String(q || '').trim();
    if (q) pares.push(['q', q]);
    if (tema) pares.push(['tema', tema]);
    if (ordem && ordem !== 'relevancia') pares.push(['ordem', ordem]);
    let c;
    if (typeof URLSearchParams === 'function') c = new URLSearchParams(pares).toString();
    else c = pares.map(function (p) { return p[0] + '=' + encodeURIComponent(p[1]).replace(/%20/g, '+'); }).join('&');
    return caminho + (c ? '?' + c : '');
  }

  // o que se pesquisa: o que está no campo, cortado aos 200 caracteres como no servidor
  function textoDe(campo) { return String(campo.value || '').slice(0, 200); }

  // mostra o «×» do campo só com alguma coisa escrita
  function mostrarLimpar(limpar, campo) { if (limpar) limpar.hidden = !campo.value; }

  // o mês da época: o data-mes do servidor, ou o de agora em Lisboa
  function mesDe(el) {
    const m = Number(el && el.getAttribute('data-mes'));
    if (m >= 1 && m <= 12) return m;
    try {
      return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', month: 'numeric' }).format(new Date()));
    } catch (e) { return 0; }
  }

  // um clique que o browser deve tratar sozinho (outra aba, outra janela, outro botão)
  function cliqueDoBrowser(ev) {
    return ev.defaultPrevented || ev.button > 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey;
  }

  // segue uma ligação como se o clique não tivesse sido apanhado
  function seguir(a) {
    if (typeof location !== 'undefined' && location) location.href = a.getAttribute('href');
  }

  // o endereço de destino de um form, sem parâmetros
  function destino(form) { return String(form.getAttribute('action') || '/guias/todos').split('?')[0]; }

  /* ---- a /guias/todos: a lista filtra e reordena-se a cada letra, e os
     chips e as ordens aplicam sem recarregar; o URL, os href, as contagens e
     os campos escondidos do form acompanham, para abrir noutra aba, voltar a
     carregar ou seguir sem JS dar o mesmo. */
  function montarLista(form, campo, lista) {
    const caminho = destino(form);
    const mes = mesDe(lista);
    const itens = {};
    const daPagina = [];
    cada(lista.querySelectorAll('li[data-slug]'), function (li) {
      itens[li.getAttribute('data-slug')] = li;
      daPagina.push(li);
    });
    const contagem = document.querySelector('[data-contagem-guias]');
    const vazio = document.querySelector('[data-guias-vazio]');
    const chips = Array.prototype.slice.call(document.querySelectorAll('a[data-tema]'));
    const ordens = Array.prototype.slice.call(document.querySelectorAll('a[data-ordem]'));
    // o que o servidor deixou ligado (aria-current="true")
    function ligado(els, atributo) {
      const a = els.filter(function (el) { return el.getAttribute('aria-current') === 'true'; })[0];
      return a ? a.getAttribute(atributo) || '' : '';
    }
    const escolha = { tema: ligado(chips, 'data-tema'), ordem: ligado(ordens, 'data-ordem') || 'relevancia' };
    // o «×» do campo (a ligação que limpa só o texto, quando o servidor a escreve)
    const cruz = form.querySelector('[data-limpar-guias]');
    // as ligações «Limpar a pesquisa» do vazio (as que vão para esta página) e o «×»
    const limpar = cruz ? [cruz] : [];
    if (vazio) {
      cada(vazio.querySelectorAll('a[href]'), function (a) {
        if (String(a.getAttribute('href')).split('?')[0] === caminho) limpar.push(a);
      });
    }
    let espera = 0;
    let soDaPagina = null;

    // o índice só com os guias que a página tem (uma página antiga em cache e um índice novo não se baralham)
    function entradas(i) {
      if (!soDaPagina) soDaPagina = i.filter(function (e) { return Object.prototype.hasOwnProperty.call(itens, e.slug); });
      return soDaPagina;
    }

    // liga ou desliga um chip ou uma ordem
    function marcar(a, sim) {
      if (sim) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }

    // o input escondido do form com este nome: acompanha o valor, e sai quando fica vazio
    function escondido(nome, valor) {
      let el = null;
      cada(form.querySelectorAll('input[type="hidden"]'), function (x) { if (x.getAttribute('name') === nome) el = x; });
      if (!valor) {
        if (el && el.parentNode) el.parentNode.removeChild(el);
        return;
      }
      if (!el) {
        el = document.createElement('input');
        el.setAttribute('type', 'hidden');
        el.setAttribute('name', nome);
        form.appendChild(el);
      }
      el.value = valor;
    }

    // a pesquisa inteira, pelo núcleo: a lista, a contagem, o vazio, os chips, as ordens, o form e o URL
    function aplicar(i) {
      clearTimeout(espera);
      const q = textoDe(campo);
      const es = entradas(i);
      const res = procurar(es, { q: q, tema: escolha.tema, ordem: escolha.ordem, mes: mes });
      const passa = {};
      res.forEach(function (e) { passa[e.slug] = true; });
      // a ordem nova, como a do servidor: os que passam, pela pesquisa; depois os escondidos, pela mesma ordem sem texto nem tema
      const nova = res.concat(procurar(es, { ordem: escolha.ordem, mes: mes }).filter(function (e) { return !passa[e.slug]; }))
        .map(function (e) { return itens[e.slug]; });
      daPagina.forEach(function (li) { if (nova.indexOf(li) < 0) nova.push(li); });
      const agora = Array.prototype.slice.call(lista.querySelectorAll('li[data-slug]'));
      // só se mexe na árvore quando a ordem muda
      if (nova.some(function (li, k) { return agora[k] !== li; })) nova.forEach(function (li) { lista.appendChild(li); });
      nova.forEach(function (li) { li.hidden = !passa[li.getAttribute('data-slug')]; });

      // a contagem, com o molde do servidor; só se escreve quando muda (o leitor de ecrã ouve-a)
      if (contagem) {
        const molde = contagem.getAttribute(res.length === 1 ? 'data-singular' : 'data-plural');
        if (molde) {
          const texto = molde.split('{n}').join(String(res.length));
          if (contagem.textContent !== texto) contagem.textContent = texto;
        }
      }
      if (vazio) vazio.hidden = res.length > 0;
      limpar.forEach(function (a) { a.setAttribute('href', endereco(caminho, '', escolha.tema, escolha.ordem)); });
      mostrarLimpar(cruz, campo);

      // os chips: o ligado, o href (com o q e a ordem) e quantos passam com o q de agora
      chips.forEach(function (a) {
        const tema = a.getAttribute('data-tema') || '';
        marcar(a, normalizar(tema) === normalizar(escolha.tema));
        a.setAttribute('href', endereco(caminho, q, tema, escolha.ordem));
        const n = a.querySelector('[data-n]');
        if (n) {
          const v = String(procurar(es, { q: q, tema: tema, mes: mes }).length);
          if (n.textContent !== v) n.textContent = v;
        }
      });
      // as ordens: a ligada e o href (com o q e o tema)
      ordens.forEach(function (a) {
        const ordem = a.getAttribute('data-ordem');
        marcar(a, ordem === escolha.ordem);
        a.setAttribute('href', endereco(caminho, q, escolha.tema, ordem));
      });
      escondido('tema', escolha.tema);
      escondido('ordem', escolha.ordem === 'relevancia' ? '' : escolha.ordem);

      // o URL acompanha, sem entrada nova no histórico
      if (typeof history !== 'undefined' && history && typeof history.replaceState === 'function') {
        const fim = typeof location !== 'undefined' && location && location.hash ? location.hash : '';
        try { history.replaceState(history.state, '', endereco(caminho, q, escolha.tema, escolha.ordem) + fim); } catch (e) { /* um URL recusado não para a pesquisa */ }
      }
    }

    campo.addEventListener('focus', carregar);
    campo.addEventListener('input', function () {
      carregar();
      clearTimeout(espera);
      mostrarLimpar(cruz, campo);
      // o campo esvaziado (o × do campo, ou apagar tudo) aplica logo; as letras esperam
      if (!campo.value) comIndice(aplicar);
      else espera = setTimeout(function () { comIndice(aplicar); }, ESPERA);
    });
    // o Enter aplica logo e não recarrega; sem índice, segue por GET
    form.addEventListener('submit', function (ev) {
      if (falhou) return;
      ev.preventDefault();
      comIndice(aplicar, function () { form.submit(); });
    });
    // um chip ou uma ordem: aplica sem recarregar (sem índice, segue a ligação)
    chips.forEach(function (a) {
      a.addEventListener('click', function (ev) {
        if (falhou || cliqueDoBrowser(ev)) return;
        ev.preventDefault();
        comIndice(function (i) { escolha.tema = a.getAttribute('data-tema') || ''; aplicar(i); }, function () { seguir(a); });
      });
    });
    ordens.forEach(function (a) {
      a.addEventListener('click', function (ev) {
        if (falhou || cliqueDoBrowser(ev)) return;
        ev.preventDefault();
        comIndice(function (i) { escolha.ordem = a.getAttribute('data-ordem') || 'relevancia'; aplicar(i); }, function () { seguir(a); });
      });
    });
    // o «×» e o «Limpar a pesquisa»: limpam o q, ficam com o tema e a ordem, e devolvem o foco ao campo
    limpar.forEach(function (a) {
      a.addEventListener('click', function (ev) {
        if (falhou || cliqueDoBrowser(ev)) return;
        ev.preventDefault();
        comIndice(function (i) { campo.value = ''; campo.focus(); aplicar(i); }, function () { seguir(a); });
      });
    });
  }

  /* ---- as sugestões, nas outras páginas (a /guias, a lupa e a gaveta de
     cada guia): até cinco ligações para os guias e «Ver todos os
     resultados» para a /guias/todos; o Enter segue para lá pelo submit do
     form. O leitor de ecrã ouve quantas há num role="status" fora da caixa
     (que nasce escondida); o Tab e as setas percorrem-nas, o Escape fecha e
     devolve o foco ao campo, e clicar fora fecha. */
  let caixas = 0;
  function montarSugestoes(form, campo, caixa) {
    const caminho = destino(form);
    const mes = mesDe(form);
    const aviso = novo('span', 'so-leitor');
    aviso.setAttribute('role', 'status');
    form.appendChild(aviso);
    if (!caixa.id) caixa.id = 'sugestoes-guias-' + (++caixas);
    campo.setAttribute('aria-controls', caixa.id);
    let espera = 0;
    let vez = 0;
    let dito = '';
    // a lupa (um <details> que não é a gaveta) e o details onde o form está
    const details = acima(form, function (n) { return etiqueta(n) === 'details'; });
    const lupa = details && !temClasse(details, 'gaveta') ? details : null;

    // o que o leitor de ecrã ouve; o mesmo texto não se repete a cada letra
    function anunciar(t) {
      if (t === dito) return;
      dito = t;
      aviso.textContent = t;
    }

    // quantos guias passam, em palavras
    function quantos(n) {
      if (n === 0) return 'Nenhum guia encontrado';
      if (n === 1) return '1 guia encontrado';
      if (n <= SUGESTOES) return n + ' guias encontrados';
      return n + ' guias encontrados, ' + SUGESTOES + ' nas sugestões';
    }

    function aberta() { return !caixa.hidden; }

    // fecha a caixa (e esquece uma pesquisa que ainda esperava pelo índice)
    function fechar() {
      clearTimeout(espera);
      vez++;
      caixa.hidden = true;
      esvaziar(caixa);
      anunciar('');
    }

    // as ligações da caixa, pela ordem
    function ligacoes() { return Array.prototype.slice.call(caixa.querySelectorAll('a[href]')); }

    // escreve as sugestões do que está no campo (ou fecha, com o campo vazio)
    function mostrar(i) {
      clearTimeout(espera);
      const q = textoDe(campo);
      if (!termosDaPesquisa(q).length) { fechar(); return; }
      const res = procurar(i, { q: q, mes: mes });
      const partes = [];
      if (res.length) {
        const ul = novo('ul', 'sugestoes-lista');
        res.slice(0, SUGESTOES).forEach(function (e) {
          const li = novo('li');
          const a = novo('a', 'sugestao');
          a.setAttribute('href', '/guias/' + encodeURIComponent(e.slug));
          a.appendChild(novo('span', 'sugestao-nome', e.nomeCurto || e.h1));
          // o nome e o tema lidos com uma pausa, e não colados
          a.appendChild(novo('span', 'so-leitor', ', '));
          a.appendChild(novo('span', 'sugestao-tema', e.tema));
          li.appendChild(a);
          ul.appendChild(li);
        });
        partes.push(ul);
      } else {
        partes.push(novo('p', 'sugestoes-vazio', 'Nenhum guia encontrado para «' + q.trim() + '».'));
      }
      const todos = novo('a', 'sugestoes-todos', 'Ver todos os resultados');
      todos.setAttribute('href', endereco(caminho, q));
      partes.push(todos);
      esvaziar(caixa);
      partes.forEach(function (p) { caixa.appendChild(p); });
      caixa.hidden = false;
      anunciar(quantos(res.length));
    }

    // o «×» do campo, se o servidor o escrever: limpa o texto, fecha as sugestões e devolve o foco
    const cruz = form.querySelector('[data-limpar-guias]');
    if (cruz) {
      cruz.addEventListener('click', function (ev) {
        if (cliqueDoBrowser(ev)) return;
        ev.preventDefault();
        campo.value = '';
        campo.focus();
        fechar();
        mostrarLimpar(cruz, campo);
      });
    }

    campo.addEventListener('focus', carregar);
    campo.addEventListener('input', function () {
      carregar();
      clearTimeout(espera);
      mostrarLimpar(cruz, campo);
      if (!termosDaPesquisa(campo.value).length) { fechar(); return; }
      const esta = ++vez;
      espera = setTimeout(function () { comIndice(function (i) { if (esta === vez) mostrar(i); }); }, ESPERA);
    });
    // voltar a tocar no campo com texto mostra outra vez as sugestões
    campo.addEventListener('click', function () {
      if (!aberta() && indice && termosDaPesquisa(campo.value).length) mostrar(indice);
    });
    campo.addEventListener('keydown', function (ev) {
      const k = ev.key;
      if (k === 'ArrowDown' || k === 'Down') {
        if (!aberta() && indice) mostrar(indice);
        const ls = ligacoes();
        if (aberta() && ls.length) { ev.preventDefault(); ls[0].focus(); }
      } else if (k === 'Escape' || k === 'Esc') {
        const estava = aberta();
        // fecha as sugestões sem apagar o que se escreveu (e esquece a que ainda esperava pelo índice)
        fechar();
        if (estava) {
          ev.preventDefault();
        } else if (details && details.open) {
          // já fechadas: o Escape fecha a lupa (ou a gaveta) e o foco volta ao botão dela
          ev.preventDefault();
          const botao = details.querySelector('summary');
          details.open = false;
          if (botao) botao.focus();
        }
      }
    });
    // dentro da caixa: as setas andam entre as ligações, o Escape fecha e volta ao campo
    caixa.addEventListener('keydown', function (ev) {
      const k = ev.key;
      const ls = ligacoes();
      const aqui = ls.indexOf(ev.target);
      if (k === 'ArrowDown' || k === 'Down') {
        ev.preventDefault();
        if (aqui > -1 && aqui < ls.length - 1) ls[aqui + 1].focus();
      } else if (k === 'ArrowUp' || k === 'Up') {
        ev.preventDefault();
        if (aqui > 0) ls[aqui - 1].focus();
        else campo.focus();
      } else if (k === 'Escape' || k === 'Esc') {
        ev.preventDefault();
        campo.focus();
        fechar();
      }
    });
    // clicar fora fecha; o Tab para fora do form também
    document.addEventListener('click', function (ev) {
      if (aberta() && !form.contains(ev.target)) fechar();
    });
    form.addEventListener('focusout', function (ev) {
      const para = ev.relatedTarget;
      if (aberta() && para && !form.contains(para)) fechar();
    });
    // a lupa a abrir leva o foco ao campo dela; a lupa ou a gaveta a fechar fecham as sugestões
    if (details) {
      details.addEventListener('toggle', function () {
        if (!details.open) fechar();
        else if (lupa) { carregar(); campo.focus(); }
      });
    }
  }

  /* ---- o arranque: cada form da pesquisa, pelo que tem; a lista da
     /guias/todos liga-se ao form sem sugestões */
  const lista = document.querySelector('ul[data-lista-guias]');
  let comLista = false;
  cada(document.querySelectorAll('form[data-pesquisa-guias]'), function (form) {
    const campo = form.querySelector('[data-campo-guias]');
    if (!campo) return;
    const caixa = form.querySelector('[data-sugestoes-guias]');
    if (caixa) montarSugestoes(form, campo, caixa);
    else if (lista && !comLista) { comLista = true; montarLista(form, campo, lista); }
  });
`;

// os nomes com que o resto do script chama as funções do núcleo, pela ordem de FUNCOES_DO_CLIENTE
const NOMES_DO_NUCLEO = ['normalizar', 'termosDaPesquisa', 'pontuar', 'naEpoca', 'procurar'];

/* O nome com que uma função se declara no texto dela. No worker empacotado
   pode não ser o do código: o esbuild muda o nome a uma função que colide
   com outra do worker (normalizar passa a normalizar2), e com keepNames o
   .name continua a dizer o antigo.
   Recebe: f — a função.
   Devolve: o identificador da declaração (o .name, se não o achar). */
function nomeDeclarado(f) {
  const m = /^(?:async\s+)?function\s*\*?\s*([\w$]+)\s*\(/.exec(f.toString());
  return m ? m[1] : f.name;
}

/* O JavaScript das páginas dos guias, servido em /paginas/guias-pesquisa.js
   (paginas-recursos.js) e carregado com defer em todas elas: as funções do
   núcleo, tal e qual (.toString(), pela ordem de FUNCOES_DO_CLIENTE), e o
   resto (RESTO_DO_GUIAO), numa função que corre logo. O wrangler empacota o
   worker com o esbuild em keepNames, e isso muda o texto das funções: o
   __name(f, 'nome') que o keepNames lhes mete só devolve a função, e uma
   função que o esbuild renomeou por colidir com outra do worker
   (normalizar2) ganha também o nome com que o resto do script a chama. Sem
   isto, a pesquisa rebentava no browser com um ReferenceError, e só depois
   de empacotar.
   Recebe: funcoes — as funções do núcleo, pela ordem de NOMES_DO_NUCLEO (as
   de FUNCOES_DO_CLIENTE; os testes dão-lhe as mesmas como o esbuild as deixa).
   Devolve: o JavaScript do script. */
export function guiaoComONucleo(funcoes) {
  return '(function () {\n  \'use strict\';\n\n' +
    '  // o esbuild do wrangler (keepNames) deixa __name(f, \'nome\') nas funções do núcleo; aqui só devolve a função\n' +
    '  var __name = function (f) { return f; };\n\n  // o núcleo da pesquisa, igual ao do servidor (guias/pesquisa.js)\n' +
    funcoes.map((f) => f.toString()).join('\n\n') + '\n' +
    funcoes.map((f, k) => (nomeDeclarado(f) === NOMES_DO_NUCLEO[k] ? ''
      : '  // o esbuild renomeou ' + NOMES_DO_NUCLEO[k] + '; o resto do script chama-a pelo nome do código\n' +
        '  var ' + NOMES_DO_NUCLEO[k] + ' = ' + nomeDeclarado(f) + ';\n')).join('') +
    RESTO_DO_GUIAO + '})();\n';
}

// o script que se serve em /paginas/guias-pesquisa.js
export const GUIAO_PESQUISA_GUIAS = guiaoComONucleo(FUNCOES_DO_CLIENTE);

// o JSON do índice, feito uma vez por isolado (os guias não mudam com o worker a correr)
let jsonDoIndice = null;

/* O índice da pesquisa em JSON, servido em /paginas/guias.json.
   Recebe: nada.
   Devolve: o texto JSON da lista das entradas (pesquisa.js:indiceDaPesquisa). */
export function indiceEmJson() {
  if (jsonDoIndice == null) jsonDoIndice = JSON.stringify(indiceDaPesquisa(GUIAS));
  return jsonDoIndice;
}
