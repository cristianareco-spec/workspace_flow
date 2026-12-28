/**
 * A ficha de um APK em português de todo dia: versão do Android, processador, permissões e o que vale saber antes de confiar.
 * Só contas, sem tela e sem app (tests/star-tela.mjs). O APK é de fora: todo texto dele passa por `limpo` antes de aparecer.
 */
import type { IconName } from '../icons';
import type { ApkInfo, CamadaIcone } from './tipos';

/** Tira o que não se vê ou que vira a frase ao contrário, e corta o que não acaba mais. */
export const limpo = (s: string | null | undefined, max = 80) => {
  const t = (s ?? '').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim(), l = [...t];
  return l.length > max ? `${l.slice(0, max - 1).join('')}…` : t;
};

/* ---------- o Android pelo nome que a pessoa conhece ---------- */
const ANDROID: Record<number, string> = { 14: '4.0', 15: '4.0', 16: '4.1', 17: '4.2', 18: '4.3', 19: '4.4', 20: '4.4', 21: '5', 22: '5.1', 23: '6', 24: '7', 25: '7.1', 26: '8', 27: '8.1', 28: '9', 29: '10', 30: '11', 31: '12', 32: '12L', 33: '13', 34: '14', 35: '15', 36: '16', 37: '17' }, ULTIMO = 37;
/** "Android 8". Nível mais novo do que a lista não vira palpite. */
export const android = (n: number) => (ANDROID[n] ? `Android ${ANDROID[n]}` : n > ULTIMO ? `Um Android depois do ${ANDROID[ULTIMO]}` : 'Android 3 ou anterior');
export const androidMinimo = (n: number | null) => (n == null ? 'O arquivo não diz' : n > ULTIMO ? android(n) : ANDROID[n] ? `${android(n)} ou mais novo` : 'Qualquer Android');

/* ---------- tamanho, tela e processador ---------- */
/** "Localização, câmera e microfone": só o primeiro com maiúscula. */
export const emLista = (l: string[]) => { const m = l.map((x, n) => (n ? x[0].toLowerCase() + x.slice(1) : x)); return m.length < 2 ? m.join('') : `${m.slice(0, -1).join(', ')} e ${m.at(-1)}`; };
export const tamanho = (b: number) => { const [v, u] = b >= 1024 ** 3 ? [b / 1024 ** 3, 'GB'] : b >= 1024 ** 2 ? [b / 1024 ** 2, 'MB'] : [b / 1024, 'KB']; return `${v.toLocaleString('pt-BR', { maximumFractionDigits: v >= 100 ? 0 : 1, minimumFractionDigits: 0 })} ${u}`; };
export const orientacao = (o: ApkInfo['orientacao']) => (o === 'retrato' ? 'Em pé' : o === 'paisagem' ? 'Deitada' : 'O app não fixa');
const ABI: Record<string, string> = { 'arm64-v8a': 'Celulares atuais', 'armeabi-v7a': 'Celulares antigos', armeabi: 'Celulares bem antigos', x86_64: 'Emuladores e computadores', x86: 'Emuladores antigos' };
/** De mais comum para menos. Sem pasta de processador, o app não tem parte presa a nenhum. */
export const processadores = (abis: string[]) => { if (!abis.length) return ['Qualquer processador']; const sabe = Object.keys(ABI).filter((a) => abis.includes(a)).map((a) => ABI[a]); return abis.some((a) => !ABI[a]) ? [...sabe, 'Outro tipo'] : sabe; };

