"""Arma los flyers A4 (color y blanco y negro) en PDF.
Uso: python3 docs/difusion/flyers/arma.py [carpeta de salida]   (necesita google-chrome-stable)
El QR (qr.svg) lleva a senaldegol.netlify.app, que redirige a la página: con la ñ el celular muestra "xn--...".
"""
import re,sys,subprocess,tempfile,pathlib
AQUI=pathlib.Path(__file__).resolve().parent
SAL=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else AQUI).resolve()
TMP=pathlib.Path(tempfile.mkdtemp())
def chrome(*a):return subprocess.run(['google-chrome-stable','--headless=new',f'--user-data-dir={TMP}/perfil','--virtual-time-budget=9000',*a],capture_output=True,text=True,timeout=60,check=True).stdout
d=chrome('--dump-dom',(AQUI.parent/'placas.html').as_uri()+'?p=nav1');d=d[d.index('class="pjs"'):]
sv=re.findall(r'<svg viewBox="0 0 200 300".*?</svg>',d,re.S)[:5];assert len(sv)==5
sv=[re.sub(r'<g transform="translate\([^"]*"><path d="M-30 0C.*?</g>','',x,flags=re.S) for x in sv]
q=(AQUI/'qr.svg').read_text();q=q[q.index('<svg'):]
q=re.sub(r'(<svg[^>]*?) width="[^"]*" height="[^"]*"',r'\1',q,count=1)
ig='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="2" y="2" width="20" height="20" rx="6"/><circle cx="12" cy="12" r="4.6"/><circle cx="17.6" cy="6.4" r="1.3" fill="currentColor" stroke="none"/></svg>'
css="""@page{size:A4;margin:0}*{box-sizing:border-box;margin:0}body{width:210mm;height:297mm;position:relative;overflow:hidden;font-family:Barlow,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact;text-align:center}
.logo{position:absolute;left:77mm;top:6mm;width:56mm;height:56mm}
h1{font:700 32mm/1.15 'Barlow Condensed';letter-spacing:-.4mm;text-transform:uppercase;position:absolute;left:0;right:0;top:62mm;white-space:nowrap}h1 em{font-style:normal}
.pj{position:absolute;left:0;right:0;top:137mm;display:flex;justify-content:center;gap:4mm}.pj svg{height:43mm!important;overflow:visible}
.caja{position:absolute;left:12mm;right:12mm;top:178.5mm;height:66mm;border-radius:6mm;display:flex;align-items:center;gap:9mm;padding:4mm;text-align:left}
.qr{width:58mm;height:58mm;padding:4mm;background:#fff;border-radius:3mm;flex:none}.qr svg{width:100%;height:100%;display:block}
.g{font:700 24mm/.9 'Barlow Condensed';text-transform:uppercase;white-space:nowrap}.d{font:700 7.4mm/1.15 Barlow;margin-top:2mm}
.url{position:absolute;left:0;right:0;top:246mm;font:700 24mm/1 'Barlow Condensed'}
.ig{position:absolute;left:0;right:0;top:269.5mm;font:700 15.5mm/1 'Barlow Condensed';display:flex;justify-content:center;align-items:center;gap:4mm}.ig svg{width:13.5mm;height:13.5mm;margin-top:1.5mm}
.calle{position:absolute;left:0;right:0;top:286.5mm;font:600 3.9mm/1.1 Barlow}"""
def pag(ex,logo,pj):return f"""<!DOCTYPE html><html lang="es"><meta charset="utf-8"><title>Flyer Señal de Gol</title><link href="https://fonts.googleapis.com/css2?family=Barlow:wght@600;700;800&family=Barlow+Condensed:wght@700&display=swap" rel="stylesheet"><style>{css}{ex}</style><body><img class="logo" src="{logo}"><h1>¿Quién sabe<br>más de <em>fútbol?</em></h1>{pj}<div class="caja"><div class="qr">{q}</div><div><div class="g">Prode<br>gratis</div><div class="d">Escaneá y jugá<br>con tus amigos</div></div></div><div class="url">señaldegol.com.ar</div><div class="ig">{ig}<span>@senaldegol</span></div><div class="calle">No arrojar en la vía pública</div></body></html>"""
LOGO=(AQUI.parent/"logo-retocado.png").as_uri()
c="body{background:linear-gradient(#0a2215,#0f3520 56%,#17582f 56%,#1d6b38);color:#fff}h1 em,.url{color:#ffc42e}.caja{background:#ffc42e;color:#0c2918}"
(TMP/'flyer-color.html').write_text(pag(c,LOGO,'<div class="pj">'+''.join(sv)+'</div>'))
b="body{background:#fff;color:#000}.logo{filter:grayscale(1);width:66mm;height:66mm;left:72mm}h1{font-size:33mm;top:73mm}.caja{background:#000;color:#fff;top:160mm;height:80mm}.qr{width:72mm;height:72mm}.g{font-size:31mm}.d{font-size:7.4mm}"
(TMP/'flyer-blanco-y-negro.html').write_text(pag(b,LOGO,''))
for v in ('color','blanco-y-negro'):
    chrome('--no-pdf-header-footer',f'--print-to-pdf={SAL}/flyer-{v}.pdf',(TMP/f'flyer-{v}.html').as_uri());print(SAL/f'flyer-{v}.pdf')
