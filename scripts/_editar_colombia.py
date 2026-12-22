import re, sys, json
sys.path.insert(0, "scripts")
from _tarjetas import tarjetas
CO = {
 "Independiente": {"msj": (320000, 1876000, 5716000), "voz": (395000, 940000, 5680000), "tot": (715000, 2346000, 10926000)},
 "Empresa":  {"msj": (598000, 2970000, 10146000), "voz": (808000, 2068000, 11764000), "tot": (1406000, 4004000, 20876000)},
 "Pyme":     {"msj": (1124000, 4850000, 18338000), "voz": (1297000, 3008000, 18572000), "tot": (2421000, 6354000, 35406000)},
}
p = "colombia.html"
raw = open(p, encoding="utf-8", newline="").read()
crlf = "\r\n" in raw
h = raw.replace("\r\n", "\n")
def fe(v): return f"{v:,}".replace(",", ".")
ctas = ["https://wa.me/34685758321?text=Quiero%20informaci%C3%B3n%20del%20pack%20" + x + "%20de%20Api" for x in ("Independiente", "Empresa", "Pyme")]
cards = tarjetas(["Independiente", "Empresa", "Pyme"], CO, True,
    ["$980 COP", "$940 COP", "$860 COP"], ["1.000", "1.500", "2.000"], ["500", "1.000", "1.600"],
    ["Para quien lleva su negocio y atiende personalmente a sus clientes.", "Para equipos pequeños que comparten consultas y tareas.", "Para empresas con equipos de 10 a 15 personas."],
    ["Para trabajar por tu cuenta", "Recomendado", "Para coordinar un equipo"], ctas)
i = h.index('<article class="pack-card">')
j = h.index('</div>\n<p class="pack-note">', i)
h = h[:i] + cards + "\n" + h[j:]
a = h.index('<section class="packs-section" id="agente-de-voz">')
b = h.index('</section>', a) + len('</section>')
voz = ('<section class="packs-section" id="agente-de-voz">\n<div class="wrap">\n<div class="section-head"><div class="eyebrow">Agente de voz</div>'
 '<h2>Llamadas atendidas por Api</h2><p>Api contesta tus llamadas, atiende a tus clientes y responde las preguntas frecuentes, igual que hace en WhatsApp. También toma citas y da recordatorios según tu configuración. '
 'Elige «Solo llamadas» o «Mensajería + llamadas» en cada plan: el precio que ves ya es el total, con IVA incluido y sin permanencia. '
 'Los minutos incluidos valen para llamadas entrantes y salientes. El minuto extra se cobra por minuto completo.</p></div>\n'
 '<p class="pack-note" style="text-align:center!important">Api se entrega llave en mano, ya funcionando. No instalas ni programas nada. Las tarifas de telefonía y mensajería de terceros pueden variar; te informaremos antes de aplicar cualquier cambio.</p></div>\n</section>')
h = h[:a] + voz + h[b:]
# calculadora
NOM = {"msj": "Solo mensajería", "voz": "Solo llamadas", "tot": "Mensajería + llamadas"}
s0 = h.index('<select id="roiV2Plan">'); s1 = h.index("</select>", s0) + 9
opts = []; first = True
for plan, o in CO.items():
    for k, (c, i2, a2) in o.items():
        opts.append(f'<option value="{c}|{i2}"{" selected" if first else ""}>{plan} · {NOM[k]} · ${fe(c)} COP/mes</option>'); first = False
