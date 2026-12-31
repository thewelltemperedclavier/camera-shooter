# Art source

Scripts that make the models and textures in `art/`. They run in Blender as a Python module (`pip install bpy numpy scipy numba opencv-python-headless pillow`) and are not needed to run the game. Paths at the top of `kit.py` point at the machine they were written on; change them before running.

- `rifle.py`, `drone.py`: build the shapes. `paint*.py`, `marks.py`: worn paint and markings, baked to textures
- `handrig.py`, `grip_left.py`, `hands.py`, `pose_all.py`: gloves and sleeves, fitted round the rifle. `clothsim.py`, `folds.py`: sleeve folds from a cloth simulation
- `bake_hands.py`, `export.py`: textures and the packed `.bin` files the game reads

The hand shape under the gloves is the WebXR generic hand model, MIT licence, © 2019 Amazon.

`sounds/` mixes the sounds: `python pack.py ../../art` makes every clip and packs them into one file. It needs numpy, scipy, soundfile and ffmpeg, and the recordings named in the main readme, unpacked where `kit.py` says.