/* ---------- permissões ---------- */
type Grupo = { id: string; icone: IconName; nome: string; /** O que o app passa a poder fazer. */ diz: string; de: string[] };
/** As que mexem com a vida da pessoa, da mais delicada para a menos. */
const SENSIVEIS: Grupo[] = [
  { id: 'controle', icone: 'hand', nome: 'Controle do aparelho', diz: 'Ler o que aparece na tela, tocar nela por você ou mandar no aparelho.', de: ['BIND_ACCESSIBILITY_SERVICE', 'BIND_DEVICE_ADMIN', 'MANAGE_DEVICE_ADMINS'] },
  { id: 'sms', icone: 'comment', nome: 'Mensagens SMS', diz: 'Ler, receber ou enviar SMS. Códigos de banco chegam por ali.', de: ['READ_SMS', 'RECEIVE_SMS', 'SEND_SMS', 'RECEIVE_MMS', 'RECEIVE_WAP_PUSH'] },
  { id: 'porcima', icone: 'stack', nome: 'Aparecer por cima de outros apps', diz: 'Mostrar uma janela em cima do que você está usando.', de: ['SYSTEM_ALERT_WINDOW'] },
  { id: 'instalar', icone: 'download', nome: 'Instalar outros apps', diz: 'Pedir para instalar apps que não vêm da loja.', de: ['REQUEST_INSTALL_PACKAGES', 'INSTALL_PACKAGES'] },
  { id: 'localizacao', icone: 'target', nome: 'Localização', diz: 'Saber onde você está.', de: ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'ACCESS_BACKGROUND_LOCATION'] },
  { id: 'microfone', icone: 'mic', nome: 'Microfone', diz: 'Gravar som.', de: ['RECORD_AUDIO'] },
  { id: 'camera', icone: 'camera', nome: 'Câmera', diz: 'Tirar foto e gravar vídeo.', de: ['CAMERA'] },
  { id: 'contatos', icone: 'users', nome: 'Contatos e contas', diz: 'Ver ou mudar a sua lista de contatos e as contas do aparelho.', de: ['READ_CONTACTS', 'WRITE_CONTACTS', 'GET_ACCOUNTS'] },
  { id: 'telefone', icone: 'phone', nome: 'Telefone e ligações', diz: 'Ver o número e as chamadas, ou fazer ligações.', de: ['READ_PHONE_STATE', 'READ_PHONE_NUMBERS', 'CALL_PHONE', 'ANSWER_PHONE_CALLS', 'READ_CALL_LOG', 'WRITE_CALL_LOG', 'ADD_VOICEMAIL', 'USE_SIP', 'PROCESS_OUTGOING_CALLS', 'ACCEPT_HANDOVER'] },
  { id: 'todos-arquivos', icone: 'folder', nome: 'Todos os arquivos', diz: 'Ler, mudar e apagar qualquer arquivo guardado no aparelho.', de: ['MANAGE_EXTERNAL_STORAGE'] },
  { id: 'arquivos', icone: 'img', nome: 'Fotos, vídeos e arquivos', diz: 'Ver ou guardar arquivos no aparelho.', de: ['READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE', 'READ_MEDIA_IMAGES', 'READ_MEDIA_VIDEO', 'READ_MEDIA_AUDIO', 'READ_MEDIA_VISUAL_USER_SELECTED', 'ACCESS_MEDIA_LOCATION'] },
  { id: 'agenda', icone: 'cal', nome: 'Agenda', diz: 'Ver ou mudar os seus compromissos.', de: ['READ_CALENDAR', 'WRITE_CALENDAR'] },
  { id: 'corpo', icone: 'chart', nome: 'Saúde e movimento', diz: 'Ler passos, batimentos e outros dados do corpo.', de: ['BODY_SENSORS', 'BODY_SENSORS_BACKGROUND', 'ACTIVITY_RECOGNITION'] },
  { id: 'uso', icone: 'eye', nome: 'O que você tem e usa', diz: 'Ver quais apps estão no aparelho ou quanto você usa cada um.', de: ['PACKAGE_USAGE_STATS', 'QUERY_ALL_PACKAGES'] },
  { id: 'avisos-lidos', icone: 'bell', nome: 'Ler as suas notificações', diz: 'Ver os avisos que os outros apps mandam.', de: ['BIND_NOTIFICATION_LISTENER_SERVICE'] },
  { id: 'vpn', icone: 'globe', nome: 'Passar a sua internet por ele', diz: 'Ver e desviar o que o aparelho manda e recebe.', de: ['BIND_VPN_SERVICE'] },
  { id: 'perto', icone: 'rede', nome: 'Aparelhos por perto', diz: 'Achar e ligar em fones, relógios e outros aparelhos.', de: ['BLUETOOTH_SCAN', 'BLUETOOTH_CONNECT', 'BLUETOOTH_ADVERTISE', 'NEARBY_WIFI_DEVICES', 'UWB_RANGING'] },
];
/** As que quase todo app pede. */
const COMUNS: Grupo[] = [
  { id: 'internet', icone: 'globe', nome: 'Internet', diz: 'Mandar e receber dados.', de: ['INTERNET', 'ACCESS_NETWORK_STATE', 'ACCESS_WIFI_STATE', 'CHANGE_WIFI_STATE', 'CHANGE_NETWORK_STATE', 'CHANGE_WIFI_MULTICAST_STATE'] },
  { id: 'avisos', icone: 'bell', nome: 'Notificações', diz: 'Mandar avisos para você.', de: ['POST_NOTIFICATIONS', 'com.google.android.c2dm.permission.RECEIVE', 'ACCESS_NOTIFICATION_POLICY', 'USE_FULL_SCREEN_INTENT'] },
  { id: 'fundo', icone: 'clock', nome: 'Continuar em segundo plano', diz: 'Trabalhar com a tela apagada e começar junto com o aparelho.', de: ['WAKE_LOCK', 'RECEIVE_BOOT_COMPLETED', 'FOREGROUND_SERVICE', 'SCHEDULE_EXACT_ALARM', 'USE_EXACT_ALARM', 'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS'] },
  { id: 'compras', icone: 'coin', nome: 'Compras no app', diz: 'Vender itens ou assinaturas pela loja.', de: ['com.android.vending.BILLING'] },
  { id: 'anuncios', icone: 'tag', nome: 'Anúncios', diz: 'Usar o código que identifica você para anúncios.', de: ['com.google.android.gms.permission.AD_ID', 'ACCESS_ADSERVICES_AD_ID', 'ACCESS_ADSERVICES_ATTRIBUTION', 'ACCESS_ADSERVICES_TOPICS'] },
  { id: 'digital', icone: 'key', nome: 'Digital ou rosto', diz: 'Pedir a sua digital ou o seu rosto para entrar. O app não recebe a imagem.', de: ['USE_BIOMETRIC', 'USE_FINGERPRINT'] },
  { id: 'aparelho', icone: 'cog', nome: 'Funções simples do aparelho', diz: 'Vibrar, mexer no som, usar aproximação ou Bluetooth antigo.', de: ['VIBRATE', 'NFC', 'MODIFY_AUDIO_SETTINGS', 'BLUETOOTH', 'BLUETOOTH_ADMIN', 'FLASHLIGHT', 'SET_WALLPAPER', 'HIGH_SAMPLING_RATE_SENSORS', 'TRANSMIT_IR', 'REORDER_TASKS', 'EXPAND_STATUS_BAR', 'DOWNLOAD_WITHOUT_NOTIFICATION', 'com.android.launcher.permission.INSTALL_SHORTCUT'] },
];
const CASA = 'android.permission.', curta = (p: string) => (p.startsWith(CASA) ? p.slice(CASA.length) : p);
const acha = (grupos: Grupo[], tem: Set<string>) => grupos.filter((g) => g.de.some((x) => tem.has(x)));
/** O próprio app cria esta para falar consigo mesmo. Não é um pedido à pessoa. */
const interna = (p: string, pacote: string) => p === `${pacote}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`;
export const usaInternet = (i: Pick<ApkInfo, 'permissoes'>) => i.permissoes.includes(`${CASA}INTERNET`);
export type Acesso = Pick<Grupo, 'id' | 'icone' | 'nome' | 'diz'>;
/** Permissões pelo que elas permitem. `outras` são as que o trama não conhece, pelo nome que vieram. */
export function permissoes(i: Pick<ApkInfo, 'permissoes' | 'pacote'>) {
  const todas = [...new Set(i.permissoes)].filter((p) => !interna(p, i.pacote)), tem = new Set(todas.map((p) => (curta(p).startsWith('FOREGROUND_SERVICE') ? 'FOREGROUND_SERVICE' : curta(p)))), conhece = new Set([...SENSIVEIS, ...COMUNS].flatMap((g) => g.de));
  return { sensiveis: acha(SENSIVEIS, tem) as Acesso[], comuns: acha(COMUNS, tem) as Acesso[], outras: todas.filter((p) => !conhece.has(curta(p)) && !curta(p).startsWith('FOREGROUND_SERVICE')).map((p) => limpo(p, 120)), total: todas.length };
}

