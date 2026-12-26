// Solo en la portada: lleva a cada persona a su idioma (el que eligió o, si no, el del dispositivo)
{
  const known = {{langs}};                             // lo completa build.mjs
  const guess = l => /^es-(ar|uy|py)$/i.test(l) ? 'es-ar' : /^pt-br$/i.test(l) ? 'pt-br' : l.slice(0, 2).toLowerCase();   // donde se habla de vos, la versión argentina
  let pick = null;
  try { pick = localStorage.getItem('idioma'); } catch (e) {}
  if (!known.includes(pick)) pick = (navigator.languages || [navigator.language]).map(guess).find(l => known.includes(l));
  if (pick && pick !== 'en') location.replace(`/${pick}/`);
}
