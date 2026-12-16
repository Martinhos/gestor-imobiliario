// Copiado de github.com/semgrep/semgrep-rules, javascript/lang/security/detect-eval-with-expression.js,
// no commit bcee624f7732fd29d7fea9a3256a4aa9d3a9bbe3. Semgrep Rules License v1.0 (.semgrep/publicas/LICENSE).
// Sem alterações: só este cabeçalho.
// ok:detect-eval-with-expression
eval('alert')

// ok:detect-eval-with-expression
window.eval('alert')


// ruleid:detect-eval-with-expression
window.eval(`alert('${location.href}')`)

let funcName = new URLSearchParams(window.location.search).get('a')
// ruleid:detect-eval-with-expression
var x = new Function(`return ${funcName}(a,b)`)
