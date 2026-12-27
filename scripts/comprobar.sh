#!/usr/bin/env bash
# Comprobación automática de precios claros. Uso: bash scripts/comprobar.sh todo
# Salida: 0 = VERDE, 1 = ROJO.
ROOT="$(cd "$(dirname "$0")/.." && pwd -W 2>/dev/null || pwd)"
PY=python; command -v python >/dev/null 2>&1 || PY=python3
exec "$PY" -X utf8 -I - "$ROOT" <<'PYEOF'
import sys, os, re, json, html
ROOT = sys.argv[1]
fallos = []
def rojo(m): fallos.append(m)

# Planes: cuota/mes, implantación, primer año (cuota*12+implantación). Tres opciones por plan.
ES = {
 "Autónomo": {"msj": (85, 499, 1519), "voz": (105, 250, 1510), "tot": (190, 624, 2904)},
 "Empresa":  {"msj": (159, 790, 2698), "voz": (215, 550, 3130), "tot": (374, 1065, 5553)},
 "Pyme":     {"msj": (299, 1290, 4878), "voz": (345, 800, 4940), "tot": (644, 1690, 9418)},
}
CO = {
 "Independiente": {"msj": (320000, 1876000, 5716000), "voz": (395000, 940000, 5680000), "tot": (715000, 2346000, 10926000)},
 "Empresa":  {"msj": (598000, 2970000, 10146000), "voz": (808000, 2068000, 11764000), "tot": (1406000, 4004000, 20876000)},
 "Pyme":     {"msj": (1124000, 4850000, 18338000), "voz": (1297000, 3008000, 18572000), "tot": (2421000, 6354000, 35406000)},
}
def n(x, co):
    s = f"{x:,}".replace(",", ".")
    return s
# 1) Las sumas de las tablas cuadran
for pais, T in (("ES", ES), ("CO", CO)):
    for plan, o in T.items():
        for k, (c, i, a) in o.items():
            if c * 12 + i != a:
                rojo(f"tabla {pais} {plan} {k}: {c}*12+{i} != {a}")

def leer(p):
    with open(os.path.join(ROOT, p), encoding="utf-8", errors="replace") as f:
        return f.read()
def texto(h):
    h = re.sub(r"<script[^>]*>.*?</script>", " ", h, flags=re.S)
    h = re.sub(r"<style[^>]*>.*?</style>", " ", h, flags=re.S)
    h = re.sub(r"<[^>]+>", " ", h)
    return re.sub(r"\s+", " ", html.unescape(h))

ficheros = []
for d, dirs, fs in os.walk(ROOT):
    dirs[:] = [x for x in dirs if x not in (".git", "node_modules", "scripts")]
    for f in fs:
        if f.lower().endswith((".html", ".js", ".txt", ".svg")):
            ficheros.append(os.path.relpath(os.path.join(d, f), ROOT).replace("\\", "/"))

MSJ_ES = ["85 €", "159 €", "299 €"]
MSJ_CO = ["320.000", "598.000", "1.124.000"]
TOT_ES = ["190", "374", "644"]
TOT_CO = ["715.000", "1.406.000", "2.421.000"]
VOZ_RE = re.compile(r"llamad|\bvoz\b|agente de voz|minutos", re.I)

# 2) Precio de mensajería junto a llamadas sin el total con llamadas
for f in ficheros:
    if f in ("llms-full.txt",) and False: continue
    raw = leer(f)
    t = texto(raw) if f.endswith(".html") else raw
    co = f.startswith("colombia") or f.endswith("-co.js")
    msj = MSJ_CO if co else MSJ_ES
    tot = TOT_CO if co else TOT_ES
    for m in re.finditer("|".join(r"(?<![\d.])" + re.escape(x) for x in msj), t):
        ctx = t[max(0, m.start() - 220): m.end() + 220]
        if VOZ_RE.search(ctx) and not re.search(r"Solo mensajer[ií]a\s*\$?\s*$", t[max(0, m.start() - 40): m.start()]):
            if not any(x in ctx for x in tot) or not re.search(r"mensajer[ií]a", ctx, re.I):
                rojo(f"{f}: precio de mensajería ({m.group(0)}) junto a llamadas sin total con llamadas/etiqueta «mensajería»: …{ctx[150:290]}…")
                break
    for rx in (r"\+\s*(105|215|345)\s*€", r"añade la voz", r"\+\s*\$?\s*(395|808|1\.297)\.?\d*"):
        if re.search(rx, t, re.I):
            rojo(f"{f}: forma «+ precio» de sumar la voz ({rx})")

