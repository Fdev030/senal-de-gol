#!/usr/bin/env python3
"""Servidor local para animar.html: sirve esta carpeta y genera las voces con Piper.

Uso:  python3 ~/Proyectos/senal-de-gol/docs/difusion/servidor-voces.py
Después abrí http://localhost:8090/animar.html en Chrome. Para cortarlo: Ctrl+C.

Piper y las voces están en ~/Proyectos/senal-de-gol-voces (fuera del repo, pesan ~300 MB):
  piper/piper        el programa (github.com/rhasspy/piper)
  modelos/*.onnx     las voces (huggingface.co/rhasspy/piper-voices)
  cache/             los audios ya generados, para no repetirlos
"""
import hashlib
import json
import os
import subprocess
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

AQUI = Path(__file__).resolve().parent
VOCES = Path(os.environ.get('SDG_VOCES', Path.home() / 'Proyectos' / 'senal-de-gol-voces'))
PIPER = VOCES / 'piper' / 'piper'
MODELOS = VOCES / 'modelos'
CACHE = VOCES / 'cache'
PUERTO = int(os.environ.get('PUERTO', '8090'))


def modelos():
    return sorted(p.name[:-5] for p in MODELOS.glob('*.onnx') if Path(str(p) + '.json').exists())


def generar(texto, voz, vel, tono):
    clave = hashlib.sha1(json.dumps([texto, voz, round(vel, 2), round(tono, 1)]).encode()).hexdigest()
    salida = CACHE / f'{clave}.wav'
    if salida.exists():
        return salida
    CACHE.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=CACHE) as tmp:
        crudo = Path(tmp) / 'crudo.wav'
        subprocess.run(
            [str(PIPER), '--model', str(MODELOS / f'{voz}.onnx'), '--output_file', str(crudo),
             '--length_scale', f'{1 / vel:.3f}', '--sentence_silence', '0.12'],
            input=texto.encode(), check=True, capture_output=True, timeout=120)
        if abs(tono) > 0.05:
            final = Path(tmp) / 'final.wav'
            subprocess.run(
                ['ffmpeg', '-v', 'error', '-y', '-i', str(crudo), '-af', f'rubberband=pitch={2 ** (tono / 12):.4f}', str(final)],
                check=True, capture_output=True, timeout=60)
            crudo = final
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

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == '/voces':
            datos = {'voces': modelos(), 'piper': PIPER.exists()}
            return self.responder(200, 'application/json', json.dumps(datos).encode())
        if url.path == '/tts':
            q = {k: v[0] for k, v in parse_qs(url.query).items()}
            texto = (q.get('texto') or '').strip()
            voz = q.get('voz', '')
            if not texto or len(texto) > 600 or voz not in modelos():
                return self.responder(400, 'text/plain; charset=utf-8', 'Pedido inválido'.encode())
            try:
                vel = min(2.0, max(0.5, float(q.get('vel', '1'))))
                tono = min(12.0, max(-12.0, float(q.get('tono', '0'))))
                archivo = generar(texto, voz, vel, tono)
            except Exception as e:  # noqa: BLE001 - se devuelve el error a la página
                return self.responder(500, 'text/plain; charset=utf-8', f'No se pudo generar: {e}'.encode())
            return self.responder(200, 'audio/wav', archivo.read_bytes())
        return super().do_GET()

    def log_message(self, formato, *args):
        if '/tts' not in (args[0] if args else ''):
            super().log_message(formato, *args)


if __name__ == '__main__':
    if not PIPER.exists():
        print(f'Ojo: no encuentro Piper en {PIPER}. La página va a usar la voz del navegador.')
    print(f'Voces: {", ".join(modelos()) or "ninguna"}')
    print(f'Abrí http://localhost:{PUERTO}/animar.html  (Ctrl+C para cortar)')
    servidor = ThreadingHTTPServer(('127.0.0.1', PUERTO), partial(Manejador, directory=str(AQUI)))
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        pass
