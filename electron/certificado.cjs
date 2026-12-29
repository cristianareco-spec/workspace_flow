/**
 * O certificado digital da pessoa (0.47.1): e-CPF, e-CNPJ, certificado da empresa.
 *
 * O Electron manda o primeiro da lista para qualquer site que peça, sem perguntar, e nele vão o nome e o documento da pessoa. Aqui ela vê
 * quem pede, escolhe qual mandar ou não manda nenhum. Janela que ninguém vê nunca manda.
 */
const { app, BrowserWindow } = require('electron');
const { perguntar } = require('./pergunta-segura.cjs');
const { calada } = require('./retratos.cjs');
const { dentroDe, naVez } = require('./permissoes.cjs');
const { origemDe } = require('./endereco.cjs');
const { ehArquivo } = require('./arquivo-local.cjs');

/** Quanto a janela minimizada segura a pergunta antes de o site seguir sem o certificado. */
const ESPERA = 120_000;

const abertas = new Map(); // sessão → { site → pergunta }: o site abre várias conexões de uma vez, e a pergunta é uma só
const dia = (s) => new Date(s * 1000).toLocaleDateString('pt-BR');
const linha = (c) => `${c.subjectName || c.subject?.commonName || 'Certificado sem nome'}\nEmitido por ${c.issuerName || c.issuer?.commonName || 'quem não se identificou'}. Vale até ${dia(c.validExpiry)}.`;

/** Devolve o certificado que a pessoa escolheu, ou `undefined`: o site segue sem ele, e diz o que fazer. */
async function escolhe(wc, origem, lista) {
  const win = BrowserWindow.fromWebContents(wc.hostWebContents || wc); if (!win || win.isDestroyed()) return undefined;
  // Minimizada, ela já foi vista: pisca na barra do sistema e espera a pessoa voltar. A que nunca apareceu não pergunta.
  if (win.isMinimized()) { win.flashFrame(true); for (const fim = Date.now() + ESPERA; win.isMinimized();) { await new Promise((r) => { setTimeout(r, 250); }); if (win.isDestroyed() || wc.isDestroyed() || Date.now() > fim) return undefined; } win.flashFrame(false); }
  if (!win.isVisible()) return undefined;
  const agora = Date.now() / 1000, valem = lista.filter((c) => c.validExpiry > agora && c.validStart <= agora), site = origem.replace(/^https?:\/\//, ''), carregava = wc.isLoading();
  if (!valem.length) { if (lista.length) void perguntar({ aviso: true, icone: 'lock', titulo: 'Seu certificado digital venceu.', detalhe: `${site} pediu um certificado. O deste computador valia até ${dia(Math.max(...lista.map((c) => c.validExpiry)))}.` }, win); return undefined; }
  const r = await naVez(wc, () => !carregava || wc.isLoading(), {
    titulo: `${site} pede o seu certificado digital.`, detalhe: `${dentroDe(origem, origemDe(wc.mainFrame?.url))}Ele diz ao site quem você é, com nome e documento. Só envie se você conhece este site.`,
    opcoes: valem.map(linha), nota: 'O trama não envia certificado sem perguntar.', sim: 'Enviar', nao: 'Não enviar', licenca: true, icone: 'lock',
  });
  return typeof r === 'number' ? valem[r] : undefined;
}

function setup() {
  // sem o app do Electron (um teste puro que carrega o navegador) não há site nem certificado
  app?.on?.('select-client-certificate', (e, wc, url, lista, responde) => {
    e.preventDefault(); const nada = () => { try { responde(); } catch { /* o pedido já caiu */ } };
    if (!wc || wc.isDestroyed() || calada(wc) || ehArquivo(wc.getURL())) { nada(); return; } // arquivo com internet não leva a identidade da pessoa
    let origem = origemDe(url); if (!origem) { try { origem = new URL(`https://${url}`).origin; } catch { nada(); return; } }
    let dela = abertas.get(wc.session); if (!dela) { dela = new Map(); abertas.set(wc.session, dela); }
    if (!dela.has(origem)) dela.set(origem, escolhe(wc, origem, lista).finally(() => dela.delete(origem)));
    dela.get(origem).then((c) => { if (!c) nada(); else { const meu = lista.find((x) => x.fingerprint === c.fingerprint); try { if (meu) responde(meu); else responde(); } catch { /* o pedido já caiu */ } } }, nada);
  });
}
module.exports = { setup };
