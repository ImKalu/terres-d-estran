"""Prépare les sons du jeu : coupe les silences, crée les sons manquants, harmonise les volumes.
Usage : python3 outils/preparer-sons.py [--musique]   (numpy, scipy et ffmpeg requis)
Lit sons/originaux/, écrit sons/jeu/. À relancer seulement si un son change."""
import os
import subprocess
import sys

import numpy as np
from scipy.signal import fftconvolve, lfilter, butter, sosfilt

SR = 44100
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORIGINAUX = os.path.join(RACINE, 'sons', 'originaux')
JEU = os.path.join(RACINE, 'sons', 'jeu')
alea = np.random.default_rng(7)


def lire(nom):
    brut = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(ORIGINAUX, nom), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                          capture_output=True, check=True).stdout
    return np.frombuffer(brut, '<f4').astype(float)


def rogner(x, seuil=-42, avant=0.004, apres=0.05, maxi=None):
    """Garde la partie audible, avec de courts fondus pour éviter les clics."""
    niveau = 20 * np.log10(np.abs(x) / np.abs(x).max() + 1e-9)
    utiles = np.flatnonzero(niveau > seuil)
    x = x[max(0, utiles[0] - int(avant * SR)): utiles[-1] + int(apres * SR)].copy()
    if maxi:
        x = x[:int(maxi * SR)]
    n = min(len(x) // 4, int(0.03 * SR))
    x[-n:] *= np.linspace(1, 0, n)
    x[:40] *= np.linspace(0, 1, 40)
    return x


def intensite(x):
    """Intensité perçue maximale (pondération K, fenêtre de 400 ms), en LUFS."""
    b = [1.53512485958697, -2.69169618940638, 1.19839281085285]
    a = [1, -1.69065929318241, 0.73248077421585]
    y = lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], lfilter(b, a, np.pad(x, SR // 2)))
    f = int(0.4 * SR)
    return -0.691 + 10 * np.log10(np.max(np.convolve(y ** 2, np.ones(f) / f, 'valid')) + 1e-12)


def harmoniser(x, cible):
    x = x * 10 ** ((cible - intensite(x)) / 20)
    # Limiteur doux : les pointes au-dessus de 0,7 sont arrondies, jamais écrêtées net.
    haut = np.abs(x) > 0.7
    x[haut] = np.sign(x[haut]) * (0.7 + 0.22 * np.tanh((np.abs(x[haut]) - 0.7) / 0.22))
    return x


# ---------------------------------------------------------------- synthèse

def silence(s):
    return np.zeros(int(s * SR))


def poser(piste, x, t, gain=1.0):
    i = int(t * SR)
    if len(piste) < i + len(x):
        piste = np.pad(piste, (0, i + len(x) - len(piste)))
    piste[i:i + len(x)] += x * gain
    return piste


def lame(freq, duree=0.9, eclat=1.0):
    """Note de lame de bois, façon marimba."""
    t = np.arange(int(duree * SR)) / SR
    x = np.sin(2 * np.pi * freq * t) * np.exp(-t * 5.5)
    x += 0.32 * eclat * np.sin(2 * np.pi * freq * 3.93 * t) * np.exp(-t * 17)
    x += 0.12 * eclat * np.sin(2 * np.pi * freq * 9.2 * t) * np.exp(-t * 42)
    x += 0.10 * alea.standard_normal(len(t)) * np.exp(-t * 320)
    x *= np.minimum(1, t / 0.002)
    x[-600:] *= np.linspace(1, 0, 600)
    return x


def piece_resonnante(x, duree=0.7, dose=0.16):
    t = np.arange(int(duree * SR)) / SR
    echo = alea.standard_normal(len(t)) * np.exp(-t * 9)
    echo = sosfilt(butter(2, 3200, 'low', fs=SR, output='sos'), echo)
    mouille = fftconvolve(x, echo)
    return np.pad(x, (0, len(mouille) - len(x))) + dose * mouille / (np.abs(mouille).max() + 1e-9) * np.abs(x).max()


def souffle(duree, bas, haut):
    t = np.linspace(0, 1, int(duree * SR))
    x = sosfilt(butter(2, [bas, haut], 'band', fs=SR, output='sos'), alea.standard_normal(len(t)))
    return x * np.sin(np.pi * t ** 0.7) ** 2


NOTES = {'do3': 130.8, 'mib3': 155.6, 'sol3': 196.0, 'do4': 261.6, 'mi4': 329.6, 'sol4': 392.0, 'la4': 440.0,
         'do5': 523.3, 're5': 587.3, 'mi5': 659.3, 'sol5': 784.0, 'la5': 880.0, 'do6': 1046.5}


def melodie(suite, eclat=1.0):
    piste = silence(0.1)
    for nom, t, duree, gain in suite:
        piste = poser(piste, lame(NOTES[nom], duree, eclat), t, gain)
    return piece_resonnante(piste)


def creer():
    piece = rogner(lire('piece-bois.mp3'))
    sons = {
        # Sons fournis
        'des1': (rogner(lire('des-bois.mp3')), -19), 'des2': (rogner(lire('des-long.mp3')), -19), 'des3': (rogner(lire('des-court.mp3')), -19),
        'piece': (piece, -20),
        'carte': (rogner(lire('carte-retournee.mp3')), -23), 'carte2': (rogner(lire('carte-flip.mp3')), -22),
        'carteposee': (rogner(lire('carte-posee.mp3'), maxi=0.8), -22),
        # Sons créés
        'tour': (melodie([('sol4', 0, .7, .8), ('do5', .13, .8, .9), ('mi5', .26, 1.1, 1)]), -20),
        'gain': (melodie([('mi5', 0, .5, 1)], .7), -25),
        'offre': (melodie([('do5', 0, .35, .8), ('sol5', .11, .7, 1)]), -22),
        'oui': (melodie([('mi5', 0, .3, .8), ('la5', .09, .7, 1)]), -22),
        'non': (melodie([('sol4', 0, .3, 1), ('mi4', .12, .6, .9)], .4), -23),
        'erreur': (melodie([('do4', 0, .2, 1), ('do4', .11, .3, .8)], .2), -25),
        'clic': (rogner(lame(1500, .09, .5)), -33),
        'victoire': (melodie([('do5', 0, .6, .8), ('mi5', .14, .6, .8), ('sol5', .28, .6, .9), ('do6', .42, 1.6, 1),
                              ('do4', .42, 1.6, .7), ('sol4', .42, 1.6, .6), ('mi5', .42, 1.6, .5)]), -18),
        'defaite': (melodie([('la4', 0, .6, .9), ('sol4', .2, .6, .8), ('mi4', .4, .6, .8), ('do4', .62, 1.4, 1)], .4), -21),
    }
    voleur = souffle(.75, 250, 1400)
    voleur = poser(voleur / np.abs(voleur).max() * .8, lame(NOTES['do3'], 1.2, .3), .34, .9)
    sons['voleur'] = (piece_resonnante(poser(voleur, lame(NOTES['mib3'], 1.0, .3), .34, .5)), -21)
    ville = poser(piece / np.abs(piece).max(), piece / np.abs(piece).max(), .13, .8)
    for nom, t in (('do5', .2), ('sol5', .29)):
        ville = poser(ville, lame(NOTES[nom], .9), t, .45)
    sons['ville'] = (piece_resonnante(ville), -19)
    # Arrivée des tuiles : beaucoup de petits chocs de bois, de plus en plus espacés.
    tuiles = poser(silence(.1), souffle(.7, 300, 2500) * .25, 0)
    for t in np.concatenate([alea.uniform(.35, 1.2, 14), alea.uniform(1.3, 2.4, 16), np.linspace(2.3, 3.0, 9)]):
        k = alea.uniform(.75, 1.3)
        choc = np.interp(np.arange(0, len(piece), k), np.arange(len(piece)), piece)
        tuiles = poser(tuiles, choc / np.abs(piece).max(), t, alea.uniform(.25, .6))
    sons['tuiles'] = (tuiles, -22)
    return sons


def ecrire(nom, x):
    sortie = os.path.join(JEU, nom + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '96k', sortie],
                   input=x.astype('<f4').tobytes(), check=True)
    return os.path.getsize(sortie)


def musique():
    """Un seul des deux passages identiques, à 96 kbit/s. Le fondu de boucle est fait par le jeu."""
    sortie = os.path.join(JEU, 'musique.m4a')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(ORIGINAUX, 'musique.mp3'), '-t', '1648.9', '-vn', '-map_metadata', '-1',
                    '-c:a', 'aac_at' if sys.platform == 'darwin' else 'aac', '-b:a', '96k', '-movflags', '+faststart', sortie], check=True)
    print(f'musique : {os.path.getsize(sortie) / 1e6:.1f} Mo')
    if sys.platform == 'darwin':  # version allégée pour le jeu en ligne (HE-AAC, 56 kbit/s)
        wav, web = os.path.join(JEU, 'temporaire.wav'), os.path.join(JEU, 'musique-web.m4a')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', sortie, wav], check=True)
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aach', '-b', '56000', wav, web], check=True)
        os.remove(wav)
        print(f'musique en ligne : {os.path.getsize(web) / 1e6:.1f} Mo')


if __name__ == '__main__':
    os.makedirs(JEU, exist_ok=True)
    total = 0
    for nom, (x, cible) in creer().items():
        avant = intensite(x)
        x = harmoniser(x, cible)
        octets = ecrire(nom, x)
        total += octets
        print(f'{nom:11s} {len(x) / SR:5.2f} s  {avant:6.1f} -> {intensite(x):6.1f} LUFS (cible {cible}), pointe {20 * np.log10(np.abs(x).max()):5.1f} dB, {octets / 1024:4.0f} Ko')
    print(f'total effets : {total / 1024:.0f} Ko')
    if '--musique' in sys.argv or not os.path.exists(os.path.join(JEU, 'musique.m4a')):
        musique()