# 3) Portada y Colombia: tres opciones, cifras, frases obligatorias
LLAVE = "Te lo entregamos funcionando. Tú no instalas nada."
for f, T, co in (("index.html", ES, False), ("colombia.html", CO, True)):
    if not os.path.exists(os.path.join(ROOT, f)):
        rojo(f"falta {f}"); continue
    raw = leer(f); t = texto(raw)
    for x in ("Solo mensajería", "Solo llamadas", "Mensajería + llamadas"):
        if x not in t: rojo(f"{f}: falta la opción «{x}»")
    if LLAVE not in t: rojo(f"{f}: falta la frase llave en mano")
    if not re.search(r"IVA incluido", t, re.I): rojo(f"{f}: falta IVA incluido")
    if not re.search(r"sin permanencia", t, re.I): rojo(f"{f}: falta sin permanencia")
    if not re.search(r"minuto extra", t, re.I): rojo(f"{f}: falta minuto extra")
    for plan, o in T.items():
        for k, (c, i, a) in o.items():
            for v in (c, i, a):
                s = n(v, co)
                if s not in t: rojo(f"{f}: falta la cifra {s} ({plan} {k})")
    if co:
        if not re.search(r"(?i)mensajería desde \$?320\.000 COP/mes, solo llamadas desde \$?395\.000 COP/mes y ambas desde \$?715\.000 COP/mes", t):
            rojo("colombia.html: falta «mensajería desde $320.000 COP/mes, solo llamadas desde $395.000 COP/mes y ambas desde $715.000 COP/mes»")
        for m in re.finditer(r"\$\s?\d[\d.]*\d(?![\d.])(?!\s?COP)", t):
            rojo(f"colombia.html: importe sin COP ({m.group(0)})"); break
        for pal in ("RGPD", "autoescuela"):
            if re.search(pal, re.sub(r'(?:href|src)="[^"]*"', "", raw), re.I): rojo(f"colombia.html: contiene «{pal}»")
        # El caso de Castelló se queda, siempre rotulado como caso de España.
        if t.count("Caso de España") < 3: rojo("colombia.html: el caso de Castelló debe verse rotulado «Caso de España» (cabecera, figura y artículo)")
    else:
        if not re.search(r"(?i)mensajería desde 85 €/mes, solo llamadas desde 105 €/mes y ambas desde 190 €/mes", t):
            rojo("index.html: falta «mensajería desde 85 €/mes, solo llamadas desde 105 €/mes y ambas desde 190 €/mes»")
    # JSON-LD: válido y con cifras permitidas
    ok = {str(v) for o in T.values() for tri in o.values() for v in tri}
    for b in re.findall(r'<script[^>]*ld\+json[^>]*>(.*?)</script>', raw, re.S):
        try: json.loads(b)
        except Exception as e: rojo(f"{f}: JSON-LD no válido ({e})"); continue
        for v in re.findall(r'"(?:minPrice|price)"\s*:\s*"?(\d+(?:\.\d+)?)', b):
            if v not in ok: rojo(f"{f}: JSON-LD con precio {v} que no está en las tablas")
    # calculador
    for m in re.finditer(r'value="(\d+)\|(\d+)"', raw):
        if int(m.group(1)) not in {tri[0] for o in T.values() for tri in o.values()}:
            rojo(f"{f}: calculadora con cuota {m.group(1)} fuera de tablas")
        if int(m.group(2)) not in {tri[1] for o in T.values() for tri in o.values()}:
            rojo(f"{f}: calculadora con implantación {m.group(2)} fuera de tablas")

# 4) Nombre del titular, proveedores de IA y enlaces internos rotos
PROH = [r"[K]amilo", r"\b[O]pen[A]I\b", r"\b[C]hat[G]PT\b", r"\b[A]nthropic\b", r"\b[G]emini\b", r"\b[G]roq\b", r"\b[D]eep[S]eek\b"]
for f in ficheros:
    if f.startswith("scripts/"): continue
    raw = leer(f)
    for p in PROH:
        if re.search(p, raw): rojo(f"{f}: menciona «{p}»"); break
    if f.endswith(".html"):
        base = os.path.dirname(f)
        for u in re.findall(r'(?:href|src)="([^"#?]+)', raw):
            if re.match(r"(https?:|mailto:|tel:|data:|//|javascript:)", u): continue
            dest = os.path.normpath(os.path.join(ROOT, u.lstrip("/")) if u.startswith("/") else os.path.join(ROOT, base, u))
            if not os.path.exists(dest) and not os.path.exists(dest + ".html"):
                rojo(f"{f}: enlace interno roto {u}")

# 6) Nada de avisos «en preparación», «próximamente» y similares en lo publicado (Kamilo, 27/12)
AVISOS = re.compile(r"en preparaci[oó]n|pr[oó]ximamente|muy pronto|en desarrollo|en construcci[oó]n|estamos trabajando|por conectar|coming soon|todav[ií]a no:|(todav[ií]a|a[uú]n) no( est[aá]n?)? disponible", re.I)
for f in ficheros:
    m = AVISOS.search(html.unescape(leer(f)))
    if m: rojo(f"{f}: aviso de producto sin terminar «{m.group(0)}»")

# 5) Voz de Api en el navegador (trozos, cortes, memoria de audio, Colombia)
import shutil, subprocess
if shutil.which("node"):
    r = subprocess.run(["node", os.path.join(ROOT, "scripts", "prueba-voz.js")], capture_output=True, text=True, encoding="utf-8", errors="replace")
    print(r.stdout, end="")
    if r.returncode: rojo("scripts/prueba-voz.js: fallan las pruebas de la voz")
else:
    print("AVISO: prueba-voz no ejecutada, falta node")

if fallos:
    for x in fallos[:80]: print("ROJO:", x)
    if len(fallos) > 80: print(f"… y {len(fallos)-80} más")
    print(f"RESULTADO: ROJO ({len(fallos)} fallos)")
    sys.exit(1)
print("RESULTADO: VERDE")
PYEOF
