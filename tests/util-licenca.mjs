// Ajudante dos testes (0.41): par de chaves de teste e uma licença do plano trama assinada com ele.
// O app só aceita a chave de teste rodando do código (TRAMA_CHAVE_LICENCA_TESTE); o instalado ignora.
import crypto from 'node:crypto';
export function licencaDeTeste(para = 'Empresa Teste', dias) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const dados = { plano: 'trama', para, id: crypto.randomUUID().slice(0, 18), ...(dias ? { ate: Date.now() + dias * 86400000 } : {}) };
  const corpo = `trama1.${Buffer.from(JSON.stringify(dados)).toString('base64url')}`;
  const licenca = `${corpo}.${crypto.sign(null, Buffer.from(corpo), privateKey).toString('base64url')}`;
  return { chave: publicKey.export({ format: 'jwk' }).x, licenca };
}
/** Ativa a licença pela tela de Ajustes → Meu plano. */
export async function ativarPlano(page, ir, licenca) {
  await ir(page, '/ajustes?secao=plano');
  await page.waitForSelector('#kp-lic', { timeout: 15000 });
  await page.fill('#kp-lic', licenca);
  await page.getByRole('button', { name: 'Ativar' }).click();
  await page.waitForSelector('.kp-meu.s-ativa', { timeout: 8000 });
  // o aviso "Plano trama ativo" some antes de seguir (os testes leem o próximo aviso)
  await page.waitForFunction(() => !/Plano trama ativo/.test(document.querySelector('.notice')?.textContent ?? ''), null, { timeout: 12000 }).catch(() => {});
}
