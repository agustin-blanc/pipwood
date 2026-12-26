// Solo en la portada: lleva a cada persona a su idioma (el que eligió o, si no, el del dispositivo)
{
  const known = ['es', 'en', 'pt', 'fr', 'it', 'de', 'ca'];
  let pick = null;
  try { pick = localStorage.getItem('idioma'); } catch (e) {}
  if (!known.includes(pick)) pick = (navigator.languages || [navigator.language]).map(l => l.slice(0, 2).toLowerCase()).find(l => known.includes(l));
  if (pick && pick !== 'en') location.replace(`/${pick}/`);
}
