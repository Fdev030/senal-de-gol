"""Señal de Gol — Recorta el ruido que Chatterbox a veces inventa después de la última palabra (gruñidos, sonidos de
animales, respiraciones). Regla: si al final hay una pausa de 0,2 s o más y lo que sigue no tiene voz (como mucho un
pedacito), se corta en esa pausa. Se repite por si hay varias colas. Uso: from cola_voz import fin_de_voz."""
import numpy as np

VENTANA = 0.05      # s por cuadro
PAUSA = 4           # cuadros de silencio seguidos (0,2 s)


def _cuadros(x, sr):
    w = int(VENTANA * sr)
    hz = np.fft.rfftfreq(w, 1 / sr)
    out = []
    for i in range(0, len(x) - w + 1, w):
        c = x[i:i + w]
        rms = float(np.sqrt((c * c).mean()))
        if rms < 0.003:
            out.append('.')
            continue
        f = np.abs(np.fft.rfft(c * np.hanning(w)))
        cen = float((f * hz).sum() / (f.sum() + 1e-12))
        out.append('V' if rms > 0.02 and cen > 500 else 'g')
    return ''.join(out)


def fin_de_voz(x, sr):
    """Devuelve en qué muestra termina la voz (len(x) si no hay cola que sacar)."""
    q = _cuadros(np.asarray(x, dtype=np.float32), sr)
    fin = len(q)
    while True:
        cola = q[:fin].rstrip('.')
        # última pausa larga antes del final
        j = cola.rfind('.' * PAUSA)
        if j <= 0:
            break
        resto = cola[j:]
        if resto.count('V') > 1 or len(resto.strip('.')) * VENTANA > 1.5 or 'V' not in cola[:j]:
            break
        fin = j + 2          # 0,1 s de la pausa para que no quede cortado
    return len(x) if fin >= len(q) else min(len(x), int(fin * VENTANA * sr))
