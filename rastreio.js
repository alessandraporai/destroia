// DestroIA: medição de acessos, igual ao Colosso HIP. GA4 (agregados) + registro acesso a acesso
// na planilha "Acessos Colosso HIP" (Apps Script da conta aquelavilela), com cidade/região/país via /api/geo.
// Sem dado pessoal: página, origem, dispositivo, idioma e localização aproximada por IP.
(function () {
  var GA_ID = 'G-2SECD5QZSD';
  var LOG_URL = 'https://script.google.com/macros/s/AKfycbyyVU_vsQCRjjzIx7k-P9PeBjuVaEgvQR_mBEWs0TZBq80l-F_k12WoNBv9V1L1ynR5/exec';

  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;
  gtag('js', new Date());
  gtag('config', GA_ID, { site: 'destroia' });

  fetch('/api/geo').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(function (geo) {
    var d = {
      pagina: 'DestroIA ' + location.pathname + location.search,
      cidade: (geo && geo.cidade) || '',
      regiao: (geo && geo.regiao) || '',
      pais: (geo && geo.pais) || '',
      origem: document.referrer || '(direto)',
      dispositivo: /Mobi|Android/i.test(navigator.userAgent) ? 'celular' : 'computador',
      idioma: navigator.language || ''
    };
    fetch(LOG_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(d), keepalive: true }).catch(function () {});
  });
})();
