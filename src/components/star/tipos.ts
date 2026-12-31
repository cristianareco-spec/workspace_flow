/** Os tipos do APK Star são os da ponte (src/platform.ts). Aqui eles só passam, para as contas não puxarem o app junto. */
export type { ApkInfo, Aparelho, CamadaIcone, StarApk } from '../../platform';
/** Uma tela de app que aceita edição ao vivo. */
export type TelaAoVivo = { soquete: string; pacote?: string };
