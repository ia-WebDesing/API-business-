# Sustitución de precios en páginas de sector y artículos. Uso interno; no se enlaza desde la web.
import json, glob, re
ES = {
 "Autónomo": {"msj": (85, 499, 1519), "voz": (105, 250, 1510), "tot": (190, 624, 2904)},
 "Empresa":  {"msj": (159, 790, 2698), "voz": (215, 550, 3130), "tot": (374, 1065, 5553)},
 "Pyme":     {"msj": (299, 1290, 4878), "voz": (345, 800, 4940), "tot": (644, 1690, 9418)},
}
MS = {"Autónomo": 1000, "Empresa": 1500, "Pyme": 2000}
MI = {"Autónomo": (500, "0,26"), "Empresa": (1000, "0,25"), "Pyme": (1600, "0,23")}
NOM = {"msj": "Solo mensajería", "voz": "Solo llamadas", "tot": "Mensajería + llamadas"}
def fe(v): return f"{v:,}".replace(",", ".")
offers = []
for plan, o in ES.items():
    for k, (c, i2, a) in o.items():
        extra = []
        if k in ("msj", "tot"): extra.append(f"hasta {fe(MS[plan])} mensajes de WhatsApp al mes")
        if k in ("voz", "tot"): extra.append(f"{fe(MI[plan][0])} minutos al mes, minuto extra {MI[plan][1]} €")
        offers.append({"@type": "Offer", "name": f"Pack {plan} · {NOM[k]}",
            "description": f"{NOM[k]}: {c} €/mes, implantación {fe(i2)} €, primer año {fe(a)} €. " + ", ".join(extra) + ". IVA incluido y sin permanencia. Api se entrega llave en mano, ya funcionando.",
            "priceCurrency": "EUR",
            "priceSpecification": [
              {"@type": "PriceSpecification", "name": "Implantación", "minPrice": i2, "priceCurrency": "EUR", "valueAddedTaxIncluded": True},
              {"@type": "UnitPriceSpecification", "name": "Cuota mensual", "minPrice": c, "priceCurrency": "EUR", "unitCode": "MON", "valueAddedTaxIncluded": True}],
            "url": "https://www.apibusiness.app/#packs"})
OFFERS = json.dumps(offers, ensure_ascii=False, separators=(",", ":"))
def lista(plan):
    o = ES[plan]
    return f"{plan}: solo mensajería {o['msj'][0]} €/mes (implantación {fe(o['msj'][1])} €; primer año {fe(o['msj'][2])} €, hasta {fe(MS[plan])} mensajes), solo llamadas {o['voz'][0]} €/mes ({fe(o['voz'][1])} €; {fe(o['voz'][2])} €, {fe(MI[plan][0])} minutos, minuto extra {MI[plan][1]} €), mensajería + llamadas {o['tot'][0]} €/mes ({fe(o['tot'][1])} €; {fe(o['tot'][2])} €)"
NOTA = ("Planes con IVA incluido y sin permanencia, siempre con el total: " + "; ".join(lista(p) for p in ES) +
        ". Api se entrega llave en mano, ya funcionando: no instalas ni programas nada. El precio final y las integraciones se acuerdan según el alcance.")
tocados = []
for p in sorted(glob.glob("*.html")):
    raw = open(p, encoding="utf-8", newline="").read()
    h = raw
    marca = '"offers":[{"@type":"Offer","name":"Pack Autónomo"'
    if marca in h:
        a0 = h.index(marca) + len('"offers":')
        d = 0
        for n in range(a0, len(h)):
            if h[n] == "[": d += 1
            elif h[n] == "]":
                d -= 1
                if d == 0: a1 = n + 1; break
        h = h[:a0] + OFFERS + h[a1:]
    h2 = re.sub(r'(<p class="note">)Planes con IVA incluido y sin permanencia: Autónomo,[^<]*(</p>)', lambda m: m.group(1) + NOTA + m.group(2), h)
    h = h2
    if h != raw:
        open(p, "w", encoding="utf-8", newline="").write(h); tocados.append(p)
print(len(tocados), "ficheros:", *tocados, sep="\n  ")

# ---- Parte 2: textos sueltos (FAQ, llms, chatbot de voz) ----
CO = {
 "Independiente": {"msj": (320000, 1876000, 5716000), "voz": (395000, 940000, 5680000), "tot": (715000, 2346000, 10926000)},
 "Empresa":  {"msj": (598000, 2970000, 10146000), "voz": (808000, 2068000, 11764000), "tot": (1406000, 4004000, 20876000)},
 "Pyme":     {"msj": (1124000, 4850000, 18338000), "voz": (1297000, 3008000, 18572000), "tot": (2421000, 6354000, 35406000)},
}
def pc(v): return "$" + fe(v) + " COP"
def lista_co(plan):
    o = CO[plan]; m = MS["Autónomo" if plan == "Independiente" else plan]; mi = MI["Autónomo" if plan == "Independiente" else plan]
    return (f"{plan}: solo mensajería {pc(o['msj'][0])}/mes (implantación {pc(o['msj'][1])}; primer año {pc(o['msj'][2])}, hasta {fe(m)} mensajes), "
            f"solo llamadas {pc(o['voz'][0])}/mes ({pc(o['voz'][1])}; {pc(o['voz'][2])}, {fe(mi[0])} minutos), "
            f"mensajería + llamadas {pc(o['tot'][0])}/mes ({pc(o['tot'][1])}; {pc(o['tot'][2])})")
