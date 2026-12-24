/* PRIZM Cast : fabrique la collection de scènes à importer dans OBS (Collection de scènes › Importer).
   Une scène par moment (OBS_SCENES dans core.js), toutes avec le même overlay : Valorant est dans celle du jeu, les webcams dans celle
   des casters. Identifiants de Windows ; à l'import, OBS les remplace par ceux de macOS ou de Linux. */
'use strict';
function obsCollection({ url, scenes, cams = CAMS_DE[2] }) {   // cams : place de chaque webcam, selon le nombre de casters (CAMS_DE dans core.js)
  // deux moments avec le même nom partagent la même scène ; un moment sans nom n'en a pas
  const list = []; OBS_SCENES.forEach(d => { const name = (scenes[d.k] || '').trim(); if (!name) return; const e = list.find(x => x.name === name); if (e) e.ks.push(d.k); else list.push({ name, ks: [d.k] }); });
  // OBS n'accepte pas deux fois le même nom : une source qui s'appelle comme une scène est renommée
  const free = n => { while (list.some(x => x.name === n)) n += ' (source)'; return n; };
  const OV = free('Overlay PRIZM'), JEU = free('Valorant'), CAM = cams.map((_, i) => free('Webcam caster ' + (i + 1))), game = list[0].name;
  const src = (name, id, settings, more) => Object.assign({ name, id, versioned_id: id, settings, enabled: true, muted: false, volume: 1, mixers: 255 }, more);
  // fit : 0 taille réelle, 2 entier dans le cadre, 3 remplit le cadre (ce qui dépasse est coupé)
  const item = (name, i, x, y, w, h, fit, locked) => ({
    name, id: i + 1, visible: true, locked: !!locked, rot: 0, align: 5, pos: { x, y }, scale: { x: 1, y: 1 },
    bounds_type: fit, bounds_align: 0, bounds_crop: fit === 3, bounds: { x: w, y: h },
    crop_left: 0, crop_top: 0, crop_right: 0, crop_bottom: 0, group_item_backup: false, scale_filter: 'disable', blend_method: 'default', blend_type: 'normal'
  });
  // la première source est tout en dessous
  const scene = (name, items) => src(name, 'scene', { id_counter: items.length, custom_size: false, items: items.map((a, i) => item(a[0], i, ...a.slice(1))) });
  return {
    name: 'PRIZM Cast', current_scene: game, current_program_scene: game, scene_order: list.map(x => ({ name: x.name })),
    resolution: { x: 1920, y: 1080 }, // canevas de référence : OBS 31 et plus adapte les positions si le tien est différent
    transitions: [{ name: 'Coupe PRIZM', id: 'cut_transition', settings: {} }], current_transition: 'Coupe PRIZM', transition_duration: 300,
    DesktopAudioDevice1: src(free('Son du PC'), 'wasapi_output_capture', { device_id: 'default' }),
    AuxAudioDevice1: src(free('Micro'), 'wasapi_input_capture', { device_id: 'default' }),
    sources: [
      src(OV, 'browser_source', {
        url, width: 1920, height: 1080, fps_custom: true, fps: 60, shutdown: false, restart_when_active: false, reroute_audio: true,
        webpage_control_level: 4, // « Accès avancé » : l'overlay peut changer de scène
        css: 'body { background-color: rgba(0, 0, 0, 0); margin: 0px auto; overflow: hidden; }'
      }),
      src(JEU, 'game_capture', { capture_mode: 'window', window: 'VALORANT  :UnrealWindow:VALORANT-Win64-Shipping.exe', priority: 2, capture_cursor: true }),
      ...CAM.map(n => src(n, 'dshow_input', {})),
      ...list.map(x => scene(x.name, [
        ...(x.ks.includes('game') ? [[JEU, 0, 0, 1920, 1080, 2, true]] : []),
        ...(x.ks.includes('screens') ? CAM.map((n, i) => [n, ...cams[i], 3, true]) : []),
        [OV, 0, 0, 1920, 1080, 0, true]
      ]))
    ]
  };
}
