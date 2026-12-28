// Lleva a cada persona a su idioma. En la portada: el que eligió o, si no, el del dispositivo.
// En la app instalada, desde cualquier página: el ícono siempre abre la del idioma con que se instaló
{
  const known = {{langs}};                             // lo completa build.mjs
  const guess = l => /^es-(ar|uy|py)$/i.test(l) ? 'es-ar' : /^pt-br$/i.test(l) ? 'pt-br' : l.slice(0, 2).toLowerCase();   // donde se habla de vos, la versión argentina
  const app = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
  const here = known.find(l => location.pathname === `/${l}/`) || 'en';
  let pick = null;
  try { pick = localStorage.getItem('idioma'); } catch (e) {}
  if (!known.includes(pick)) pick = here === 'en' && (navigator.languages || [navigator.language]).map(guess).find(l => known.includes(l));
  if (pick && pick !== here && (app || here === 'en')) location.replace(pick === 'en' ? '/' : `/${pick}/`);
}
