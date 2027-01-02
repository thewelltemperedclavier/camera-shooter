#!/bin/bash
# allgear.sh <folder> <size> <samples>: all pictures for the upgrade cards and the coin
cd /home/user/work/art/btn; mkdir -p $1; one() { timeout 300 /home/user/work/venv/bin/python -B gear.py $1 $2/$1.png $3 $4 > /tmp/g_$1.txt 2>&1; grep "Error\|error\|line" /tmp/g_$1.txt | grep -v CUEW | tail -3; echo "$1 done"; }
for n in vest stim tags light rounds drum hands coin focus shock suit wingman bounty scavenge; do one $n $1 $2 $3; done; echo all