h = h[:s0] + '<select id="roiV2Plan">' + "".join(opts) + "</select>" + h[s1:]
# RGPD -> Ley 1581
h = h.replace("bajo el RGPD.", "con protección de datos conforme a la Ley 1581.")
h = h.replace("Cumplimiento RGPD y Ley de IA", "Protección de datos (Ley 1581)")
h = h.replace("Incluido con contrato de Encargado del Tratamiento", "Tratamiento de datos conforme a la Ley 1581 de protección de datos")
h = h.replace("¿Cumple el RGPD?", "¿Cumple la ley de protección de datos?")
h = h.replace("El servicio opera bajo contrato de Encargado del Tratamiento conforme al RGPD de la Unión Europea.", "El servicio trata los datos conforme a la Ley 1581 de protección de datos.")
h = h.replace(' · <a href="https://www.apibusiness.app/rgpd-asistentes-ia.html">RGPD y asistentes de IA</a>', "")
# autoescuelas
h = h.replace("Asistente de IA para autoescuelas,", "Asistente de IA para escuelas de conducción,").replace("<h3>Autoescuelas</h3>", "<h3>Escuelas de conducción</h3>")
# Castelló -> ejemplo ilustrativo
h = h.replace("Ejemplo real: Castelló Connect Transfer, atención adaptada al transporte.", "Ejemplo ilustrativo: atención adaptada al transporte.")
c0 = h.index('<section class="section alt" id="caso-real"'); c1 = h.index("</section>", c0) + 10
caso = ('<section class="section alt" id="caso-real" aria-label="Ejemplo ilustrativo de atención para una empresa de transporte"><div class="wrap"><article class="case-study" style="margin-top:0"><div class="eyebrow">Ejemplo ilustrativo</div>'
 '<h3>Atención adaptada al transporte</h3><p>Así podría ayudar un asistente especializado a organizar la atención de una empresa de transporte. Es un ejemplo ilustrativo, no un caso de un cliente:</p>'
 '<ul><li>Presupuestos de traslado adaptados al trayecto.</li><li>Reservas organizadas y seguimiento de consultas.</li><li>Orientación sobre el vehículo según pasajeros y equipaje.</li><li>Información útil sobre otros servicios de transporte.</li></ul>'
 '<p class="case-study-note">Ejemplo ilustrativo: los resultados dependen de cada negocio.</p></article><p class="center-note">Funciona igual en clínicas, estética, restaurantes y talleres. <a href="#sectores">Ver sectores</a></p></div></section>')
h = h[:c0] + caso + h[c1:]
# preguntas: precios
open(p, "w", encoding="utf-8", newline="").write(h.replace("\n", "\r\n") if crlf else h)

# ---- Parte 2 ----
raw = open(p, encoding="utf-8", newline="").read()
crlf = "\r\n" in raw
h = raw.replace("\r\n", "\n")
MS = {"Independiente": 1000, "Empresa": 1500, "Pyme": 2000}
MI = {"Independiente": (500, "$980 COP"), "Empresa": (1000, "$940 COP"), "Pyme": (1600, "$860 COP")}
offers = []
for plan, o in CO.items():
    for k, (c, i2, a) in o.items():
        extra = []
        if k in ("msj", "tot"): extra.append(f"hasta {fe(MS[plan])} mensajes de WhatsApp al mes")
        if k in ("voz", "tot"): extra.append(f"{fe(MI[plan][0])} minutos al mes, minuto extra {MI[plan][1]}")
        offers.append({"@type": "Offer", "name": f"Pack {plan} · {NOM[k]}",
            "description": f"{NOM[k]}: ${fe(c)} COP/mes, implantación ${fe(i2)} COP, primer año ${fe(a)} COP. " + ", ".join(extra) + ". IVA incluido y sin permanencia. Api se entrega llave en mano, ya funcionando.",
            "priceCurrency": "COP",
            "priceSpecification": [
              {"@type": "PriceSpecification", "name": "Implantación", "minPrice": i2, "priceCurrency": "COP", "valueAddedTaxIncluded": True},
              {"@type": "UnitPriceSpecification", "name": "Cuota mensual", "minPrice": c, "priceCurrency": "COP", "unitCode": "MON", "valueAddedTaxIncluded": True}],
            "url": "https://www.apibusiness.app/colombia.html#packs"})
a0 = h.index('"offers":[{"@type":"Offer","name":"Pack Independiente"') + len('"offers":')
d = 0
for n in range(a0, len(h)):
    if h[n] == "[": d += 1
    elif h[n] == "]":
        d -= 1
        if d == 0: a1 = n + 1; break
