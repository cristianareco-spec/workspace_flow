/**
 * O nome de um arquivo que veio da internet (0.47.1), antes de ir para o disco ou para a tela.
 * Sai só o último pedaço, sem pasta, sem letra invisível nem texto invertido, sem nome que o Windows reserva, e sem ponto ou espaço no fim.
 */
const RESERVADO = /^(?:con|prn|aux|nul|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])$/i, DO_SISTEMA = /^(?:desktop\.ini|autorun\.inf|thumbs\.db)$/i;
const INVISIVEL = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\uffff]|[\u{e0000}-\u{e007f}]/gu, INVERTE = /[\u202a-\u202e\u2066-\u2069]/;
/** O que o computador executa ao abrir, com dois cliques. */
const PROGRAMA = new Set('exe dll ocx sys msi msp msix msixbundle appx appxbundle appinstaller application com scr pif cpl bat cmd ps1 psm1 vbs vbe js jse mjs wsf wsh hta lnk url website scf reg jar jnlp msc inf ins isp gadget chm hlp library-ms search-ms settingcontent-ms diagcab theme xll xlam wll iso img vhd vhdx one docm dotm xlsm xltm pptm potm ppsm ppam sldm apk dmg pkg command sh run deb rpm appimage py pyw'.split(' '));
const INOCENTE = /\.(?:pdf|docx?|xlsx?|pptx?|txt|jpe?g|png|gif|webp|mp[34]|zip|csv|html?)$/i;
const MAX = 180;

/** `programa`: abrir este arquivo executa alguma coisa. `disfarce`: é programa, e o nome foi feito para parecer outra coisa. */
function limpa(bruto) {
  const veio = String(bruto ?? '').slice(0, 4000);
  const n = veio.normalize('NFC').replace(INVISIVEL, '').replace(/^.*[\\/]/s, '').replace(/[<>:"|?*]/g, '_').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '') || 'arquivo';
  const i = n.lastIndexOf('.'), fim = i > 0 ? n.slice(i + 1) : ''; let base = (i > 0 ? n.slice(0, i) : n).replace(/[ .]+$/, '') || 'arquivo';
  if (RESERVADO.test(base.split('.')[0].trim()) || DO_SISTEMA.test(n)) base = `_${base}`;
  while (base && Buffer.byteLength(base + fim) > MAX) base = [...base].slice(0, -1).join('');
  base = base.replace(/[ .]+$/, '') || 'arquivo';
  const programa = PROGRAMA.has(fim.toLowerCase());
  return { nome: fim ? `${base}.${Buffer.byteLength(fim) > MAX - 20 ? 'arquivo' : fim}` : base, programa, disfarce: programa && (INOCENTE.test(base) || INVERTE.test(veio)) };
}
module.exports = { limpa };
