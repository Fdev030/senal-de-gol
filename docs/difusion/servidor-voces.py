#!/usr/bin/env python3
"""Servidor local para animar.html y voces/muestras.html: sirve esta carpeta y genera las voces.

Uso (con el Python de Chatterbox, para tener las voces naturales):
  ~/Proyectos/senal-de-gol-voces/chatterbox-venv/bin/python ~/Proyectos/senal-de-gol/docs/difusion/servidor-voces.py
Después abrí http://localhost:8090/animar.html (o /voces/muestras.html para elegir voces). Para cortarlo: Ctrl+C.
Con python3 a secas también anda, pero solo con las voces Piper (robóticas).

Todo lo pesado está en ~/Proyectos/senal-de-gol-voces (fuera del repo):
  piper/piper, modelos/*.onnx   Piper y sus voces (github.com/rhasspy/piper)
  chatterbox-venv/, hf/          Chatterbox (MIT, Resemble AI) y su modelo
  banco-ar/                      voces argentinas de Google (OpenSLR 61, CC BY-SA 4.0)
  muestras/ref/*.wav             las voces de referencia de Chatterbox (del banco o grabadas desde la página)
  muestras/*.wav                 la frase de prueba de cada voz
  cache/                         los audios ya generados, para no repetirlos

Las voces de Chatterbox se llaman "cb:<referencia>". Cada frase tarda ~45 s la primera vez (sin placa de video).
"""
import hashlib
import json
import os
import re
import subprocess
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

AQUI = Path(__file__).resolve().parent
VOCES = Path(os.environ.get('SDG_VOCES', Path.home() / 'Proyectos' / 'senal-de-gol-voces'))
PIPER = VOCES / 'piper' / 'piper'
MODELOS = VOCES / 'modelos'
CACHE = VOCES / 'cache'
MUESTRAS = VOCES / 'muestras'
REFS = MUESTRAS / 'ref'
PUERTO = int(os.environ.get('PUERTO', '8090'))
NOMBRE_OK = re.compile(r'^[A-Za-z0-9_-]{1,60}$')

try:  # Chatterbox solo está en su propio Python (chatterbox-venv)
    import importlib.util
    HAY_CHATTERBOX = importlib.util.find_spec('chatterbox') is not None
except Exception:  # noqa: BLE001
    HAY_CHATTERBOX = False
_modelo = None
_candado = threading.Lock()


def modelos():
    return sorted(p.name[:-5] for p in MODELOS.glob('*.onnx') if Path(str(p) + '.json').exists())


def referencias():
    return sorted(p.stem for p in REFS.glob('*.wav')) if HAY_CHATTERBOX else []


def todas():
    return modelos() + [f'cb:{r}' for r in referencias()]


def chatterbox():
    global _modelo
    if _modelo is None:
        import torch
        carga = torch.load
        torch.load = lambda *a, **k: carga(*a, **{**k, 'map_location': torch.device('cpu')})
        os.environ.setdefault('HF_HOME', str(VOCES / 'hf'))
        from chatterbox.mtl_tts import ChatterboxMultilingualTTS
        torch.set_num_threads(os.cpu_count() or 4)
        _modelo = ChatterboxMultilingualTTS.from_pretrained(torch.device('cpu'))
    return _modelo


def sin_cola(w, sr):
    """Saca el ruido que Chatterbox a veces inventa después de la última palabra (gruñidos, "un perro de fondo"),
    con un fundido de 20 ms para que no quede un chasquido (reel "¿Hoy cerraba?", 2026-12-18)."""
    from cola_voz import fin_de_voz
    k = fin_de_voz(w[0].numpy(), sr)
    if k >= w.shape[1]:
        return w
    w = w[:, :k].clone()
    n = min(int(0.02 * sr), k)
    import torch
    w[:, k - n:] *= torch.linspace(1, 0, n)
    return w


def ajustar(crudo, tmp, vel, tono):
    """Velocidad y tono con ffmpeg (rubberband): solo si cambian."""
    filtros = []
    if abs(tono) > 0.05:
        filtros.append(f'pitch={2 ** (tono / 12):.4f}')
    if abs(vel - 1) > 0.01:
        filtros.append(f'tempo={vel:.3f}')
    if not filtros:
        return crudo
    final = Path(tmp) / 'final.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(crudo), '-af', 'rubberband=' + ':'.join(filtros), str(final)],
                   check=True, capture_output=True, timeout=60)
    return final


