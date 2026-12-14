#!/usr/bin/env python3
"""Arma las muestras de voces para elegir la de cada personaje (docs/difusion/voces/muestras.html).

Usa el banco de voces argentinas de Google (OpenSLR 61, CC BY-SA 4.0) y Chatterbox (MIT).
Correr con el Python de Chatterbox:
  ~/Proyectos/senal-de-gol-voces/chatterbox-venv/bin/python armar_muestras.py hombres
  ~/Proyectos/senal-de-gol-voces/chatterbox-venv/bin/python armar_muestras.py mujeres

Para cada persona del banco: junta ~12 s de su voz (referencia), mide el tono medio y genera la frase de prueba
con Chatterbox. Lo ya generado no se repite. Deja todo en ~/Proyectos/senal-de-gol-voces/muestras/ y actualiza
muestras.json al lado de este archivo.
"""
import json
import os
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import soundfile as sf

VOCES = Path.home() / 'Proyectos' / 'senal-de-gol-voces'
BANCO = VOCES / 'banco-ar'
SALIDA = VOCES / 'muestras'
AQUI = Path(__file__).resolve().parent
LISTA = AQUI / 'muestras.json'
FRASE = 'Che, ¿ya cargaste los pronósticos? Mirá que la fecha cierra en una hora y después no se puede cambiar nada.'


def referencia(clips, destino):
    """Junta clips de una persona hasta ~12 s, con 0,3 s de silencio entre uno y otro."""
    partes, total, sr = [], 0.0, None
    for c in sorted(clips, key=lambda p: -sf.info(p).duration):
        d = sf.info(c).duration
        if d < 2.5 or d > 9:
            continue
        a, sr = sf.read(c, dtype='float32')
        partes += [a, np.zeros(int(sr * 0.3), dtype='float32')]
        total += d + 0.3
        if total >= 11.5:
            break
    if not partes:
        return None
    sf.write(destino, np.concatenate(partes[:-1]), sr)
    return round(total, 1)


def tono_medio(archivo):
    import librosa
    a, sr = librosa.load(archivo, sr=16000)
    f0, voz, _ = librosa.pyin(a, fmin=60, fmax=400, sr=sr)
    f0 = f0[voz & ~np.isnan(f0)]
    return round(float(np.median(f0))) if len(f0) else None


def main(genero):
    carpeta = BANCO / genero
    por_persona = defaultdict(list)
    for w in carpeta.glob('*.wav'):
        por_persona['_'.join(w.stem.split('_')[:2])].append(w)
    (SALIDA / 'ref').mkdir(parents=True, exist_ok=True)
    lista = json.loads(LISTA.read_text()) if LISTA.exists() else {}

    import torch
    import torchaudio
    carga = torch.load
    torch.load = lambda *a, **k: carga(*a, **{**k, 'map_location': torch.device('cpu')})
    os.environ.setdefault('HF_HOME', str(VOCES / 'hf'))
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    torch.set_num_threads(os.cpu_count() or 4)
    modelo = None

    for i, (quien, clips) in enumerate(sorted(por_persona.items()), 1):
        ref = SALIDA / 'ref' / f'{quien}.wav'
        muestra = SALIDA / f'{quien}.wav'
        if not ref.exists() and referencia(clips, ref) is None:
            continue
        if not muestra.exists():
            modelo = modelo or ChatterboxMultilingualTTS.from_pretrained(torch.device('cpu'))
            w = modelo.generate(FRASE, language_id='es', audio_prompt_path=str(ref))
            torchaudio.save(str(muestra), w, modelo.sr)
        lista[quien] = {'genero': genero, 'tono': lista.get(quien, {}).get('tono') or tono_medio(ref),
                        'clips': len(clips)}
        LISTA.write_text(json.dumps(lista, ensure_ascii=False, indent=1))
        print(f'{i}/{len(por_persona)} {quien} listo', flush=True)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'hombres')
