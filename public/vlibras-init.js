// Acessibilidade em Libras (VLibras, governo federal)
// Arquivo externo porque a CSP do site não permite script inline.
(function () {
  function init() {
    if (window.VLibras && window.VLibras.Widget) {
      new window.VLibras.Widget('https://vlibras.gov.br/app');
      return true;
    }
    return false;
  }
  if (!init()) {
    var tries = 0;
    var timer = setInterval(function () {
      tries += 1;
      if (init() || tries > 50) clearInterval(timer);
    }, 200);
  }
})();
