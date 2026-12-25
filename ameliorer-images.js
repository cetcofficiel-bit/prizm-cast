'use strict';
/* Page Aperçu, « Améliorer la lecture » : prépare une image gardée, à part, pour ne ralentir ni la vidéo ni la lecture.
   Tout est noirci, sauf les zones données ({ x, y, w, h } en pixels de l'image) : pseudos, chat et décor n'arrivent jamais dans le fichier. PNG : sans perte, en pleine résolution. */
const c = new OffscreenCanvas(1, 1), z = c.getContext('2d', { alpha: false });
let suite = Promise.resolve();
onmessage = e => { suite = suite.then(() => garde(e.data)); };   // une à la fois : le canvas est le même pour toutes
async function garde({ n, image, zones }) {
  let blob = null;
  try {
    c.width = image.width; c.height = image.height; z.fillStyle = '#000'; z.fillRect(0, 0, c.width, c.height);
    for (const { x, y, w, h } of zones) z.drawImage(image, x, y, w, h, x, y, w, h);
    blob = await c.convertToBlob({ type: 'image/png' });
  } catch (x) { console.error('PRIZM Cast, image de test', x); }
  image.close(); postMessage({ n, blob });
}
