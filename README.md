# Camera shooter

A first-person shooter played through your phone's camera. The camera picture never leaves the phone.

Plain JavaScript with no build step: open `index.html` from any web server. The game rules are at the top of `game.js`.

- `game.js`: rules, controls, scoring
- `gun.js`: the 3D rifle ([three.js](https://threejs.org))
- `people.js`: finding people in the picture ([MediaPipe](https://ai.google.dev/edge/mediapipe), EfficientDet-Lite0 model) and their outlines (selfie segmenter model)
- `sound.js`: sound effects

Files in `vendor/` are third-party and keep their own licences.
