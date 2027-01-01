// Guarda o app no aparelho: abre sem internet e se atualiza quando há rede.
const V = 'hermanito-v17';
const BASE = ['./', 'index.html', 'manifest.webmanifest', 'icones/192.png', 'js/app.js', 'js/nucleo.js', 'js/chess.js', 'js/finais.js', 'js/problemas.js', 'js/teoria.js', 'js/juizo.js', 'js/cegas.js', 'js/alcance.js', 'js/partidas.js', 'js/aberturas.js', 'js/temtatica.js', 'js/nuvem.js', 'js/conta.js', 'js/config.js', 'js/foco.js', 'js/progresso.js', 'js/analise.js', 'js/tutorial.js', 'js/desafio.js', 'js/modelo.js', 'js/barra.js', 'js/tempo.js', 'js/plano.js', 'js/pessoal.js', 'js/recria.js', 'js/memoria.js',
  'dados/finais.json', 'dados/teoria.json', 'dados/variacoes.json', 'dados/repertorio.json', 'dados/repertorio-base.json', 'dados/tutoriais.json', 'dados/modelos.json', 'dados/desafios.json', 'dados/jogue.json', 'dados/mestres.json', 'dados/famosas.json', 'dados/memoria.json', 'dados/arvore.txt', 'dados/fin-peoes.csv', 'dados/fin-torre.csv', 'dados/fin-menores.csv', 'dados/fin-torremenor.csv', 'dados/fin-dama.csv', 'dados/facil.csv', 'dados/calmas.csv', 'dados/juizo.csv', 'dados/cegas.csv', 'dados/aberturas.csv', 'dados/ameacas.csv', 'dados/relampago.csv', 'dados/calculo.csv', 'dados/mates.csv', 'dados/taticas.csv',
  'motor/finais.wasm', 'motor/stockfish-19-lite-single.js', 'motor/stockfish-19-lite-single.wasm', 'tabelas/base.json', 'tabelas/torres.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && /^(hermanito|xadrez)-/.test(x)).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  const nosso = u.origin === location.origin, fonte = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname); if (!nosso && !fonte) return; // chess.com e Lichess vão direto à rede
  const pesado = /\/(tabelas|motor)\//.test(u.pathname) || fonte; // não muda: primeiro o que já está guardado
  const rede = () => (fonte ? fetch(e.request) : fetch(u.href, { cache: 'no-cache' })).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; });
  e.respondWith(pesado ? caches.match(e.request).then(r => r || rede()) : rede().catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