/* ---------- antes de confiar ---------- */
export type Fato = { id: string; tom: 'ok' | 'atencao' | 'erro' | 'neutro'; icone: IconName; titulo: string; diz: string };
export const temAssinatura = (i: Pick<ApkInfo, 'assinaturas'>) => i.assinaturas.v1 || i.assinaturas.v2 || i.assinaturas.v3;
/** O que uma pessoa quer saber antes de instalar. Diz o que está no arquivo, e nunca que o app é seguro. */
export function fatos(i: ApkInfo): Fato[] {
  const f: Fato[] = [], p = permissoes(i), alvo = i.sdk_alvo ?? i.sdk_min, soVelha = i.assinaturas.v1 && !i.assinaturas.v2 && !i.assinaturas.v3;
  if (!temAssinatura(i)) f.push({ id: 'assinatura', tom: 'erro', icone: 'x', titulo: 'Sem assinatura', diz: 'O Android não instala um APK assim. O arquivo pode estar incompleto ou ter sido mexido.' });
  else if (soVelha && alvo != null && alvo >= 30) f.push({ id: 'assinatura', tom: 'atencao', icone: 'alert', titulo: 'Só tem a assinatura antiga', diz: 'O Android 11 ou mais novo não instala este app assim.' });
  else f.push({ id: 'assinatura', tom: 'neutro', icone: 'key', titulo: 'Tem assinatura', diz: 'O trama não confere de quem é. Prefira baixar da loja ou do site de quem fez o app.' });
  const s = p.sensiveis;
  f.push(s.length ? { id: 'acessos', tom: 'atencao', icone: 'hand', titulo: s.length === 1 ? 'Pede 1 acesso delicado' : `Pede ${s.length} acessos delicados`, diz: `${emLista(s.slice(0, 3).map((g) => g.nome).concat(s.length > 3 ? [`mais ${s.length - 3}`] : []))}. Veja se combina com o que o app faz.` } : { id: 'acessos', tom: 'ok', icone: 'ok', titulo: 'Não pede acesso delicado', diz: 'Nada de câmera, localização, contatos ou mensagens.' });
  if (i.depuravel) f.push({ id: 'teste', tom: 'atencao', icone: 'debug', titulo: 'É uma versão de teste', diz: 'Outro programa pode olhar por dentro dela. É normal num app seu, e estranho num app baixado.' });
  if (alvo != null && alvo < 23) f.push({ id: 'antigo', tom: 'atencao', icone: 'history', titulo: 'Feito para um Android antigo', diz: 'Ele pode receber as permissões ao instalar, sem perguntar. Celulares novos podem recusar.' });
  if (i.abis.length && !i.abis.some((a) => a === 'arm64-v8a')) f.push(i.abis.some((a) => a.startsWith('armeabi')) ? { id: 'processador', tom: 'atencao', icone: 'cpu', titulo: 'Feito para celulares antigos', diz: 'Alguns celulares novos não abrem este app.' } : { id: 'processador', tom: 'atencao', icone: 'cpu', titulo: 'Não foi feito para celular comum', diz: 'As peças dele são para emulador ou para outro tipo de aparelho.' });
  if (!i.atividade_inicial) f.push({ id: 'inicio', tom: 'neutro', icone: 'eye', titulo: 'Não tem tela para abrir', diz: 'Ele pode ser só um complemento de outro app.' });
  const peso = { erro: 0, atencao: 1, neutro: 2, ok: 3 }; return f.sort((a, b) => peso[a.tom] - peso[b.tom]);
}

