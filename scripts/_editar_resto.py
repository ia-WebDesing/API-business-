import re
def aplicar(f, reglas):
    raw = open(f, encoding="utf-8", newline="").read(); s = raw
    for old, new in reglas:
        if old in s: s = s.replace(old, new)
        else: print("  (no hallado)", f, old[:70])
    if s != raw: open(f, "w", encoding="utf-8", newline="").write(s); print("ok", f)

LISTA = ("Autónomo: solo mensajería 85 €/mes (implantación 499 €; primer año 1.519 €), solo llamadas 105 €/mes (250 €; 1.510 €), mensajería + llamadas 190 €/mes (624 €; 2.904 €); "
         "Empresa: solo mensajería 159 €/mes (790 €; 2.698 €), solo llamadas 215 €/mes (550 €; 3.130 €), mensajería + llamadas 374 €/mes (1.065 €; 5.553 €); "
         "Pyme: solo mensajería 299 €/mes (1.290 €; 4.878 €), solo llamadas 345 €/mes (800 €; 4.940 €), mensajería + llamadas 644 €/mes (1.690 €; 9.418 €)")
LLAVE = "Api se entrega llave en mano, ya funcionando: no instalas ni programas nada."
V3 = "Autónomo: 499 € de implantación y 85 €/mes; Empresa: 790 € y 159 €/mes; Pyme: 1.290 € y 299 €/mes."

aplicar("api-voz.js", [("Empiezas desde 499 € de implantación y 85 €/mes, sin permanencia.", "Tienes tres opciones, siempre con el total: mensajería desde 85 €/mes y con llamadas desde 190 €/mes, sin permanencia.")])
aplicar("api-voz-co.js", [(m, "Tienes tres opciones, siempre con el total: mensajería desde $320.000 COP/mes y con llamadas desde $715.000 COP/mes, sin permanencia.")
    for m in re.findall(r"Empiezas desde [^.]*?, sin permanencia\.", open("api-voz-co.js", encoding="utf-8").read())])
aplicar("asistente-ia-o-recepcionista.html", [("desde 499 € y 85 €/mes con IVA incluido y sin permanencia en el pack Autónomo, con hasta 1.000 mensajes estándar de WhatsApp al mes.",
    "mensajería desde 85 €/mes (implantación 499 €; primer año 1.519 €, hasta 1.000 mensajes estándar de WhatsApp al mes) y con llamadas desde 190 €/mes (implantación 624 €; primer año 2.904 €), con IVA incluido y sin permanencia en el plan Autónomo.")])
aplicar("como-automatizar-citas-por-whatsapp.html", [("los tres packs: " + V3 + " IVA incluido y sin permanencia.", "los tres planes, siempre con el total. " + LISTA + ". IVA incluido y sin permanencia. " + LLAVE)])
aplicar("que-puede-y-no-puede-hacer-un-asistente-ia.html", [("Los packs de Api parten de 499 € de implantación y 85 €/mes, IVA incluido y sin permanencia. Empresa son 790 € y 159 €/mes, y Pyme 1.290 € y 299 €/mes.",
    "Cada plan de Api tiene tres opciones, siempre con el total, IVA incluido y sin permanencia. " + LISTA + ". " + LLAVE)])
