# Camera shooter

A first-person shooter played through your phone's camera. The camera picture never leaves the phone.

Plain JavaScript with no build step: open `index.html` from any web server. The game rules are at the top of `game.js`.

- `game.js`: rules, controls, scoring, the main loop, and how much detail to draw when a phone can't keep up
- `film.js`: the camera picture inside the 3D scene, people cut out of it so drones can go behind them, and the final film look
- `scene.js`: the shared renderer, the light of the room (built from the camera as the phone turns), loading and painted materials
- `gun.js`: the rifle and hands, aiming, recoil and reloading
- `wall.js`: the painted wall behind the start screen
- `world.js`: drones, their shots, the airstrike, and following the phone's movement
- `effects.js`: fire, smoke, sparks, tracers and bullet holes
- `radar.js`: the radar
- `people.js`: finding people in the picture and tracing their outlines
- `sound.js`: sound effects, made in code
- `art/`: finished models and pictures. `art-source/` has the scripts that made them.

## Made with

- [three.js](https://threejs.org) (MIT) and [MediaPipe](https://ai.google.dev/edge/mediapipe) (Apache 2.0) with its EfficientDet-Lite0 and selfie segmenter models, in `vendor/` with their licences
- The hands start from the generic hand model of [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles), MIT, copyright 2019 Amazon. The gloves, sleeves and everything else in `art/` were made for this game.
- Light for the start screen and the first moments of a round comes from [Poly Haven](https://polyhaven.com) room pictures (CC0)
- [Barlow Condensed](https://github.com/jpt/barlow) (SIL Open Font License, in `fonts/`)
