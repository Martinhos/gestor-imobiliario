// Os casos das regras casa-html-value-sem-esc, casa-html-id-ou-dec-sem-esc e
// casa-innerhtml-sem-esc (semgrep --test).

/* ---------- o padrão do KAN-462, tal como estava antes da correção ----------
   Linhas de web/app/imovel.js e de web/app/movimento.js no commit anterior a
   606fe49: datas, taxas e ids de um registo entravam crus nos value="…", nos
   id="…" e nas ações data-click="…('…')". */
function kan462Antes(p, l, t, v, R) {
  return `
      <!-- ruleid: casa-html-value-sem-esc -->
      <label>Data de aquisição${R.tipo?' <span class="req">*</span>':''}<input id="p_purchaseDate" type="date" value="${p.purchaseDate||''}"></label>
      <!-- ruleid: casa-html-id-ou-dec-sem-esc -->
      <button type="button" class="btn sm danger so-icone" aria-label="Apagar a hipoteca" data-toca="dados" data-risco="destroi" data-click="delLoan('${l.id}')">${ic('trash',16)}</button></div>
      <!-- ruleid: casa-html-id-ou-dec-sem-esc -->
      <label>Finalidade<input id="l_name_${l.id}" value="${esc(l.name)}" placeholder="Opcional" autocomplete="off"></label>
      <!-- ruleid: casa-html-value-sem-esc -->
      <label>Taxa anual TAN (%)<input id="l_rate" type="text" inputmode="decimal" value="${l.rate?dec(l.rate):''}" placeholder="Opcional" autocomplete="off"></label>
      <!-- ruleid: casa-html-value-sem-esc -->
      <label>Retido na fonte (€)<input id="t_retencao" type="text" inputmode="decimal" value="${t.retencao?dec(t.retencao):''}" placeholder="Opcional"></label>
      <!-- ruleid: casa-html-value-sem-esc -->
      <input type="hidden" id="t_notaPropria" value="${v}">
      <!-- ruleid: casa-html-id-ou-dec-sem-esc -->
      <label>Imposto<input id="c_tax" type="text" placeholder="Ex: ${dec(l.taxa)}"></label>`;
}

/* ---------- o mesmo depois da correção, e as exceções da casa ---------- */
function kan462Depois(p, l, t, v, lid, lq, k, textos, parts) {
  return `
      <!-- ok: casa-html-value-sem-esc -->
      <input id="p_purchaseDate" type="date" value="${esc(p.purchaseDate||'')}">
      <!-- ok: casa-html-id-ou-dec-sem-esc -->
      <button type="button" data-click="delLoan('${lq}')">${ic('trash',16)}</button>
      <!-- ok: casa-html-id-ou-dec-sem-esc -->
      <input id="l_name_${lid}" value="${esc(l.name)}">
      <!-- ok: casa-html-id-ou-dec-sem-esc -->
      <input id="l_out_${esc(l.id)}" data-input="liveLoan('${jsq(l.id)}')">
      <!-- ok: casa-html-value-sem-esc -->
      <input id="l_rate" value="${l.rate?esc(dec(l.rate)):''}">
      <!-- ok: casa-html-value-sem-esc -->
      <input id="l_out" value="${imvEurosNoCampo(capitalDoInicio(l,db.transactions))}">
      <!-- ok: casa-html-value-sem-esc -->
      <input type="hidden" id="t_notaPropria" value="${esc(v)}">
      <!-- ok: casa-html-value-sem-esc -->
      <input id="t_sp" value="${parts[p.id]!=null&&parts[p.id]!==''?esc(dec(parts[p.id])):''}">
      <!-- ok: casa-html-value-sem-esc -->
      <input type="hidden" id="n_textos" value="${textos.length}">
      <!-- ok: casa-html-id-ou-dec-sem-esc -->
      <button type="button" class="opt ${l.type===k?'on':''}" data-click="setLType('${lq}','${k}')"></button>`;
}

