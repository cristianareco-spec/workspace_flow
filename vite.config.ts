import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { readFileSync } from 'node:fs'

const versao = (JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }).version

/** Política de conteúdo da tela principal (só no build: o servidor de desenvolvimento precisa de scripts embutidos).
 *  Só roda script do próprio app: nada embutido no HTML, nada de fora, sem eval. Imagens, vídeos, prévias e
 *  consultas de endereços que a pessoa colocou no quadro continuam funcionando. */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: trama: file: https: http:",
  "media-src 'self' data: blob: trama: file: https: http:",
  "font-src 'self' data:",
  "connect-src 'self' data: blob: trama: file: https: http: ws: wss:",
  "frame-src 'self' data: blob: trama: file: https: http:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

const politica = (): Plugin => ({
  name: 'trama-csp',
  apply: 'build',
  transformIndexHtml: (html) => html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
})

/** O mesmo build tem duas portas. A web abre index.html em qualquer endereço, também em /espacos/abc: os arquivos dela
 *  começam na raiz do site. O app do computador abre app.html direto do disco: os arquivos ficam ao lado da página. */
const portas = (): Plugin => ({
  name: 'trama-portas',
  apply: 'build',
  enforce: 'post',
  generateBundle: {
    order: 'post',
    handler(_opcoes, saida) {
      const pagina = saida['index.html'];
      if (pagina?.type !== 'asset') return this.error('O build não trouxe o index.html.');
      const doDisco = String(pagina.source);
      this.emitFile({ type: 'asset', fileName: 'app.html', source: doDisco });
      pagina.source = doDisco.replace(/\b(src|href)="\.\//g, '$1="/');
    },
  },
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), politica(), portas()],
  define: { __APP_VERSION__: JSON.stringify(versao) },
  // Caminhos relativos: o mesmo build serve na web e dentro do app de desktop (Electron). Cada um tem a sua porta (`portas`).
  base: './',
})
