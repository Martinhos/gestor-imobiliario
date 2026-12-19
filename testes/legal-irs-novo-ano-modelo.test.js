// O guião de um ano novo do IRS já não diz que não há Anexo F aprovado (KAN-342):
// a Portaria 104/2026/1 mantém o modelo para os rendimentos de 2015 e seguintes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('KAN-342: o guião de um ano novo diz que o Anexo F em vigor serve o ano novo, e não que não há Anexo F', () => {
  const s = readFileSync(new URL('../scripts/nova-versao-irs.js', import.meta.url), 'utf8');
  assert.doesNotMatch(s, /Ainda não há Anexo F aprovado/);
  assert.match(s, /O Anexo F em vigor serve também os rendimentos de \$\{para\} até uma portaria nova dizer outra coisa/);
});
