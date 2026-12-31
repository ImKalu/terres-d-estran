"""Prépare les sons du jeu : coupe les silences, crée les sons manquants, harmonise les volumes.
Usage : python3 outils/preparer-sons.py [nom...] [--musique]   (numpy, scipy et ffmpeg requis)
Lit sons/originaux/, écrit sons/jeu/ : tout, ou seulement les sons nommés. À relancer seulement si un son change."""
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
    if x.ndim == 2:  # stéréo : les deux voies s'additionnent
        return 10 * np.log10(sum(10 ** (intensite(voie) / 10) for voie in x))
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


# ---------------------------------------------------------------- l'estran : le son de l'intro, en stéréo

def bruit_mer(rng, n, pente):
    """Bruit continu dont les aigus faiblissent, comme une mer entendue de la plage."""
    f = np.fft.rfftfreq(n, 1 / SR)
    spectre = np.fft.rfft(rng.standard_normal(n)) / np.maximum(f, 40) ** pente
    x = np.fft.irfft(spectre, n)
    return x / x.std()


def courbe(points, t):
    """Volume qui passe par des points (seconde, valeur), sans angle."""
    s, v = np.array(points).T
    k = np.clip(np.searchsorted(s, t, 'right') - 1, 0, len(s) - 2)
    u = np.clip((t - s[k]) / (s[k + 1] - s[k]), 0, 1)
    return v[k] + (v[k + 1] - v[k]) * u * u * (3 - 2 * u)


def cri(rng, haut=1000, duree=0.42, rauque=0.35):
    """Un cri de goéland : la voix monte d'un coup, tient, puis retombe. Les harmoniques 2 à 4 dominent."""
    n = int(duree * SR)
    u = np.arange(n) / n
    f0 = haut * np.interp(u, [0, .10, .24, .60, .86, 1], [.58, .93, 1.0, .93, .74, .60])
    f0 *= 1 + .012 * np.sin(2 * np.pi * 27 * u * duree + rng.uniform(0, 6)) + .006 * np.convolve(rng.standard_normal(n), np.ones(400) / 20, 'same')
    phase = 2 * np.pi * np.cumsum(f0) / SR
    x = np.zeros(n)
    for h in range(1, 10):
        f = f0 * h
        timbre = np.exp(-((f - 2500) / 1150) ** 2) + .5 * np.exp(-((f - 1150) / 420) ** 2) + .16 * np.exp(-((f - 4700) / 1100) ** 2)
        x += timbre * np.sin(phase * h + rng.uniform(0, 6)) * (f < SR / 2.2)
    grain = 1 - rauque * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(np.full(n, 74) * (1 + .1 * np.sin(2 * np.pi * 3 * u))) / SR))
    souffle_voix = sosfilt(butter(2, [1500, 5200], 'band', fs=SR, output='sos'), rng.standard_normal(n))
    x = (x * grain + .16 * souffle_voix) * np.interp(u, [0, .05, .3, .7, 1], [0, .8, 1, .72, 0])
    return x / np.abs(x).max()


