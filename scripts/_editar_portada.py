import re, sys
sys.path.insert(0, "scripts")
from _tarjetas import tarjetas
ES = {
 "Autónomo": {"msj": (85, 499, 1519), "voz": (105, 250, 1510), "tot": (190, 624, 2904)},
 "Empresa":  {"msj": (159, 790, 2698), "voz": (215, 550, 3130), "tot": (374, 1065, 5553)},
 "Pyme":     {"msj": (299, 1290, 4878), "voz": (345, 800, 4940), "tot": (644, 1690, 9418)},
}
p = "index.html"
raw = open(p, encoding="utf-8", newline="").read()
crlf = "\r\n" in raw
h = raw.replace("\r\n", "\n")
ctas = ["https://wa.me/34685758321?text=Quiero%20informaci%C3%B3n%20del%20pack%20" + x + "%20de%20Api" for x in ("Aut%C3%B3nomo", "Empresa", "Pyme")]
cards = tarjetas(["Autónomo", "Empresa", "Pyme"], ES, False,
    ["0,26 €", "0,25 €", "0,23 €"], ["1.000", "1.500", "2.000"], ["500", "1.000", "1.600"],
    ["Para quien lleva su negocio y atiende personalmente a sus clientes.", "Para equipos pequeños que comparten consultas y tareas.", "Para empresas con equipos de 10 a 15 personas."],
    ["Para trabajar por tu cuenta", "Recomendado", "Para coordinar un equipo"], ctas)
# 1) tarjetas del primer grid
i = h.index('<article class="pack-card">')
j = h.index('</div>\n<p class="pack-note">Las tarifas de mensajería')
h = h[:i] + cards + "\n" + h[j:]
# 2) sección de voz: sustituir su contenido por una explicación sin precios sumables
a = h.index('<section class="packs-section" id="agente-de-voz">')
b = h.index('</section>', a) + len('</section>')
voz = ('<section class="packs-section" id="agente-de-voz">\n<div class="wrap">\n<div class="section-head"><div class="eyebrow">Agente de voz</div>'
 '<h2>Llamadas atendidas por Api</h2><p>Api contesta tus llamadas, atiende a tus clientes y responde las preguntas frecuentes, igual que hace en WhatsApp. También toma citas y da recordatorios según tu configuración. '
 'Elige «Solo llamadas» o «Mensajería + llamadas» en cada plan: el precio que ves ya es el total, con IVA incluido y sin permanencia. '
 'Los minutos incluidos valen para llamadas entrantes y salientes. El minuto extra se cobra por minuto completo.</p></div>\n'
 '<p class="pack-note" style="text-align:center!important">Api se entrega llave en mano, ya funcionando. No instalas ni programas nada. Las tarifas de telefonía y mensajería de terceros pueden variar; te informaremos antes de aplicar cualquier cambio.</p></div>\n</section>')
h = h[:a] + voz + h[b:]
# 3) textos sueltos
h = h.replace("Desde 85 €/mes, IVA incluido y sin permanencia.", "Mensajería desde 85 €/mes, con llamadas desde 190 €/mes, IVA incluido y sin permanencia.")
h = h.replace("Abajo tienes los packs, desde 85 € al mes.", "Abajo tienes los packs: mensajería desde 85 €/mes, con llamadas desde 190 €/mes.")
h = h.replace("Tu pack completo (Mensajes + Voz = <strong>190 €/mes</strong>) cuesta menos de una cuarta parte y trabaja 24/7, más una implantación única desde 624 €.", "Tu pack completo (Mensajería + llamadas = <strong>190 €/mes</strong>) cuesta menos de una cuarta parte y trabaja 24/7, más una implantación única de 624 €.")
h = h.replace("Llave en mano desde 499 € (lo dejamos listo por ti)", "Llave en mano: Api se entrega ya funcionando, sin que instales ni programes nada")
h = h.replace(">Desde 85 €/mes (IVA incluido)<", ">Mensajería desde 85 €/mes, con llamadas desde 190 €/mes (IVA incluido)<")
# CSS
css = ".pack-options{list-style:none;margin:0 0 12px;padding:0;display:grid;gap:8px}.pack-option{display:grid;gap:2px;padding:10px 12px;border:1px solid rgba(255,255,255,.12);border-radius:12px;background:rgba(0,0,0,.2)}.pack-option-name{color:#fff;font-size:.95rem}.pack-option-price{color:var(--verde-claro);font-size:1.5rem;font-weight:800;line-height:1.15}.pack-option-sub,.pack-option-det{color:#c1c8d1;font-size:.78rem}.pack-iva{margin:0 0 12px;color:#c1c8d1;font-size:.8rem;line-height:1.4}\n"
h = h.replace(".pack-price strong {", css + ".pack-price strong {", 1)
open(p, "w", encoding="utf-8", newline="").write(h.replace("\n", "\r\n") if crlf else h)

# ---- Parte 2: JSON-LD, FAQ, calculadora (se ejecuta sobre el resultado anterior) ----
import json
raw = open(p, encoding="utf-8", newline="").read()
crlf = "\r\n" in raw
h = raw.replace("\r\n", "\n")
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
a0 = h.index('"offers":[{"@type":"Offer","name":"Pack Autónomo"') + len('"offers":')
d = 0
for n in range(a0, len(h)):
    if h[n] == "[": d += 1
    elif h[n] == "]":
        d -= 1
        if d == 0: a1 = n + 1; break
h = h[:a0] + json.dumps(offers, ensure_ascii=False, separators=(",", ":")) + h[a1:]
# FAQ (HTML y JSON-LD)
viejo = "Autónomo: 499 € de implantación y 85 €/mes; Empresa: 790 € y 159 €/mes; Pyme: 1.290 € y 299 €/mes. Todos con IVA incluido y sin permanencia."
nuevo = ("Cada plan tiene tres opciones, siempre con el total: Autónomo, solo mensajería 85 €/mes (implantación 499 €, primer año 1.519 €), solo llamadas 105 €/mes (implantación 250 €, primer año 1.510 €), mensajería + llamadas 190 €/mes (implantación 624 €, primer año 2.904 €). "
 "Empresa: 159 €/mes (790 €; 2.698 €), 215 €/mes (550 €; 3.130 €) y 374 €/mes (1.065 €; 5.553 €). Pyme: 299 €/mes (1.290 €; 4.878 €), 345 €/mes (800 €; 4.940 €) y 644 €/mes (1.690 €; 9.418 €). Todos con IVA incluido y sin permanencia. Api se entrega llave en mano, ya funcionando. No instalas ni programas nada.")
assert h.count(viejo) == 2
h = h.replace(viejo, nuevo)
h = h.replace("El agente de voz se añade aparte desde 105 €/mes: mira sus precios en la sección «Agente de voz» de esta página.", "Las llamadas ya están incluidas en «Solo llamadas» y «Mensajería + llamadas»; el minuto extra cuesta 0,26 €, 0,25 € o 0,23 € según el plan.")
# calculadora
sel_i = h.index('<select id="roiV2Plan">'); sel_j = h.index("</select>", sel_i) + len("</select>")
opts = []
first = True
for plan, o in ES.items():
    for k, (c, i2, a) in o.items():
        opts.append(f'<option value="{c}|{i2}"{" selected" if first else ""}>{plan} · {NOM[k]} · {c} €/mes</option>'); first = False
h = h[:sel_i] + '<select id="roiV2Plan">' + "".join(opts) + "</select>" + h[sel_j:]
open(p, "w", encoding="utf-8", newline="").write(h.replace("\n", "\r\n") if crlf else h)
