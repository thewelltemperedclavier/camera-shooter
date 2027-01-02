# Breach

A first-person shooter played through your phone's camera, held sideways. The camera picture never leaves the phone.

What you hit breaks the way it is made: plaster chips off a wall, stuffing swells out of a couch, wood splinters, a window or a TV gets a web of cracks, and each has its own sound.

There are nine guns. You carry six of them, pick which on the start screen, and can change between those at any time: a rifle, a shotgun, a rail gun that shoots through everything in line, a launcher whose grenades bounce off your walls, an arc gun whose lightning jumps from one enemy to the next, a freeze gun (what it freezes drops out of the air or stands like a statue, and the next hit breaks it into ice), a minigun that gets faster the longer you fire, a gravity gun whose shot is a small black hole, and a blade gun whose saw blades bounce off your walls.

What is shot down falls for real: drones lose an arm, spin down and crash on your floor and furniture, zombies fall the way they were hit, over a couch or a table, and a blast throws everything about.

On the start screen you also choose whether enemies stay in front of you, within 140°, or come from all round (360°).

First the game measures the shape of the room from the camera picture while you turn round once. Then a level begins:

1. **First Contact:** machines break in through the walls: drones, diving darts, crawlers that run over the real walls and furniture, and a gunship at the end.
2. **Blackout:** the power fails and stays off. You have the flashlight on your gun, a radar that only looks round every few seconds, and your ears. Machines and zombies come together, with two new ones: the cloaker, a tall hunter in armor that bends your room like glass until it attacks, and the splitter, an armored ball that rolls over your floor, opens and leaps, and becomes three small ones when you shoot it apart. Freeze it first and it doesn't. The Bulwark is a drone that holds a shield of light in front of itself and whoever is behind it: wear the shield down, or shoot through the gap it opens before it fires. The Bomber drops bombs that hop over your floor towards you. Shoot them, or better, shoot the one it still carries. A leader comes last, and calls for help.

Beside the levels there is a mode of its own, **Infestation:** night falls, your real windows are boarded up, and zombies tear the boards off and climb in. Round after round of them, each a little harder than the last, until you go down: what counts is the high score. Every fifth round brings a brute, and after it the sun comes up: a short rest with your health and ammunition back, new boards on the windows, and time to buy an upgrade. Where there is no window they come through a hole in the wall. They walk on your real floor, round your furniture or over it. Later rounds bring some that are worse: one that stops some way off and spits acid, one with a fire in its belly that takes its neighbours along when it bursts, and the Warden, in riot armor that has to be shot off piece by piece. Now and then one leaves something hanging in the air where it fell, and you shoot it to take it: full health, double points, a while in which every hit kills, an airstrike, a deep freeze for everyone in the room, new boards on the windows, or coins. From the sixth round on, some carry a fire in their belly. Stop one of those in a crowd and it takes the others with it, but don't let it burst next to you.

Every round pays coins: one for every 25 points, and more for clearing a level for the first time and for each new medal. Coins buy upgrades, on the start screen, between two levels or at sunrise. Fourteen of them have three steps each. Some are for you: more health, quicker healing, getting up once more when you are down, time that slows down after a streak of five, a vest that throws back whoever gets too close, and a suit against blasts, fire and acid. The others are for your gear: a better flashlight, more damage, bigger magazines, faster reloading, an earlier airstrike, a small drone that fights beside you, more coins, and more gifts from the zombies. And each of the nine guns can get one thing of its own, such as fire shells for the shotgun or a ricochet for the rail gun. Coins, upgrades and best scores stay on your phone.

Plain JavaScript with no build step: open `index.html` from any web server. The levels are a list in `levels.js`: who comes when, how strong they are, and the points for each medal. A new level is one more entry at the end of it. How the endless rounds grow is the function `round` there. The rules they share are at the top of `game.js` and `battle.js`, the guns are in `arms.js`, and the upgrades and what they cost are in `upgrades.js`.

