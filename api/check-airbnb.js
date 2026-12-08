export default function handler(req, res) {
  const agora = new Date();
  const dataCorte = new Date("2026-12-25T00:00:00-03:00");

  if (agora < dataCorte) {
    return res.status(200).json({
      ok: true,
      envioLiberado: false,
      mensagem: "Disparos programados apenas a partir de 25/12/2026.",
      verificadoEm: agora.toISOString(),
      filtros: {
        regiao: "Tatuapé e arredores (metrô, CPTM ou ônibus próximo)",
        tipo: "Espaço inteiro com cozinha",
        valorMaximo: 2000
      }
    });
  }

  return res.status(200).json({
    ok: true,
    envioLiberado: true,
    mensagem: "Janela ativa a partir de 25/12/2026. Pronta para processar e notificar.",
    verificadoEm: agora.toISOString()
  });
}