/* as exceções revistas, pelo nome: valores que não vêm de um registo */
function faixaDaEscolha(volta) {
  return `
      <!-- ok: casa-html-value-sem-esc -->
      <input type="hidden" name="volta" value="${volta}">`;
}
function vgCard(t, s, b, o) {
  // ok: casa-html-id-ou-dec-sem-esc
  return `<div class="card"${o.id ? ` id="${o.id}"` : ''}><h3>${t}</h3>${b}</div>`;
}
function numeros(c, shares, o, token) {
  return `
      <!-- ok: casa-html-id-ou-dec-sem-esc -->
      <input placeholder="Ex: ${dec(Math.round(shares[o.id]*1000)/10)}">
      <!-- ok: casa-html-id-ou-dec-sem-esc -->
      <input placeholder="Ex: ${dec(irsRate(c))}">
      <!-- ok: casa-html-value-sem-esc -->
      <input type="hidden" name="t" value="${escapar(token)}">
      <!-- ruleid: casa-html-id-ou-dec-sem-esc -->
      <input placeholder="Ex: ${dec(db.settings.growth)}">
      <!-- ruleid: casa-html-id-ou-dec-sem-esc -->
      <section id="${o.id}">`;
}

/* ---------- o innerHTML ---------- */
function pintar(el, x, n) {
  // ruleid: casa-innerhtml-sem-esc
  el.innerHTML = `<b>${x.nome}</b>`;
  // ruleid: casa-innerhtml-sem-esc
  el.insertAdjacentHTML('beforeend', `<li>${x.nota || ''}</li>`);
  // ruleid: casa-innerhtml-sem-esc
  el.innerHTML = x.descricao;
  // ok: casa-innerhtml-sem-esc
  el.innerHTML = `<b>${esc(x.nome)}</b>`;
  // ok: casa-innerhtml-sem-esc
  el.innerHTML = `<span class="n">${x.itens.length}</span>`;
  // ok: casa-innerhtml-sem-esc
  el.innerHTML = vazio(n);
  // ok: casa-innerhtml-sem-esc
  el.textContent = x.nome;
  // ruleid: casa-innerhtml-sem-esc
  el.innerHTML = '<p>' + x.nota + '</p>';
  // ruleid: casa-innerhtml-sem-esc
  el.innerHTML = x.itens.map((i) => `<li>${i.nome}</li>`).join('');
  // ok: casa-innerhtml-sem-esc
  el.innerHTML = x.itens.map((i) => `<li>${esc(i.nome)}</li>`).join('');
  // ruleid: casa-innerhtml-sem-esc
  el.innerHTML = `<div>${x.nota ? `<p>${x.nota}</p>` : ''}</div>`;
  // ok: casa-innerhtml-sem-esc
  el.innerHTML = `<div>${x.nota ? `<p>${esc(x.nota)}</p>` : ''}</div>`;
  // ruleid: casa-innerhtml-sem-esc
  el.innerHTML = `<div>${x.nota && `<p>${dec(x.nota)}</p>`}</div>`;
  // ok: casa-innerhtml-sem-esc
  el.innerHTML = `<div class="${x.aberto ? 'aberto' : ''}">${icone(x.tipo)}</div>`;
  // ok: casa-innerhtml-sem-esc
  el.innerHTML = linhasDaLeitura(x.rot, (x.s || []).map((s) => ({ n: s.n, v: (s.v || [])[n] })));
  // ok: casa-innerhtml-sem-esc
  el.innerHTML = '<div aria-labelledby="cwaTab_' + CW.showAuthMode + '">' + selLPalavras(x.tipo).todos + '</div>';
  // ok: casa-innerhtml-sem-esc
  el.innerHTML = '<p>passo ' + (x.i + 1) + ' de ' + n + '</p>';
}

/* as exceções revistas, pelo nome da função: o texto é da própria app */
function guiaPintar() {
  var p = guia.passos[guia.i];
  // ok: casa-innerhtml-sem-esc
  el.innerHTML = '<p class="guia-txt">' + p.texto + '</p>';
}
