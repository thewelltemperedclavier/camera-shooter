# Camera shooter

A first-person shooter played through your phone's camera, held sideways. The camera picture never leaves the phone.

What you hit breaks the way it is made: plaster chips off a wall, stuffing swells out of a couch, wood splinters, a window or a TV gets a web of cracks, and each has its own sound.

There are four guns, and you can change between them at any time: a rifle, a shotgun, a rail gun that shoots through everything in line, and a launcher whose grenades bounce off your walls.

On the start screen you also choose whether enemies stay in front of you, within 140°, or come from all round (360°).

Level 1 is 60 seconds of drones. In level 2 the game first measures the shape of the room from the camera picture, then the machines break in through its walls: drones, diving darts, crawlers that run over the real walls and furniture, and a gunship at the end.

Plain JavaScript with no build step: open `index.html` from any web server. The rules of level 1 are at the top of `game.js`, those of level 2 at the top of `two.js`, and the guns are in `arms.js`.

- `game.js`: rules, controls, scoring, the main loop, and how much detail to draw when a phone can't keep up
- `view.js`: how the phone is held and where it points, keeping the game sideways, and lining the camera picture up with the phone's movement
- `film.js`: the camera picture inside the 3D scene, people cut out of it so drones can go behind them, and the final film look
- `scene.js`: the shared renderer, the light of the room (built from the camera as the phone turns), loading and painted materials
- `arms.js`: the four guns and what each one does. `outlines.js`: their shapes on the buttons
- `gun.js`: the guns and hands as you see them: aiming, recoil, reloading and changing
- `wall.js`: the painted wall behind the start screen
- `world.js`: drones, their shots, what your shots meet, grenades and the airstrike
- `two.js`: level 2: the scan of the room, who comes when, and the lights going out
- `foes.js`: how the machines of level 2 move and fight: drones that hide behind real things, darts, crawlers, the gunship and its rockets
- `crawl.js`: how a crawler walks on the measured surfaces, over edges and round corners, with each foot on something
- `breach.js`: walls that crack and burst, the bricks, and the city behind them
- `shape.js`, `surveyor.js`: the shape of the room, and what everything in it is made of. `surveyor.js` works both out in the background, `shape.js` keeps the shape for the drawing and answers the rules' questions about it.
- `matter.js`: what a shot in any direction would hit: a wall, a couch, a curtain, wood, glass, a TV, metal, tiles or a plant
- `marks.js`: what that leaves: the marks, the chips, splinters and stuffing that fly off, and soot from grenades
- `effects.js`: fire, smoke, sparks and tracers
- `hud.js`: everything on the display that moves: crosshair, frames, arrows, button rings, health and radar
- `people.js`: follows the people in view and checks shots against their outlines
- `watcher.js`: finds people and traces outlines in the background, so the drawing never waits for it. `slow-eyes.js` is the fallback for browsers where that can't run. `engine.js` starts the engine that `watcher.js` and `surveyor.js` share.
- `sound.js`: plays the sounds, each from its place in the room. They are one file, `art/sounds.mp3`, with `art/sounds.json` saying where each one starts. Level 2 has a second one, `art/sounds2.mp3`, and bullets on different things a third, `art/hits.mp3`.
- `art/`: finished models and pictures. `art-source/` has the scripts that made them.

## Made with

- [three.js](https://threejs.org) (MIT), [LiteRT.js](https://ai.google.dev/edge/litert) and [MediaPipe](https://ai.google.dev/edge/mediapipe) (Apache 2.0) with the EfficientDet-Lite0 and selfie segmenter models, in `vendor/` with their licences
- Level 2 measures the room with [Depth Anything V2](https://github.com/DepthAnything/Depth-Anything-V2) Small, in metres and trained on indoor pictures (Apache 2.0), converted to run in LiteRT at 196 by 350 dots
- What things are made of is told by [DeepLab v3+](https://github.com/tensorflow/models/tree/master/research/deeplab) with MobileNetV2, trained on [ADE20K](https://groups.csail.mit.edu/vision/datasets/ADE20K/) (Apache 2.0), rebuilt at the same size by `art-source/surfaces_build.py` to answer with 13 materials
- The hands start from the generic hand model of [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles), MIT, copyright 2019 Amazon. The gloves, sleeves and everything else in `art/` were made for this game.
- The sounds are mixed from recordings in the Free Firearm Sound Library ([copy on GitHub](https://github.com/buddingmonkey/FreeFirearmsSFXLibrary)) and the packs [game-sound-effects](https://www.npmjs.com/package/game-sound-effects) (Kenney, OpenGameArt and Freesound authors) and [@fastmotion/sfx](https://www.npmjs.com/package/@fastmotion/sfx), all CC0, together with sounds made in code
- Light for the start screen and the first moments of a round comes from [Poly Haven](https://polyhaven.com) room pictures (CC0)
- [Barlow Condensed](https://github.com/jpt/barlow) (SIL Open Font License, in `fonts/`)