aplicar("mas-funciones-de-api.html", [
    ("Planes para autónomos, empresas y pymes · desde 85 €/mes", "Planes para autónomos, empresas y pymes · mensajería desde 85 €/mes, con llamadas desde 190 €/mes"),
    ("Ejemplo gráfico del Pack Autónomo: implantación de 499 € y suscripción de 85 €/mes, IVA incluido y sin permanencia.", "Ejemplo gráfico del plan Autónomo, solo mensajería: implantación de 499 € y suscripción de 85 €/mes (primer año 1.519 €); con llamadas, 190 €/mes. IVA incluido y sin permanencia."),
    (V3 + " Los precios incluyen IVA y no tienen permanencia.", "Cada plan tiene tres opciones, siempre con el total: " + LISTA + ". Los precios incluyen IVA y no tienen permanencia."),
])
aplicar("ejemplo-pack-autonomo.svg", [
    ("INVERSIÓN DEL PACK</text>", "SOLO MENSAJERÍA · INVERSIÓN</text>"),
    ('font-weight="700">85 €</text>\n<text x="310" y="1074" fill="#aeb8c4" font-family="Arial,Helvetica,sans-serif" font-size="25">/ mes</text>',
     'font-weight="700">85 €</text>\n<text x="310" y="1074" fill="#aeb8c4" font-family="Arial,Helvetica,sans-serif" font-size="25">/ mes</text>\n<text x="120" y="1122" fill="#aeb8c4" font-family="Arial,Helvetica,sans-serif" font-size="22">Primer año: 1.519 € · con llamadas, 190 €/mes</text>'),
])
aplicar("llms.txt", [
    ("- Autónomo: 499 € de implantación y suscripción de 85 €/mes; hasta 1.000 mensajes estándar de WhatsApp al mes.\n- Empresa: 790 € de implantación y suscripción de 159 €/mes; hasta 1.500 mensajes estándar de WhatsApp al mes.\n- Pyme: 1.290 € de implantación y suscripción de 299 €/mes; hasta 2.000 mensajes estándar de WhatsApp al mes.",
     "- Cada plan tiene tres opciones, siempre con el total (cuota mensual, implantación, primer año):\n- Autónomo: solo mensajería 85 €/mes (499 €; 1.519 €; hasta 1.000 mensajes); solo llamadas 105 €/mes (250 €; 1.510 €; 500 minutos, minuto extra 0,26 €); mensajería + llamadas 190 €/mes (624 €; 2.904 €).\n- Empresa: solo mensajería 159 €/mes (790 €; 2.698 €; hasta 1.500 mensajes); solo llamadas 215 €/mes (550 €; 3.130 €; 1.000 minutos, minuto extra 0,25 €); mensajería + llamadas 374 €/mes (1.065 €; 5.553 €).\n- Pyme: solo mensajería 299 €/mes (1.290 €; 4.878 €; hasta 2.000 mensajes); solo llamadas 345 €/mes (800 €; 4.940 €; 1.600 minutos, minuto extra 0,23 €); mensajería + llamadas 644 €/mes (1.690 €; 9.418 €).\n- Api se entrega llave en mano, ya funcionando: no se instala ni se programa nada."),
])
raw = open("llms.txt", encoding="utf-8", newline="").read()
a = raw.find("## Agente de voz (llamadas)")
if a >= 0:
    b = raw.find("\n## ", a + 5)
    nuevo = "## Agente de voz (llamadas)\n- Las llamadas se contratan solas o junto a la mensajería; los precios totales de cada opción están en «Planes y precios».\n- Precios con IVA incluido.\n"
    raw = raw[:a] + nuevo + (raw[b:] if b >= 0 else "")
    open("llms.txt", "w", encoding="utf-8", newline="").write(raw); print("ok llms.txt voz")

# tarjetas de plan de como-funciona-api.html
def tarjeta(plan, msj, imp, ano, voz, impv, anov, tot, impt, anot):
    return (f'<div class="plan-setup">{msj} €/mes</div><div class="plan-monthly">solo mensajería · implantación {imp} €, primer año {ano} €</div>'
            f'<ul><li>Solo llamadas: {voz} €/mes (implantación {impv} €; primer año {anov} €).</li><li>Mensajería + llamadas: {tot} €/mes (implantación {impt} €; primer año {anot} €).</li>')
reg = []
for imp_old, mon_old, args, m in (("499 €", "85 €/mes", ("85","499","1.519","105","250","1.510","190","624","2.904"), "Hasta 1.000 mensajes estándar de WhatsApp al mes."),
                                   ("790 €", "159 €/mes", ("159","790","2.698","215","550","3.130","374","1.065","5.553"), "Hasta 1.500 mensajes estándar de WhatsApp al mes."),
                                   ("1.290 €", "299 €/mes", ("299","1.290","4.878","345","800","4.940","644","1.690","9.418"), "Hasta 2.000 mensajes estándar de WhatsApp al mes.")):
    reg.append((f'<div class="plan-setup">{imp_old}</div><div class="plan-monthly">implantación · + {mon_old}</div><ul><li>{m}</li>',
                tarjeta(None, *args) + f'<li>{m}</li>'))
aplicar("como-funciona-api.html", reg)
