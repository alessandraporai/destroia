// DestroIA (igual ao Colosso HIP): devolve a geolocalização aproximada do visitante (cidade/região/país)
// a partir dos headers que a Vercel preenche por IP. Usado pelo rastreio de acessos.
export function GET(request) {
  const h = request.headers;
  const body = {
    cidade: decodeURIComponent(h.get('x-vercel-ip-city') || ''),
    regiao: h.get('x-vercel-ip-country-region') || '',
    pais: h.get('x-vercel-ip-country') || ''
  };
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
