/* PRIZM Cast : fabrique la collection de scènes à importer dans OBS (Collection de scènes › Importer).
   Deux scènes : le jeu (capture de Valorant + overlay) et les écrans (deux webcams + le même overlay), prêtes pour le changement
   de scène automatique. Identifiants de Windows ; à l'import, OBS les remplace par ceux de macOS ou de Linux. */
'use strict';
function obsCollection({ url, game, screens }) {
  const OV = 'Overlay PRIZM', JEU = 'Valorant', CAM = ['Webcam caster 1', 'Webcam caster 2'];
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
    name: 'PRIZM Cast', current_scene: game, current_program_scene: game, scene_order: [{ name: game }, { name: screens }],
    resolution: { x: 1920, y: 1080 }, // canevas de référence : OBS 31 et plus adapte les positions si le tien est différent
    transitions: [{ name: 'Coupe PRIZM', id: 'cut_transition', settings: {} }], current_transition: 'Coupe PRIZM', transition_duration: 300,
    DesktopAudioDevice1: src('Son du PC', 'wasapi_output_capture', { device_id: 'default' }),
    AuxAudioDevice1: src('Micro', 'wasapi_input_capture', { device_id: 'default' }),
    sources: [
      src(OV, 'browser_source', {
        url, width: 1920, height: 1080, fps_custom: true, fps: 60, shutdown: false, restart_when_active: false, reroute_audio: true,
        webpage_control_level: 4, // « Accès avancé » : l'overlay peut changer de scène
        css: 'body { background-color: rgba(0, 0, 0, 0); margin: 0px auto; overflow: hidden; }'
      }),
      src(JEU, 'game_capture', { capture_mode: 'window', window: 'VALORANT  :UnrealWindow:VALORANT-Win64-Shipping.exe', priority: 2, capture_cursor: true }),
      ...CAM.map(n => src(n, 'dshow_input', {})),
      scene(game, [[JEU, 0, 0, 1920, 1080, 2, true], [OV, 0, 0, 1920, 1080, 0, true]]),
      scene(screens, [[CAM[0], 120, 332, 800, 450, 3, true], [CAM[1], 1000, 332, 800, 450, 3, true], [OV, 0, 0, 1920, 1080, 0, true]])
    ]
  };
}