- `game.js`: rules, controls, scoring, the main loop, and how much detail to draw when a phone can't keep up
- `view.js`: how the phone is held and where it points, keeping the game sideways, going dark for the moment the phone flips the page (it only does that with its portrait lock off), and lining the camera picture up with the phone's movement
- `film.js`: the camera picture inside the 3D scene, people cut out of it so drones can go behind them, and the final film look
- `scene.js`: the shared renderer, the light of the room (built from the camera as the phone turns), loading and painted materials
- `arms.js`: the nine guns, what each one does, and the color of its display and buttons. `rack.js`: which six of them the player carries
- `gun.js`: the guns and hands as you see them: aiming, recoil, reloading and changing
- `upgrades.js`: coins, what they are paid for, and what each upgrade does and costs. `shop.js`: the screen where they are bought
- `cover.js`: the main screen: its painted layers put together live, with flickering fire, drifting smoke and sparks
- `wall.js`: the plain wall behind the guns when you pick one
- `levels.js`: the levels, in the order they are played, and the modes of their own beside them (now the endless zombies)
- `battle.js`: plays a level: the scan of the room, sending in who comes when, the waves and the endless rounds, the rest at sunrise, and the light
- `world.js`: what the machines share, their shots, what your shots meet, grenades and the airstrike
- `hole.js`: the black hole that the gravity gun makes. `blades.js`: the saw blades of the blade gun. `fire.js`: who is burning, and how it goes on to the next one
- `wingman.js`: the small drone that fights beside you, if you have bought it
- `bodies.js`: loose things that fall, tumble and come to rest in the real room: bricks, boards, ice, parts of machines. `ragdoll.js`: bodies that fall. `wrecks.js`: draws the drones, and what is left of them when they crash. `turns.js`: the arithmetic for turning bones
- `foes.js`: how the machines move and fight: drones that hide behind real things, darts, crawlers, the gunship and its rockets
- `crawl.js`: how a crawler walks on the measured surfaces, over edges and round corners, with each foot on something
- `breach.js`: walls that crack and burst, the bricks, and the city behind them
- `shape.js`, `surveyor.js`: the shape of the room, and what everything in it is made of. `surveyor.js` works both out in the background, `shape.js` keeps the shape for the drawing and answers the rules' questions about it.
- `matter.js`: what a shot in any direction would hit: a wall, a couch, a curtain, wood, glass, a TV, metal, tiles or a plant
- `floor.js`: a map of the real floor, what stands on it, and the way round that to the player. `zombies.js`: the zombies that walk on it. `gates.js`: finds the real windows, boards them up, and digs holes where there are none. `drops.js`: what the zombies leave behind, which one comes when, and where it hangs
- `cloaker.js`: the hunter that can't be seen until it attacks, and its leader. `splitter.js`: the armored ball that becomes three. `spitter.js`: the zombie that stops some way off and spits. `warden.js`: the one in riot armor, and how each piece of it comes off
- `bulwark.js`: the drone with the shield. `bomber.js`: the one with the bombs, and how those find their way over the floor. `machines.js`: what both share: their model, how they fly, and how they come down
- `marks.js`: what that leaves: the marks, the chips, splinters and stuffing that fly off, and soot from grenades
- `effects.js`: fire, smoke, sparks, tracers and lightning
- `cold.js`: what cold and lightning do to an enemy: frost that grows over it, freezing solid, twitching, and breaking into lumps of ice
- `hud.js`: everything on the display that moves: crosshair, frames, arrows, button rings, health and radar
- `people.js`: follows the people in view and checks shots against their outlines
- `watcher.js`: finds people and traces outlines in the background, so the drawing never waits for it. `body.js`: tells which of that is the player's own body, so that shots, holes and enemies ignore your legs. `slow-eyes.js` is the fallback for browsers where that can't run. `engine.js` starts the engine that `watcher.js` and `surveyor.js` share.
- `sound.js`: plays the sounds, each from its place in the room. They are in thirteen files, each with a list saying where every sound starts: `art/sounds.mp3`, `art/sounds2.mp3` for the walls and the machines that come through them, `art/hits.mp3` for bullets on different things, `art/sounds3.mp3` for the night with the zombies, `art/sounds4.mp3` for lightning and ice, `art/sounds5.mp3` for the blackout, `art/sounds6.mp3` for coins and upgrades, `art/sounds7.mp3` for a round survived and a new high score, `art/sounds8.mp3` for what zombies leave behind and for the ones with a fire in their belly, `art/sounds9.mp3` for the three newest guns, `art/sounds10.mp3` for the spitter and the Warden, `art/sounds11.mp3` for the Bulwark and the Bomber, and `art/sounds12.mp3` for slow motion, the shock vest, the drone beside you, and what the guns' specials do.
- `art/`: finished models and pictures. `art-source/` has the scripts that made them. Two of those make what is there cheaper to draw: `art-source/lighter.mjs` takes triangles out of guns and machines where nobody sees it, and `art-source/further.mjs` gives the zombies a second shape, with a third of the triangles, for when they are more than about three meters away.