/* ---------- nome e ícone ---------- */
export const nomeDoApp = (i: Pick<ApkInfo, 'rotulo' | 'pacote'>) => limpo(i.rotulo) || limpo(i.pacote, 60);
export const nomeDoArquivo = (c: string) => limpo(c.split(/[\\/]/).pop(), 90);
/** "2.4.1", ou o número da versão quando ela não tem nome. */
export const versao = (i: Pick<ApkInfo, 'versao_nome' | 'versao_codigo'>) => limpo(i.versao_nome, 40) || String(i.versao_codigo);
const imagem = (b: string | null | undefined, tipo?: 'png' | 'webp') => (b && /^[A-Za-z0-9+/]+=*$/.test(b) ? `data:image/${tipo ?? (b.startsWith('UklGR') ? 'webp' : 'png')};base64,${b}` : '');
/** O núcleo escreve #AARRGGBB, e o navegador lê #RRGGBBAA. */
export const corCss = (c: string | null | undefined) => { const m = /^#([0-9a-f]{2})([0-9a-f]{6})$/i.exec(c ?? ''); return m ? `#${m[2]}${m[1]}` : ''; };
const camada = (c: CamadaIcone | null | undefined) => ({ img: imagem(c?.bytes_base64), cor: corCss(c?.cor) });
export type Desenho = { inteiro: string } | { fundo: { img: string; cor: string }; frente: string } | null;
/** O que dá para desenhar do ícone. Nulo: só a letra do nome. */
export function desenhoDoIcone({ icone }: Pick<ApkInfo, 'icone'>): Desenho {
  if (!icone) return null;
  if (icone.tipo === 'png' || icone.tipo === 'webp') { const inteiro = imagem(icone.bytes_base64, icone.tipo); return inteiro ? { inteiro } : null; }
  const frente = camada(icone.camadas?.frente).img; return frente ? { fundo: camada(icone.camadas?.fundo), frente } : null;
}

/* ---------- aparelhos ---------- */
export const nomeDoAparelho = (a: { modelo?: string | null; serial: string }) => limpo(a.modelo?.replace(/_/g, ' '), 40) || limpo(a.serial, 40);
/** O estado do adb em frase. Vazio: está pronto. */
export const faltaNoAparelho = (estado: string) => (estado === 'device' ? '' : estado === 'unauthorized' ? 'Aceite o aviso de depuração na tela dele.' : estado === 'authorizing' || estado === 'connecting' ? 'Ainda está ligando.' : estado === 'offline' ? 'Não responde. Tire o cabo e ligue de novo.' : /permission/.test(estado) ? 'O computador não deixou falar com ele.' : 'Ainda não está pronto para receber apps.');

/* ---------- erros ---------- */
/** A frase do erro, sem o que a ponte e o programa põem na frente. */
export const fraseCrua = (e: unknown) => String((e as Error)?.message ?? e ?? '').replace(/^Error invoking remote method '[^']+': /, '').replace(/^\w*(?:Error|Erro)\w*: /, '').trim();
/** O arquivo largado serve? Vazio: serve. */
export const porqueNaoServe = (nome: string) => (/\.apk$/i.test(nome) ? '' : /\.(apks|xapk|apkm|aab)$/i.test(nome) ? 'Este arquivo junta vários pedaços de um app. O trama lê só arquivos .apk.' : 'Este arquivo não é um APK. Escolha um que termine em .apk.');
/** O que o núcleo diz ao não conseguir ler, em frase para gente. Vazio: quem traduz é a voz do trama. */
export function erroDeLeitura(m: string) {
  if (/zip v[áa]lido|zip inv/i.test(m)) return 'O arquivo está incompleto ou não é um APK. Baixe de novo e tente outra vez.';
  if (/n[ãa]o tem AndroidManifest/i.test(m)) return 'Este arquivo não tem um app de Android dentro.';
  if (/AndroidManifest|manifesto|nome de pacote/i.test(m)) return 'O trama não entendeu este APK. Ele pode estar danificado ou protegido contra leitura.';
  if (/entradas demais|passa do limite/i.test(m)) return 'Este APK passa do tamanho que o trama lê com segurança.';
  if (/arquivo comum/i.test(m)) return 'Isso é uma pasta ou um atalho. Escolha o arquivo .apk.';
  // o recado do sistema vem na língua dele; o número é sempre o mesmo
  const so = Number(/os error (\d+)/.exec(m)?.[1]); if (so) return [2, 3].includes(so) ? 'O arquivo não está mais no lugar. Escolha de novo.' : [5, 13, 32, 33].includes(so) ? 'O computador não deixou ler este arquivo. Confira se ele não está aberto em outro programa.' : 'O computador não conseguiu ler este arquivo.';
  return '';
}
/** O que deu errado com o aparelho. Vazio: a frase já serve como veio. */
export const erroDeAparelho = (m: string) => (/demorou demais para responder/i.test(m) ? 'O aparelho demorou demais para responder.' : /\badb\b|soquete|comando no aparelho|limite de \d+ bytes/i.test(m) ? 'A ligação com o aparelho falhou. Tire o cabo, ligue de novo e tente outra vez.' : '');
