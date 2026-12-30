# Camera shooter

A first-person shooter played through your phone's camera. The camera picture never leaves the phone.

Plain JavaScript with no build step: open `index.html` from any web server. The game rules are at the top of `game.js`.

- `game.js`: rules, controls, scoring
- `world.js`: drones, explosions and following the phone's movement
- `scene.js`: shared renderer, reflections, room light, particles
- `gun.js`: the rifle and hands ([three.js](https://threejs.org))
- `people.js`: finding people in the picture ([MediaPipe](https://ai.google.dev/edge/mediapipe), EfficientDet-Lite0 model) and their outlines (selfie segmenter model)
- `sound.js`: sound effects

Files in `vendor/` are third-party and keep their own licences.
