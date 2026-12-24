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

// Botão X próprio pra fechar o VLibras (o do plugin some no mobile)
(function () {
  var btn = document.createElement('button');
  btn.textContent = '×';
  btn.setAttribute('aria-label', 'Fechar VLibras');
  btn.style.cssText = 'position:fixed;top:14px;right:14px;z-index:2147483640;width:48px;height:48px;border-radius:50%;border:0;background:#004aad;color:#fff;font-size:30px;line-height:1;cursor:pointer;display:none;box-shadow:0 6px 20px rgba(0,0,0,.35)';
  document.body.appendChild(btn);
  function wrapper() { return document.querySelector('[vw-plugin-wrapper]'); }
  function isOpen() { var w = wrapper(); if (!w) return false; var r = w.getBoundingClientRect(); return r.width > 80 && r.height > 80 && getComputedStyle(w).visibility !== 'hidden' && getComputedStyle(w).opacity !== '0'; }
  setInterval(function () { btn.style.display = isOpen() ? 'block' : 'none'; }, 400);
  btn.addEventListener('click', function () {
    var w = wrapper(); if (w) { w.classList.remove('active'); w.style.display = 'none'; setTimeout(function(){ w.style.display=''; }, 600); }
    var access = document.querySelector('[vw-access-button]');
    if (access) access.classList.add('active');
    btn.style.display = 'none';
  });
})();
