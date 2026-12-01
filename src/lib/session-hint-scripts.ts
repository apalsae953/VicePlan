// Scripts en línea de la pista de sesión (ver `session-hint.ts`). Sin hooks:
// los importan layouts de servidor.

export const SESSION_KEY = "viceplan:session";
const KEY = SESSION_KEY;

/*
 * Scripts en línea (antes de cargar la app, ver `InlineScript`):
 * - SESSION_ATTR_SCRIPT (raíz): marca <html data-session="1"> si hubo sesión,
 *   para ocultar el formulario de acceso a quien va a entrar directo.
 * - REDIRECT_IF_NO_SESSION_SCRIPT (zona protegida): sin sesión previa, va al
 *   login al instante, sin descargar ni arrancar Firebase.
 * Si no hay almacenamiento no hacen nada (se espera a Firebase).
 */
export const SESSION_ATTR_SCRIPT = `try{if(localStorage.getItem("${KEY}")==="1")document.documentElement.dataset.session="1"}catch(e){}`;
export const REDIRECT_IF_NO_SESSION_SCRIPT = `try{if(localStorage.getItem("${KEY}")!=="1"){var p=location.pathname+location.search;location.replace(p&&p!=="/"?"/login?next="+encodeURIComponent(p):"/login")}}catch(e){}`;
