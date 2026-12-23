/** O nó de uma ligação, igual no mapa, na tabela e na legenda: vazado lê, cheio grava. */
export function No({ le, grava }: { le?: boolean; grava?: boolean }) {
  return <svg className="pd-no" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">{grava && !le && <circle cx="6" cy="6" r="3.6" className="cheio" />}{le && <circle cx="6" cy="6" r={grava ? 4.4 : 3.2} className="vazado" />}{le && grava && <circle cx="6" cy="6" r="2" className="cheio" />}</svg>;
}
