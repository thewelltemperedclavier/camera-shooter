# Four people who have been dead for a while: body shape, face, what they wear.
import sys; sys.path.insert(0, '/home/user/work/art')
from human import *
def both(k, v): return {k.replace('/', '/l-', 1): v, k.replace('/', '/r-', 1): v}
def face(race, gaunt=1., jaw=.6, snarl=.6, brow=.8, wide=.5, slack=0.):
    u = f'expression/units/{race}/'
    d = {u + 'mouth-open': jaw, u + 'mouth-upward-retraction': snarl, u + 'mouth-depression-retraction': snarl * .55, u + 'eyebrows-left-down': brow, u + 'eyebrows-right-down': brow, u + 'nose-left-elevation': snarl * .7, u + 'nose-right-elevation': snarl * .7, u + 'eye-left-opened-up': wide, u + 'eye-right-opened-up': wide, u + 'neck-platysma': .8,
         'head/head-fat-decr': .7 * gaunt, 'forehead/forehead-temple-decr': .8 * gaunt, 'neck/neck-scale-horiz-decr': .35 * gaunt, 'neck/neck-scale-depth-decr': .25 * gaunt, 'nose/nose-volume-decr': .6 * gaunt, 'nose/nose-width2-decr': .5 * gaunt}
    for k, v in (('cheek/cheek-volume-decr', 1.), ('cheek/cheek-bones-incr', .75), ('cheek/cheek-inner-decr', .8), ('eyes/eye-bag-incr', .8), ('eyes/eye-push1-in', .5), ('eyes/eye-push2-in', .5)): d.update(both(k, v * gaunt))
    return d
WHO = {
    'suit': dict(shape={**MACRO('male', 'old', 'caucasian', 'averagemuscle', 'minweight'), **face('caucasian', 1.1, .75, .7), 'head/head-rectangular': .5, 'chin/chin-prominent-incr': .3}, skin='skin_old_caucasian_male.jpg', wear=['outfit_male_elegantsuit01', 'shoes_shoes01'], hair='hair_short04'),
    'worker': dict(shape={**MACRO('male', 'young', 'african', 'maxmuscle', 'averageweight'), **face('african', .7, .55, 1., 1.), 'head/head-square': .7, 'neck/neck-scale-horiz-decr': 0.}, skin='skin_middleage_african_male.jpg', wear=['outfit_male_worksuit01', 'shoes_shoes02'], hair=None),
    'drifter': dict(shape={**MACRO('male', 'young', 'caucasian', 'averagemuscle', 'minweight'), **face('caucasian', 1.2, 1., .5, .6, .8), 'head/head-invertedtriangular': .5, 'nose/nose-hump-incr': .4}, skin='skin_middleage_caucasian_male.jpg', wear=['outfit_male_casualsuit05', 'shoes_shoes04'], hair='hair_short02'),
    'gown': dict(shape={**MACRO('female', 'young', 'asian', 'averagemuscle', 'minweight'), **face('asian', 1., .9, .35, .5, .9), 'head/head-oval': .4}, skin='skin_young_asian_female.jpg', wear=['outfit_toigo_dress_with_tiered_skirt'], hair='hair_long01'),
    'warden': dict(shape={**MACRO('male', 'old', 'caucasian', 'maxmuscle', 'averageweight'), **face('caucasian', .9, .8, 1., 1., .6), 'head/head-square': .8, 'chin/chin-width-incr': .6, 'neck/neck-scale-horiz-decr': 0., 'neck/neck-scale-depth-decr': 0., 'torso/torso-scale-horiz-incr': .55, 'torso/torso-scale-depth-incr': .35, 'torso/torso-vshape-incr': .5}, skin='skin_old_caucasian_male.jpg', wear=['outfit_male_casualsuit01', 'shoes_shoes02'], hair=None),
    'spitter': dict(shape={**MACRO('male', 'old', 'caucasian', 'averagemuscle', 'maxweight'), **face('caucasian', .2, 1.15, .6, .9, .3), 'neck/neck-double-incr': 1., 'head/head-fat-incr': .6, 'stomach/stomach-pregnant-incr': 1., 'stomach/stomach-tone-decr': 1., 'torso/torso-scale-depth-incr': .9, 'torso/torso-scale-horiz-incr': .5, 'armslegs/l-upperarm-fat-incr': 1., 'armslegs/r-upperarm-fat-incr': .7, 'armslegs/l-lowerarm-fat-incr': 1., 'armslegs/l-lowerarm-muscle-incr': .8, 'armslegs/l-hand-scale-incr': .6, 'neck/neck-scale-horiz-incr': .7, 'hip/hip-scale-depth-incr': .5}, skin='skin_old_caucasian_male.jpg', wear=['outfit_male_casualsuit06'], hair=None),
}
def build(name):
    w = WHO[name]; sh = {}
    for k, v in w['shape'].items(): sh[k] = v
    return Human(**sh), w
