# Makes every clip and puts them end to end in two files, with a pip at the start to find the exact place after decoding.
# python pack.py ../../art      (needs numpy, scipy, soundfile and ffmpeg)
import sounds, drones, guns, level2, surfaces, json, subprocess, sys
from kit import *
from sounds import OUT
def pack(where, clips, file='sounds', q='3', mono=()):      # mono: clips the game keeps in one channel, to save memory
    pip=np.sin(2*np.pi*3000*tm(int(.004*R)))*.9; y=[np.zeros((int(.05*R),2)),wide(pip),np.zeros((int(.146*R),2))]; at=.2; M={}
    for n,x in clips.items():
        lead=.05 if n in LOOPS else 0; z=np.concatenate([x[-int(lead*R):],x,x[:int(lead*R)]]) if lead else x; M[n]=[round(at+lead,4),round(len(x)/R,4)]+([1] if n in mono else []); y+=[z,np.zeros((int(.05*R),2))]; at+=(len(z)+int(.05*R))/R
    y=np.concatenate(y); sf.write('/tmp/pack.wav',y,R,subtype='FLOAT'); subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/pack.wav','-c:a','libmp3lame','-q:a',q,'-joint_stereo','1','-map_metadata','-1',where+f'/{file}.mp3'],check=True); json.dump(M,open(where+f'/{file}.json','w'),separators=(',',':')); import os; print(round(at,1),'s',os.path.getsize(where+f'/{file}.mp3')//1000,'KB',len(M),'clips')
LOOPS={'rotor','strain','bolt_loop','buzz','legs','rush','heavy'}
if __name__=='__main__':      # one file for both levels, one that is only fetched for level 2, and one with bullets on different things (alone with `hits`)
    surfaces.all_hits(); pack(sys.argv[1],dict(OUT),'hits'); OUT.clear()
    if 'hits' in sys.argv: sys.exit()
    if 'two' not in sys.argv: sounds.all_(); drones.all_drones(); guns.three_guns(); pack(sys.argv[1],dict(OUT)); OUT.clear()
    level2.all_two(); pack(sys.argv[1],dict(OUT),'sounds2')
