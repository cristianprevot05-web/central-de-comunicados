import { responder, rota, usuarioDe } from './_lib.js';
import { buscarConta, instagramConfigurado } from './_instagram.js';
import { pushConfigurado } from './_push.js';
import { LIMITE_IMAGENS_MENSAL, iaConfigurada, imagemIaConfigurada, usoImagemNoMes } from './_ia.js';

// O que está ligado no servidor: conta do Instagram, avisos no celular, legenda e arte com IA.
export default rota(async (req, res) => {
  await usuarioDe(req);
  const status = { instagram: { connected: false }, push: pushConfigurado(), ia: iaConfigurada(), imagemIa: imagemIaConfigurada() };
  if (status.imagemIa && LIMITE_IMAGENS_MENSAL > 0) {
    status.imagemIaLimiteMensal = LIMITE_IMAGENS_MENSAL;
    status.imagemIaUsoMensal = await usoImagemNoMes();
  }
  if (instagramConfigurado()) {
    try {
      const conta = await buscarConta();
      status.instagram = { connected: true, username: conta.username };
    } catch (e) {
      status.instagram = { connected: false, error: e.message };
    }
  }
  return responder(res, 200, status);
});
