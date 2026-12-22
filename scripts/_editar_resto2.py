import re, sys
sys.path.insert(0, "scripts")
exec(open("scripts/_editar_resto.py", encoding="utf-8").read().split("aplicar(\"api-voz.js\"")[0])  # aplicar, LISTA, LLAVE, V3
def aplicar_lf(f, reglas):
    raw = open(f, encoding="utf-8", newline="").read(); crlf = "\r\n" in raw
    s = raw.replace("\r\n", "\n")
    for old, new in reglas:
        if old in s: s = s.replace(old, new)
        else: print("  (no hallado)", f, old[:70])
    if crlf: s = s.replace("\n", "\r\n")
    if s != raw: open(f, "w", encoding="utf-8", newline="").write(s); print("ok", f)

CIT_OLD = "Agenda y recordatorios están incluidos en los tres packs: Autónomo, 499 € de implantación y 85 €/mes; Empresa, 790 € y 159 €/mes; Pyme, 1.290 € y 299 €/mes. IVA incluido y sin permanencia."
CIT_NEW = "Agenda y recordatorios están incluidos en los tres planes, siempre con el total: " + LISTA + ". IVA incluido y sin permanencia. " + LLAVE
SHORT_OLD = "En APIbusiness hay tres packs, con IVA incluido y sin permanencia. Autónomo: 499 € de implantación y 85 €/mes. Empresa: 790 € y 159 €/mes. Pyme: 1.290 € y 299 €/mes."
SHORT_NEW = "En APIbusiness hay tres planes, con IVA incluido y sin permanencia, y cada uno con tres opciones, siempre con el total: " + LISTA + ". " + LLAVE
META_OLD = "Precios de Api: implantación desde 499 € y cuota desde 85 €/mes, IVA incluido y sin permanencia."
META_NEW = "Precios de Api: mensajería desde 85 €/mes, con llamadas desde 190 €/mes, IVA incluido y sin permanencia."
LEAD_OLD = "Con Api, desde 499 € de implantación y 85 €/mes, IVA incluido y sin permanencia."
LEAD_NEW = "Con Api, mensajería desde 85 €/mes y con llamadas desde 190 €/mes, IVA incluido y sin permanencia."
GEST1 = "(85 € – 299 €/mes)"; GEST1N = "(mensajería, 85 € – 299 €/mes)"
GEST2 = "la suscripción mensual parte de 85 €/mes"; GEST2N = "la suscripción mensual de solo mensajería parte de 85 €/mes (con llamadas, desde 190 €/mes)"
aplicar_lf("como-automatizar-citas-por-whatsapp.html", [(CIT_OLD, CIT_NEW)])
aplicar_lf("cuanto-cuesta-chatbot-whatsapp-pyme.html", [(META_OLD, META_NEW), (LEAD_OLD, LEAD_NEW), (SHORT_OLD, SHORT_NEW), (GEST1, GEST1N), (GEST2, GEST2N)])
aplicar_lf("llms-full.txt", [
    (CIT_OLD, CIT_NEW), (SHORT_OLD, SHORT_NEW), (GEST1, GEST1N), (GEST2, GEST2N),
    ("implantación una vez y cuota mensual, desde 499 € y 85 €/mes con IVA incluido y sin permanencia en el pack Autónomo, con hasta 1.000 mensajes estándar de WhatsApp al mes.",
     "implantación una vez y cuota mensual: mensajería desde 85 €/mes (implantación 499 €; primer año 1.519 €, hasta 1.000 mensajes estándar de WhatsApp al mes) y con llamadas desde 190 €/mes (implantación 624 €; primer año 2.904 €), con IVA incluido y sin permanencia en el plan Autónomo."),
    ("Los packs de Api parten de 499 € de implantación y 85 €/mes, IVA incluido y sin permanencia. Empresa son 790 € y 159 €/mes, y Pyme 1.290 € y 299 €/mes.",
     "Cada plan de Api tiene tres opciones, siempre con el total, IVA incluido y sin permanencia. " + LISTA + ". " + LLAVE),
    ("Planes para autónomos, empresas y pymes · desde 85 €/mes", "Planes para autónomos, empresas y pymes · mensajería desde 85 €/mes, con llamadas desde 190 €/mes"),
    ("Ejemplo gráfico del Pack Autónomo: implantación de 499 € y suscripción de 85 €/mes, IVA incluido y sin permanencia.", "Ejemplo gráfico del plan Autónomo, solo mensajería: implantación de 499 € y suscripción de 85 €/mes (primer año 1.519 €); con llamadas, 190 €/mes. IVA incluido y sin permanencia."),
])
aplicar_lf("ejemplo-pack-autonomo.svg", [
    ("INVERSIÓN DEL PACK</text>", "SOLO MENSAJERÍA · INVERSIÓN</text>") if False else ("<<nada>>", ""),
])
aplicar_lf("ejemplo-pack-autonomo.svg", [
    ('font-size="25">/ mes</text>', 'font-size="25">/ mes</text>\n<text x="120" y="1122" fill="#aeb8c4" font-family="Arial,Helvetica,sans-serif" font-size="22">Primer año: 1.519 € · con llamadas, 190 €/mes</text>'),
])
aplicar_lf("llms.txt", [
    ("- Autónomo: 499 € de implantación y suscripción de 85 €/mes; hasta 1.000 mensajes estándar de WhatsApp al mes.\n- Empresa: 790 € de implantación y suscripción de 159 €/mes; hasta 1.500 mensajes estándar de WhatsApp al mes.\n- Pyme: 1.290 € de implantación y suscripción de 299 €/mes; hasta 2.000 mensajes estándar de WhatsApp al mes.",
     "- Cada plan tiene tres opciones, siempre con el total (cuota mensual, implantación, primer año):\n- Autónomo: solo mensajería 85 €/mes (499 €; 1.519 €; hasta 1.000 mensajes); solo llamadas 105 €/mes (250 €; 1.510 €; 500 minutos, minuto extra 0,26 €); mensajería + llamadas 190 €/mes (624 €; 2.904 €).\n- Empresa: solo mensajería 159 €/mes (790 €; 2.698 €; hasta 1.500 mensajes); solo llamadas 215 €/mes (550 €; 3.130 €; 1.000 minutos, minuto extra 0,25 €); mensajería + llamadas 374 €/mes (1.065 €; 5.553 €).\n- Pyme: solo mensajería 299 €/mes (1.290 €; 4.878 €; hasta 2.000 mensajes); solo llamadas 345 €/mes (800 €; 4.940 €; 1.600 minutos, minuto extra 0,23 €); mensajería + llamadas 644 €/mes (1.690 €; 9.418 €).\n- Api se entrega llave en mano, ya funcionando: no se instala ni se programa nada."),
])