LLAVE = "Api se entrega llave en mano, ya funcionando: no instalas ni programas nada."
ES_LISTA = "; ".join(lista(p) for p in ES)
CO_LISTA = "; ".join(lista_co(p) for p in CO)
ES_PRECIO = "Todo con IVA incluido y sin permanencia. Cada plan tiene tres opciones, siempre con el total: " + ES_LISTA + ". " + LLAVE
CO_PRECIO = "Todo con IVA incluido y sin permanencia. Cada plan tiene tres opciones, siempre con el total: " + CO_LISTA + ". " + LLAVE
ES_VOZ = ("Hay tres opciones, siempre con el total: solo llamadas, Autónomo 105 €/mes (implantación 250 €; primer año 1.510 €), Empresa 215 €/mes (550 €; 3.130 €), Pyme 345 €/mes (800 €; 4.940 €), "
          "con 500, 1.000 o 1.600 minutos al mes; o mensajería + llamadas, Autónomo 190 €/mes (624 €; 2.904 €), Empresa 374 €/mes (1.065 €; 5.553 €), Pyme 644 €/mes (1.690 €; 9.418 €). " + LLAVE)
CO_VOZ = ("Hay tres opciones, siempre con el total: solo llamadas, Independiente $395.000 COP/mes (implantación $940.000 COP; primer año $5.680.000 COP), Empresa $808.000 COP/mes ($2.068.000 COP; $11.764.000 COP), Pyme $1.297.000 COP/mes ($3.008.000 COP; $18.572.000 COP), "
          "con 500, 1.000 o 1.600 minutos al mes; o mensajería + llamadas, Independiente $715.000 COP/mes ($2.346.000 COP; $10.926.000 COP), Empresa $1.406.000 COP/mes ($4.004.000 COP; $20.876.000 COP), Pyme $2.421.000 COP/mes ($6.354.000 COP; $35.406.000 COP). " + LLAVE)
FAQ_ES = "Cada plan tiene tres opciones, siempre con el total: " + ES_LISTA + "."

def sub_between(s, ini, fin, nuevo):
    """Sustituye desde `ini` hasta justo antes de `fin` (primer aparición tras ini)."""
    n = 0
    while True:
        a = s.find(ini)
        if a < 0: break
        b = s.index(fin, a)
        s = s[:a] + nuevo + s[b:]
        n += 1
        break
    return s, n

def aplicar(fich, reglas):
    raw = open(fich, encoding="utf-8", newline="").read(); s = raw
    for old, new in reglas:
        if old in s: s = s.replace(old, new)
        else: print("  (no hallado)", fich, old[:60])
    if s != raw: open(fich, "w", encoding="utf-8", newline="").write(s); print("ok", fich)

VIEJO3 = "Autónomo: 499 € de implantación y 85 €/mes; Empresa: 790 € y 159 €/mes; Pyme: 1.290 € y 299 €/mes."
for f in ("preguntas-frecuentes.html", "llms-full.txt"):
    aplicar(f, [(VIEJO3, FAQ_ES)])
aplicar("llms-full.txt", [
    ("Con Api, desde 499 € de implantación y 85 €/mes, IVA incluido y sin permanencia.", "Con Api, mensajería desde 85 €/mes y con llamadas desde 190 €/mes, IVA incluido y sin permanencia."),
    ("Autónomo: 499 € de implantación y 85 €/mes. Empresa: 790 € y 159 €/mes. Pyme: 1.290 € y 299 €/mes.", FAQ_ES),
])
# chatbot de voz España
for f, PR, VZ, TXT in (("api-voz.js", ES_PRECIO, ES_VOZ, "es"), ("api-voz-co.js", CO_PRECIO, CO_VOZ, "co")):
    raw = open(f, encoding="utf-8", newline="").read(); s = raw
    if TXT == "es":
        s, n1 = sub_between(s, "Puedes contratar solo la voz, sin pack de mensajes:", " Mira la sección del teléfono", VZ)
        s, n2 = sub_between(s, "Todo con IVA incluido y sin permanencia. Packs de mensajes:", "', ['precios', 'costes']", PR)
    else:
        s, n1 = sub_between(s, "Puedes contratar solo la voz, sin pack de mensajes:", " Mira la sección del teléfono", VZ)
        s, n2 = sub_between(s, "Todo con IVA incluido y sin permanencia. Packs de mensajes:", "', ['precios', 'costes']", PR)
    print(f, n1, n2)
    open(f, "w", encoding="utf-8", newline="").write(s)