def generar(texto, voz, vel, tono, exag):
    clave = hashlib.sha1(json.dumps([texto, voz, round(vel, 2), round(tono, 1), round(exag, 2)]).encode()).hexdigest()
    salida = CACHE / f'{clave}.wav'
    if salida.exists():
        return salida
    CACHE.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=CACHE) as tmp:
        crudo = Path(tmp) / 'crudo.wav'
        if voz.startswith('cb:'):
            import torchaudio
            with _candado:  # una frase por vez: el procesador no da para más
                m = chatterbox()
                w = m.generate(texto, language_id='es', audio_prompt_path=str(REFS / f'{voz[3:]}.wav'),
                               exaggeration=exag, cfg_weight=0.3 if exag > 0.6 else 0.5)
                w = sin_cola(w, m.sr)
                torchaudio.save(str(crudo), w, m.sr)
            crudo = ajustar(crudo, tmp, vel, tono)
        else:
            subprocess.run(
                [str(PIPER), '--model', str(MODELOS / f'{voz}.onnx'), '--output_file', str(crudo),
                 '--length_scale', f'{1 / vel:.3f}', '--sentence_silence', '0.12'],
                input=texto.encode(), check=True, capture_output=True, timeout=120)
            crudo = ajustar(crudo, tmp, 1, tono)
        os.replace(crudo, salida)
    return salida


class Manejador(SimpleHTTPRequestHandler):
    def responder(self, codigo, tipo, cuerpo):
        self.send_response(codigo)
        self.send_header('Content-Type', tipo)
        self.send_header('Content-Length', str(len(cuerpo)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(cuerpo)

    def texto(self, codigo, msg):
        return self.responder(codigo, 'text/plain; charset=utf-8', msg.encode())

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == '/voces':
            datos = {'voces': todas(), 'piper': PIPER.exists(), 'chatterbox': HAY_CHATTERBOX}
            return self.responder(200, 'application/json', json.dumps(datos).encode())
        m = re.fullmatch(r'/audio/(ref/)?([A-Za-z0-9_-]+)\.wav', url.path)
        if m:  # las voces de referencia y las muestras
            archivo = (REFS if m.group(1) else MUESTRAS) / f'{m.group(2)}.wav'
            if not archivo.exists():
                return self.texto(404, 'No existe')
            return self.responder(200, 'audio/wav', archivo.read_bytes())
        if url.path == '/tts':
            q = {k: v[0] for k, v in parse_qs(url.query).items()}
            texto = (q.get('texto') or '').strip()
            voz = q.get('voz', '')
            if not texto or len(texto) > 600 or voz not in todas():
                return self.texto(400, 'Pedido inválido')
            try:
                vel = min(2.0, max(0.5, float(q.get('vel', '1'))))
                tono = min(12.0, max(-12.0, float(q.get('tono', '0'))))
                exag = min(1.5, max(0.25, float(q.get('exag', '0.5'))))
                archivo = generar(texto, voz, vel, tono, exag)
            except Exception as e:  # noqa: BLE001 - se devuelve el error a la página
                return self.texto(500, f'No se pudo generar: {e}')
            return self.responder(200, 'audio/wav', archivo.read_bytes())
        return super().do_GET()

    def do_POST(self):
        """Graba una voz propia: /grabar?nombre=franco-nico con el audio del micrófono (webm u ogg)."""
        url = urlparse(self.path)
        if url.path != '/grabar':
            return self.texto(404, 'No existe')
        nombre = parse_qs(url.query).get('nombre', [''])[0]
        largo = int(self.headers.get('Content-Length') or 0)
        if not NOMBRE_OK.match(nombre) or not 0 < largo < 20_000_000:
            return self.texto(400, 'Pedido inválido')
        REFS.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory() as tmp:
            crudo = Path(tmp) / 'grabado'
            crudo.write_bytes(self.rfile.read(largo))
            try:
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(crudo), '-ac', '1', '-ar', '24000',
                                '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,'
                                       'silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm',
                                str(REFS / f'propia-{nombre}.wav')], check=True, capture_output=True, timeout=60)
            except subprocess.CalledProcessError as e:
                return self.texto(500, f'No se pudo guardar: {e.stderr.decode()[-300:]}')
        return self.responder(200, 'application/json', json.dumps({'voz': f'cb:propia-{nombre}'}).encode())

    def log_message(self, formato, *args):
        primero = str(args[0]) if args else ''
        if '/tts' not in primero and '/audio/' not in primero:
            super().log_message(formato, *args)


if __name__ == '__main__':
    if not PIPER.exists():
        print(f'Ojo: no encuentro Piper en {PIPER}.')
    print('Chatterbox: ' + ('sí' if HAY_CHATTERBOX else 'no (corré el servidor con chatterbox-venv/bin/python)'))
    print(f'Voces: {len(todas())}')
    print(f'Abrí http://localhost:{PUERTO}/animar.html o http://localhost:{PUERTO}/voces/muestras.html  (Ctrl+C para cortar)')
    servidor = ThreadingHTTPServer(('127.0.0.1', PUERTO), partial(Manejador, directory=str(AQUI)))
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        pass
