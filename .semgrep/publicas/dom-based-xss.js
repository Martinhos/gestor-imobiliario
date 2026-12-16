// Copiado de github.com/semgrep/semgrep-rules, javascript/browser/security/dom-based-xss.js,
// no commit bcee624f7732fd29d7fea9a3256a4aa9d3a9bbe3. Semgrep Rules License v1.0 (.semgrep/publicas/LICENSE).
// Sem alterações: só este cabeçalho.
// ruleid:dom-based-xss
document.write("<OPTION value=1>"+document.location.href.substring(document.location.href.indexOf("default=")+8)+"</OPTION>");

// ok:dom-based-xss
document.write("<OPTION value=2>English</OPTION>");
