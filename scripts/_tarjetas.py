# Genera las tarjetas de planes (portada ES y Colombia). Uso interno; no se enlaza desde la web.
def f(v, co):
    s = f"{v:,}".replace(",", ".")
    return ("$" + s + " COP") if co else (s + " €")
def tarjetas(planes, datos, co, extra_min, msgs, mins, audiencias, etiquetas, ctas):
    out = []
    for idx, plan in enumerate(planes):
        o = datos[plan]
        rec = " recommended" if idx == 1 else ""
        def op(k, nombre, det):
            c, i, a = o[k]
            return ('<li class="pack-option"><strong class="pack-option-name">%s</strong>'
                    '<span class="pack-option-price">%s/mes</span>'
                    '<span class="pack-option-sub">Implantación %s · Primer año %s</span>'
                    '<span class="pack-option-det">%s</span></li>') % (nombre, f(c, co), f(i, co), f(a, co), det)
        m = f"Hasta {msgs[idx]} mensajes de WhatsApp al mes"
        v = f"{mins[idx]} minutos al mes · minuto extra {extra_min[idx]}"
        out.append(
'<article class="pack-card%s">\n<span class="pack-label">%s</span><h3>%s</h3>\n<p class="pack-audience">%s</p>\n'
'<ul class="pack-options">%s%s%s</ul>\n'
'<p class="pack-iva">IVA incluido · sin permanencia · Api se entrega llave en mano, ya funcionando. No instalas ni programas nada.</p>\n'
'<a class="pack-cta" href="%s">Consultar %s</a>\n</article>' % (
 rec, etiquetas[idx], plan, audiencias[idx],
 op("msj", "Solo mensajería", m), op("voz", "Solo llamadas", v), op("tot", "Mensajería + llamadas", m + " · " + v),
 ctas[idx], plan))
    return "\n".join(out)
