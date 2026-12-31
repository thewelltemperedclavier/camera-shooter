# Art source

Scripts that make the models and textures in `art/`. They run in Blender as a Python module (`pip install bpy numpy scipy numba opencv-python-headless pillow`) and are not needed to run the game. Paths at the top of `kit.py` point at the machine they were written on; change them before running.

- `rifle.py`, `shotgun.py`, `railgun.py`, `launcher.py`, `arcgun.py`, `freezer.py`, `drone.py`: build the shapes. The five newer guns share `parts.py` and are painted by `paint_guns.py` and `marks_guns.py`. `paint*.py`, `marks.py`: worn paint and markings, baked to textures
- `buttons/`: the pictures on the buttons, rendered from the finished guns: `final.sh` renders all of them, `pack.py <renders> ../../art` packs them. `gear.py` makes the pictures of the upgrades and the coin, `allgear.sh <folder> 448 48` renders them all (the missile is one of the buttons' pictures), and `pack_gear.py <renders> ../../art` packs them
- `bullet_marks.py`: what bullets leave on a wall, a couch, wood, glass and so on: `python bullet_marks.py out`, then `python bullet_marks.py out pack ../art`. It needs only numpy and opencv
- `surfaces_build.py`: makes `vendor/surfaces.tflite.gz`, which tells what things are made of: `python surfaces_build.py 196 350 16 surfaces.tflite dyn`. It needs tensorflow, and the DeepLab model `deeplabv3_mnv2_ade20k_train_2018_12_03` unpacked where `CKPT` says
- `cover/`: the main screen and the app icon. `uniform.py` and `sleeves.py` dress the soldier with a cloth simulation, `soldier.py` builds his gear, `breachwall.py wall|man fire|fill 2640 48` renders the four layers, `coverpack.py ../../art` and `covercity.py` pack them for `cover.js`, and `icon.py` with `iconmix.py` makes the icon. They need the rifle and gloves made by the scripts here
- `human.py`: bodies, clothes and bones from the public-domain MakeHuman data, as plain numpy arrays. `see_outfits.py`: puts them into Blender
- `foes.py`, `paint_foes.py`: the dart, the crawler, the gunship and its rocket. `city.py`: the burning city behind the broken walls
- `handrig.py`, `grip_left.py`, `hands.py`, `pose_all.py`: gloves and sleeves, fitted round the rifle. `clothsim.py`, `folds.py`: sleeve folds from a cloth simulation
- `own_body/`: the network that knows the player's own body. `fetch.py` picks rooms and photos and `fetch.sh` downloads them, `bodies.py` renders bodies from their own eyes, `pack_photos.py` and `pack_data.py` pack them, `train.py steps` trains, `judge.py` measures, `convert.py in.weights.h5 out.tflite` makes `vendor/body.tflite.gz`. It needs tensorflow, keras and bpy
- `zombies/`: `shape.py`, `heads.py`, `skinpaint.py` and `compose.py` make the bodies and faces from MakeHuman data, `clips.py` with `clipset.py` and `bvh.py` the moves from the CMU recordings, `low.py` and `bakezom.py` the light version for the phone, `pack.py` the files in `art/`. `night.py`: the foggy night outside the windows
- `cloaker/`: the hunter in armor. `cloaker.py` is its body, `design.py` the suit, `suitup.py` paints it and makes the light version for the phone, `cloakset.py` its moves (through `zombies/clips.py`), `packcloak.py` packs both
- `splitter/`: the ball. `splitter.py` builds it, `paint_split.py 1536 .5` paints it, `packsplit.py` packs it. `see.py` and `look.py` show it closed and open
- `bake_hands.py`, `export.py`: textures and the packed `.bin` files the game reads

The hand shape under the gloves is the WebXR generic hand model, MIT licence, © 2019 Amazon.

`sounds/` mixes the sounds: `python pack.py ../../art` makes every clip and packs them into three files: one with the guns and the drones, one with the bursting walls and the other machines, and one with bullets on different things (that one alone with `python pack.py ../../art hits`). `python dead.py ../../art` makes the fourth, the night with the zombies, `python cold.py ../../art` the fifth, lightning and ice, `python dark.py ../../art` the sixth, the blackout, and `python shop.py ../../art` the seventh, coins and upgrades. It needs numpy, scipy, soundfile and ffmpeg, and the recordings named in the main readme, unpacked where `kit.py` says.
