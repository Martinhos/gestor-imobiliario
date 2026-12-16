// Os componentes escapam o que recebem, em vez de dependerem de quem os chama
// (KAN-535, o resto do KAN-462).
//
// - componentes.js:fold — o título e o resumo da dobra saem como texto;
// - graficos.js:legend — o valor e a percentagem da legenda saem como texto;
// - painel-geral.js:vgCard — o id do cartão passa pelo esc();
// - vistas.js:lfCampoNaGrelha — o type do campo de data ou de hora passa pelo esc();
// - os valores das Definições (o aumento anual, o imposto do selo) passam pelo
//   esc() onde entram no HTML: as definições são um registo, e uma cópia
//   importada pode trazê-las com HTML (a varredura do Semgrep, KAN-477).
//
// E o que já se via continua igual: quem escapava antes de chamar o fold
// deixou de o fazer (os dados registais do imóvel e o NIF do inquilino), e um
// «&» sai uma vez escapado, nunca como «&amp;amp;».

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarApp, limpar, repor } from './arnes.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ler = (f) => fs.readFileSync(path.join(AQUI, '..', 'web', 'app', f), 'utf8').replace(/\r\n/g, '\n');

const app = carregarApp({ hoje: '2026-12-15' });
afterEach(() => repor(app));

const MAU = '"><img src=x data-click="alert(1)">';
const SEM_CARGA = (h, onde) => assert.doesNotMatch(h, /<img src=x/, onde + ': a carga entrou como HTML');

describe('KAN-535: os componentes escapam o que recebem', () => {
  test('o fold escapa o título e o resumo', () => {
    limpar(app);
    app.foldState = {};
    const h = app.fold('x', 'Título ' + MAU, '<p>corpo</p>', { summary: 'Resumo ' + MAU });
    SEM_CARGA(h, 'fold');
    assert.match(h, /<b>Título &quot;&gt;&lt;img src=x/, 'o título sai como texto');
    assert.match(h, /<span class="fsum">Resumo &quot;&gt;&lt;img src=x/, 'o resumo sai como texto');
    assert.match(h, /<div class="fold-body"><p>corpo<\/p><\/div>/, 'o corpo continua a ser HTML');
  });

  test('a legenda dos gráficos escapa o valor e a percentagem', () => {
    limpar(app);
    const h = app.legend([{ label: 'Rendas', color: 'var(--in)', value: '1 200 € ' + MAU, extra: '40% ' + MAU }], true);
    SEM_CARGA(h, 'legend');
    assert.match(h, /<span class="vl">1 200 € &quot;&gt;&lt;img/);
    assert.match(h, /<span class="small u-minw-38px u-ta-right">40% &quot;&gt;&lt;img/);
  });

  test('o id do cartão da Visão geral e o type do campo do filtro passam pelo esc()', () => {
    limpar(app);
    const h = app.vgCard('Título', '', '<p>x</p>', { id: 'vg' + MAU });
    SEM_CARGA(h, 'vgCard');
    assert.match(h, /id="vg&quot;&gt;&lt;img/);
    assert.match(ler('vistas.js'), /type="\$\{esc\(c\.tipo\)\}"/, 'o type do campo de data ou de hora');
    assert.doesNotMatch(ler('vistas.js'), /type="\$\{c\.tipo\}"/);
  });

  test('o que se vê fica igual: um «&» nos dados registais e no NIF sai escapado uma vez só', () => {
    limpar(app);
    app.foldState = {};
    app.pForm = app.normProp({ id: 'P1', name: 'Casa', freguesia: 'Sé & São Pedro', freguesiaCodigo: '0312AB', registry: '15937 "A"' });
    const p = app.propBody();
    assert.ok(p.includes('<span class="fsum">Sé &amp; São Pedro · freguesia n.º 0312AB · descrição predial n.º 15937 &quot;A&quot;</span>'),
      'o resumo dos dados registais: ' + (p.match(/<span class="fsum">[^<]*Pedro[^<]*<\/span>/) || [''])[0]);
    assert.doesNotMatch(p, /&amp;amp;|&amp;quot;/);
    app.perKind = 'tenant';
    app.perForm = app.normPerson({ name: 'Ana', nif: '123456789' });
    assert.match(app.personBody(), /<span class="fsum">NIF 123 456 789<\/span>|<span class="fsum">NIF 123456789<\/span>/);
    app.perForm = app.normPerson({ name: 'Ana', nif: MAU });
    SEM_CARGA(app.personBody(), 'personBody');
    assert.doesNotMatch(app.personBody(), /&amp;quot;|&amp;lt;/, 'o NIF não sai escapado duas vezes');
  });

  test('os valores das Definições entram no HTML escapados', () => {
    limpar(app);
    app.db.settings.growth = MAU;
    app.db.settings.stampPct = MAU;
    const credito = app.loanSect({ id: 'L1', stampTax: true }, 0);
    SEM_CARGA(credito, 'loanSect');
    assert.match(credito, /imposto do selo sobre os juros \(&quot;&gt;&lt;img/);
    app.cForm = { id: 'C1' };
    const contrato = app.ctBody();
    SEM_CARGA(contrato, 'ctBody');
    assert.match(contrato, /placeholder="Ex: &quot;&gt;&lt;img/, 'o placeholder do aumento anual');
    assert.match(contrato, /Aumento em branco: &quot;&gt;&lt;img/, 'a dica do aumento anual');
    for (const ficheiro of fs.readdirSync(path.join(AQUI, '..', 'web', 'app')).filter((n) => n.endsWith('.js'))) {
      assert.doesNotMatch(ler(ficheiro), /\$\{dec\(db\.settings\./, ficheiro + ': um valor das Definições entra cru');
    }
  });
});
