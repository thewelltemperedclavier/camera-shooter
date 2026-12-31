# Camera shooter

A first-person shooter played through your phone's camera, held sideways. The camera picture never leaves the phone.

Plain JavaScript with no build step: open `index.html` from any web server. The game rules are at the top of `game.js`.

- `game.js`: rules, controls, scoring, the main loop, and how much detail to draw when a phone can't keep up
- `view.js`: how the phone is held and where it points, keeping the game sideways, and lining the camera picture up with the phone's movement
- `film.js`: the camera picture inside the 3D scene, people cut out of it so drones can go behind them, and the final film look
- `scene.js`: the shared renderer, the light of the room (built from the camera as the phone turns), loading and painted materials
- `gun.js`: the rifle and hands, aiming, recoil and reloading
- `wall.js`: the painted wall behind the start screen
- `world.js`: drones, their shots and the airstrike
- `effects.js`: fire, smoke, sparks, tracers and bullet holes
- `hud.js`: everything on the display that moves: crosshair, frames, arrows, button rings, health and radar
- `people.js`: follows the people in view and checks shots against their outlines
- `watcher.js`: finds people and traces outlines in the background, so the drawing never waits for it. `slow-eyes.js` is the fallback for browsers where that can't run.
- `sound.js`: plays the sounds, each from its place in the room. They are one file, `art/sounds.mp3`, with `art/sounds.json` saying where each one starts.
- `art/`: finished models and pictures. `art-source/` has the scripts that made them.

## Made with

- [three.js](https://threejs.org) (MIT), [LiteRT.js](https://ai.google.dev/edge/litert) and [MediaPipe](https://ai.google.dev/edge/mediapipe) (Apache 2.0) with the EfficientDet-Lite0 and selfie segmenter models, in `vendor/` with their licences
- The hands start from the generic hand model of [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles), MIT, copyright 2019 Amazon. The gloves, sleeves and everything else in `art/` were made for this game.
- The sounds are mixed from recordings in the Free Firearm Sound Library ([copy on GitHub](https://github.com/buddingmonkey/FreeFirearmsSFXLibrary)) and the packs [game-sound-effects](https://www.npmjs.com/package/game-sound-effects) (Kenney, OpenGameArt and Freesound authors) and [@fastmotion/sfx](https://www.npmjs.com/package/@fastmotion/sfx), all CC0, together with sounds made in code
- Light for the start screen and the first moments of a round comes from [Poly Haven](https://polyhaven.com) room pictures (CC0)
- [Barlow Condensed](https://github.com/jpt/barlow) (SIL Open Font License, in `fonts/`)