## Made with

- [three.js](https://threejs.org) (MIT), [LiteRT.js](https://ai.google.dev/edge/litert) and [MediaPipe](https://ai.google.dev/edge/mediapipe) (Apache 2.0) with the EfficientDet-Lite0 and selfie segmenter models, in `vendor/` with their licences
- The room is measured with [Depth Anything V2](https://github.com/DepthAnything/Depth-Anything-V2) Small, in metres and trained on indoor pictures (Apache 2.0), converted to run in LiteRT at 196 by 350 dots
- Your own legs and hands are told from other people by a small network trained for this game on made-up pictures: [MakeHuman](http://www.makehumancommunity.org) bodies (CC0) seen from their own eyes in [Poly Haven](https://polyhaven.com) rooms (CC0), and photos of other people from [Open Images](https://storage.googleapis.com/openimages/web/index.html) (labels CC BY 4.0, photos CC BY 2.0; none of them are in here). Its first layers are those of [BodyPix](https://github.com/tensorflow/tfjs-models/tree/master/body-pix) (Apache 2.0). The scripts are in `art-source/own_body/`
- What things are made of is told by [DeepLab v3+](https://github.com/tensorflow/models/tree/master/research/deeplab) with MobileNetV2, trained on [ADE20K](https://groups.csail.mit.edu/vision/datasets/ADE20K/) (Apache 2.0), rebuilt at the same size by `art-source/surfaces_build.py` to answer with 13 materials
- The hands start from the generic hand model of [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles), MIT, copyright 2019 Amazon. The gloves, sleeves and everything else in `art/` were made for this game.
- The soldier on the main screen stands on a body and clothes from the [MakeHuman](http://www.makehumancommunity.org) project (CC0), taken from the npm package [ara3d-data](https://www.npmjs.com/package/ara3d-data). The painted name uses [Big Shoulders Stencil](https://github.com/xotypeco/big_shoulders) (SIL Open Font License)
- The zombies are MakeHuman bodies too, so is the body inside the cloaker's armor, and they move like people recorded for the Carnegie Mellon motion library, converted by Bruce Hahne. The data used in this project was obtained from [mocap.cs.cmu.edu](http://mocap.cs.cmu.edu). The database was created with funding from NSF EIA-0196217.
- The sounds are mixed from recordings in the Free Firearm Sound Library ([copy on GitHub](https://github.com/buddingmonkey/FreeFirearmsSFXLibrary)) and the packs [game-sound-effects](https://www.npmjs.com/package/game-sound-effects) (Kenney, OpenGameArt and Freesound authors) and [@fastmotion/sfx](https://www.npmjs.com/package/@fastmotion/sfx), all CC0, together with sounds made in code
- Light for the gun panel and the first moments of a round comes from [Poly Haven](https://polyhaven.com) room pictures (CC0)
- [Barlow Condensed](https://github.com/jpt/barlow) (SIL Open Font License, in `fonts/`)