h = h[:a0] + json.dumps(offers, ensure_ascii=False, separators=(",", ":")) + h[a1:]
viejo = "Independiente: $1.876.000 de implantación y $320.000/mes; Empresa: $2.970.000 y $598.000/mes; Pyme: $4.850.000 y $1.124.000/mes. Todos con IVA incluido y sin permanencia."
def linea(plan):
    o = CO[plan]; return " , ".join(f"{NOM[k]} ${fe(c)} COP/mes (implantación ${fe(i2)} COP; primer año ${fe(a)} COP)" for k, (c, i2, a) in o.items()).replace(" , ", ", ")
nuevo = ("Cada plan tiene tres opciones, siempre con el total. Independiente: " + linea("Independiente") + ". Empresa: " + linea("Empresa") + ". Pyme: " + linea("Pyme") +
  ". Todos con IVA incluido y sin permanencia. Api se entrega llave en mano, ya funcionando. No instalas ni programas nada.")
assert h.count(viejo) == 2, h.count(viejo)
h = h.replace(viejo, nuevo)
h = h.replace("ampliar cuesta $94.000 por cada 1.000", "ampliar cuesta $94.000 COP por cada 1.000")
h = h.replace("El agente de voz se añade aparte desde $395.000/mes: mira sus precios en la sección «Agente de voz» de esta página.", "Las llamadas ya están incluidas en «Solo llamadas» y «Mensajería + llamadas»; el minuto extra cuesta $980 COP, $940 COP o $860 COP según el plan.")
h = h.replace("Desde $320.000/mes (IVA incluido)", "Mensajería desde $320.000 COP/mes, con llamadas desde $715.000 COP/mes (IVA incluido)")
h = h.replace("Llave en mano desde $1.876.000 (lo dejamos listo por ti)", "Llave en mano: Api se entrega ya funcionando, sin que instales ni programes nada")
h = h.replace("Integrada en el mismo sistema (desde $395.000/mes)", "Integrada en el mismo sistema (opción «Mensajería + llamadas»)")
h = h.replace("Desde $320.000/mes, IVA incluido y sin permanencia.", "Mensajería desde $320.000 COP/mes, con llamadas desde $715.000 COP/mes, IVA incluido y sin permanencia.")
open(p, "w", encoding="utf-8", newline="").write(h.replace("\n", "\r\n") if crlf else h)

_s = open("colombia.html", encoding="utf-8", newline="").read()
_s = _s.replace('id="roiV2Fee">$320.000/mes', 'id="roiV2Fee">$320.000 COP/mes')
open("colombia.html", "w", encoding="utf-8", newline="").write(_s)

_s = open("colombia.html", encoding="utf-8", newline="").read()
for a, b in [
    ("Abajo tienes los packs, desde $320.000 al mes.", "Abajo tienes los packs: mensajería desde $320.000 COP/mes, con llamadas desde $715.000 COP/mes."),
    ('id="roiV2Uplift">+$3.450.000/mes', 'id="roiV2Uplift">+$3.450.000 COP/mes'),
    ("≈ 30 operaciones de $115.000 · total ilustrativo: $14.950.000/mes", "≈ 30 operaciones de $115.000 COP · total ilustrativo: $14.950.000 COP/mes"),
    ('id="roiV2Setup">$1.876.000 ·', 'id="roiV2Setup">$1.876.000 COP ·'),
    ("A medida ($11.280.000 – $56.400.000)", "A medida ($11.280.000 COP – $56.400.000 COP)"),
    ("$113.000 – $451.000/mes (+ IVA", "$113.000 COP – $451.000 COP/mes (+ IVA"),
    ("$564.000 – $1.692.000/mes (+ IVA)", "$564.000 COP – $1.692.000 COP/mes (+ IVA)"),
]:
    assert _s.count(a) >= 1, a
    _s = _s.replace(a, b)
import re
_m = re.search(r"money=n=>new Intl\.NumberFormat\('es-CO',\{style:'currency',currency:'COP',maximumFractionDigits:0\}\)\.format\(([^;]*?)\),safe=", _s)
assert _m, "money"
_s = _s.replace(_m.group(0), "money=n=>'$'+new Intl.NumberFormat('es-CO',{maximumFractionDigits:0}).format(" + _m.group(1) + ")+' COP',safe=")
open("colombia.html", "w", encoding="utf-8", newline="").write(_s)
