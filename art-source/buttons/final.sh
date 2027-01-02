#!/bin/bash
# The pictures of the three new guns at their final size, one after the other.
cd /home/user/work/art/btn; PY=/home/user/work/venv/bin/python; T=0
run() { S=$(date +%s); nice -n 12 $PY "$@" > /tmp/btn_$(basename $3 .png).log 2>&1; echo "$? $3 $(( $(date +%s) - S )) s" >> /tmp/btn_final.txt; }
: > /tmp/btn_final.txt
run things.py round-bladegun out/round_bladegun.png 448 64; run things.py round-minigun out/round_minigun.png 448 64
for g in minigun gravgun bladegun; do run things.py mag-$g out/mag_$g.png 320 64; done
for g in minigun gravgun bladegun; do run guns.py $g out/gun_$g.png 960 48; done
echo done >> /tmp/btn_final.txt
