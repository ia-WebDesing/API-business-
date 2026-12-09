/* Habla con Api: Api (el robot animado) flota abajo a la izquierda y abre un panel de conversación.
   IA_ACTIVA = false (por defecto): respuestas preparadas locales, sin servidor. Con true: IA en directo (Worker propio) y voz,
   y si algo falla se usan las respuestas locales. Orden de la voz: audio de IA (voz de Api) > mp3 local > voz del navegador > solo texto. */
(function () {
  'use strict';
  if (document.getElementById('api-voz-btn')) return;
  var miScript = document.currentScript || document.querySelector('script[src*="api-voz.js"]');
  var base = (miScript && miScript.src || '').replace(/api-voz\.js.*$/, '');
  var WA = 'https://wa.me/34685758321?text=INFO';
  var wa0 = document.querySelector('.whatsapp-float');
  if (wa0 && wa0.getAttribute('href')) WA = wa0.getAttribute('href');
  var hasPacks = !!document.getElementById('packs'), hasTel = !!document.getElementById('atencion-telefonica');
  var L = {
    wa: ['Escribir por WhatsApp', WA], demo: ['Probar la demo gratis', 'modo-de-prueba.html'],
    precios: ['Ver precios y packs', hasPacks ? '#packs' : 'index.html#packs'],
    tel: ['Atención telefónica', hasTel ? '#atencion-telefonica' : 'index.html#atencion-telefonica'],
    priv: ['Privacidad', 'privacidad.html'], faq: ['Preguntas frecuentes', 'preguntas-frecuentes.html'],
    como: ['Cómo funciona Api', 'como-funciona-api.html'], costes: ['Guía de costes', 'cuanto-cuesta-chatbot-whatsapp-pyme.html'],
    apioficial: ['API oficial o WhatsApp Business', 'api-oficial-whatsapp-o-whatsapp-business.html'],
    recep: ['Asistente o recepcionista', 'asistente-ia-o-recepcionista.html'], quepuede: ['Qué puede y qué no puede hacer', 'que-puede-y-no-puede-hacer-un-asistente-ia.html'],
    rgpd: ['RGPD y asistentes de IA', 'rgpd-asistentes-ia.html'], seo: ['Posicionamiento y redes', 'posicionamiento-y-redes.html'],
    citaswa: ['Citas por WhatsApp', 'como-automatizar-citas-por-whatsapp.html'], preparar: ['Preparar tu negocio', 'preparar-negocio-asistente-ia-whatsapp.html'],
    queinfo: ['Qué información necesita Api', 'que-informacion-necesita-un-asistente-ia.html'],
    peluq: ['Api para peluquerías y estética', 'asistente-ia-para-peluquerias-y-estetica.html'], taller: ['Api para talleres mecánicos', 'asistente-ia-para-talleres-mecanicos.html'],
    bici: ['Api para bicicletas y patinetes', 'asistente-ia-para-bicicletas-y-patinetes.html'], clinica: ['Api para clínicas', 'asistente-ia-para-clinicas.html'],
    vet: ['Api para clínicas veterinarias', 'asistente-ia-para-clinicas-veterinarias.html'], inmob: ['Api para inmobiliarias', 'asistente-ia-para-inmobiliarias.html'],
    gym: ['Api para gimnasios y entrenadores', 'asistente-ia-para-gimnasios-y-entrenadores.html']
  };

  /* ---------- Base de conocimiento ----------
     E(id, pregunta corta, palabras clave, texto (mostrado y hablado), enlaces propios, relacionadas) */
  var KB = [];
  function E(id, q, k, t, l, r) { KB.push({ id: id, q: q, k: k, t: t, l: l || [], r: r || [] }); }

  /* Ids que ya existían: textos conservados tal cual salvo «precio» */
  E('hola', '', ['hola', 'buenas', 'buenos dias', 'buenas tardes', 'buenas noches', 'saludos', 'hey', 'que tal'],
    'Hola, soy Api, tu asistente personal. En esta página encontrarás todo lo que hago por ti. Pregúntame lo que quieras.', null, ['que', 'precio', 'probar']);
  E('que', '¿Qué es Api y qué hace?', ['que es api', 'que es', 'que hace', 'para que sirve', 'quien es api', 'a que se dedica', 'quien eres', 'como te llamas', 'presentate', 'que haces', 'que es apibusiness'],
    'Api es una inteligencia artificial hecha a medida de tu negocio, con tu forma de contestar, tus precios y tu catálogo. Atiende a tus clientes por llamadas, WhatsApp, Instagram, Facebook, Telegram y correo, y tienes una app para controlarlo todo. Pruébala gratis en la demo.', [], ['cita', 'canales', 'h24']);
  E('cita', '¿Cómo contesta a un cliente que pide cita?', ['cita', 'reserva', 'reservar', 'paso a paso', 'ejemplo', 'atiende a un cliente', 'contesta a un cliente', 'como contesta', 'como responde', 'responde a un cliente'],
    'Ejemplo de una cita por WhatsApp. 1) El cliente escribe. 2) Api se presenta como asistente virtual, una IA. 3) Responde solo con el catálogo, el horario y la información que el negocio ha aprobado. 4) Ofrece huecos libres reales de la agenda. 5) Pregunta «¿Te reservo…? Responde SÍ» y solo con un sí claro crea la cita. 6) Avisa al responsable y, si el cliente lo aceptó, le envía un recordatorio.', ['citaswa'], ['agenda', 'calendar', 'nosabe']);
  E('nosabe', '¿Qué pasa si Api no sabe algo?', ['no sabe', 'no sepa', 'no entiende', 'no puede responder', 'no conoce', 'derivar', 'no tiene la respuesta', 'si no sabe', 'queja', 'se enfada', 'enfadado', 'enfadada', 'cabrea', 'reclama', 'reclamacion', 'caso especial', 'criterio'],
    'Si Api no sabe algo, no se lo inventa: lo pasa a una persona. El cliente recibe un aviso de que le atenderá alguien y el equipo recibe el aviso en la app como «cliente para atender».', ['quepuede'], ['errores', 'recep', 'desconfio']);
  E('tel', '¿Atiende llamadas de teléfono?', ['llamada', 'llamadas', 'telefono', 'telefonica', 'llamar', 'coger el telefono', 'atender el telefono', 'por telefono'],
    'Sí: atiendo las llamadas telefónicas de tu negocio, a cualquier hora. Contesto con la información y las reglas de tu negocio, aviso de que soy una IA y, si hace falta una persona, te lo paso con aviso. Mira la sección del teléfono, prueba la demo gratis o escríbenos por WhatsApp.', ['tel'], ['canales', 'h24', 'precio']);
  E('precio', '¿Cuánto cuesta?', ['precio', 'precios', 'cuesta', 'cuanto cuesta', 'cuanto vale', 'cuanto sale', 'cuanto cobrais', 'cuanto me va a costar', 'coste', 'costes', 'tarifa', 'tarifas', 'pack', 'packs', 'mensualidad', 'cuanto es', 'salir al mes', 'cuanto va a salir', 'cuanto me sale', 'al mes'],
    'Hay tres packs con IVA incluido y sin permanencia. Autónomo: 499 € de implantación + 85 €/mes. Empresa: 790 € de implantación + 159 €/mes. Pyme: 1.290 € de implantación + 299 €/mes. Cada pack cubre el coste de los mensajes estándar de WhatsApp hasta 1.000, 1.500 o 2.000 al mes.', ['precios', 'costes'], ['packs', 'permanencia', 'mensajes']);
  E('probar', '¿Puedo probarlo gratis?', ['probar', 'prueba', 'probarlo', 'demo', 'gratis', 'gratuita', 'gratuito', 'ver como funciona', 'test', 'sin registro', 'verlo funcionando', 'verlo en accion', 'ver funcionando', 'version de prueba', 'probarlo antes', 'antes de contratar', 'antes de pagar', 'probarte'],
    'Puedes probarlo gratis en la demo de la web, sin compromiso, y ver cómo contesta Api.', [], ['demopasos', 'precio', 'empezar']);
  E('persona', '¿Cómo hablo con una persona?', ['persona', 'humano', 'contratar', 'contacto', 'contactar', 'hablar con', 'comercial', 'escribir por whatsapp', 'hablar por whatsapp', 'quiero empezar', 'quiero contratar', 'quiero hablar'],
    'Para tu caso concreto o para contratar, lo mejor es hablar con una persona del equipo. Escríbenos por WhatsApp.', [], ['contacto', 'empezar', 'precio']);
  E('priv', '¿Esto es una IA en directo?', ['eres una ia', 'eres un robot', 'eres humano', 'eres una persona', 'con quien hablo', 'esto es una ia', 'en directo', 'privacidad', 'politica de privacidad', 'robot', 'inteligencia artificial'],
    'Este panel solo da respuestas preparadas, no es una IA conversando contigo en directo. El asistente que atiende a los clientes de un negocio sí es una IA y se presenta como tal. Sobre tus datos, aquí no se envía nada a ningún servidor; consulta la política de privacidad.', ['priv'], ['esia', 'rgpd', 'probar']);
  E('gastos', '¿Puedo llevar mis gastos e ingresos?', ['calculadora de gastos', 'gastos e ingresos', 'gastos', 'llevar mis cuentas', 'mis cuentas', 'contabilidad', 'ingresos y gastos', 'control de gastos', 'cuentas del negocio'],
    'Sí: la app incluye una calculadora para llevar tus gastos e ingresos de forma independiente y privada, separada de las conversaciones con tus clientes. Así ves de un vistazo cómo va tu negocio. Pruébalo gratis en la demo o escríbenos por WhatsApp.', [], ['app', 'resumenes', 'precio']);
  E('importar', '¿Puedo importar mis clientes?', ['importar clientes', 'importar mis clientes', 'importo mis clientes', 'clientes actuales', 'clientes potenciales', 'potenciales', 'cartera de clientes', 'base de clientes', 'lista de clientes', 'mis contactos', 'subir mis clientes', 'traer mis clientes'],
    'Sí: importo los clientes actuales de tu negocio y también tus clientes potenciales, y cada uno tiene su ficha con todo lo que ha escrito. Así empiezo a atenderlos desde el primer día. Pruébalo gratis en la demo o escríbenos por WhatsApp.', [], ['crm', 'app', 'empezar']);
  E('cancelaciones', '¿Y si cancelan una cita?', ['cancelan una cita', 'cancela una cita', 'cancelacion', 'cancelaciones', 'cita cancelada', 'anulan', 'huecos', 'hueco', 'rellenar huecos', 'llenar huecos', 'no se presenta', 'no vienen'],
    'Si una cita se cancela, me encargo de volver a llenar el hueco: aviso a los clientes interesados que han aceptado recibir avisos y reorganizo la agenda, y a ti te llega la notificación. Pruébalo gratis en la demo o escríbenos por WhatsApp.', [], ['agenda', 'resumenes', 'precio']);
  E('quejas', '¿Qué pasa con las quejas y casos especiales?', ['se queja', 'se quejan', 'cliente se queja', 'una reclamacion', 'avisan de una reclamacion', 'queja', 'quejas', 'reclamacion', 'reclamaciones', 'caso especial', 'casos especiales', 'cliente enfadado', 'cliente molesto', 'reclama', 'problema con un cliente'],
    'Las quejas, las reclamaciones y los casos especiales no los improviso: los paso directamente a ti, y recibes una notificación en tu app y en tu correo con todo el contexto. Tú decides cómo responder. Pruébalo gratis en la demo o escríbenos por WhatsApp.', [], ['persona', 'errores', 'app']);
  E('noent', '', [], 'No he entendido bien la pregunta. Prueba con una de las sugeridas o escríbenos por WhatsApp.', null, []);

  /* Ids nuevos (necesitan audio) */
  E('fuera', '', ['tiempo que hace', 'que tiempo hace', 'tiempo hace', 'el tiempo', 'clima', 'futbol', 'partido', 'chiste', 'chistes', 'cuentame un chiste', 'receta', 'recetas', 'politica', 'elecciones', 'bitcoin', 'criptomoneda', 'bolsa', 'horoscopo', 'pelicula', 'peliculas', 'cancion', 'canciones', 'capital de', 'noticias', 'loteria', 'tiempo hoy', 'poema', 'deberes', 'traduce esto', 'quien gano'],
    'Eso se me escapa: yo solo hablo de Api y de cómo atiende a los clientes de un negocio. Si quieres verme en acción, prueba la demo gratis o escríbenos por WhatsApp.', [], []);
  E('canales', '¿Por qué canales atiende?', ['canal', 'canales', 'instagram', 'facebook', 'telegram', 'redes sociales', 'que apps', 'messenger', 'mensajeria'],
    'Atiendo llamadas telefónicas, WhatsApp, Instagram, Facebook, Telegram y correo electrónico, a cualquier hora y todo en un mismo sitio. Concretamos contigo qué canales usas según tu pack. Pruébalo gratis en la demo o escríbenos por WhatsApp.', [], ['numero', 'h24', 'correo']);
  E('h24', '¿Atiende de noche y festivos?', ['24 7', '24h', '24 horas', 'fuera de horario', 'de noche', 'festivos', 'domingos', 'fin de semana', 'fines de semana', 'a cualquier hora', 'siempre disponible', 'vacaciones', 'cuando duermo', 'mientras duermo'],
    'Sí: respondo a cualquier hora, también de noche, domingos y festivos, con tu información, tus precios y tu tono. Aviso al cliente de que le atiende una IA y, si necesita una persona, te paso la conversación. Así no pierdes al cliente que escribe cuando tú no puedes. Pruébalo gratis en la demo o escríbenos por WhatsApp.', [], ['nosabe', 'agenda', 'precio']);
  E('numero', '¿Puedo conservar mi número de WhatsApp?', ['mi numero', 'numero de whatsapp', 'mismo numero', 'cambiar de numero', 'cambiar el numero', 'conservar', 'numero que ya conocen', 'bloquear', 'bloqueo', 'restricciones', 'baneo', 'me bloquea', 'numero personal', 'numero nuevo', 'perder mi numero'],
    'Nuestra prioridad es que conserves el número que tus clientes ya conocen. Revisamos contigo tu cuenta, los permisos y las opciones de conexión, y si usas el móvil también para lo personal, te ayudamos a separar ambos usos. Meta puede limitar cuentas por distintos motivos, así que no prometemos que nunca habrá restricciones. Revisemos tu caso por WhatsApp o prueba antes la demo gratis.', ['apioficial'], ['apioficial', 'empezar', 'rgpd']);
  E('apioficial', '¿Qué es la API oficial de WhatsApp?', ['api oficial', 'api de whatsapp', 'whatsapp business', 'business api', 'api de meta', 'whatsapp api', 'diferencia entre', 'meta'],
    'La app WhatsApp Business es la aplicación gratuita que maneja una persona. La API oficial de Meta es una conexión para que un programa autorizado, como Api, reciba y envíe mensajes siguiendo las reglas de Meta, y es la vía que usamos. Pruébalo en la demo o escríbenos por WhatsApp.', ['apioficial'], ['yatengo', 'numero', 'precio']);
  E('presupuestos', '¿Prepara presupuestos?', ['presupuesto', 'presupuestos', 'cotizacion', 'cotizar', 'precio a un cliente', 'tarifas de mis servicios'],
    'Sí: prepara y envía presupuestos con los servicios, precios y reglas que tú facilitas, y puedes mantenerlos al día enseñándole los cambios. No se inventa cifras: si el caso está incompleto o es especial, lo pasa a una persona con lo que ya ha recogido. Pruébalo gratis en la demo o pide el tuyo por WhatsApp.', [], ['talleres', 'cobros', 'nosabe']);
  E('agenda', '¿Gestiona citas, cambios y recordatorios?', ['agenda', 'recordatorio', 'recordatorios', 'recordar', 'cancelar cita', 'cancelaciones', 'cambiar cita', 'cambios de cita', 'huecos', 'hueco libre', 'no show', 'no se presentan', 'olvidan la cita', 'cancelan una cita', 'me avisa si cancelan', 'aviso de cita', 'organizar citas', 'gestionar citas', 'gestiona las citas', 'gestiona citas', 'organiza las citas', 'gestionar las citas'],
    'Con tu calendario conectado, recibe solicitudes de cita, confirma las que encajan con tu disponibilidad y tus reglas, gestiona cambios y cancelaciones, envía recordatorios y ofrece los huecos que se liberan. Agenda y recordatorios van incluidos en los tres packs. Pruébalo gratis en la demo o cuéntanos tu caso por WhatsApp.', ['citaswa'], ['calendar', 'peluq', 'cita']);
  E('calendar', '¿Se conecta con Google Calendar?', ['google calendar', 'calendar', 'calendario', 'integraciones', 'integrar', 'conectar', 'conexiones', 'otras herramientas', 'mi programa de gestion', 'programa de gestion', 'erp'],
    'Sí, la agenda puede conectarse con Google Calendar tras autorizarla y probarla. Los permisos y las reglas de uso se confirman antes de iniciar el servicio. Si usas otra herramienta, revisamos su compatibilidad antes de prometerte nada. Compruébalo en la demo o pregúntanos por WhatsApp.', [], ['agenda', 'correo', 'empezar']);
  E('audios', '¿Entiende notas de voz?', ['audio', 'audios', 'nota de voz', 'notas de voz', 'mensaje de voz', 'mensajes de voz', 'idioma', 'idiomas', 'ingles', 'extranjero', 'extranjeros', 'turistas', 'traduce', 'traduccion', 'otro idioma'],
    'Sí, entiende los mensajes de voz y responde por WhatsApp con la información de tu negocio, también en el idioma del cliente. A ti puede enviarte un resumen en español y resumir audios largos en puntos clave. Si el audio no se entiende, pasa la consulta a una persona. Pruébalo gratis en la demo o escríbenos por WhatsApp.', [], ['oyeapi', 'resumenes', 'nosabe']);
  E('correo', '¿Puede responder mis correos?', ['correo', 'correos', 'email', 'emails', 'e mail', 'gmail', 'buzon', 'correo electronico'],
    'Sí: con tu autorización y un buzón conectado, puede responder y enviar correos con la información y las reglas de tu negocio. Antes de conectarlo acordamos qué puede usar y para qué. Pruébalo gratis en la demo o escríbenos por WhatsApp.', [], ['calendar', 'resumenes', 'canales']);
  E('campanas', '¿Puedo avisar de promociones a mis clientes?', ['promocion', 'promociones', 'campana', 'campanas', 'lanzamiento', 'avisar a mis clientes', 'mensajes masivos', 'difusion', 'marketing', 'newsletter', 'novedades', 'avisos de ofertas'],
    'Con un solo comando le cuentas tu promoción o lanzamiento; te ayuda a ordenar la idea, preparar el mensaje y enviarlo a los clientes interesados por los canales configurados. En WhatsApp hace falta el consentimiento previo del cliente y en correo se respetan las normas y las bajas. Pruébalo gratis en la demo o escríbenos por WhatsApp.', ['rgpd'], ['mensajes', 'rgpd', 'agenda']);
  E('resumenes', '¿Qué resúmenes me envía?', ['resumen', 'resumenes', 'informe', 'informes', 'resumen del dia', 'tareas pendientes', 'ver de un vistazo'],
    'Te envío resúmenes diarios en la app y también por correo: citas, correos, mensajes, presupuestos y tareas pendientes. Así ves de un vistazo lo que necesita tu atención. Pruébalo gratis en la demo o escríbenos por WhatsApp.', [], ['app', 'oyeapi', 'analiza']);
  E('cobros', '¿Ayuda con cobros y facturas?', ['factura', 'facturas', 'facturacion', 'cobro', 'cobros', 'cobrar', 'pago', 'pagos', 'enlace de pago', 'enlaces de pago', 'senal', 'deposito', 'impagos'],
    'Ayuda a recordar facturas pendientes, dar seguimiento a los pagos y registrar el estado del cobro en las herramientas acordadas; la emisión de la factura se hace desde tu sistema de facturación. También puede compartir enlaces de pago y reforzar reservas pidiendo una señal. Pregúntanos por WhatsApp cómo encajaría en tu negocio.', [], ['presupuestos', 'agenda', 'resumenes']);
  E('app', '¿Qué es la app de Api?', ['app', 'aplicacion', 'en mi movil', 'avisos', 'notificaciones', 'pestanas', 'tener el control', 'controlar lo que hace', 'panel de control'],
    'Api vive en la app de tu empresa: ves las conversaciones, la agenda, los clientes y tu pack desde el móvil, y recibes avisos cuando se añade o se cancela una cita o hay un cliente esperando a una persona. Api trabaja sola las 24 horas, pero nunca sin tu control. Cada pestaña aparece según el pack contratado. Pregúntanos por WhatsApp cómo verla.', [], ['oyeapi', 'resumenes', 'crm']);
  E('oyeapi', '¿Qué es «Oye Api»?', ['oye api', 'modo asistente', 'hablar con api', 'por voz', 'asistente de voz', 'microfono', 'dictar', 'hablarle'],
    '«Oye Api» es el modo asistente: tocas a Api, hablas y te responde por voz, con el micrófono abierto solo cuando lo tocas. Puedes pedirle el resumen del día, que prepare un mensaje o apunte una cita, y nada sale sin tu confirmación con una frase o con los botones. Pregúntanos por WhatsApp cómo verlo.', [], ['app', 'resumenes', 'agenda']);
  E('aprende', '¿Cómo aprende mi negocio?', ['aprende', 'aprender', 'aprendizaje', 'entrenar', 'entrenarlo', 'ensenar', 'ensenarle', 'mi tono', 'mi forma de hablar', 'como yo', 'aprende de mi negocio', 'conoce mi negocio', 'personalizar', 'personalizado', 'a medida', 'adaptar', 'adaptarlo'],
    'Tú le enseñas una vez cómo atiendes: tus servicios, tus precios y tu forma de hablar, y a partir de ahí responde como lo harías tú. Cada vez que compartes información correcta y actualizada, amplía su conocimiento del negocio. Pruébalo con tu negocio en la demo gratis o cuéntanos tu caso por WhatsApp.', ['queinfo'], ['queinfo', 'errores', 'empezar']);
  E('empezar', '¿Cómo empiezo?', ['empezar', 'empiezo', 'comenzar', 'como contratar', 'proceso', 'puesta en marcha', 'implantar', 'contratarlo', 'como funciona', 'se instala', 'instalar', 'instalacion', 'como se activa', 'activar', 'como se usa', 'como se pone en marcha', 'pasos para empezar'],
    'Empezar es sencillo: conocemos tu negocio, diseñamos y configuramos tu asistente, conectamos solo lo que autorices y lo probamos contigo en dos rondas de revisión. Api no se pone en línea sin tu visto bueno, y te acompañamos con soporte después. Prueba antes la demo gratis o escríbenos por WhatsApp con «INFO».', ['como'], ['plazo', 'tecnico', 'queinfo']);
  E('tecnico', '¿Necesito saber de tecnología?', ['tecnologia', 'tecnico', 'tecnica', 'informatica', 'complicado', 'dificil', 'sencillo', 'facil', 'no entiendo de', 'soy mayor', 'no se de ordenadores'],
    'No. Nos cuentas cómo trabajas y qué quieres mejorar, y nosotros configuramos el asistente y lo probamos contigo. Tú solo facilitas tus servicios, tarifas, horarios, preguntas habituales y tono. Pruébalo en la demo gratis o escríbenos por WhatsApp.', ['preparar'], ['empezar', 'queinfo', 'sintiempo']);
  E('plazo', '¿Cuánto se tarda en ponerlo en marcha?', ['cuanto tarda', 'cuanto tiempo', 'plazo', 'plazos', 'cuando estara listo', 'cuanto tardais', 'semanas', 'rapido', 'urgente'],
    'No te voy a dar un plazo inventado: depende del alcance y de las herramientas que conectemos, y lo acordamos contigo antes de empezar. Lo que sí es seguro es que hay dos rondas de revisión y que Api no se pone en línea sin tu visto bueno. Pregúntanos por WhatsApp y te orientamos.', ['como'], ['empezar', 'sintiempo', 'soporte']);
  E('permanencia', '¿Hay permanencia?', ['permanencia', 'sin permanencia', 'compromiso', 'cancelar el servicio', 'cancelar la suscripcion', 'cancelar mi suscripcion', 'cancelar el contrato', 'dar de baja', 'darme de baja', 'contrato', 'iva', 'atado'],
    'No hay permanencia: los precios llevan IVA incluido y la suscripción no te ata. Pagas una implantación una sola vez, para configurar la guía de tu negocio, y una cuota mensual que mantiene Api, sus canales, el soporte y los mensajes del pack. Pruébalo gratis en la demo y decide con calma.', ['precios'], ['implantacion', 'precio', 'caro']);
  E('mensajes', '¿Qué pasa si me paso de mensajes?', ['limite de mensajes', 'mensajes incluidos', 'mensajes al mes', 'me paso', 'superar', 'bloques', '1000 mensajes', 'cuantos mensajes', 'tarifas de meta', 'coste de los mensajes', 'plantillas', 'mas mensajes'],
    'Cada pack cubre el coste de los mensajes estándar de atención por WhatsApp: hasta 1.000 al mes en Autónomo, 1.500 en Empresa y 2.000 en Pyme. Si superas el límite, puedes ampliar en bloques de 1.000 mensajes por 25 €/mes. Las campañas promocionales y otras plantillas con coste especial se informan aparte, y si Meta cambia sus tarifas te avisamos antes de aplicarlo. Consúltanos por WhatsApp qué pack encaja con tu volumen.', ['precios', 'costes'], ['packs', 'campanas', 'precio']);
  E('packs', '¿Qué pack me conviene?', ['que pack', 'cual pack', 'pack me conviene', 'que plan', 'cual elegir', 'diferencia entre packs', 'autonomo', 'pyme', 'recomendado', 'cuantos usuarios', 'cuantas personas', 'planes', 'plan', 'que me recomiendas', 'cual contratar'],
    'Autónomo es para quien lleva su negocio y atiende personalmente a sus clientes: 1 usuario y soporte en un máximo de 24 horas. Empresa es para equipos pequeños: hasta 3 usuarios, CRM ligero, agenda conectada y soporte en 12 horas. Pyme es para equipos de 10 a 15 personas: hasta 5 usuarios y atención prioritaria. Cuéntanos tu caso por WhatsApp y te orientamos.', ['precios'], ['precio', 'mensajes', 'implantacion']);
  E('implantacion', '¿Qué es la implantación?', ['implantacion', 'que incluye', 'que incluyen', 'suscripcion', 'mantenimiento', 'cuota', 'cuota mensual', 'alta inicial', 'pagar algo', 'pagar al empezar', 'pago inicial', 'pago unico', 'tengo que pagar'],
    'La implantación se paga una vez y sirve para conocer tu negocio y configurar tu guía de atención: tus servicios, procesos, tono y criterios para responder o pasar la consulta a una persona. La suscripción mantiene Api trabajando: asistente, canales, mensajes del pack, resúmenes, mantenimiento y soporte. No hay cuota de mantenimiento aparte. Pruébalo gratis o escríbenos por WhatsApp.', ['precios', 'costes'], ['permanencia', 'packs', 'empezar']);
  E('soporte', '¿Qué soporte tengo?', ['soporte', 'ayuda tecnica', 'asistencia', 'si algo falla', 'problemas', 'incidencias', 'atencion al cliente de api', 'quien me ayuda', 'acompanamiento', 'acompanais'],
    'El soporte depende del pack: respuesta en un máximo de 24 horas en Autónomo, de 12 horas en Empresa y atención prioritaria inmediata en Pyme. Además te acompañamos desde la primera conversación, y las mejoras y actualizaciones se gestionan conforme al servicio contratado. Escríbenos por WhatsApp y lo vemos.', ['precios'], ['packs', 'empezar', 'errores']);
  E('caro', 'Me parece caro, ¿merece la pena?', ['caro', 'cara', 'es mucho', 'merece la pena', 'vale la pena', 'compensa', 'rentable', 'rentabilidad', 'retorno', 'roi', 'barato', 'mas barato', 'descuento', 'rebaja', 'no puedo pagar'],
    'El precio está justificado: es una inteligencia artificial hecha a medida de tu empresa, con tu forma de contestar, tus precios y tu catálogo completo. Atiende las 24 horas por todos los canales, rellena sola los huecos de citas canceladas, pasa las quejas a una persona con aviso, te da resúmenes y sustituye horas de móvil y consultas perdidas. Precio cerrado con IVA y sin permanencia: compruébalo en la demo gratis.', ['precios'], ['calculadora', 'permanencia', 'probar']);
  E('calculadora', '¿Cuánto podría ganar con Api?', ['calculadora', 'cuanto podria ganar', 'cuanto ganare', 'cuanto puedo ganar', 'cuanto voy a ganar', 'mas ventas', 'aumentar ventas', 'vender mas', 'ingresos', 'facturacion adicional', 'beneficio', 'simular'],
    'En la portada hay una calculadora de facturación: pones tu actividad, tu facturación mensual y tu plan, y te muestra un escenario ilustrativo a partir de cifras publicadas de otros negocios. Es orientativa: ni Api ni nadie puede garantizar un resultado concreto. Pruébala y, si quieres verlo con tu caso, escríbenos por WhatsApp.', [], ['casos', 'garantia', 'precio']);
  E('garantia', '¿Me garantiza más clientes o ventas?', ['garantia', 'garantizas', 'garantizar', 'garantizado', 'seguro que funciona', 'funciona de verdad', 'resultados', 'conseguir clientes', 'mas clientes', 'captar clientes', 'prometeis', 'asegurais'],
    'No: nadie serio puede garantizar ventas, reservas ni una posición en Google. Lo que sí hago es contestar rápido a cualquier hora, ordenar tus citas y presupuestos y no dejar escapar consultas por falta de tiempo. Pruébalo gratis en la demo y comprueba tú mismo cómo responde.', ['quepuede'], ['casos', 'calculadora', 'probar']);
  E('errores', '¿Se puede equivocar?', ['equivoca', 'equivocar', 'equivocarse', 'error', 'errores', 'falla', 'mete la pata', 'inventa', 'inventarse', 'alucina', 'fiable', 'confianza', 'fiarme', 'dice algo mal'],
    'Cualquier sistema de IA puede interpretar mal un mensaje. Por eso me limito a la información aprobada, hay casos fijos de derivación a una persona y se prueban respuestas, precios y reglas antes de activar. Después conviene revisar las conversaciones de vez en cuando. Pruébame gratis con preguntas difíciles en la demo.', ['quepuede'], ['nosabe', 'desconfio', 'probar']);
  E('recep', '¿Sustituye a mi recepcionista?', ['recepcionista', 'recepcion', 'sustituir', 'sustituye', 'reemplaza', 'reemplazar', 'empleado', 'empleados', 'quitar el trabajo', 'despedir', 'contratar a alguien', 'secretaria'],
    'No hacen el mismo trabajo. La persona recibe, resuelve imprevistos, calma a un cliente enfadado y decide; yo contesto mensajes a cualquier hora, repito sin cansarme las mismas respuestas y dejo las solicitudes ordenadas. Si hoy contestas tú entre trabajo y trabajo, ahí es donde más carga te quito. Pruébalo gratis en la demo o escríbenos por WhatsApp.', ['recep'], ['nosabe', 'h24', 'precio']);
  E('sectores', '¿Sirve para mi tipo de negocio?', ['sector', 'sectores', 'mi tipo de negocio', 'tipo de negocio', 'sirve para mi', 'sirve para todos', 'para quien', 'a quien va dirigido', 'autonomos y pymes', 'pymes', 'tienda', 'comercio', 'comercios', 'restaurante', 'restaurantes', 'bar', 'cafeteria', 'libreria', 'agencia de viajes'],
    'Sí, me adapto a los servicios, las preguntas frecuentes y las reglas de cada negocio: peluquerías y estética, talleres, clínicas y veterinarias, bicicletas y patinetes, inmobiliarias, gimnasios, transporte, restaurantes y comercios. Cuéntanos tu sector y te decimos cómo lo haríamos. Prueba la demo gratis con tu negocio o escríbenos por WhatsApp.', [], ['peluq', 'talleres', 'clinica']);
  E('peluq', '¿Sirve para peluquerías y estética?', ['peluqueria', 'peluquerias', 'estetica', 'centro de estetica', 'barberia', 'barbero', 'peluquero', 'masajes', 'belleza', 'tratamientos', 'esteticista', 'salon'],
    'Sí. Con tu calendario conectado, recibe solicitudes de cita por WhatsApp, confirma las que encajan con tu disponibilidad, gestiona cambios y cancelaciones, envía recordatorios y ofrece huecos libres. Las dudas sobre tratamientos que necesitan valoración profesional las pasa a una persona del centro. Prueba la demo gratis o escríbenos por WhatsApp.', ['peluq'], ['agenda', 'talleres', 'precio']);
  E('talleres', '¿Sirve para talleres mecánicos?', ['taller', 'talleres', 'mecanico', 'mecanicos', 'coche', 'coches', 'reparacion', 'reparaciones', 'itv', 'vehiculo', 'vehiculos', 'cambio de aceite', 'neumaticos'],
    'Sí. Atiendo las consultas del cliente, recojo los datos del vehículo (matrícula o marca y modelo, kilómetros y síntoma) y preparo y envío presupuestos con las tarifas reales que apruebe el taller. Si la solicitud está incompleta o necesita ver el coche, no me invento una cifra: lo paso al equipo. Pruébalo gratis o escríbenos por WhatsApp.', ['taller'], ['presupuestos', 'bici', 'tel']);
  E('bici', '¿Y talleres de bicicletas y patinetes?', ['bicicleta', 'bicicletas', 'bici', 'bicis', 'patinete', 'patinetes', 'bicicleteria'],
    'También: atiendo consultas, organizo citas y preparo y envío presupuestos para talleres de bicicletas y patinetes. Si la consulta requiere valoración, la derivo a una persona del taller. También atiendo por teléfono las consultas sobre reparaciones y plazos. Pruébalo gratis o escríbenos por WhatsApp.', ['bici'], ['presupuestos', 'tel', 'talleres']);
  E('clinica', '¿Sirve para clínicas y consultas?', ['clinica', 'clinicas', 'consulta medica', 'medico', 'dentista', 'dental', 'doctor', 'salud', 'terapia', 'terapias', 'fisioterapia', 'farmacia', 'farmacias', 'paciente', 'pacientes', 'fisioterapeuta', 'psicologo', 'psicologa', 'nutricionista', 'podologo', 'osteopata', 'logopeda', 'terapeuta', 'diagnostico', 'consejo medico'],
    'Sí, para la parte administrativa por WhatsApp Business: horarios, dirección, cómo preparar la visita o cómo cambiar una cita, con la información que apruebe el centro. La línea es clara: no doy consejo clínico; las dudas de diagnóstico, tratamiento o salud pasan a una persona profesional. Pruébalo gratis o escríbenos por WhatsApp.', ['clinica'], ['vet', 'agenda', 'nosabe']);
  E('vet', '¿Y clínicas veterinarias?', ['veterinaria', 'veterinarias', 'veterinario', 'mascota', 'mascotas', 'perro', 'perros', 'gato', 'gatos', 'animal', 'animales', 'vacunacion'],
    'Sí: contesto lo administrativo por WhatsApp, como horarios, si se atiende sin cita, cómo pedir una vacunación o un control, o cómo cambiar una cita, con la información que apruebe la clínica. No doy consejo veterinario; lo que necesita a una persona pasa al equipo. Pruébalo gratis o escríbenos por WhatsApp.', ['vet'], ['clinica', 'agenda', 'nosabe']);
  E('inmob', '¿Y inmobiliarias?', ['inmobiliaria', 'inmobiliarias', 'piso', 'pisos', 'inmueble', 'inmuebles', 'alquiler', 'vivienda', 'viviendas', 'casa', 'agente inmobiliario', 'comprar casa', 'visitas'],
    'Sí: contesto por WhatsApp Business lo que la agencia haya aprobado, como si un inmueble sigue disponible, qué gastos tiene o cuándo se puede ver, a cualquier hora, y dejo anotado quién ha preguntado y qué quiere. Así el agente se dedica a las visitas. Pruébalo gratis o escríbenos por WhatsApp.', ['inmob'], ['h24', 'agenda', 'precio']);
  E('gym', '¿Y gimnasios y entrenadores?', ['gimnasio', 'gimnasios', 'entrenador', 'entrenadores', 'personal trainer', 'clases', 'clase de prueba', 'crossfit', 'yoga', 'pilates', 'fitness'],
    'Sí: respondo por WhatsApp a lo que más se repite, como precios, horarios, si se puede probar una clase o cómo cancelar una sesión, con la información que tú apruebes. No doy consejo de salud. Te dejo las conversaciones que necesitan a una persona. Pruébalo gratis o escríbenos por WhatsApp.', ['gym'], ['agenda', 'precio', 'nosabe']);
  E('transporte', '¿Sirve para transporte y traslados?', ['transporte', 'traslado', 'traslados', 'transfer', 'taxi', 'vtc', 'castello', 'castello connect', 'conductor', 'equipaje', 'pasajeros'],
    'Sí: con tus servicios, tarifas y condiciones como referencia, recojo los datos del viaje, preparo y envío presupuestos y ordeno las reservas y el seguimiento de consultas. Un ejemplo real es Castelló Connect Transfer, que orienta incluso sobre el vehículo según pasajeros y equipaje. Prueba la demo gratis o escríbenos por WhatsApp.', [], ['presupuestos', 'casos', 'agenda']);
  E('casos', '¿Hay resultados de otros negocios?', ['casos', 'caso real', 'casos de exito', 'ejemplos reales', 'resultados de otros', 'referencias', 'testimonios', 'quien lo usa', 'quien lo utiliza', 'cifras'],
    'En la web hay cifras publicadas por Meta o por las propias empresas, con su fuente: por ejemplo, un negocio de belleza comunicó un +200 % de crecimiento interanual en ventas, parcialmente atribuido a WhatsApp. Son resultados de otros negocios, varían según el sector y la estrategia, y no son resultados de Api. Míralos en la portada y pruébalo gratis en la demo.', [], ['calculadora', 'garantia', 'transporte']);
  E('rgpd', '¿Cumple el RGPD?', ['rgpd', 'proteccion de datos', 'lopd', 'ley de proteccion', 'datos personales', 'ley de ia', 'reglamento', 'legal', 'cumple la ley', 'seguridad', 'seguro', 'cifrado', 'cifrados', 'proteger', 'encargado del tratamiento', 'mis datos', 'datos de mis clientes', 'que pasa con los datos'],
    'El servicio opera bajo un contrato de Encargado del Tratamiento conforme al RGPD. Api se identifica como IA ante el cliente y configuramos permisos y comunicaciones según el uso acordado con cada negocio. Las obligaciones concretas dependen de tu actividad y de las herramientas conectadas, y las revisamos antes de poner el servicio en marcha. Para tu caso, escríbenos por WhatsApp.', ['rgpd'], ['esia', 'datosdemo', 'priv']);
  E('esia', '¿El cliente sabe que habla con una IA?', ['sabe que es una ia', 'cliente sabe', 'se nota que es', 'notan que', 'suena a robot', 'persona real', 'se da cuenta', 'avisa de que es una ia', 'maquina', 'sabran que', 'se enteran', 'se dan cuenta'],
    'Sí: me presento como asistente virtual, una IA, en el primer mensaje, y el cliente puede pedir hablar con una persona en cualquier momento. Así hay transparencia y tú no pierdes el trato personal cuando importa. Pruébalo en la demo o escríbenos por WhatsApp.', ['rgpd'], ['nosabe', 'rgpd', 'probar']);
  E('datosdemo', '¿Qué datos pide la demo?', ['datos de la demo', 'que datos pide', 'que datos pedis', 'guardais mis datos', 'mis preguntas', 'borrar mis datos', 'borrar datos', 'borrado', 'eliminar mis datos', 'cuando se borran', 'donde se guardan'],
    'La demo pide nombre, negocio, correo, móvil y enlaces públicos; la localidad es opcional. No guardamos tus preguntas, aunque la IA externa que las responde puede conservarlas. Si no seguimos en contacto ni hay contrato, tus datos de contacto se borran a los 3 meses, y puedes pedirnos borrarlos antes. Todo el detalle está en las preguntas frecuentes.', ['faq', 'priv'], ['rgpd', 'demopasos', 'probar']);
  E('demopasos', '¿Cómo funciona la demo?', ['como funciona la demo', 'la demo', 'modo de prueba', 'chatweb', 'probar con mi negocio', 'diez preguntas', 'cuantas preguntas'],
    'Escribes el nombre de tu empresa y tu web o redes; la IA lee tus productos, servicios y precios públicos y responde como lo haría tu propio asistente. Son hasta 10 preguntas, sin usuario ni contraseña. Es orientativa: no equivale a configurar Api para tu empresa. Pruébala ahora o escríbenos por WhatsApp.', [], ['datosdemo', 'precio', 'empezar']);
  E('seo', '¿Hacéis posicionamiento SEO y redes?', ['seo', 'sem', 'posicionamiento', 'primeros resultados', 'google', 'aparecer en google', 'anuncios', 'publicidad', 'gestion de redes', 'gestionar redes', 'community manager', 'crear mi web', 'pagina web', 'hacer una web', 'redes'],
    'Sí, como servicio aparte de los planes de Api: SEO y SEM con un plan acordado contigo, y gestión de redes sociales, que no incluye creación de contenido salvo que se contrate. No prometemos un puesto concreto en Google, porque la posición final la deciden Google y la competencia. La creación de la web se presupuesta aparte. Cuéntanos tu caso por WhatsApp.', ['seo'], ['garantia', 'precio', 'persona']);
  E('competencia', '¿En qué se diferencia de otras herramientas?', ['manychat', 'landbot', 'competencia', 'chatbot', 'chatbots', 'diferencia con', 'mejor asistente', 'alternativa', 'alternativas', 'botpress', 'otras empresas'],
    'No hay una única solución mejor para todos. Api está pensada para autónomos y pymes en España y acompaña tareas habituales como atención por mensajería, citas, presupuestos y derivación a una persona, con apoyo cercano. Otras herramientas de automatización ofrecen cosas distintas; la mejor opción depende de tus canales, integraciones y procesos. Compruébalo con la demo gratis o escríbenos por WhatsApp.', ['costes'], ['precio', 'yatengo', 'probar']);
  E('empresa', '¿Quién está detrás de APIbusiness?', ['quien esta detras', 'quienes sois', 'quien sois', 'quien os', 'que empresa', 'la empresa', 'sociedad', 'blackservice', 'domicilio', 'donde estais', 'colombia', 'espana', 'quien hay detras', 'sois de', 'de autonomos a autonomos'],
    'APIbusiness es una marca de Blackservice S.A.S., sociedad constituida en 2019 con domicilio en Bogotá (Colombia), y ofrece sus servicios a autónomos y pymes en España. Nuestro lema es «De autónomos a autónomos»: una solución independiente de IA con aplicación propia. Si quieres conocernos, escríbenos por WhatsApp.', ['faq'], ['contacto', 'rgpd', 'probar']);
  E('contacto', '¿Cómo contacto con vosotros?', ['correo de contacto', 'email de contacto', 'telefono de contacto', 'vuestro whatsapp', 'vuestro numero', 'vuestro correo', 'vuestro email', 'como os contacto', 'donde os escribo', 'info apibusiness', 'direccion', 'numero de telefono', 'vuestro telefono', 'tu telefono', 'cual es el telefono'],
    'Puedes escribirnos por WhatsApp al +34 685 75 83 21 o por correo a info@apibusiness.app. Cuéntanos qué tipo de negocio tienes y qué te gustaría organizar, y te orientamos sobre el pack adecuado. Antes puedes probar la demo gratis.', [], ['empezar', 'precio', 'empresa']);
  E('analiza', '¿Puede analizar reseñas y mi competencia?', ['resena', 'resenas', 'valoraciones', 'analiza', 'analizar', 'analisis', 'ideas para mis redes', 'mejorar mi negocio', 'sugerencias', 'mejoras'],
    'Sí: puede analizar reseñas, valoraciones, quejas y conversaciones que facilites o autorices, además de tu web, tus redes y la presencia pública de otros negocios de tu sector, para sugerir mejoras y nuevas campañas. Pregúntanos por WhatsApp cómo lo haríamos con tu negocio.', [], ['resumenes', 'campanas', 'seo']);
  E('crm', '¿Tiene CRM o ficha de clientes?', ['crm', 'ficha de cliente', 'fichas', 'base de datos de clientes', 'seguimiento de clientes', 'equipo', 'usuarios', 'varios empleados', 'trabajo en equipo'],
    'En la app tienes la ficha de cada cliente y lo que ha escrito, y el pack Empresa suma un CRM ligero y agenda conectada, según la configuración acordada. El pack Pyme añade herramientas de equipo y seguimiento según el alcance acordado. Pregúntanos por WhatsApp qué te encajaría.', ['precios'], ['packs', 'app', 'agenda']);
  E('modelo', '¿Qué tecnología de IA usáis?', ['que tecnologia', 'modelo de ia', 'modelos de ia', 'gpt', 'openai', 'que ia usais', 'que inteligencia', 'tecnologia de ia'],
    'Trabajamos con modelos de IA actualizados y los adaptamos al alcance y a la información aprobada de cada proyecto. Lo importante para ti es que respondo con tus datos y tus reglas, y que lo que no sé lo paso a una persona. Pruébalo gratis en la demo.', [], ['errores', 'rgpd', 'probar']);
  E('queinfo', '¿Qué información necesitas de mi negocio?', ['que informacion', 'que necesitas', 'que necesitais', 'que datos necesitas', 'que tengo que darte', 'que debo preparar', 'preparar mi negocio', 'formulario', 'guia de atencion', 'dar mis precios', 'que tengo que dar', 'que os doy', 'que necesito darte'],
    'Servicios, tarifas y condiciones, horarios, preguntas frecuentes y tu tono de atención, y qué consultas puede resolver Api y cuáles debe pasar a una persona. Cuanto más al día esté esa información, mejor respondo. Te acompañamos en el formulario inicial. Cuéntanos tu caso por WhatsApp.', ['queinfo', 'preparar'], ['aprende', 'empezar', 'tecnico']);
  E('gracias', '', ['gracias', 'muchas gracias', 'adios', 'hasta luego', 'vale gracias', 'perfecto', 'genial', 'estupendo'],
    'De nada. Si te queda alguna duda, pregúntame; y si quieres verme en acción, prueba la demo gratis o escríbenos por WhatsApp.', null, ['precio', 'probar', 'empezar']);
  E('pienso', '«Lo tengo que pensar»', ['lo voy a pensar', 'lo pensare', 'mas adelante', 'ahora no', 'no se si', 'tengo dudas', 'no me convence', 'no estoy seguro', 'no estoy segura', 'pensarlo'],
    'Es normal y no hay prisa: no hay permanencia y puedes probar la demo gratis con el nombre de tu negocio para ver cómo respondería. Si te queda alguna duda concreta, pregúntamela aquí o escríbenos por WhatsApp y la resolvemos.', [], ['probar', 'permanencia', 'errores']);
  E('yatengo', 'Ya uso WhatsApp Business, ¿para qué Api?', ['ya uso whatsapp business', 'ya tengo whatsapp business', 'ya tengo la app', 'me basta', 'para que necesito', 'respuestas rapidas', 'mensajes automaticos', 'ya contesto yo', 'contesto yo mismo', 'contesto yo misma'],
    'La app WhatsApp Business la maneja una persona y ofrece respuestas rápidas y mensajes automáticos sencillos. Api, a través de la API oficial de Meta, conversa, prepara presupuestos y organiza citas a cualquier hora, y te pasa lo que necesita criterio. Si hoy te basta con la app, no cambies nada; si pierdes mensajes, pruébalo gratis en la demo o escríbenos por WhatsApp.', ['apioficial'], ['apioficial', 'h24', 'precio']);
  E('pequeno', 'Mi negocio es muy pequeño', ['muy pequeno', 'soy pequeno', 'negocio pequeno', 'trabajo solo', 'trabajo sola', 'soy yo solo', 'soy yo sola', 'desde casa', 'emprendedor', 'emprendedora', 'pequeno autonomo', 'estoy empezando'],
    'Api nace para autónomos y pymes: hay un pack Autónomo para quien lleva su negocio y atiende personalmente a sus clientes, y apoyo especial al pequeño autónomo que trabaja desde casa con su catálogo de WhatsApp. Empiezas con 499 € de implantación y 85 €/mes, sin permanencia. Pruébalo gratis o cuéntanos tu caso por WhatsApp.', ['precios'], ['packs', 'permanencia', 'probar']);
  E('sintiempo', 'No tengo tiempo para configurarlo', ['no tengo tiempo', 'sin tiempo', 'mucho trabajo', 'me da pereza', 'quien lo configura', 'lo configurais vosotros', 'lo configuras tu', 'ocupado', 'ocupada'],
    'Precisamente para eso estamos: te acompañamos en todo, tú solo nos cuentas cómo trabajas y revisas el resultado en dos rondas, la primera con un formulario ya rellenado con tus datos. Api no se pone en línea sin tu visto bueno. Empieza por la demo gratis o escríbenos por WhatsApp.', ['como'], ['empezar', 'plazo', 'tecnico']);
  E('desconfio', 'No me fío de que una IA hable con mis clientes', ['no me fio', 'desconfio', 'miedo', 'riesgo', 'y si dice algo mal', 'mala imagen', 'imagen de mi negocio', 'quedar mal', 'dice tonterias', 'peligroso'],
    'Tiene sentido cuidarlo. Respondo solo con la información que has aprobado, no me invento precios ni condiciones, y lo que necesita criterio pasa a una persona con todo el contexto. Se prueba contigo en dos rondas y no se pone en línea sin tu visto bueno. Pruébalo gratis en la demo con preguntas difíciles.', ['quepuede'], ['errores', 'nosabe', 'esia']);

  var BY = {}; KB.forEach(function (e) { BY[e.id] = e; });
  /* Textos cambiados que aún no tienen mp3 regrabado: sin audio local (queda la voz del navegador) */
  var SIN_MP3 = ['hola', 'tel', 'bici', 'canales', 'que', 'caro', 'resumenes', 'competencia', 'gastos', 'importar', 'cancelaciones', 'quejas'];
  var START = ['que', 'precio', 'probar', 'cita', 'sectores', 'numero', 'nosabe', 'empezar'];

  /* ---------- Emparejamiento ---------- */
  var TYPOS = [[/\b(wasap|wassap|guasap|watsap|whatsap|whats app|wats app|wasa)\b/g, 'whatsapp'], [/\bq\b/g, 'que'], [/\bxq\b|\bporq\b/g, 'porque'], [/\bk\b/g, 'que']];
  function norm(s) {
    s = String(s || '').toLowerCase().replace(/€/g, ' euros ').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    TYPOS.forEach(function (t) { s = s.replace(t[0], t[1]); });
    return s;
  }
  function tokOk(kt, t) { return kt === t || (kt.length >= 4 && t.indexOf(kt) === 0); }
  KB.forEach(function (e) { e.kn = e.k.map(function (k) { return norm(k).split(' '); }); });
  function score(e, toks) {
    var s = 0;
    e.kn.forEach(function (kw) {
      var n = kw.length;
      for (var i = 0; i + n <= toks.length; i++) {
        var ok = true;
        for (var j = 0; j < n; j++) { if (!tokOk(kw[j], toks[i + j])) { ok = false; break; } }
        if (ok) { s += kw.join('').length + (n > 1 ? n : 0); break; }
      }
    });
    return s;
  }
  function match(q) {
    var toks = norm(q).split(' ').filter(Boolean), best = null, bs = 0;
    if (!toks.length) return null;
    KB.forEach(function (e) { if (!e.kn.length) return; var s = score(e, toks); if (s > bs) { bs = s; best = e; } });
    return bs >= 3 ? best : null;
  }

  /* ---------- Estilos ---------- */
  var css = '#api-voz-btn,#api-voz-panel{--apivoz-bg:#101722;--apivoz-bg2:#05080e;--apivoz-fg:#f8f8f6;--apivoz-muted:#c1c8d1;--apivoz-acc:var(--verde,#7ddc1f);--apivoz-acc2:var(--verde-claro,#c9f7a0);--apivoz-line:rgba(var(--verde-rgb,125,220,31),.45);--apivoz-bot:#173b78;--apivoz-focus:var(--verde-claro,#c9f7a0);font-family:inherit}' +
    '#api-voz-btn{position:fixed;left:16px;bottom:84px;z-index:41;display:block;width:120px;height:162px;padding:0;margin:0;border:0;border-radius:18px;background:none;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '#api-voz-btn .rv{--w:120px;display:block;position:relative;pointer-events:none}' +
    '#api-voz-btn::after{content:"";position:absolute;left:10%;right:10%;bottom:-4px;height:10px;border-radius:50%;background:radial-gradient(rgba(var(--verde-rgb,125,220,31),.5),transparent 70%);pointer-events:none}' +
    '#api-voz-btn .rv-bocadillo{left:0;right:auto;bottom:calc(100% - 4px);transform:none;width:max-content;max-width:min(230px,calc(100vw - 32px));text-align:left;pointer-events:none}' +
    '#api-voz-btn .rv.rv-habla .rv-bocadillo{transform:none;opacity:1}#api-voz-btn .rv-bocadillo::after{left:34px;transform:none}' +
    '#api-voz-btn[aria-expanded="true"] .rv-bocadillo{display:none}' +
    '#api-voz-panel{position:fixed;left:16px;bottom:254px;z-index:42;width:min(390px,calc(100vw - 28px));height:min(560px,calc(100dvh - 274px));display:flex;flex-direction:column;background:var(--apivoz-bg);color:var(--apivoz-fg);border:1px solid var(--apivoz-line);border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.55);overflow:hidden}' +
    '#api-voz-panel[hidden]{display:none}.apivoz-h{display:flex;align-items:center;gap:8px;padding:10px 12px;background:linear-gradient(135deg,var(--apivoz-bot),var(--apivoz-bg2));border-bottom:1px solid var(--apivoz-line)}' +
    '.apivoz-h strong{flex:1;color:var(--apivoz-acc2);font-size:1rem}.apivoz-h button,.apivoz-in button,.apivoz-sug button{font:inherit;cursor:pointer}' +
    '.apivoz-ib{min-width:40px;min-height:40px;border:1px solid var(--apivoz-line);border-radius:10px;background:transparent;color:var(--apivoz-fg)}.apivoz-ib[aria-pressed=true]{background:var(--apivoz-acc);color:var(--sobre-verde,#0e1116)}' +
    '.apivoz-note{margin:0;padding:7px 12px;font-size:.76rem;line-height:1.35;color:var(--apivoz-muted);border-bottom:1px solid var(--apivoz-line)}' +
    '.apivoz-log{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px;min-height:110px}' +
    '.apivoz-m{max-width:94%;padding:9px 12px;border-radius:12px;font-size:.9rem;line-height:1.5;white-space:pre-line}.apivoz-m.bot{align-self:flex-start;background:var(--apivoz-bg2);border:1px solid var(--apivoz-line)}.apivoz-m.me{align-self:flex-end;background:var(--apivoz-acc);color:var(--sobre-verde,#0e1116);font-weight:600}' +
    '.apivoz-m a{display:block;width:fit-content;margin:6px 0 0;color:var(--apivoz-acc2);font-weight:700}' +
    '.apivoz-sug{flex:none;display:flex;flex-wrap:wrap;gap:6px;padding:2px 12px 10px;max-height:176px;overflow:auto}.apivoz-sug:empty{display:none}.apivoz-sug button{padding:6px 10px;border:1px solid var(--apivoz-line);border-radius:999px;background:transparent;color:var(--apivoz-fg);font-size:.8rem;text-align:left}.apivoz-sug button:hover{border-color:var(--apivoz-acc2)}' +
    '.apivoz-in{display:flex;gap:6px;padding:10px 12px;border-top:1px solid var(--apivoz-line)}.apivoz-in input{flex:1;min-width:0;min-height:42px;padding:0 10px;border:1px solid var(--apivoz-line);border-radius:10px;background:var(--apivoz-bg2);color:var(--apivoz-fg);font:inherit;font-size:16px}' +
    '.apivoz-in .go{padding:0 14px;min-height:42px;border:0;border-radius:10px;background:var(--apivoz-acc);color:var(--sobre-verde,#0e1116);font-weight:800}.apivoz-in .mic[aria-pressed=true]{background:#b3261e;border-color:#b3261e;color:#fff}' +
    '.apivoz-st{flex:none;min-height:1.2em;padding:0 12px 6px;font-size:.78rem;color:var(--apivoz-acc2)}' +
    '#api-voz-btn:focus-visible,#api-voz-panel :focus-visible{outline:2px solid var(--apivoz-focus);outline-offset:2px}' +
    '@media(max-width:620px){#api-voz-btn{left:10px;bottom:80px;width:108px;height:146px}#api-voz-btn .rv{--w:108px}#api-voz-btn .rv-bocadillo{max-width:min(210px,calc(100vw - 24px));font-size:.76rem}#api-voz-btn .rv-bocadillo::after{left:26px}#api-voz-panel{left:8px;bottom:234px;width:calc(100vw - 16px);height:calc(100dvh - 252px)}}' +
    '@media(prefers-reduced-motion:no-preference){#api-voz-panel{animation:apivozIn .18s ease-out}@keyframes apivozIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}}';

  css += '#api-voz-btn .rv-salto,#api-voz-btn .rv-api{transform-origin:50% 92%}' +
    '#api-voz-btn .apivoz-nube{position:absolute;right:4px;top:2px;display:flex;gap:4px;opacity:0;transition:opacity .2s;pointer-events:none}.apivoz-nube i{width:7px;height:7px;border-radius:50%;background:var(--apivoz-acc2);display:block}' +
    '#api-voz-btn[data-estado="pensando"] .apivoz-nube{opacity:1}' +
    '.apivoz-big{flex:none;margin:0 12px 8px;min-height:56px;padding:0 12px;border:1px solid var(--apivoz-acc);border-radius:14px;background:rgba(var(--verde-rgb,125,220,31),.12);color:var(--apivoz-fg);font:inherit;font-weight:800;font-size:1rem;cursor:pointer;touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}' +
    '.apivoz-big[hidden]{display:none}.apivoz-big[aria-pressed=true]{background:var(--apivoz-acc);color:var(--sobre-verde,#0e1116)}' +
    '.apivoz-escribe{opacity:.85;font-style:italic}.apivoz-pulso{outline:2px solid var(--apivoz-acc);outline-offset:3px;border-radius:6px}' +
    '@media(prefers-reduced-motion:no-preference){' +
    '#api-voz-btn[data-estado="reposo"] .rv-api{transform:translate(calc(var(--mx,0)*4px),calc(var(--my,0)*2px)) rotate(calc(var(--mx,0)*3deg));transition:transform .25s ease-out}' +
    '#api-voz-btn[data-estado="escuchando"] .rv-api{transform:rotate(-8deg) translate(6px,-3px) scale(1.05);transition:transform .3s ease-out}' +
    '#api-voz-btn[data-estado="escuchando"]::before{content:"";position:absolute;left:8%;right:8%;top:10%;bottom:14%;border:2px solid var(--verde,#7ddc1f);border-radius:50%;animation:apivozAnillo 1.4s ease-out infinite;pointer-events:none}' +
    '@keyframes apivozAnillo{from{transform:scale(.85);opacity:.8}to{transform:scale(1.15);opacity:0}}' +
    '#api-voz-btn[data-estado="pensando"] .rv-api{animation:rvMiraLenta 2.6s ease-in-out infinite}' +
    '#api-voz-btn[data-estado="pensando"] .apivoz-nube i{animation:apivozPunto 1s ease-in-out infinite}.apivoz-nube i:nth-child(2){animation-delay:.2s!important}.apivoz-nube i:nth-child(3){animation-delay:.4s!important}' +
    '@keyframes apivozPunto{0%,100%{transform:translateY(0);opacity:.4}50%{transform:translateY(-5px);opacity:1}}' +
    '#api-voz-btn[data-estado="hablando"] .rv-api{transform:translateY(var(--g-y,0px)) rotate(var(--g-rot,0deg)) scale(var(--g-s,1))}' +
    '#api-voz-btn .rv[data-gesto="saludo"] .rv-salto{animation:apivozSaludo 1.2s ease-in-out}' +
    '#api-voz-btn .rv[data-gesto="explica"] .rv-salto{animation:rvAsiente 1.2s ease-in-out}' +
    '#api-voz-btn .rv[data-gesto="piensa"] .rv-salto{animation:rvMiraLenta 1.4s ease-in-out}' +
    '#api-voz-btn .rv[data-gesto="celebra"] .rv-salto{animation:rvSalto .75s ease 2}' +
    '#api-voz-btn .rv[data-gesto="senala-demo"] .rv-salto{animation:apivozSenala 1.4s ease-in-out}' +
    '#api-voz-btn .rv[data-gesto="niega-amable"] .rv-salto{animation:apivozNo 1.1s ease-in-out}' +
    '@keyframes apivozSaludo{0%,100%{transform:rotate(0)}20%{transform:rotate(-9deg)}40%{transform:rotate(8deg)}60%{transform:rotate(-6deg)}80%{transform:rotate(3deg)}}' +
    '@keyframes apivozSenala{0%,100%{transform:rotate(0) translate(0,0)}30%,70%{transform:rotate(9deg) translate(8px,-4px)}50%{transform:rotate(9deg) translate(11px,-6px)}}' +
    '@keyframes apivozNo{0%,100%{transform:rotate(0)}15%{transform:rotate(-7deg)}35%{transform:rotate(7deg)}55%{transform:rotate(-5deg)}75%{transform:rotate(4deg)}}' +
    '.apivoz-pulso{animation:apivozPulso 1s ease-in-out 3}@keyframes apivozPulso{0%,100%{outline-offset:3px}50%{outline-offset:7px}}}' +
    '@media(prefers-reduced-motion:reduce){#api-voz-btn[data-estado]:not([data-estado="reposo"]) .rv-fig{filter:drop-shadow(0 0 10px var(--verde,#7ddc1f))}#api-voz-btn[data-estado="escuchando"]::before{content:"";position:absolute;left:8%;right:8%;top:10%;bottom:14%;border:2px solid var(--verde,#7ddc1f);border-radius:50%;pointer-events:none}}';
  var st = document.createElement('style'); st.id = 'api-voz-style'; st.textContent = css; document.head.appendChild(st);

  /* El robot usa robot.css; si la página no lo trae, se carga aquí */
  if (!document.querySelector('link[href*="robot.css"]')) {
    var lk = document.createElement('link'); lk.rel = 'stylesheet'; lk.href = base + 'robot.css'; document.head.appendChild(lk);
  }

  function el(tag, props, kids) {
    var e = document.createElement(tag);
    for (var p in props) { if (p === 'text') e.textContent = props[p]; else e.setAttribute(p, props[p]); }
    (kids || []).forEach(function (k) { e.appendChild(k); });
    return e;
  }

  /* ---------- Ajustes: IA en directo y voz ----------
     IA_ACTIVA = false: respuestas preparadas (comportamiento de siempre). Con true, Api pregunta primero al Worker de IA
     y, si falla, tarda más de IA_TIMEOUT, el interruptor está apagado o se pasa algún límite, usa las respuestas locales sin que se note.
     window.APIVOZ_CFG = {ia:true, url:'https://…', timeout:8000} permite encenderlo en pruebas sin tocar este fichero. */
  var IA_ACTIVA = false;
  var IA_URL = 'https://webdesign-api-web.chat-b00.workers.dev'; /* Worker nuevo: aún NO desplegado; el nombre sale de su wrangler.toml */
  var IA_TIMEOUT = 8000, VOZ_TIMEOUT = 8000, ESPERA_TEXTO_VOZ = 2500;
  var CFG = window.APIVOZ_CFG || {};
  if (CFG.ia === true) IA_ACTIVA = true;
  if (typeof CFG.url === 'string' && /^https?:\/\//.test(CFG.url)) IA_URL = CFG.url.replace(/\/$/, '');
  if (CFG.timeout > 0) IA_TIMEOUT = CFG.timeout;
  if (typeof fetch !== 'function' || typeof Promise !== 'function') IA_ACTIVA = false;
  var NOTA_IA = 'Api es una inteligencia artificial y puede equivocarse. Para tu caso concreto, escríbenos por WhatsApp.';
  var NOTA_LOCAL = 'Respuestas preparadas sobre Api, no una IA en directo. Para tu caso, escríbenos por WhatsApp.';
  var reducido = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Lanzador: Api, el robot animado ---------- */
  var FRASES = ['¿Dudas? Pregúntame lo que quieras', 'Te cuento precios y planes', 'Pruébame gratis, sin registro', 'Atiendo a tus clientes las 24 horas', '¿Qué negocio tienes? Cuéntame'];
  var fig = el('span', { class: 'rv-fig' }, [el('img', { class: 'rv-api', src: base + 'marca/api3d-frente.webp', alt: '', width: '400', height: '500', decoding: 'async' })]);
  var bocad = el('span', { class: 'rv-bocadillo', text: FRASES[0] });
  var nube = el('span', { class: 'apivoz-nube', 'aria-hidden': 'true' }, [el('i'), el('i'), el('i')]);
  var rv = el('span', { class: 'rv rv-dentro', 'data-figura': 'frente', 'data-modo': 'saluda', 'data-pose': 'derecha', 'aria-hidden': 'true' }, [el('span', { class: 'rv-salto' }, [fig]), nube, bocad]);
  var btn = el('button', { id: 'api-voz-btn', type: 'button', 'data-estado': 'reposo', 'aria-label': 'Habla con Api: pregúntame lo que quieras', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-controls': 'api-voz-panel' }, [rv]);

  var spk = el('button', { type: 'button', class: 'apivoz-ib', 'aria-pressed': 'false', 'aria-label': 'Voz de Api activada. Toca para silenciar', title: 'Silenciar o activar la voz', text: '🔊' });
  var cls = el('button', { type: 'button', class: 'apivoz-ib', 'aria-label': 'Cerrar', text: '✕' });
  var nota = el('p', { class: 'apivoz-note', text: IA_ACTIVA ? NOTA_IA : NOTA_LOCAL });
  var log = el('div', { class: 'apivoz-log', 'aria-live': 'polite', 'aria-relevant': 'additions', role: 'log' });
  var sug = el('div', { class: 'apivoz-sug' });
  var status = el('div', { class: 'apivoz-st', 'aria-live': 'polite' });
  var inp = el('input', { type: 'text', 'aria-label': 'Escribe tu pregunta sobre Api', placeholder: 'O escribe tu pregunta…', maxlength: '200', autocomplete: 'off', enterkeyhint: 'send' });
  var big = el('button', { type: 'button', class: 'apivoz-big', 'aria-pressed': 'false', 'aria-label': 'Preguntar con la voz: mantén o toca para hablar' });
  var go = el('button', { type: 'submit', class: 'go', text: 'Enviar' });
  var form = el('form', { class: 'apivoz-in' }, [inp, go]);
  var panel = el('div', { id: 'api-voz-panel', role: 'dialog', 'aria-label': 'Habla con Api', tabindex: '-1', hidden: '' }, [
    el('div', { class: 'apivoz-h' }, [el('strong', { text: 'Habla con Api' }), spk, cls]),
    nota, log, sug, status, big, form]);

  /* Frases rotativas y gestos de vez en cuando */
  var fi = 0, hideT;
  function ronda() {
    if (!panel.hidden || document.hidden) return;
    fi = (fi + 1) % FRASES.length; bocad.textContent = FRASES[fi];
    rv.classList.add('rv-habla'); clearTimeout(hideT); hideT = setTimeout(function () { rv.classList.remove('rv-habla'); }, 4800);
    if (!reducido) { var g = ['rv-salta', 'rv-hola'][fi % 2]; rv.classList.add(g); setTimeout(function () { rv.classList.remove(g); }, 1300); }
  }
  setTimeout(function () { ronda(); setInterval(ronda, 9500); }, 2500);

  /* ---------- Estados y gestos del robot ----------
     reposo (flota y sigue el cursor) · escuchando (se inclina) · pensando (mirada arriba y nube) · hablando (gesticula con el audio)
     Acentos por respuesta: saludo, explica, piensa, celebra, senala-demo, niega-amable (campo gesto, validado también en el servidor). */
  var estado = 'reposo', gT = null, rafAmp = 0, analyser = null, ampBuf = null, gestoActual = '';
  var ETQ = { reposo: '', escuchando: 'Escuchando…', pensando: 'Pensando…', hablando: 'Hablando… toca para interrumpir' };
  var BIG = { reposo: '🎤 Mantén o toca para hablar', escuchando: '🎤 Escuchando… toca para enviar', pensando: 'Pensando…', hablando: 'Hablando… toca para interrumpir' };
  var GESTOS = ['saludo', 'explica', 'piensa', 'celebra', 'senala-demo', 'niega-amable'];
  function setEstado(e) {
    estado = e; btn.setAttribute('data-estado', e); status.textContent = ETQ[e]; big.textContent = BIG[e];
    big.setAttribute('aria-pressed', e === 'escuchando' ? 'true' : 'false');
    if (e === 'hablando' && !reducido) bucleAmp(); else detenerAmp();
  }
  function gesto(g) {
    if (GESTOS.indexOf(g) < 0) return;
    gestoActual = g; rv.setAttribute('data-gesto', g); clearTimeout(gT);
    gT = setTimeout(function () { rv.removeAttribute('data-gesto'); gestoActual = ''; }, g === 'celebra' ? 1800 : 1400);
  }
  function bucleAmp() {
    cancelAnimationFrame(rafAmp);
    function f() {
      var amp, t = Date.now() / 1000;
      if (analyser && ampBuf) {
        analyser.getByteTimeDomainData(ampBuf); var s = 0;
        for (var i = 0; i < ampBuf.length; i++) { var v = (ampBuf[i] - 128) / 128; s += v * v; }
        amp = Math.min(1, Math.sqrt(s / ampBuf.length) * 4);
      } else { amp = 0.4 + 0.25 * Math.sin(t * 6.1); }
      rv.style.setProperty('--g-rot', (Math.sin(t * 5.2) * amp * 6 + Math.sin(t * 2.3) * amp * 2).toFixed(2) + 'deg');
      rv.style.setProperty('--g-y', (-Math.abs(Math.sin(t * 5.2)) * amp * 6).toFixed(2) + 'px');
      rv.style.setProperty('--g-s', (1 + amp * 0.035).toFixed(3));
      rv.style.setProperty('--amp', amp.toFixed(2));
      rafAmp = requestAnimationFrame(f);
    }
    f();
  }
  function detenerAmp() { cancelAnimationFrame(rafAmp); ['--g-rot', '--g-y', '--g-s', '--amp'].forEach(function (p) { rv.style.removeProperty(p); }); }
  /* En reposo el robot sigue el cursor o el dedo */
  var movT = 0;
  window.addEventListener('pointermove', function (ev) {
    if (reducido || estado !== 'reposo' || movT) return;
    movT = requestAnimationFrame(function () {
      movT = 0; var r = rv.getBoundingClientRect(); if (!r.width) return;
      var dx = (ev.clientX - (r.left + r.width / 2)) / Math.max(window.innerWidth, 1) * 2, dy = (ev.clientY - (r.top + r.height / 2)) / Math.max(window.innerHeight, 1) * 2;
      rv.style.setProperty('--mx', Math.max(-1, Math.min(1, dx * 1.6)).toFixed(2)); rv.style.setProperty('--my', Math.max(-1, Math.min(1, dy * 1.6)).toFixed(2));
    });
  }, { passive: true });
  var POSITIVO = /\b(gracias|me gusta|me encanta|me interesa|lo quiero|genial|perfecto|estupendo|fantastico|excelente|buenisimo|me convence|vamos alla|adelante)\b/;
  var GESTO_LOCAL = { hola: 'saludo', gracias: 'celebra', probar: 'senala-demo', empezar: 'senala-demo', fuera: 'niega-amable', noent: 'niega-amable', priv: 'niega-amable', modelo: 'niega-amable', garantia: 'niega-amable', competencia: 'niega-amable' };

  /* ---------- Audio: voz de Api con efecto tipo «18 H» (Web Audio) ---------- */
  var AC = window.AudioContext || window.webkitAudioContext, ctxA = null, cadena = null, srcActual = null, audEl = null, abVoz = null, abIA = null, desbloqueado = false;
  var blobUrl = '', rutaVoz = '', llamada = 0, pet = 0, speakOn = false, iaFallos = 0, iaMuerta = false, hist = [];
  function ctxAudio() { if (!AC) return null; if (!ctxA) { try { ctxA = new AC(); } catch (e) { ctxA = null; } } return ctxA; }
  /* iOS y Safari solo dejan sonar si el audio se desbloquea dentro de un toque: se hace en el primer toque en el robot o en el micro */
  function desbloquear() {
    var c = ctxAudio();
    if (c) { try { if (c.state === 'suspended') c.resume(); var b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch (e) {} }
    if (!desbloqueado) {
      desbloqueado = true;
      try { var a = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA='); a.volume = 0; var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    }
  }
  /* Efecto: retardos de 4, 8 y 12 ms con realimentación, flanger lento por LFO, compresor y limitador. Sin Web Audio no hay efecto. */
  function montarCadena(c) {
    var ent = c.createGain(), seco = c.createGain(), mez = c.createGain();
    seco.gain.value = 0.72; ent.connect(seco); seco.connect(mez);
    [0.004, 0.008, 0.012].forEach(function (t) {
      var d = c.createDelay(0.05), fb = c.createGain(), w = c.createGain();
      d.delayTime.value = t; fb.gain.value = 0.42; w.gain.value = 0.34;
      ent.connect(d); d.connect(fb); fb.connect(d); d.connect(w); w.connect(mez);
    });
    var fl = c.createDelay(0.02), lfo = c.createOscillator(), prof = c.createGain(), flw = c.createGain();
    fl.delayTime.value = 0.003; lfo.frequency.value = 0.35; prof.gain.value = 0.0022; flw.gain.value = 0.4;
    lfo.connect(prof); prof.connect(fl.delayTime); lfo.start(); ent.connect(fl); fl.connect(flw); flw.connect(mez);
    var comp = c.createDynamicsCompressor(), lim = c.createDynamicsCompressor(), an = c.createAnalyser();
    comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
    lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    an.fftSize = 256; mez.connect(comp); comp.connect(lim); lim.connect(an); an.connect(c.destination);
    return { ent: ent, an: an };
  }
  function parar(sinEstado) {
    llamada++;
    if (abVoz) { try { abVoz.abort(); } catch (e) {} abVoz = null; }
    if (srcActual) { try { srcActual.onended = null; srcActual.stop(); } catch (e) {} srcActual = null; }
    if (audEl) { try { audEl.onended = null; audEl.pause(); } catch (e) {} audEl = null; }
    if (blobUrl) { try { URL.revokeObjectURL(blobUrl); } catch (e) {} blobUrl = ''; }
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    analyser = null; ampBuf = null;
    if (!sinEstado && estado !== 'escuchando') setEstado('reposo');
  }
  function setSpk(on) {
    speakOn = on; spk.setAttribute('aria-pressed', on ? 'true' : 'false'); spk.textContent = on ? '🔊' : '🔇';
    spk.setAttribute('aria-label', on ? 'Voz de Api activada. Toca para silenciar' : 'Voz de Api silenciada. Toca para activar');
    if (!on) parar();
  }
  setSpk(IA_ACTIVA);
  spk.addEventListener('click', function () { desbloquear(); setSpk(!speakOn); });

  /* Orden de reserva: 1) audio de IA con la voz de Api · 2) mp3 local · 3) voz del navegador (es-ES) · 4) solo texto.
     listo() se llama cuando suena la voz (o cuando se sabe que no sonará) para enseñar el texto a la vez. */
  function hablar(texto, id, token, listo) {
    var mi = ++llamada, ya = false; rutaVoz = '';
    function arranca() { if (mi !== llamada) return; if (!ya) { ya = true; setEstado('hablando'); } if (listo) { var l = listo; listo = null; l(); } }
    function termina() { if (mi !== llamada) return; if (!ya) rutaVoz = 'texto'; if (listo) { var l = listo; listo = null; l(); } setEstado('reposo'); }
    function intenta(pasos, i) {
      if (mi !== llamada) return;
      if (i >= pasos.length) { termina(); return; }
      pasos[i]().then(function () {}, function () { intenta(pasos, i + 1); });
    }
    if (!speakOn || !texto) { termina(); return; }
    var pasos = [];
    if (token && IA_ACTIVA) pasos.push(function () { return pasoIA(token, mi, arranca, termina); });
    if (id && SIN_MP3.indexOf(id) < 0) pasos.push(function () { return pasoMp3(id, mi, arranca, termina); });
    pasos.push(function () { return pasoNavegador(texto, mi, arranca, termina); });
    intenta(pasos, 0);
  }
  function pasoIA(token, mi, arranca, termina) {
    return new Promise(function (ok, ko) {
      var ab = typeof AbortController === 'function' ? new AbortController() : null, t = setTimeout(function () { if (ab) ab.abort(); }, VOZ_TIMEOUT);
      abVoz = ab;
      fetch(IA_URL + '/v1/api-web/voz', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: token }), signal: ab ? ab.signal : undefined, credentials: 'omit', cache: 'no-store' })
        .then(function (r) { if (!r.ok || !/^audio\//.test(r.headers.get('content-type') || '')) throw new Error('voz'); return r.arrayBuffer(); })
        .then(function (datos) {
          clearTimeout(t); if (mi !== llamada) { ok(); return; }
          var c = ctxAudio();
          if (c) {
            return new Promise(function (res, rej) { var p = c.decodeAudioData(datos, res, rej); if (p && p.catch) p.catch(rej); }).then(function (buf) {
              if (mi !== llamada) { ok(); return; }
              if (!cadena || cadena.c !== c) { cadena = montarCadena(c); cadena.c = c; }
              var s = c.createBufferSource(); s.buffer = buf; s.connect(cadena.ent); srcActual = s;
              analyser = cadena.an; ampBuf = new Uint8Array(analyser.fftSize);
              s.onended = function () { if (srcActual === s) srcActual = null; termina(); };
              if (c.state === 'suspended') c.resume();
              s.start(0); rutaVoz = 'ia'; arranca(); ok();
            });
          }
          var url = URL.createObjectURL(new Blob([datos], { type: 'audio/mpeg' })), a = new Audio(url); audEl = a; blobUrl = url;
          a.onended = function () { if (blobUrl === url) { URL.revokeObjectURL(url); blobUrl = ''; } termina(); };
          return a.play().then(function () { rutaVoz = 'ia-sin-efecto'; arranca(); ok(); });
        })
        .catch(function () { clearTimeout(t); ko(); });
    });
  }
  function pasoMp3(id, mi, arranca, termina) {
    return new Promise(function (ok, ko) {
      var a = new Audio(base + 'voz/api-' + id + '.mp3'), listo = false; audEl = a;
      a.addEventListener('error', function () { if (!listo) ko(); });
      a.onended = function () { termina(); };
      var p = a.play();
      if (p && p.then) p.then(function () { if (mi !== llamada) { ok(); return; } listo = true; rutaVoz = 'mp3'; arranca(); ok(); }, function () { ko(); }); else { listo = true; rutaVoz = 'mp3'; arranca(); ok(); }
    });
  }
  function textoHablado(t) { return String(t).replace(/(\d)\.(\d{3})\b/g, '$1$2').replace(/\s*\+\s*/g, ' más ').replace(/€\/mes/g, ' euros al mes').replace(/€/g, ' euros').replace(/24\/7/g, 'veinticuatro horas'); }
  function pasoNavegador(texto, mi, arranca, termina) {
    return new Promise(function (ok, ko) {
      if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== 'function') { ko(); return; }
      try {
        var u = new SpeechSynthesisUtterance(textoHablado(texto)), vs = speechSynthesis.getVoices ? speechSynthesis.getVoices() : [];
        u.lang = 'es-ES'; for (var i = 0; i < vs.length; i++) { if (/^es(-|_)ES/i.test(vs[i].lang)) { u.voice = vs[i]; break; } }
        var empezado = false;
        u.onstart = function () { empezado = true; rutaVoz = 'navegador'; arranca(); ok(); };
        u.onend = function () { termina(); }; u.onerror = function () { if (!empezado) ko(); else termina(); };
        speechSynthesis.cancel(); speechSynthesis.speak(u);
        setTimeout(function () { if (!empezado && mi === llamada) ko(); }, 1500);
      } catch (e) { ko(); }
    });
  }

  /* ---------- Conversación ---------- */
  var asked = {}, lastId = null;
  var RE_HREF = /^(https:\/\/www\.apibusiness\.app\/[A-Za-z0-9\-_\/.#?=]*|https:\/\/wa\.me\/34685758321(\?text=[A-Za-z0-9%+]*)?|\/[A-Za-z0-9\-_\/.#?=]*)$/;
  function say(text, who, links) {
    var m = el('div', { class: 'apivoz-m ' + who, text: text });
    (links || []).forEach(function (l) {
      var et, h, id = '';
      if (typeof l === 'string') { if (!L[l]) return; et = L[l][0]; h = L[l][1]; id = l; if (!(h.charAt(0) === '#' || /^https?:/.test(h))) h = base + h; }
      else { if (!l || typeof l.etiqueta !== 'string' || !RE_HREF.test(l.href || '')) return; et = l.etiqueta; h = l.href; if (h.charAt(0) === '/') h = location.origin + h; if (/wa\.me/.test(h)) id = 'wa'; if (/modo-de-prueba/.test(h)) id = 'demo'; }
      var a = el('a', { href: h, text: et });
      if (id === 'wa') { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); a.setAttribute('data-apivoz', 'wa'); }
      if (id === 'demo') a.setAttribute('data-apivoz', 'demo');
      m.appendChild(a);
    });
    log.appendChild(m); log.scrollTop = log.scrollHeight; return m;
  }
  function chips(items) {
    sug.textContent = '';
    items.forEach(function (it) {
      var b = el('button', { type: 'button', text: it.q }); b.addEventListener('click', function () { desbloquear(); ask(it.q, false, it.id); }); sug.appendChild(b);
    });
  }
  function chipsLocales(ids) { chips(ids.map(function (id) { return BY[id]; }).filter(function (e) { return e && e.q; }).map(function (e) { return { q: e.q, id: e.id }; })); }
  function nextChips(e) {
    var out = [];
    (e && e.r || []).forEach(function (id) { if (id !== e.id && !asked[id] && out.indexOf(id) < 0) out.push(id); });
    START.forEach(function (id) { if (out.length < 3 && id !== (e && e.id) && !asked[id] && out.indexOf(id) < 0) out.push(id); });
    return out.slice(0, 3);
  }
  function linksFor(e) {
    var l = e.l || [], out = [];
    l.concat(['demo', 'wa']).forEach(function (id) { if (out.indexOf(id) < 0) out.push(id); });
    return out.slice(0, 4);
  }
  function pulsarDemo(m) { var a = m && m.querySelector('a[data-apivoz="demo"]'); if (a) { a.classList.add('apivoz-pulso'); setTimeout(function () { a.classList.remove('apivoz-pulso'); }, 3200); } }
  function anota(q, t) { hist.push({ rol: 'usuario', texto: q.slice(0, 400) }); hist.push({ rol: 'api', texto: String(t).slice(0, 600) }); if (hist.length > 12) hist = hist.slice(-12); }

  /* Pregunta a la IA en directo. Devuelve la respuesta validada o null (el llamador usa entonces las respuestas locales). */
  function preguntarIA(q, mi) {
    return new Promise(function (ok) {
      var ab = typeof AbortController === 'function' ? new AbortController() : null, t = setTimeout(function () { if (ab) ab.abort(); }, IA_TIMEOUT);
      abIA = ab;
      var pagina = /^\/[A-Za-z0-9\-_\/.]*$/.test(location.pathname) ? location.pathname : '/';
      fetch(IA_URL + '/v1/api-web', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ab ? ab.signal : undefined, credentials: 'omit', cache: 'no-store',
        body: JSON.stringify({ pregunta: q.slice(0, 400), historial: hist.slice(-6), pagina: pagina }) })
        .then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }); })
        .then(function (x) {
          clearTimeout(t); var j = x.j;
          if (!x.r.ok && !(j && j.fallback)) throw new Error('http');
          if (!j || j.fallback || typeof j.texto !== 'string' || !j.texto) { if (!(j && j.fallback)) throw new Error('forma'); iaFallos = 0; ok(null); return; }
          iaFallos = 0; ok(j);
        })
        .catch(function () { clearTimeout(t); iaFallos++; if (iaFallos >= 3 && !iaMuerta) { iaMuerta = true; nota.textContent = NOTA_LOCAL; } ok(null); });
    });
  }
  var escribiendo = null;
  function indicador(on) {
    if (on && !escribiendo) { escribiendo = el('div', { class: 'apivoz-m bot apivoz-escribe', role: 'status', text: 'Api está escribiendo…' }); log.appendChild(escribiendo); log.scrollTop = log.scrollHeight; }
    if (!on && escribiendo) { escribiendo.remove(); escribiendo = null; }
  }

  function respuestaLocal(q, forceId, viaVoice) {
    var e = forceId ? BY[forceId] : match(q);
    if (!e) e = BY.noent;
    var generico = e.id === 'noent' || e.id === 'fuera';
    var m = say(e.t, 'bot', e.l === null ? [] : linksFor(e));
    asked[e.id] = 1; lastId = e.id; anota(q, e.t);
    chipsLocales(generico ? START.filter(function (id) { return !asked[id]; }).slice(0, 3) : nextChips(e));
    var g = POSITIVO.test(norm(q)) ? 'celebra' : (GESTO_LOCAL[e.id] || 'explica'); gesto(g); if (g === 'senala-demo') pulsarDemo(m);
    hablar(e.t, e.id, null, null);
  }
  function respuestaIA(j, q) {
    var enlaces = Array.isArray(j.enlaces) ? j.enlaces.slice(0, 3) : [];
    var ss = Array.isArray(j.sugerencias) ? j.sugerencias.filter(function (s) { return typeof s === 'string' && s.length >= 3; }).slice(0, 3) : [];
    var m = say(j.texto, 'bot', enlaces); hist.push({ rol: 'api', texto: String(j.texto).slice(0, 600) }); if (hist.length > 12) hist = hist.slice(-12);
    chips(ss.map(function (s) { return { q: s.slice(0, 120), id: null }; }));
    var g = POSITIVO.test(norm(q || '')) ? 'celebra' : (GESTOS.indexOf(j.gesto) >= 0 ? j.gesto : 'explica'); gesto(g); if (g === 'senala-demo') pulsarDemo(m);
  }

  function ask(q, viaVoice, hintId) {
    q = (q || '').trim(); if (!q) return;
    desbloquear(); parar(true); var mi = ++pet; if (abIA) { try { abIA.abort(); } catch (e) {} abIA = null; }
    say(q, 'me'); if (viaVoice && !speakOn) setSpk(true);
    if (IA_ACTIVA && !iaMuerta) {
      setEstado('pensando'); indicador(true);
      preguntarIA(q, mi).then(function (j) {
        if (mi !== pet) return; indicador(false);
        if (!j) { setEstado('reposo'); respuestaLocal(q, hintId, viaVoice); return; }
        var mostrado = false;
        function mostrar() { if (mostrado || mi !== pet) return; mostrado = true; hist.push({ rol: 'usuario', texto: q.slice(0, 400) }); respuestaIA(j, q); }
        if (speakOn && j.vozToken) { setTimeout(mostrar, ESPERA_TEXTO_VOZ); hablar(j.texto, null, j.vozToken, mostrar); }
        else { mostrar(); hablar(j.texto, null, null, null); }
      });
      return;
    }
    respuestaLocal(q, hintId, viaVoice);
  }
  /* Diagnóstico y pruebas */
  window.__apivoz = { kb: KB, start: START, match: function (q) { var e = match(q); return e ? e.id : 'noent'; }, speak: function (id) { hablar(BY[id] ? BY[id].t : '', id, null, null); }, setSpeak: setSpk,
    estado: function () { return estado; }, ruta: function () { return rutaVoz; }, nota: function () { return nota.textContent; }, gesto: function () { return gestoActual; }, ia: function () { return IA_ACTIVA; }, hist: function () { return hist.slice(); } };

  form.addEventListener('submit', function (e) { e.preventDefault(); var v = inp.value; inp.value = ''; ask(v, false); });

  /* ---------- Micrófono: botón grande, mantén o toca ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, downT = 0;
  function detenerEscucha(abortar) { if (rec) { try { abortar ? rec.abort() : rec.stop(); } catch (e) {} } }
  function iniciarEscucha() {
    parar(true); pet++; if (abIA) { try { abIA.abort(); } catch (e) {} abIA = null; } indicador(false);
    var r = new SR(), final = '', ultimoParcial = '', recibido = false; rec = r; r.lang = 'es-ES'; r.interimResults = true; r.maxAlternatives = 1; r.continuous = false;
    function fin(msg) { if (rec !== r) return; rec = null; setEstado('reposo'); if (msg) status.textContent = msg; }
    r.onstart = function () { setEstado('escuchando'); };
    r.onresult = function (e) {
      var parcial = ''; recibido = true;
      for (var i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) final += e.results[i][0].transcript; else parcial += e.results[i][0].transcript; }
      if (parcial) { ultimoParcial = parcial; status.textContent = 'Escuchando: ' + parcial; }
    };
    r.onerror = function (e) { recibido = true; fin(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Sin permiso de micrófono. Puedes escribir tu pregunta.' : e.error === 'no-speech' ? 'No te he oído. Prueba otra vez o escribe.' : e.error === 'aborted' ? '' : 'No se pudo usar la voz. Puedes escribir.'); };
    r.onend = function () { var t = (final || ultimoParcial).trim(); if (rec !== r) return; if (t) { rec = null; setEstado('reposo'); ask(t, true); } else fin(recibido ? '' : 'No te he oído. Prueba otra vez o escribe.'); };
    try { r.start(); } catch (e) { fin('No se pudo usar la voz. Puedes escribir.'); }
  }
  if (!SR) { big.hidden = true; } else {
    big.addEventListener('pointerdown', function (ev) {
      ev.preventDefault(); desbloquear(); downT = Date.now();
      if (rec) { detenerEscucha(false); return; }
      iniciarEscucha();
    });
    big.addEventListener('pointerup', function () { if (rec && Date.now() - downT > 700) detenerEscucha(false); });
    big.addEventListener('pointercancel', function () { detenerEscucha(false); }); /* el sistema quita el toque: se envía lo oído y no se queda escuchando */
    big.addEventListener('pointerleave', function (ev) { if (rec && ev.buttons && Date.now() - downT > 700) detenerEscucha(false); });
    big.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    big.addEventListener('click', function (ev) { if (ev.detail === 0) { desbloquear(); if (rec) detenerEscucha(false); else iniciarEscucha(); } }); /* teclado */
  }

  /* ---------- Abrir y cerrar ---------- */
  function open() {
    desbloquear(); panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); rv.classList.remove('rv-habla');
    if (!log.children.length) {
      say(BY.hola.t, 'bot', []); chipsLocales(START); gesto('saludo');
      if (IA_ACTIVA) hablar(BY.hola.t, 'hola', null, null); /* Api se presenta hablando */
    }
    if (window.matchMedia && matchMedia('(pointer: fine)').matches) { if (SR) big.focus(); else inp.focus(); } else panel.focus();
  }
  function close() {
    detenerEscucha(true); pet++; if (abIA) { try { abIA.abort(); } catch (e) {} abIA = null; } indicador(false);
    parar(); setEstado('reposo'); panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus();
  }
  btn.addEventListener('click', function () {
    desbloquear();
    if (panel.hidden) { open(); return; }
    if (estado === 'hablando' || estado === 'pensando') { pet++; if (abIA) { try { abIA.abort(); } catch (e) {} abIA = null; } indicador(false); parar(); setEstado('reposo'); return; } /* tocar a Api mientras habla la interrumpe */
    close();
  });
  cls.addEventListener('click', close);
  panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  panel.addEventListener('click', function (e) { var a = e.target && e.target.closest && e.target.closest('a[data-apivoz="demo"]'); if (a) gesto('celebra'); });
  setEstado('reposo');
  document.body.appendChild(btn); document.body.appendChild(panel);
})();