def estran():
    """Onze secondes : trois vagues qui se retirent en même temps qu'à l'écran, le vent, des goélands de gauche à droite."""
    rng = np.random.default_rng(11)
    duree = 11.0
    n = int(duree * SR)
    t = np.arange(n) / SR
    filtre = lambda x, bande, genre: sosfilt(butter(2, bande, genre, fs=SR, output='sos'), x)
    voies = []
    for cote in (0, 1):
        large = filtre(bruit_mer(rng, n, .8), [110, 700], 'band')  # le grondement du large
        vague = filtre(bruit_mer(rng, n, .55), [180, 3800], 'band')  # l'eau qui roule
        ecume = filtre(rng.standard_normal(n), [2600, 9500], 'band')  # le sable et l'écume quand elle se retire
        petillement = np.convolve((rng.random(n) < .0016) * rng.uniform(.3, 1, n), np.exp(-np.arange(500) / 55), 'full')[:n]
        ecume = ecume * (.45 + 1.6 * petillement)
        vent = filtre(rng.standard_normal(n), [320, 620], 'band') * (1 + .5 * np.sin(2 * np.pi * .23 * t + 1.7 * cote))
        d = .07 * cote  # un léger décalage donne la largeur
        roule = courbe([(0, .12), (.30, 1.0), (.80, .25), (1.15, 1.1), (1.70, .28), (2.02, 1.0), (2.75, .22), (4.4, .12), (5.6, .62), (7.2, .1), (8.6, .45), (11, .1)], t - d)
        retire = courbe([(0, .02), (.35, .10), (.75, .75), (1.15, .18), (1.60, .85), (2.05, .20), (2.65, 1.0), (4.0, .10), (5.9, .08), (6.7, .42), (8.0, .06), (9.4, .2), (11, .03)], t - d)
        x = .30 * large / large.std() + 1.15 * roule * vague / vague.std() + .62 * retire * ecume / ecume.std() + .10 * vent / vent.std()
        voies.append(x / 9)
    mer = np.array(voies)

    # Chaque goéland : quand, d'où (-1 à gauche, 1 à droite), quelle voix, à quelle distance.
    cris = []
    for debut, place, haut, loin, suite in [(1.05, -.75, 960, .55, [0, .50]), (3.35, -.15, 1060, .30, [0, .46, .86, 1.20, 1.50]), (5.75, .55, 900, .62, [0, .55]), (7.9, .85, 1010, .80, [0, .42, .80])]:
        for i, retard in enumerate(suite):
            baisse = 1 - .035 * i
            cris.append((debut + retard, place, haut * baisse * rng.uniform(.98, 1.02), loin, .44 - .03 * i))
    oiseaux = np.zeros((2, n + SR))
    for quand, place, haut, loin, longueur in cris:
        x = filtre(cri(rng, haut, longueur), 5200 - 2600 * loin, 'low') * (1 - .55 * loin)
        angle = (place + 1) * np.pi / 4
        i = int(quand * SR)
        for v, g in enumerate((np.cos(angle), np.sin(angle))):
            oiseaux[v, i:i + len(x)] += x * g
    # Le grand air : quelques échos lointains et diffus, plus présents que la voix quand l'oiseau est loin.
    q = np.arange(int(.9 * SR)) / SR
    for v in (0, 1):
        echo = filtre(rng.standard_normal(len(q)) * np.exp(-q * 5.5) * np.minimum(1, q / .05), 2600, 'low')
        mouille = fftconvolve(oiseaux[v], echo)[:oiseaux.shape[1]]
        oiseaux[v] += .55 * mouille / np.abs(mouille).max() * np.abs(oiseaux[v]).max()
    x = mer + .115 * oiseaux[:, :n] / np.abs(oiseaux).max()
    return x * courbe([(0, 0), (.12, 1), (7.0, 1), (11, 0)], t)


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
    # Un battement d'horloge : un choc sec sur du bois, avec un éclat de métal. Le « tac » est le même, joué plus grave.
    t = np.arange(int(.09 * SR)) / SR
    tic = np.sin(2 * np.pi * 2350 * t) * np.exp(-t * 95) + .6 * np.sin(2 * np.pi * 1130 * t) * np.exp(-t * 70) + .5 * alea.standard_normal(len(t)) * np.exp(-t * 420)
    sons['tic'] = (piece_resonnante(tic * np.minimum(1, t / .0006), .25, .1), -26)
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
    sons['estran'] = (estran(), -21)
    return sons


def ecrire(nom, x):
    sortie = os.path.join(JEU, nom + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.ndim), '-i', '-', '-b:a', '96k', sortie],
                   input=x.T.astype('<f4').tobytes(), check=True)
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
    voulus = [a for a in sys.argv[1:] if not a.startswith('--')]
    for nom, (x, cible) in creer().items():
        if voulus and nom not in voulus:
            continue
        avant = intensite(x)
        x = harmoniser(x, cible)
        octets = ecrire(nom, x)
        total += octets
        print(f'{nom:11s} {x.shape[-1] / SR:5.2f} s  {avant:6.1f} -> {intensite(x):6.1f} LUFS (cible {cible}), pointe {20 * np.log10(np.abs(x).max()):5.1f} dB, {octets / 1024:4.0f} Ko')
    print(f'total effets : {total / 1024:.0f} Ko')
    if '--musique' in sys.argv or not os.path.exists(os.path.join(JEU, 'musique.m4a')):
        musique()
