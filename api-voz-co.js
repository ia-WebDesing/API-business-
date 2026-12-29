/* Habla con Api: Api (el robot, en 3D si el equipo lo aguanta y si no en 2D animado) flota abajo a la izquierda. Al tocarlo se abre el MODO ASISTENTE
   a pantalla completa: Api se presenta hablando y conversa por voz sin manos (escuchar -> pensar -> hablar -> escuchar), sin chat ni menús.
   La respuesta no se escribe en pantalla: solo 1-2 botones de acción y, a petición, subtítulos («Ver texto»). A Api solo se le habla: sin micrófono o sin permiso, explica cómo activarlo y ofrece la demo y WhatsApp, que es donde se escribe.
   IA_ACTIVA = false (por defecto): respuestas preparadas locales con su mp3, sin servidor. Con true: IA en directo (Worker propio) y voz,
   y si algo falla se usan las respuestas locales. Orden de la voz: audio de IA (voz de Api) > mp3 local > voz del navegador > solo texto. */
(function () {
  'use strict';
  /* Si pais.js falta o falla, no se deja la pregunta sin respuesta */
  function paisActual() { try { return window.apiPais() === 'ES' ? 'ES' : 'CO'; } catch (e) { return 'CO'; } }
  if (document.getElementById('api-voz-btn')) return;
  var miScript = document.currentScript || document.querySelector('script[src*="api-voz-co.js"]');
  var base = (miScript && miScript.src || '').replace(/api-voz-co\.js.*$/, '');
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
    '¡Hola! ¡Qué alegría verte! Soy Api, tu asistente. Es muy fácil: háblame y pregúntame qué hago por tu negocio, cuánto cuesta o cómo probarlo. Y cuando quieras otra cosa, tócame y dime. ¡Venga, empezamos!', null, ['que', 'precio', 'probar']);
  E('que', '¿Qué es Api y qué hace?', ['que es api', 'que es', 'que hace', 'para que sirve', 'quien es api', 'a que se dedica', 'quien eres', 'como te llamas', 'presentate', 'que haces', 'que es apibusiness'],
    'Api es una inteligencia artificial hecha a medida de tu negocio, con tu forma de contestar, tus precios y tu catálogo. Atiende a tus clientes por llamadas, WhatsApp, Instagram, Facebook, Telegram y correo, y tienes una app para controlarlo todo. Pruébala gratis en la demo.', [], ['cita', 'canales', 'h24']);
  E('cita', '¿Cómo contesta a un cliente que pide cita?', ['cita', 'reserva', 'reservar', 'paso a paso', 'ejemplo', 'atiende a un cliente', 'contesta a un cliente', 'como contesta', 'como responde', 'responde a un cliente'],
    'Ejemplo de una cita por WhatsApp. 1) El cliente escribe. 2) Api se presenta como asistente virtual, una IA. 3) Responde solo con el catálogo, el horario y la información que el negocio ha aprobado. 4) Ofrece huecos libres reales de la agenda. 5) Pregunta «¿Te reservo…? Responde SÍ» y solo con un sí claro crea la cita. 6) Avisa al responsable y, si el cliente lo aceptó, le envía un recordatorio.', ['citaswa'], ['agenda', 'calendar', 'nosabe']);
  E('nosabe', '¿Qué pasa si Api no sabe algo?', ['no sabe', 'no sepa', 'no entiende', 'no puede responder', 'no conoce', 'derivar', 'no tiene la respuesta', 'si no sabe', 'queja', 'se enfada', 'enfadado', 'enfadada', 'cabrea', 'reclama', 'reclamacion', 'caso especial', 'criterio'],
    'Si Api no sabe algo, no se lo inventa: lo pasa a una persona. El cliente recibe un aviso de que le atenderá alguien y el equipo recibe el aviso en la app como «cliente para atender».', ['quepuede'], ['errores', 'recep', 'desconfio']);
  E('tel', '¿Atiende llamadas de teléfono?', ['llamada', 'llamadas', 'telefono', 'telefonica', 'llamar', 'coger el telefono', 'atender el telefono', 'por telefono'],
    'Sí: atiendo las llamadas telefónicas de tu negocio, a cualquier hora. Contesto con la información y las reglas de tu negocio, aviso de que soy una IA y, si hace falta una persona, te lo paso con aviso. Hay tres opciones, siempre con el total: solo llamadas, Independiente $395.000 COP/mes (implantación $940.000 COP; primer año $5.680.000 COP (sin extras)), Empresa $808.000 COP/mes ($2.068.000 COP; $11.764.000 COP), Pyme $1.297.000 COP/mes ($3.008.000 COP; $18.572.000 COP), con 500, 1.000 o 1.600 minutos al mes; o mensajería + llamadas, Independiente $715.000 COP/mes ($2.346.000 COP; $10.926.000 COP), Empresa $1.406.000 COP/mes ($4.004.000 COP; $20.876.000 COP), Pyme $2.421.000 COP/mes ($6.354.000 COP; $35.406.000 COP). Te lo entregamos funcionando. Tú no instalas nada. Mira la sección del teléfono o escríbenos por WhatsApp.', ['tel'], ['canales', 'h24', 'precio']);
  E('precio', '¿Cuánto cuesta?', ['precio', 'precios', 'cuesta', 'cuanto cuesta', 'cuanto vale', 'cuanto sale', 'cuanto cobrais', 'cuanto me va a costar', 'coste', 'costes', 'tarifa', 'tarifas', 'pack', 'packs', 'mensualidad', 'cuanto es', 'salir al mes', 'cuanto va a salir', 'cuanto me sale', 'al mes'],
    'Todo con IVA incluido y sin permanencia. Cada plan tiene tres opciones, siempre con el total: Independiente: solo mensajería $320.000 COP/mes (implantación $1.876.000 COP; primer año $5.716.000 COP (sin extras), hasta 1.000 mensajes), solo llamadas $395.000 COP/mes ($940.000 COP; $5.680.000 COP, 500 minutos), mensajería + llamadas $715.000 COP/mes ($2.346.000 COP; $10.926.000 COP); Empresa: solo mensajería $598.000 COP/mes (implantación $2.970.000 COP; primer año $10.146.000 COP (sin extras), hasta 1.500 mensajes), solo llamadas $808.000 COP/mes ($2.068.000 COP; $11.764.000 COP, 1.000 minutos), mensajería + llamadas $1.406.000 COP/mes ($4.004.000 COP; $20.876.000 COP); Pyme: solo mensajería $1.124.000 COP/mes (implantación $4.850.000 COP; primer año $18.338.000 COP (sin extras), hasta 2.000 mensajes), solo llamadas $1.297.000 COP/mes ($3.008.000 COP; $18.572.000 COP, 1.600 minutos), mensajería + llamadas $2.421.000 COP/mes ($6.354.000 COP; $35.406.000 COP). Te lo entregamos funcionando. Tú no instalas nada.', ['precios', 'costes'], ['packs', 'permanencia', 'mensajes']);
  E('probar', '¿Puedo probarlo gratis?', ['probar', 'prueba', 'probarlo', 'demo', 'gratis', 'gratuita', 'gratuito', 'ver como funciona', 'test', 'sin registro', 'verlo funcionando', 'verlo en accion', 'ver funcionando', 'version de prueba', 'probarlo antes', 'antes de contratar', 'antes de pagar', 'probarte'],
    'Puedes probarlo gratis en la demo de la web, sin compromiso, y ver cómo contesta Api.', [], ['demopasos', 'precio', 'empezar']);
  E('persona', '¿Cómo hablo con una persona?', ['persona', 'humano', 'contratar', 'contacto', 'contactar', 'hablar con', 'comercial', 'escribir por whatsapp', 'hablar por whatsapp', 'quiero empezar', 'quiero contratar', 'quiero hablar'],
    'Para tu caso concreto o para contratar, lo mejor es hablar con una persona del equipo. Escríbenos por WhatsApp.', [], ['contacto', 'empezar', 'precio']);
  E('priv', '¿Eres una IA?', ['eres una ia', 'eres un robot', 'eres humano', 'eres una persona', 'con quien hablo', 'esto es una ia', 'en directo', 'robot', 'inteligencia artificial'],
    'Sí: soy Api, una inteligencia artificial de APIbusiness, no una persona. Puedo equivocarme. Si prefieres hablar con alguien del equipo, escríbenos por WhatsApp.', ['priv'], ['voz', 'rgpd', 'probar']);
  E('voz', '¿Qué hacéis con mi voz?', ['mi voz', 'la voz', 'me grabas', 'me escuchas', 'grabais', 'privacidad', 'politica de privacidad'],
    'El micrófono solo se abre cuando me tocas. Tu voz la pasa a texto el dictado de tu navegador o, en iPhone y iPad, nuestro servidor, que no guarda el audio. Las preguntas las responde una inteligencia artificial externa, que puede conservarlas: no me digas datos personales. Más detalle en privacidad.', ['priv'], ['rgpd', 'probar']);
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
  E('numero', '¿Puedo conservar mi número de WhatsApp?', ['mi numero', 'numero de whatsapp', 'mismo numero', 'cambiar de numero', 'cambiar el numero', 'conservar', 'numero que ya conocen', 'numero personal', 'numero nuevo', 'perder mi numero'],
    'Nuestra prioridad es que conserves el número que tus clientes ya conocen. Revisamos contigo tu cuenta, los permisos y las opciones de conexión, y si usas el móvil también para lo personal, te ayudamos a separar ambos usos. Meta puede limitar cuentas por distintos motivos, así que no prometemos que nunca habrá restricciones. Revisemos tu caso por WhatsApp o prueba antes la demo gratis.', ['apioficial'], ['apioficial', 'empezar', 'rgpd']);
  E('apioficial', '¿Qué es la API oficial de WhatsApp?', ['api oficial', 'api de whatsapp', 'whatsapp business', 'business api', 'api de meta', 'whatsapp api', 'diferencia entre', 'meta'],
    'La app WhatsApp Business es la aplicación gratuita que maneja una persona. La API oficial de Meta es una conexión para que un programa autorizado, como Api, reciba y envíe mensajes siguiendo las reglas de Meta, y es la vía que usamos. Pruébalo en la demo o escríbenos por WhatsApp.', ['apioficial'], ['yatengo', 'numero', 'precio']);
  E('verificado', '¿Qué significa que seáis un negocio verificado por Meta?', ['negocio verificado', 'empresa verificada', 'verificado', 'verificada', 'verificacion de meta', 'verificacion del negocio', 'verificacion de empresa'],
    'Significa que Meta ha comprobado los datos de nuestra empresa en su proceso de verificación del negocio. Es una comprobación de la empresa, no una valoración del servicio por parte de Meta.', ['apioficial'], ['ganoapi', 'bloqueo', 'apioficial']);
  E('ganoapi', '¿Qué gano con la API oficial de WhatsApp?', ['gano con la api', 'gano con la oficial', 'gano con la conexion', 'conexion oficial', 'ventaja de la api', 'ventajas de la api', 'ventajas tiene la api', 'beneficios de la api', 'por que la api', 'por que usar la api', 'que aporta la api'],
    'Tu WhatsApp funciona por la vía que ofrece Meta, sin aplicaciones no oficiales, que pueden acabar en bloqueo. Y las reglas son claras: permiso del cliente para escribirle y plantillas aprobadas pasadas 24 horas desde su último mensaje.', ['apioficial'], ['bloqueo', 'verificado', 'apioficial']);
  E('bloqueo', '¿Me pueden bloquear el número?', ['bloquea', 'bloqueo', 'me pueden bloquear', 'bloquear el numero', 'bloquear mi numero', 'restricciones', 'baneo', 'banea'],
    'La vía oficial evita el riesgo de las aplicaciones no oficiales, pero no elimina los límites. Meta puede limitar o bloquear por incumplimientos o quejas, así que se escribe solo a quien dio permiso.', ['apioficial'], ['ganoapi', 'numero', 'apioficial']);
  E('presupuestos', '¿Prepara presupuestos?', ['presupuesto', 'presupuestos', 'cotizacion', 'cotizar', 'precio a un cliente', 'tarifas de mis servicios'],
    'Sí: prepara y envía presupuestos con los servicios, precios y reglas que tú facilitas, y puedes mantenerlos al día enseñándole los cambios. No se inventa cifras: si el caso está incompleto o es especial, lo pasa a una persona con lo que ya ha recogido. Pruébalo gratis en la demo o pide el tuyo por WhatsApp.', [], ['talleres', 'cobros', 'nosabe']);
  E('agenda', '¿Gestiona citas, cambios y recordatorios?', ['agenda', 'recordatorio', 'recordatorios', 'recordar', 'cancelar cita', 'cancelaciones', 'cambiar cita', 'cambios de cita', 'huecos', 'hueco libre', 'no show', 'no se presentan', 'olvidan la cita', 'cancelan una cita', 'me avisa si cancelan', 'aviso de cita', 'organizar citas', 'gestionar citas', 'gestiona las citas', 'gestiona citas', 'organiza las citas', 'gestionar las citas'],
    'Con su agenda propia, recibe solicitudes de cita, confirma las que encajan con su disponibilidad y sus reglas, gestiona cambios y cancelaciones, envía recordatorios y ofrece los huecos que se liberan. La agenda propia con citas, cambios y recordatorios, la ficha de clientes (CRM) y la importación de clientes van incluidas en los tres packs; la agenda se conecta con Google Calendar. Pruébelo gratis en la demo o cuéntenos su caso por WhatsApp.', ['citaswa'], ['calendar', 'peluq', 'cita']);
  E('calendar', '¿Se conecta con Google Calendar?', ['google calendar', 'calendar', 'calendario', 'integraciones', 'integrar', 'conectar', 'conexiones', 'otras herramientas', 'mi programa de gestion', 'programa de gestion', 'erp'],
    'La agenda propia con citas, cambios y recordatorios va incluida en los tres packs y se conecta con Google Calendar. Los permisos y las reglas de uso se confirman antes de iniciar el servicio. Si usa otra herramienta, revisamos su compatibilidad antes de prometerle nada. Compruébelo en la demo o pregúntenos por WhatsApp.', [], ['agenda', 'correo', 'empezar']);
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
    'Cada pack cubre el coste de los mensajes estándar de atención por WhatsApp: hasta 1.000 al mes en Independiente, 1.500 en Empresa y 2.000 en Pyme. Si superas el límite, puedes ampliar en bloques de 1.000 mensajes por 94.000 pesos/mes. Las campañas promocionales y otras plantillas con coste especial se informan aparte, y si Meta cambia sus tarifas te avisamos antes de aplicarlo. Consúltanos por WhatsApp qué pack encaja con tu volumen.', ['precios', 'costes'], ['packs', 'campanas', 'precio']);
  E('packs', '¿Qué pack me conviene?', ['que pack', 'cual pack', 'pack me conviene', 'que plan', 'cual elegir', 'diferencia entre packs', 'autonomo', 'pyme', 'recomendado', 'cuantos usuarios', 'cuantas personas', 'planes', 'plan', 'que me recomiendas', 'cual contratar'],
    'La diferencia entre packs está primero en los mensajes y los minutos al mes que elijas, y en los tres van la agenda propia, con citas, cambios y recordatorios (y se conecta con Google Calendar), la ficha de clientes (CRM) y la importación de clientes. Independiente es para quien lleva su negocio y atiende personalmente a sus clientes: 1 usuario y soporte en un máximo de 24 horas. Empresa es para equipos pequeños: hasta 3 usuarios y soporte en 12 horas. Pyme es para equipos de 10 a 15 personas: hasta 5 usuarios y atención prioritaria. Cuéntanos tu caso por WhatsApp y te orientamos.', ['precios'], ['precio', 'mensajes', 'implantacion']);
  E('implantacion', '¿Qué es la implantación?', ['implantacion', 'que incluye', 'que incluyen', 'suscripcion', 'mantenimiento', 'cuota', 'cuota mensual', 'alta inicial', 'pagar algo', 'pagar al empezar', 'pago inicial', 'pago unico', 'tengo que pagar'],
    'La implantación se paga una vez y sirve para conocer tu negocio y configurar tu guía de atención: tus servicios, procesos, tono y criterios para responder o pasar la consulta a una persona. La suscripción mantiene Api trabajando: asistente, canales, mensajes del pack, resúmenes, mantenimiento y soporte. No hay cuota de mantenimiento aparte. Pruébalo gratis o escríbenos por WhatsApp.', ['precios', 'costes'], ['permanencia', 'packs', 'empezar']);
  E('soporte', '¿Qué soporte tengo?', ['soporte', 'ayuda tecnica', 'asistencia', 'si algo falla', 'problemas', 'incidencias', 'atencion al cliente de api', 'quien me ayuda', 'acompanamiento', 'acompanais'],
    'El soporte depende del pack: respuesta en un máximo de 24 horas en Independiente, de 12 horas en Empresa y atención prioritaria inmediata en Pyme. Además te acompañamos desde la primera conversación, y las mejoras y actualizaciones se gestionan conforme al servicio contratado. Escríbenos por WhatsApp y lo vemos.', ['precios'], ['packs', 'empezar', 'errores']);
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
    'Sí. Con su agenda propia, recibe solicitudes de cita por WhatsApp, confirma las que encajan con su disponibilidad, gestiona cambios y cancelaciones, envía recordatorios y ofrece huecos libres. Las dudas sobre tratamientos que necesitan valoración profesional las pasa a una persona del centro. Pruebe la demo gratis o escríbanos por WhatsApp.', ['peluq'], ['agenda', 'talleres', 'precio']);
  E('talleres', '¿Sirve para talleres mecánicos?', ['taller', 'talleres', 'mecanico', 'mecanicos', 'coche', 'coches', 'reparacion', 'reparaciones', 'itv', 'vehiculo', 'vehiculos', 'cambio de aceite', 'neumaticos'],
    'Sí. Atiendo las consultas del cliente, recojo los datos del vehículo (matrícula o marca y modelo, kilómetros y síntoma) y preparo y envío presupuestos con las tarifas reales que apruebe el taller. Si la solicitud está incompleta o necesita ver el carro, no me invento una cifra: lo paso al equipo. Pruébalo gratis o escríbenos por WhatsApp.', ['taller'], ['presupuestos', 'bici', 'tel']);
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
  E('competencia', '¿En qué se diferencia de otras herramientas?', ['competencia', 'chatbot', 'chatbots', 'diferencia con', 'mejor asistente', 'alternativa', 'alternativas', 'otras empresas'],
    'No hay una única solución mejor para todos. Api está pensada para independientes y pymes y acompaña tareas habituales como atención por mensajería, citas, presupuestos y derivación a una persona, con apoyo cercano. Otras herramientas de automatización ofrecen cosas distintas; la mejor opción depende de tus canales, integraciones y procesos. Compruébalo con la demo gratis o escríbenos por WhatsApp.', ['costes'], ['precio', 'yatengo', 'probar']);
  E('empresa', '¿Quién está detrás de APIbusiness?', ['quien esta detras', 'quienes sois', 'quien sois', 'quien os', 'que empresa', 'la empresa', 'sociedad', 'blackservice', 'domicilio', 'donde estais', 'colombia', 'espana', 'quien hay detras', 'sois de', 'de autonomos a autonomos'],
    'APIbusiness es una marca de Blackservice S.A.S., sociedad constituida en 2019 con domicilio en Bogotá (Colombia), y ofrece sus servicios a independientes y pymes de todo el mundo. Nuestro lema es «De independientes a independientes»: una solución independiente de IA con aplicación propia. Si quieres conocernos, escríbenos por WhatsApp.', ['faq'], ['contacto', 'rgpd', 'probar']);
  E('contacto', '¿Cómo contacto con vosotros?', ['correo de contacto', 'email de contacto', 'telefono de contacto', 'vuestro whatsapp', 'vuestro numero', 'vuestro correo', 'vuestro email', 'como os contacto', 'donde os escribo', 'info apibusiness', 'direccion', 'numero de telefono', 'vuestro telefono', 'tu telefono', 'cual es el telefono'],
    'Puedes escribirnos por WhatsApp al +34 685 75 83 21 o por correo a info@apibusiness.app. Cuéntanos qué tipo de negocio tienes y qué te gustaría organizar, y te orientamos sobre el pack adecuado. Antes puedes probar la demo gratis.', [], ['empezar', 'precio', 'empresa']);
  E('analiza', '¿Puede analizar reseñas y mi competencia?', ['resena', 'resenas', 'valoraciones', 'analiza', 'analizar', 'analisis', 'ideas para mis redes', 'mejorar mi negocio', 'sugerencias', 'mejoras'],
    'Sí: puede analizar reseñas, valoraciones, quejas y conversaciones que facilites o autorices, además de tu web, tus redes y la presencia pública de otros negocios de tu sector, para sugerir mejoras y nuevas campañas. Pregúntanos por WhatsApp cómo lo haríamos con tu negocio.', [], ['resumenes', 'campanas', 'seo']);
  E('crm', '¿Tiene CRM o ficha de clientes?', ['crm', 'ficha de cliente', 'fichas', 'base de datos de clientes', 'seguimiento de clientes', 'equipo', 'usuarios', 'varios empleados', 'trabajo en equipo'],
    'En la app tienes la ficha de cada cliente (CRM) y lo que ha escrito. La ficha de clientes, importar tus clientes y la agenda van en los tres packs. El pack Pyme añade herramientas de equipo y seguimiento según el alcance acordado. Pregúntanos por WhatsApp qué te encajaría.', ['precios'], ['packs', 'app', 'agenda']);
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
    'Api nace para independientes y pymes: hay un pack Independiente para quien lleva su negocio y atiende personalmente a sus clientes, y apoyo especial al pequeño independiente que trabaja desde casa con su catálogo de WhatsApp. Tienes tres opciones, siempre con el total: mensajería desde 320.000 pesos/mes, solo llamadas desde 395.000 pesos/mes y ambas desde 715.000 pesos/mes, sin permanencia. Pruébalo gratis o cuéntanos tu caso por WhatsApp.', ['precios'], ['packs', 'permanencia', 'probar']);
  E('sintiempo', 'No tengo tiempo para configurarlo', ['no tengo tiempo', 'sin tiempo', 'mucho trabajo', 'me da pereza', 'quien lo configura', 'lo configurais vosotros', 'lo configuras tu', 'ocupado', 'ocupada'],
    'Precisamente para eso estamos: te acompañamos en todo, tú solo nos cuentas cómo trabajas y revisas el resultado en dos rondas, la primera con un formulario ya rellenado con tus datos. Api no se pone en línea sin tu visto bueno. Empieza por la demo gratis o escríbenos por WhatsApp.', ['como'], ['empezar', 'plazo', 'tecnico']);
  E('desconfio', 'No me fío de que una IA hable con mis clientes', ['no me fio', 'desconfio', 'miedo', 'riesgo', 'y si dice algo mal', 'mala imagen', 'imagen de mi negocio', 'quedar mal', 'dice tonterias', 'peligroso'],
    'Tiene sentido cuidarlo. Respondo solo con la información que has aprobado, no me invento precios ni condiciones, y lo que necesita criterio pasa a una persona con todo el contexto. Se prueba contigo en dos rondas y no se pone en línea sin tu visto bueno. Pruébalo gratis en la demo con preguntas difíciles.', ['quepuede'], ['errores', 'nosabe', 'esia']);

  var BY = {}; KB.forEach(function (e) { BY[e.id] = e; });
  var START = ['que', 'precio', 'probar', 'cita', 'sectores', 'numero', 'nosabe', 'empezar'];

  /* ---------- Emparejamiento ---------- */
  var TYPOS = [[/\b(wasap|wassap|guasap|watsap|whatsap|whats app|wats app|wasa)\b/g, 'whatsapp'], [/\bq\b/g, 'que'], [/\bxq\b|\bporq\b/g, 'porque'], [/\bk\b/g, 'que']];
  function norm(s) {
    s = String(s || '').toLowerCase().replace(/€/g, ' euros ').replace(/\$/g, ' pesos ').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\bcop\b/g, ' pesos ').replace(/\s+/g, ' ').trim();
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
  var css = [
    '#api-voz-btn,#api-modo{--apimo-acc:var(--verde,#39ff14);--apimo-acc2:var(--verde-claro,#c9f7a0);--apimo-fg:#f8f8f6;--apimo-muted:#b9c3cf;--apimo-line:rgba(57,255,20,.45);font-family:inherit}',
    /* Lanzador: Api con presencia, abajo a la izquierda */
    '#api-voz-btn{position:fixed;left:0;bottom:calc(70px + var(--sube,0px));z-index:41;display:block;width:96px;height:120px;padding:0;margin:0;border:0;border-radius:22px;background:none;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}',
    '@media(min-width:900px){#api-voz-btn{width:152px;height:190px}}',
    '#api-voz-btn:focus-visible,#api-modo :focus-visible{outline:2px solid var(--apimo-acc2);outline-offset:3px}',
    '.apimo-r{position:relative;display:block;width:100%;height:100%;pointer-events:none}',
    '.apimo-r::before{content:"";position:absolute;left:12%;right:12%;bottom:2%;height:14%;border-radius:50%;background:radial-gradient(ellipse,rgba(57,255,20,.32),rgba(57,255,20,0) 70%);filter:blur(4px)}',
    '.apimo-r .r2d{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain;transform-origin:50% 92%;transition:opacity .45s;will-change:transform;filter:drop-shadow(0 6px 14px rgba(0,0,0,.45))}',
    '.apimo-r .r3d{position:absolute;inset:0 -8%;display:block;opacity:0;transition:opacity .45s}',
    '.apimo-r.con3d .r3d{opacity:1}.apimo-r.con3d .r2d{opacity:0}',
    '.apimo-bur{position:absolute;left:4px;bottom:calc(100% - 6px);width:max-content;max-width:min(232px,calc(100vw - 24px));padding:9px 13px;border:1px solid var(--apimo-line);border-radius:14px 14px 14px 4px;background:#0c1420;color:var(--apimo-fg);font-size:.86rem;line-height:1.3;font-weight:700;text-align:left;opacity:0;visibility:hidden;transform:translateY(6px) scale(.97);transition:opacity .3s,transform .3s,visibility .3s;pointer-events:none;box-shadow:0 8px 22px rgba(0,0,0,.4)}',
    '.apimo-bur.on{opacity:1;visibility:visible;transform:none}',
    '#api-voz-btn.apimo-aparte,#api-voz-btn .apimo-bur.aparte,.whatsapp-float.apimo-aparte{visibility:hidden}',
    /* Robot 2D animado (respaldo sin WebGL o en equipos lentos) */
    '@media(prefers-reduced-motion:no-preference){',
    '.apimo-r .r2d{animation:apimoResp 4.4s ease-in-out infinite}',
    '@keyframes apimoResp{0%,100%{transform:translate(calc(var(--mx,0)*5px),0) rotate(calc(var(--mx,0)*2.2deg)) scale(1)}50%{transform:translate(calc(var(--mx,0)*5px),-5px) rotate(calc(var(--mx,0)*2.2deg)) scale(1.012)}}',
    '.apimo-r[data-estado="escuchando"] .r2d{animation:apimoEscucha 2.2s ease-in-out infinite}',
    '@keyframes apimoEscucha{0%,100%{transform:rotate(-4deg) translateY(2px) scale(1.02)}50%{transform:rotate(-2deg) translateY(-1px) scale(1.035)}}',
    '.apimo-r[data-estado="pensando"] .r2d{animation:apimoPiensa 2.6s ease-in-out infinite}',
    '@keyframes apimoPiensa{0%,100%{transform:rotate(5deg) translateY(-2px)}50%{transform:rotate(7deg) translateY(-5px)}}',
    '.apimo-r[data-estado="hablando"] .r2d{animation:none;transform:translateY(var(--g-y,0)) rotate(var(--g-rot,0)) scale(var(--g-s,1))}',
    '.apimo-r[data-gesto="saludo"] .r2d{animation:apimoSaludo 1.4s ease-in-out}',
    '.apimo-r[data-gesto="celebra"] .r2d{animation:apimoSalto .75s ease 2}',
    '.apimo-r[data-gesto="senala-demo"] .r2d{animation:apimoSenala 1.4s ease-in-out}',
    '.apimo-r[data-gesto="niega-amable"] .r2d{animation:apimoNo 1.1s ease-in-out}',
    '@keyframes apimoSaludo{0%,100%{transform:rotate(0)}20%{transform:rotate(-9deg)}40%{transform:rotate(8deg)}60%{transform:rotate(-6deg)}80%{transform:rotate(3deg)}}',
    '@keyframes apimoSalto{0%,100%{transform:translateY(0) scale(1)}40%{transform:translateY(-16px) scale(1.04)}}',
    '@keyframes apimoSenala{0%,100%{transform:rotate(0) translate(0,0)}30%,70%{transform:rotate(8deg) translate(9px,-4px)}}',
    '@keyframes apimoNo{0%,100%{transform:rotate(0)}15%{transform:rotate(-7deg)}35%{transform:rotate(7deg)}55%{transform:rotate(-5deg)}75%{transform:rotate(4deg)}}',
    '.apimo-pulso{animation:apimoPulso 1s ease-in-out 3}@keyframes apimoPulso{0%,100%{outline-offset:3px}50%{outline-offset:8px}}',
    '}',
    /* Modo asistente: capa a pantalla completa */
    '#api-modo{position:fixed;inset:0;z-index:99990;display:flex;flex-direction:column;align-items:center;background:#02060a;color:var(--apimo-fg);overflow:hidden;-webkit-tap-highlight-color:transparent}',
    '#api-modo[hidden]{display:none}',
    '.apimo-lluvia{position:absolute;left:0;top:0;width:100%;height:100%;opacity:.62}',
    '#api-modo::after{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 40%,rgba(2,6,10,.1) 0,rgba(2,6,10,.72) 60%,rgba(2,6,10,.94) 100%)}',
    '.apimo-bar{position:relative;z-index:2;display:flex;justify-content:space-between;width:100%;padding:max(12px,env(safe-area-inset-top)) 14px 0;box-sizing:border-box}',
    '.apimo-ib{display:grid;place-items:center;width:48px;height:48px;padding:0;border:1px solid var(--apimo-line);border-radius:50%;background:rgba(8,14,22,.82);color:var(--apimo-fg);cursor:pointer}',
    '.apimo-ib svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
    '.apimo-ib[aria-pressed=true]{background:var(--apimo-acc);color:#0e1116;border-color:var(--apimo-acc)}',
    '.apimo-centro{position:relative;z-index:2;flex:1 1 auto;min-height:0;width:100%;max-width:640px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:0 16px;box-sizing:border-box}',
    '.apimo-escena{position:relative;flex:0 1 auto;height:min(48vh,100vw);height:min(48dvh,100vw);aspect-ratio:4/5;min-height:150px}',
    '.apimo-halo{position:absolute;left:4%;right:4%;top:6%;bottom:6%;border-radius:50%;border:2px solid rgba(57,255,20,.3);box-shadow:0 0 calc(24px + var(--amp,0)*70px) rgba(57,255,20,calc(.14 + var(--amp,0)*.4)),inset 0 0 40px rgba(57,255,20,.1);transform:scale(calc(1 + var(--amp,0)*.07));transition:box-shadow .12s,transform .12s,border-color .3s}',
    '#api-modo[data-estado="escuchando"] .apimo-halo{border-color:rgba(57,255,20,.75)}',
    '.apimo-escena .apimo-r{position:absolute;inset:0}',
    '.apimo-toca{position:absolute;inset:0;z-index:1;border:0;border-radius:50%;background:none;cursor:pointer;touch-action:manipulation}',
    '.apimo-est{margin:0;min-height:1.7em;font-size:1.08rem;font-weight:700;letter-spacing:.03em;color:var(--apimo-acc2);text-align:center}',
    '.apimo-voz{display:flex;align-items:center;justify-content:center;gap:5px;height:26px}',
    '.apimo-voz i{display:block;width:5px;height:calc(5px + var(--amp,0)*var(--k,1)*19px);border-radius:3px;background:var(--apimo-acc);opacity:.9;transition:height .09s}',
    '@media(prefers-reduced-motion:no-preference){#api-modo[data-estado="escuchando"] .apimo-voz i{animation:apimoBarra 1.1s ease-in-out infinite}#api-modo[data-estado="escuchando"] .apimo-voz i:nth-child(2){animation-delay:.15s}#api-modo[data-estado="escuchando"] .apimo-voz i:nth-child(3){animation-delay:.3s}#api-modo[data-estado="escuchando"] .apimo-voz i:nth-child(4){animation-delay:.45s}#api-modo[data-estado="escuchando"] .apimo-voz i:nth-child(5){animation-delay:.6s}#api-modo[data-estado="pensando"] .apimo-voz i{animation:apimoBarra 1.8s ease-in-out infinite;opacity:.55}',
    '@keyframes apimoBarra{0%,100%{height:5px}50%{height:15px}}',
    '#api-modo[data-estado="escuchando"] .apimo-halo{animation:apimoHalo 2.4s ease-in-out infinite}@keyframes apimoHalo{0%,100%{transform:scale(1)}50%{transform:scale(1.045)}}}',
    '.apimo-sub{max-width:34rem;width:100%;max-height:20vh;max-height:20dvh;margin:0;padding:10px 14px;box-sizing:border-box;overflow:auto;border:1px solid var(--apimo-line);border-radius:14px;background:rgba(5,10,16,.86);font-size:1rem;line-height:1.45;text-align:center}',
    '.apimo-acc{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;width:100%}.apimo-acc:empty{display:none}',
    '.apimo-acc a{flex:1 1 150px;max-width:290px;min-height:52px;display:flex;align-items:center;justify-content:center;padding:6px 16px;box-sizing:border-box;border:2px solid var(--apimo-acc);border-radius:14px;background:var(--apimo-acc);color:#0e1116;font-weight:800;font-size:1.02rem;line-height:1.2;text-align:center;text-decoration:none}',
    '.apimo-acc a+a{background:rgba(8,14,22,.86);color:var(--apimo-acc2)}',
    '.apimo-pie{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:6px;width:100%;padding:4px 14px max(12px,env(safe-area-inset-bottom));box-sizing:border-box}',
    '.apimo-vt{min-height:44px;padding:0 18px;border:1px solid var(--apimo-line);border-radius:999px;background:rgba(8,14,22,.82);color:var(--apimo-fg);font-size:.92rem;font-weight:700;cursor:pointer}',
    '.apimo-vt[aria-pressed=true]{border-color:var(--apimo-acc);color:var(--apimo-acc2)}',
    '.apimo-nota{margin:0;max-width:34rem;font-size:.72rem;line-height:1.35;color:var(--apimo-muted);text-align:center}',
    '#api-voz-btn[hidden]{display:none}',
    /* Holograma que proyecta Api */
    '.apimo-bur,.apimo-est{font-family:inherit}',
    '.apimo-bur{left:22%;bottom:calc(100% - 12px);max-width:min(250px,calc(100vw - 20px));padding:10px 14px;border:1px solid rgba(57,255,20,.6);border-radius:14px;background:repeating-linear-gradient(0deg,rgba(57,255,20,.09) 0 1px,transparent 1px 4px),#0a1c12;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);color:#eaffd6;font-size:.95rem;text-shadow:0 0 8px rgba(57,255,20,.75);box-shadow:0 0 18px rgba(57,255,20,.35),inset 0 0 16px rgba(57,255,20,.14)}',
    '.apimo-bur.lado{left:calc(100% + 4px);bottom:0;max-width:min(230px,calc(100vw - 174px));font-size:.84rem;padding:8px 12px}.apimo-bur.medio{bottom:-32px}.apimo-bur.bajo{bottom:-64px}.apimo-bur.lado::after{display:none}',
    '.apimo-bur::after{content:"";position:absolute;left:34px;top:100%;width:46px;height:18px;background:linear-gradient(180deg,rgba(57,255,20,.4),rgba(57,255,20,0));clip-path:polygon(0 0,100% 0,62% 100%,38% 100%)}',
    '@media(prefers-reduced-motion:no-preference){.apimo-bur.on{animation:apimoHolo 3.2s ease-in-out infinite}@keyframes apimoHolo{0%,100%{opacity:1}48%{opacity:.86}52%{opacity:.97}}}',
    /* Móvil: saludo corto en dos líneas como máximo, a la derecha del robot sin tapar el botón de WhatsApp */
    '.apimo-bur-c{display:none}',
    '@media(min-width:900px){.apimo-bur:not(.lado){max-width:188px;padding:9px 10px}}',
    '@media(max-width:700px){.apimo-bur-l{display:none}.apimo-bur-c{display:inline}.apimo-bur{left:calc(100% + 4px);bottom:14px;max-width:min(210px,calc(100vw - 100px));padding:8px 10px}.apimo-bur::after{left:-7px;top:50%;width:7px;height:12px;margin-top:-6px;background:rgba(57,255,20,.6);clip-path:polygon(100% 0,100% 100%,0 50%)}}',
    /* Api contesta en el sitio: sin ventana, sin fondo, la página sigue visible y usable */
    '#api-modo{inset:auto;left:0;bottom:calc(70px + var(--sube,0px));width:124px;display:block;background:none;overflow:visible;z-index:41}',
    '@media(min-width:900px){#api-modo{width:152px}}',
    '#api-modo::after,.apimo-lluvia,.apimo-pie,#api-modo .apimo-bar button+button{display:none!important}',
    '.apimo-escena{height:155px;width:124px;min-height:0;aspect-ratio:auto;flex:none}',
    '@media(min-width:900px){.apimo-escena{height:190px;width:152px}}',
    '.apimo-halo{left:8%;right:8%;top:10%;bottom:4%;border-width:1px}',
    '.apimo-voz{display:none}',
    /* Panel único y opaco junto a Api: aviso, texto, enlaces y escritura viven dentro. En el móvil cabe entre Api y el botón de WhatsApp. */
    '.apimo-centro{display:block;padding:0;width:auto;max-width:none}',
    '.apimo-panel{position:absolute;left:98px;bottom:-60px;display:flex;flex-direction:column;gap:8px;width:min(290px,calc(100vw - 172px));max-height:calc(100vh - 110px);max-height:calc(100dvh - 110px);padding:10px;box-sizing:border-box;overflow:auto;border:1px solid var(--apimo-acc);border-radius:16px;background:#0c1420;box-shadow:0 10px 28px rgba(0,0,0,.6);text-align:left}',
    '@media(min-width:900px){.apimo-panel{left:124px;bottom:-60px;width:350px;padding:12px}.apimo-acc{flex-direction:row!important}.apimo-acc a{flex:1 1 0!important}}',
    '.apimo-cab{display:flex;align-items:center;justify-content:space-between;gap:8px}',
    '.apimo-est{flex:1;min-width:0;min-height:0;font-size:.95rem;line-height:1.3;letter-spacing:0;text-align:left;color:#eaffd6}',
    '.apimo-bar{position:static;flex:none;width:auto;padding:0}',
    '.apimo-ib{width:44px;height:44px;margin:-4px -4px -4px 0;border-color:transparent;background:none}.apimo-ib svg{width:18px;height:18px}',
    '.apimo-sub{width:auto;max-height:26vh;max-height:26dvh;padding:0;border:0;border-radius:0;background:none;font-size:.95rem;text-align:left}.apimo-sub[hidden]{display:none}',
    '.apimo-acc{flex-flow:column nowrap;align-items:stretch;gap:6px}',
    '.apimo-acc a{flex:none;max-width:none;min-height:46px;padding:6px 10px;font-size:.95rem}',
    '.apimo-mas{display:flex;flex-wrap:wrap;gap:6px}.apimo-mas button{flex:1 1 auto;min-height:44px;padding:0 10px;border:1px solid var(--apimo-acc);border-radius:12px;background:#0c1420;color:var(--apimo-acc2);font:inherit;font-weight:800;font-size:.92rem;cursor:pointer}.apimo-mas button[hidden],.apimo-mas:not(:has(button:not([hidden]))){display:none}',
    /* En el móvil, una sola franja baja a todo lo ancho: no tapa los botones de la página ni el de WhatsApp */
    '@media(max-width:899px){#api-voz-btn{pointer-events:none}#api-voz-btn::after,.apimo-toca{content:"";position:absolute;inset:36% 20% 8%;border-radius:14px;pointer-events:auto}.apimo-bur.lado,.apimo-bur.medio,.apimo-bur.bajo{left:calc(100% - 22px);bottom:24px}'
    + '.apimo-escena{z-index:2;pointer-events:none;transform:scale(.78);transform-origin:0 89%}.apimo-halo{display:none}'
    + '.apimo-panel{position:fixed;left:8px;right:8px;max-width:560px;bottom:calc(max(6px,env(safe-area-inset-bottom)) + var(--sube,0px));width:auto;flex-flow:row wrap;align-items:center;gap:6px;padding:7px 9px 7px 66px}.apimo-cab{display:contents}.apimo-sub{order:-1;flex:1 0 100%}.apimo-est{flex:1 1 90px}.apimo-bar{order:9}.apimo-acc{flex:1 1 0;min-width:0;width:auto;order:1}.apimo-acc:empty{display:none}.apimo-acc{flex-flow:row nowrap}.apimo-acc a{flex:1 1 0;min-width:0;padding:4px 6px;font-size:.84rem;line-height:1.2}.apimo-mas{order:2;flex-wrap:nowrap}.apimo-panel.avisa .apimo-est{order:-1;flex:1 0 100%}.apimo-panel:not(.avisa):has(.apimo-acc a) .apimo-est{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);flex:none}}',
    '#api-modo.apimo-mini .apimo-panel{display:none}',
    /* Mientras se usa Api no se ve ningún otro robot */
    'html.apimo-uso .rv:not(.rv-logo),html.apimo-uso .whatsapp-float-mascot{visibility:hidden}'
  ].join('');
  var st = document.createElement('style'); st.id = 'api-voz-style'; st.textContent = css; document.head.appendChild(st);

  function el(tag, props, kids) {
    var e = document.createElement(tag);
    for (var p in props) { if (p === 'text') e.textContent = props[p]; else e.setAttribute(p, props[p]); }
    (kids || []).forEach(function (k) { e.appendChild(k); });
    return e;
  }

  /* ---------- Ajustes: IA en directo y voz ----------
     IA_ACTIVA = false: respuestas preparadas (71 respuestas y su mp3). Con true, Api pregunta primero al Worker de IA
     y, si falla, tarda más de IA_TIMEOUT, el interruptor está apagado o se pasa algún límite, usa las respuestas locales sin que se note.
     window.APIVOZ_CFG = {ia:true, url:'https://…', timeout:8000} permite encenderlo en pruebas sin tocar este fichero. */
  var IA_ACTIVA = true;
  var IA_URL = 'https://webdesign-api-web.chat-b00.workers.dev'; /* Worker desplegado el 10/12/2026 */
  var IA_TIMEOUT = 9000, VOZ_TIMEOUT = 8000, TOPE_TOTAL = 11500, preguntaT = 0;
  var VEL = 1.2; /* velocidad de la voz de Api en las cuatro rutas (IA, mp3, navegador y texto); el tono no cambia */
  var CFG = window.APIVOZ_CFG || {};
  if (CFG.ia === true) IA_ACTIVA = true;
  if (typeof CFG.url === 'string' && /^https?:\/\//.test(CFG.url)) IA_URL = CFG.url.replace(/\/$/, '');
  if (CFG.timeout > 0) IA_TIMEOUT = CFG.timeout;
  if (typeof fetch !== 'function' || typeof Promise !== 'function') IA_ACTIVA = false;
  var NOTA_IA = 'Api es una inteligencia artificial y puede equivocarse. Para tu caso concreto, escríbenos por WhatsApp.';
  var NOTA_LOCAL = 'Respuestas preparadas sobre Api, no una IA en directo. Para tu caso, escríbenos por WhatsApp.';
  var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reducido = !!(mq && mq.matches);
  var ES_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  /* iPhone/iPad: el dictado de Safari comparte la sesión de audio con la voz de Api y deja de oír tras la primera respuesta hablada.
     Si el Worker tiene encendida la transcripción, el motor pasa a ser una grabadora (voz-grabadora.js): micrófono abierto y soltado en cada turno,
     corte solo al callar o a los 10 s, y el audio se transcribe en el Worker (no se guarda). Sin eso se sigue con el dictado del navegador. */
  var GRAB = null;
  /* Devuelve una promesa que se rechaza si falla la red, el Worker o el JSON: la recoge voz-grabadora.js, que reintenta una vez y avisa con el error 'network' */
  function subirAudio(bytes, tipo) {
    return fetch(IA_URL + '/v1/api-web/transcribir?tipo=' + encodeURIComponent(tipo), { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: bytes, credentials: 'omit', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('transcripcion'); return r.json(); })
      .then(function (j) { return String(j && j.texto || ''); });
  }
  function prepararGrabadora() {
    if (!ES_IOS || !IA_ACTIVA || typeof fetch !== 'function' || !window.MediaRecorder || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    fetch(IA_URL + '/config', { credentials: 'omit', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (c) {
      if (!c || c.transcribir !== true) return;
      var sc = document.createElement('script'); sc.src = base + 'voz-grabadora.js'; sc.async = true;
      sc.onload = function () { if (window.VozGrabadora && window.VozGrabadora.disponible()) { GRAB = window.VozGrabadora.crear(subirAudio); SR = GRAB; } };
      document.head.appendChild(sc);
    }).catch(function () {});
  }
  var redLenta = !!(navigator.connection && (navigator.connection.saveData || /(^|-)2g$/.test(navigator.connection.effectiveType || '')));
  var equipoJusto = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || (navigator.deviceMemory && navigator.deviceMemory <= 2);
  prepararGrabadora();

  /* ---------- Robot: 3D si el equipo lo aguanta; si no, el robot 2D animado ----------
     El 3D (marca/api3d.js, el mismo de la web) se carga en diferido: tras idle si la página ya lo usa (se aprovecha su caché),
     y si no, al primer gesto sobre el lanzador o al abrir el modo asistente. Sin WebGL, con ahorro de datos o a menos de 20 fps, se queda el 2D. */
  var img2d = el('img', { class: 'r2d', src: base + 'marca/api3d-frente.webp', alt: '', width: '400', height: '500', decoding: 'async' });
  var host3d = el('span', { class: 'r3d', 'aria-hidden': 'true' });
  var robotEl = el('span', { class: 'apimo-r', 'data-estado': 'reposo', 'aria-hidden': 'true' }, [img2d, host3d]);
  var api3d = null, cargando3d = false, sin3d = redLenta || equipoJusto || reducido || CFG.sin3d === true, intentos3d = 0, FPS_MIN = CFG.fpsMin != null ? +CFG.fpsMin : 12;
  function cargar3d() {
    if (api3d || cargando3d || sin3d) return;
    cargando3d = true;
    /* import() dinámico a través de Function: un navegador antiguo no rompe el resto del script al analizarlo */
    try { new Function('u', 'return import(u)')(base + 'marca/api3d.js').then(arranca3d, falla3d); } catch (e) { falla3d(); }
  }
  function falla3d() { cargando3d = false; sin3d = true; }
  function arranca3d(mod) {
    var a = null;
    try { a = mod.montar(host3d, { tamLuz: 1024, reducido: reducido }); } catch (e) { a = null; }
    if (!a) { falla3d(); return; }
    a.listo.then(function (v) {
      if (!v) { a.destruir(); falla3d(); return; }
      /* Comprobación de rendimiento: ~1,2 s de fotogramas tras 0,8 s de calentamiento (compilar sombreadores y la carga de la página no cuentan).
         Menos de 12 fps = se quita el 3D y se reintenta (a los 6, 12, 18… s), hasta 6 veces; solo entonces se queda el 2D.
         En equipos con gráfica integrada la página ronda los 30 fps y con el ordenador ocupado bajaba de 20: el robot se quedaba en la imagen fija. */
      var n = 0, t0 = performance.now(), fin = function () {
        var fps = n / ((performance.now() - t0) / 1000);
        if (!reducido && !document.hidden && fps < FPS_MIN) {
          a.destruir(); window.__apivozFps = fps; intentos3d++;
          if (intentos3d >= 6) { falla3d(); return; }
          cargando3d = false; setTimeout(cargar3d, 6000 * intentos3d); return;
        }
        api3d = a; cargando3d = false; robotEl.classList.add('con3d'); aplica3d();
      };
      if (reducido) { fin(); return; }
      setTimeout(function () { n = 0; t0 = performance.now(); (function tick() { n++; if (performance.now() - t0 < 1200) requestAnimationFrame(tick); else fin(); })(); }, 800);
    });
  }
  function r3(nombre, op) { if (api3d) { try { api3d.estado(nombre, op); } catch (e) {} } }
  var ESTADO3D = { reposo: 'reposo', escuchando: 'escucha', pensando: 'piensa', hablando: 'habla' };
  function aplica3d() { r3(ESTADO3D[estado] || 'reposo'); }
  /* Gestos de la respuesta -> estados que el robot 3D ya tiene (saluda, celebra, senala, niega, idea); tras el gesto vuelve a hablar */
  var GESTOS = ['saludo', 'explica', 'piensa', 'celebra', 'senala-demo', 'niega-amable'];
  var G3D = { saludo: ['saluda', 2.8], celebra: ['celebra', 3.6], 'senala-demo': ['senala', 2.8, { lado: 'derecha' }], 'niega-amable': ['niega', 2.2], piensa: ['idea', 2.8] };

  /* ---------- Lanzador ---------- */
  var bur = el('span', { class: 'apimo-bur', 'aria-hidden': 'true', text: '¡Hola! Soy Api 👋 ¡Tócame y hablamos! Pregúntame lo que quieras y te respondo al momento' });
  var btn = el('button', { id: 'api-voz-btn', type: 'button', 'aria-label': 'Hablar con Api, tu asistente: tócalo y pregúntale por voz', 'aria-haspopup': 'dialog', 'aria-controls': 'api-modo' }, [robotEl, bur]);
  var abierto = false, yaAbierto = false;
  function seVe(x) {
    if (getComputedStyle(x).visibility === 'hidden') return false;
    for (; x && x.nodeType === 1; x = x.parentNode) if (getComputedStyle(x).opacity === '0') return false;
    return true;
  }
  /* El saludo puede pasar unos segundos sobre un texto, pero nunca sobre algo que se pulsa o se rellena */
  function tapa(caja) {
    if (!caja.offsetParent) return true; /* oculto o fuera de la página: no hay sitio */
    /* medida final, sin el encogido de la entrada */
    var p = caja.offsetParent.getBoundingClientRect(), r = { left: p.left + caja.offsetLeft, top: p.top + caja.offsetTop };
    r.right = r.left + caja.offsetWidth; r.bottom = r.top + caja.offsetHeight;
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) return true;
    return obstaculos().some(function (c) { return c.left < r.right && c.right > r.left && c.top < r.bottom && c.bottom > r.top; });
  }
  /* Lo que Api no puede tapar: todo lo que se pulsa o se rellena, el título y el aviso del teléfono de la portada. Solo lo que está en pantalla */
  function obstaculos() {
    var todos = document.querySelectorAll('a[href],button,input,select,textarea,summary,label,[role="button"],h1,.hero-phone,.hero-gancho'), r = [];
    for (var i = 0; i < todos.length; i++) {
      var x = todos[i], c = x.getBoundingClientRect();
      if (!(c.width && c.height && c.bottom > 0 && c.top < innerHeight) || x.closest('#api-voz-btn,#api-modo') || !seVe(x)) continue;
      if (!x.matches('h1,.hero-phone,.hero-gancho')) { r.push(c); continue; }
      /* de un texto cuentan sus líneas, no el hueco vacío de su caja */
      var linea = document.createRange(); linea.selectNodeContents(x);
      [].forEach.call(linea.getClientRects(), function (l) { if (l.width && l.height) r.push({ left: l.left, right: l.right, top: l.top, bottom: l.bottom, texto: true }); });
    }
    return r;
  }
  /* Encima de Api o, si ahí hay un botón, a su lado: se queda donde está mientras siga libre */
  var SITIOS = ['', 'lado', 'lado medio', 'lado bajo'], sitio = 0;
  function ponSitio(n) { bur.className = ('apimo-bur ' + SITIOS[n]).trim(); sitio = n; }
  function haySitio() {
    if (!tapa(bur)) return true;
    var era = sitio;
    for (var i = 0; i < SITIOS.length; i++) if (i !== era) { ponSitio(i); if (!tapa(bur)) return true; }
    ponSitio(era); return false;
  }
  function burbuja(on) { bur.classList.toggle('on', !!on && !abierto && !btn.classList.contains('apimo-aparte') && haySitio()); }
  /* Saludo inicial: sale al cargar o, si ahí hay un botón, en cuanto queda sitio al bajar. Se aparta de los botones y se va a los 12 s o al abrir a Api */
  var burRaf = 0, burFin = 0;
  function saluda() {
    burRaf = 0;
    if (yaAbierto || (burFin && Date.now() >= burFin)) { burbuja(false); window.removeEventListener('scroll', pideSaludo); return; }
    burbuja(true);
    if (!burFin && bur.classList.contains('on')) { burFin = Date.now() + 12000; setTimeout(saluda, 12050); }
  }
  function pideSaludo() { if (!burRaf) burRaf = requestAnimationFrame(saluda); }
  setTimeout(function () { saluda(); window.addEventListener('scroll', pideSaludo, { passive: true }); }, 900);
  /* Portada, primera pantalla: ni el robot ni el globo tapan texto o botones. Si chocarían, esperan a que se baje. */
  var inicio = document.getElementById('inicio'), pendiente = 0;
  function pisa(a, b) { return b.width > 2 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; }
  function choca(c) {
    for (var s = inicio; s && s.getBoundingClientRect().top < c.bottom; s = s.nextElementSibling) {
      var w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT), g = document.createRange(), n, r, i;
      while ((n = w.nextNode())) { if (!n.textContent.trim() || n.parentElement.closest('script,style,noscript')) continue; g.selectNodeContents(n); r = g.getClientRects(); for (i = 0; i < r.length; i++) if (pisa(c, r[i])) return true; }
      r = s.querySelectorAll('a.button,button'); for (i = 0; i < r.length; i++) if (pisa(c, r[i].getBoundingClientRect())) return true;
    }
    return false;
  }
  function despeja() {
    pendiente = 0;
    var arriba = window.scrollY < window.innerHeight * 0.5, r = btn.getBoundingClientRect(), d = r.width * 0.22;
    var robot = arriba && choca({ left: r.left + d, right: r.right - d, top: r.top, bottom: r.bottom - r.height * 0.11 });
    btn.classList.toggle('apimo-aparte', robot);
    if (robot) burbuja(false); else pideSaludo();
    /* el botón de WhatsApp, igual: se aparta mientras tape texto en la primera pantalla */
    if (wa0) wa0.classList.toggle('apimo-aparte', arriba && choca(wa0.getBoundingClientRect()));
  }
  function pideDespeje() { if (!pendiente) pendiente = window.requestAnimationFrame(despeja); }
  if (inicio) {
    ['scroll', 'resize', 'load'].forEach(function (e) { window.addEventListener(e, pideDespeje, { passive: true }); });
    if (window.ResizeObserver) new ResizeObserver(pideDespeje).observe(inicio);
    [0, 950, 2500].forEach(function (t) { setTimeout(pideDespeje, t); });
  }
  /* El 3D se prepara en diferido: si la página ya lo usa (index), tras idle; si no, al acercarse al lanzador */
  var paginaCon3d = !!document.querySelector('script[src*="api3d-web.js"]');
  /* En la portada el 3D (~3 MB) espera al primer gesto del visitante o, si no hace nada, a 5 s de reposo; antes se ve la foto del robot. */
  function prepara3d() {
    var ev = ['pointerdown', 'pointermove', 'touchstart', 'scroll', 'keydown', 'wheel'], hecho = false;
    function ya() { if (hecho) return; hecho = true; ev.forEach(function (e) { window.removeEventListener(e, ya); }); (window.requestIdleCallback || setTimeout)(cargar3d, { timeout: 2000 }); }
    ev.forEach(function (e) { window.addEventListener(e, ya, { passive: true }); });
    setTimeout(ya, 5000);
  }
  if (paginaCon3d) { if (document.readyState === 'complete') prepara3d(); else window.addEventListener('load', prepara3d); }
  btn.addEventListener('pointerdown', function () { var c = ctxAudio(); if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} } }, { passive: true });
  ['pointerenter', 'touchstart', 'focus'].forEach(function (ev) { btn.addEventListener(ev, cargar3d, { passive: true, once: true }); });

  /* ---------- Estados y gestos ---------- */
  var estado = 'reposo', gT = null, g3T = null, rafAmp = 0, analyser = null, ampBuf = null, gestoActual = '', gestoPend = '', ampVal = 0, ampReal = false;
  var ETQ = { reposo: '', escuchando: 'Escuchando', pensando: 'Pensando…', hablando: 'Hablando' };
  function setEstado(e) {
    estado = e; robotEl.setAttribute('data-estado', e); if (layer) layer.setAttribute('data-estado', e);
    if (e === 'reposo' || e === 'escuchando') { estatus(ETQ[e] || ''); }
    if (e === 'pensando' || e === 'hablando') estatus(ETQ[e]);
    if (e === 'hablando') {
      var g = gestoPend; gestoPend = '';
      if (g && G3D[g]) gesto3d(g); else r3('habla');
      if (!reducido) bucleAmp();
    } else { detenerAmp(); r3(ESTADO3D[e] || 'reposo'); }
    cuentaCierre();
  }
  function gesto3d(g) {
    var d = G3D[g]; if (!d) { r3('habla'); return; }
    r3(d[0], d[2]); clearTimeout(g3T);
    g3T = setTimeout(function () { if (estado === 'hablando') r3('habla'); }, d[1] * 1000 - 150);
  }
  function gesto(g) {
    if (GESTOS.indexOf(g) < 0) return;
    gestoActual = g; gestoPend = g; robotEl.setAttribute('data-gesto', g); clearTimeout(gT);
    gT = setTimeout(function () { robotEl.removeAttribute('data-gesto'); gestoActual = ''; }, g === 'celebra' ? 1800 : 1400);
  }
  function bucleAmp() {
    cancelAnimationFrame(rafAmp);
    function f() {
      var amp, t = Date.now() / 1000, real = false;
      if (analyser && ampBuf) {
        analyser.getByteTimeDomainData(ampBuf); var s = 0;
        for (var i = 0; i < ampBuf.length; i++) { var v = (ampBuf[i] - 128) / 128; s += v * v; }
        amp = Math.min(1, Math.sqrt(s / ampBuf.length) * 4); real = true;
      } else { amp = 0.4 + 0.25 * Math.sin(t * 6.1 * VEL); }
      ampVal = amp; ampReal = real;
      if (api3d) { try { api3d.energia(real ? amp : null); } catch (e) {} }
      robotEl.style.setProperty('--g-rot', (Math.sin(t * 5.2 * VEL) * amp * 6 + Math.sin(t * 2.3 * VEL) * amp * 2).toFixed(2) + 'deg');
      robotEl.style.setProperty('--g-y', (-Math.abs(Math.sin(t * 5.2 * VEL)) * amp * 6).toFixed(2) + 'px');
      robotEl.style.setProperty('--g-s', (1 + amp * 0.035).toFixed(3));
      if (layer) layer.style.setProperty('--amp', amp.toFixed(2));
      rafAmp = requestAnimationFrame(f);
    }
    f();
  }
  function detenerAmp() {
    cancelAnimationFrame(rafAmp); ampVal = 0;
    if (api3d) { try { api3d.energia(null); } catch (e) {} }
    ['--g-rot', '--g-y', '--g-s'].forEach(function (p) { robotEl.style.removeProperty(p); });
    if (layer) layer.style.setProperty('--amp', '0');
  }
  /* En reposo el robot 2D sigue el cursor o el dedo (el 3D lo hace él mismo) */
  var movT = 0;
  window.addEventListener('pointermove', function (ev) {
    if (reducido || estado !== 'reposo' || movT) return;
    movT = requestAnimationFrame(function () {
      movT = 0; var r = robotEl.getBoundingClientRect(); if (!r.width) return;
      var dx = (ev.clientX - (r.left + r.width / 2)) / Math.max(window.innerWidth, 1) * 2;
      robotEl.style.setProperty('--mx', Math.max(-1, Math.min(1, dx * 1.6)).toFixed(2));
    });
  }, { passive: true });
  var POSITIVO = /\b(gracias|me gusta|me encanta|me interesa|lo quiero|genial|perfecto|estupendo|fantastico|excelente|buenisimo|me convence|vamos alla|adelante)\b/;
  var GESTO_LOCAL = { hola: 'saludo', gracias: 'celebra', probar: 'senala-demo', empezar: 'senala-demo', fuera: 'niega-amable', noent: 'niega-amable', priv: 'niega-amable', modelo: 'niega-amable', garantia: 'niega-amable', competencia: 'niega-amable' };

  /* ---------- Capa del Modo asistente ---------- */
  var SVG_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var SVG_MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  var SVG_MIC_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16"/></svg>';
  var layer = null;
  var lluvia = el('canvas', { class: 'apimo-lluvia', 'aria-hidden': 'true' });
  var bCerrar = el('button', { type: 'button', class: 'apimo-ib apimo-cerrar', 'aria-label': 'Cerrar y volver a la página' });
  bCerrar.innerHTML = SVG_X;
  var bPausa = el('button', { type: 'button', class: 'apimo-ib apimo-pausa', 'aria-pressed': 'false', 'aria-label': 'Silenciar el micrófono' });
  bPausa.innerHTML = SVG_MIC;
  var halo = el('span', { class: 'apimo-halo', 'aria-hidden': 'true' });
  var toca = el('button', { type: 'button', class: 'apimo-toca', 'aria-label': 'Tocar a Api para hablar o para interrumpirle' });
  var escena = el('div', { class: 'apimo-escena' }, [halo, toca]);
  var est = el('p', { class: 'apimo-est', role: 'status', 'aria-live': 'polite' });
  var voz = el('div', { class: 'apimo-voz', 'aria-hidden': 'true' }, [el('i', { style: '--k:.7' }), el('i', { style: '--k:1' }), el('i', { style: '--k:.85' }), el('i', { style: '--k:1' }), el('i', { style: '--k:.6' })]);
  var sub = el('p', { class: 'apimo-sub', tabindex: '0', 'aria-live': 'polite', hidden: '' });
  var acc = el('div', { class: 'apimo-acc' });
  var bTexto = el('button', { type: 'button', class: 'apimo-vt', 'aria-pressed': 'false', text: 'Ver texto' });
  var bReintentar = el('button', { type: 'button', class: 'apimo-re', hidden: '', text: 'Reintentar' });
  var mas = el('div', { class: 'apimo-mas' }, [bReintentar]);
  var nota = el('p', { class: 'apimo-nota', text: IA_ACTIVA ? NOTA_IA : NOTA_LOCAL });
  var panel = el('div', { class: 'apimo-panel' }, [el('div', { class: 'apimo-cab' }, [est, el('div', { class: 'apimo-bar' }, [bCerrar, bPausa])]), sub, acc, mas]);
  layer = el('div', { id: 'api-modo', role: 'group', 'aria-label': 'Api, tu asistente: conversación por voz', 'data-estado': 'reposo', hidden: '' }, [
    lluvia, el('div', { class: 'apimo-centro' }, [escena, voz, panel]),
    el('div', { class: 'apimo-pie' }, [bTexto, nota])]);
  function estatus(t) { est.textContent = t || ''; panel.classList.remove('avisa'); }

  /* Lluvia de código verde (Matrix), barata: 18 fps, sin movimiento si el visitante lo pide */
  var lluviaT = 0, cols = [];
  function dibujaLluvia() {
    var c = lluvia.getContext('2d'); if (!c) return;
    var w = lluvia.width, h = lluvia.height, tam = 16, n = Math.ceil(w / tam);
    c.fillStyle = 'rgba(2,6,10,' + (reducido ? 1 : 0.14) + ')'; c.fillRect(0, 0, w, h);
    c.font = tam + 'px monospace';
    for (var i = 0; i < n; i++) {
      if (cols[i] == null) cols[i] = Math.floor(Math.random() * h / tam);
      var ch = String.fromCharCode(0x30A0 + Math.floor(Math.random() * 60));
      c.fillStyle = Math.random() < 0.08 ? '#c9f7a0' : 'rgba(57,255,20,.8)';
      c.fillText(ch, i * tam, cols[i] * tam);
      if (cols[i] * tam > h && Math.random() > 0.965) cols[i] = 0; else cols[i]++;
    }
  }
  function arrancaLluvia() {
    lluvia.width = Math.max(1, window.innerWidth); lluvia.height = Math.max(1, window.innerHeight); cols = [];
    if (reducido) { for (var k = 0; k < 40; k++) dibujaLluvia(); return; }
    clearInterval(lluviaT); lluviaT = setInterval(function () { if (!document.hidden) dibujaLluvia(); }, 55);
  }
  function paraLluvia() { clearInterval(lluviaT); lluviaT = 0; }

  /* ---------- Audio: voz de Api con efecto tipo «18 H» (Web Audio) ---------- */
  var AC = window.AudioContext || window.webkitAudioContext, ctxA = null, cadena = null, srcActual = null, audEl = null, abVoz = null, abIA = null, desbloqueado = false;
  var blobUrl = '', rutaVoz = '', llamada = 0, pet = 0, speakOn = true, iaFallos = 0, iaMuerta = false, hist = [], sinResp = '', finVozT = 0;
  function ctxAudio() { if (!AC) return null; if (!ctxA) { try { ctxA = new AC(); } catch (e) { ctxA = null; } } return ctxA; }
  /* iOS y Safari solo dejan sonar si el audio se desbloquea dentro de un toque: se hace en el toque que abre el modo */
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
    analyser = null; ampBuf = null; clearTimeout(g3T);
    finVozT = Date.now();
    if (!sinEstado && estado !== 'escuchando') setEstado('reposo');
  }
  function setSpk(on) { speakOn = on; if (!on) parar(); }

  /* Orden de reserva: 1) audio de IA con la voz de Api · 2) mp3 local · 3) voz del navegador (es-ES) · 4) solo texto.
     listo() se llama cuando suena la voz (o cuando se sabe que no sonará) para enseñar el texto a la vez.
     Al acabar, el turno pasa a la escucha (siguienteTurno). */
  /* iPhone/iPad: con el micrófono usado, iOS deja la sesión de audio en «reproducir y grabar» y la voz suena más baja.
     Mientras Api habla se pide sesión de solo reproducción y al abrir el micrófono se devuelve a automática (Safari 16.4+; en el resto no hace nada). */
  function sesionAudio(tipo) { try { if (navigator.audioSession && navigator.audioSession.type !== tipo) navigator.audioSession.type = tipo; } catch (e) {} }
  /* corte: segundo del mp3 local donde se para (solo el saludo al abrir). */
  function hablar(texto, id, token, listo, trozos, corte) {
    var mi = ++llamada, ya = false; rutaVoz = '';
    if (sinAudio) { sinAudio = false; pintaSub(); }
    function arranca() { if (mi !== llamada) return; if (!ya) { ya = true; setEstado('hablando'); } if (listo) { var l = listo; listo = null; l(); } }
    function termina() {
      if (mi !== llamada) return;
      if (!ya) { rutaVoz = 'texto'; if (abierto) { if (recogido) desplegar(); sinAudio = true; pintaSub(); } }
      if (listo) { var l = listo; listo = null; l(); }
      analyser = null; ampBuf = null; finVozT = Date.now();
      setEstado('reposo'); siguienteTurno(!ya);
    }
    function intenta(pasos, i) {
      if (mi !== llamada) return;
      if (i >= pasos.length) { termina(); return; }
      pasos[i]().then(function () {}, function () { intenta(pasos, i + 1); });
    }
    if (!speakOn || !texto) { termina(); return; }
    sesionAudio('playback');
    var pasos = [];
    if (token && IA_ACTIVA) pasos.push(function () { return trozos ? pasoTrozos(trozos, mi, arranca, termina) : pasoIA(token, texto, mi, arranca, termina); });
    /* Los mp3 grabados dicen euros y «Independiente»: no valen para una respuesta en pesos o de independientes */
    /* packs, crm, agenda, calendar, peluq y talleres: el mp3 grabado dice el texto anterior. */
    if (id && !/^(packs|crm|agenda|priv|voz|calendar|peluq|talleres)$/.test(id) && !/\$|pesos|COP|ndependiente/i.test(texto)) pasos.push(function () { return pasoMp3(id, mi, arranca, termina, corte); });
    pasos.push(function () { return pasoNavegador(texto, mi, arranca, termina); });
    intenta(pasos, 0);
  }
  /* Velocidad sin subir el tono: playbackRate de un <audio> conserva el tono (preservesPitch); en un AudioBufferSource lo subiría. */
  function sinCambioDeTono(a) { try { a.preservesPitch = true; a.webkitPreservesPitch = true; a.mozPreservesPitch = true; } catch (e) {} }
  /* Voz de IA a VEL con un <audio>. Fuera de iOS pasa por el efecto de voz y el medidor (solo si el contexto de audio está activo); en iOS suena sin efecto, como el mp3 local. */
  function viaElemento(datos, mi, arranca, termina) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(new Blob([datos], { type: 'audio/mpeg' })), a = new Audio(url), c = ES_IOS ? null : ctxAudio(), usado = false;
      a.preload = 'auto'; a.defaultPlaybackRate = VEL; a.playbackRate = VEL; sinCambioDeTono(a);
      var listo = c && c.state !== 'running' && c.resume ? Promise.race([c.resume(), new Promise(function (r) { setTimeout(r, 800); })]).catch(function () {}) : Promise.resolve();
      listo.then(function () {
        if (mi !== llamada) { try { URL.revokeObjectURL(url); } catch (e) {} res(); return; }
        if (c && c.state === 'running') {
          try {
            if (!cadena || cadena.c !== c) { cadena = montarCadena(c); cadena.c = c; }
            c.createMediaElementSource(a).connect(cadena.ent); usado = true;
            analyser = cadena.an; ampBuf = new Uint8Array(analyser.fftSize);
          } catch (e) { analyser = null; ampBuf = null; }
        }
        audEl = a; blobUrl = url;
        a.onended = function () { if (blobUrl === url) { URL.revokeObjectURL(url); blobUrl = ''; } termina(); };
        a.play().then(function () { if (mi !== llamada) { try { a.pause(); } catch (e) {} if (blobUrl === url) { try { URL.revokeObjectURL(url); } catch (x) {} blobUrl = ''; } if (audEl === a) audEl = null; res(); return; } rutaVoz = usado ? 'ia' : 'ia-sin-efecto'; arranca(); res(); },
          function (e) { if (audEl === a) audEl = null; if (blobUrl === url) { try { URL.revokeObjectURL(url); } catch (x) {} blobUrl = ''; } analyser = null; ampBuf = null; if (mi !== llamada) { res(); return; } rej(e); });
      });
    });
  }
  /* Reserva: Web Audio a velocidad normal (si el <audio> no puede sonar). */
  function viaBuffer(datos, mi, arranca, termina) {
    var c = ctxAudio();
    if (!c) return Promise.reject(new Error('sin audio'));
    return new Promise(function (res, rej) { var p = c.decodeAudioData(datos, res, rej); if (p && p.catch) p.catch(rej); }).then(function (buf) {
      if (mi !== llamada) return;
      if (!cadena || cadena.c !== c) { cadena = montarCadena(c); cadena.c = c; }
      var s = c.createBufferSource(); s.buffer = buf; s.connect(cadena.ent); srcActual = s;
      analyser = cadena.an; ampBuf = new Uint8Array(analyser.fftSize);
      s.onended = function () { if (srcActual === s) srcActual = null; termina(); };
      if (c.state === 'suspended') c.resume();
      s.start(0); rutaVoz = 'ia'; arranca();
    });
  }
  /* El audio ya pedido se guarda en memoria 30 minutos, por país y texto exacto: repetir una respuesta no vuelve a generarla. Solo audio correcto. */
  var vozMem = {}, vozClaves = [], VOZ_MEM_MS = 1800000, VOZ_MEM_MAX = 30;
  function pedirVoz(token, texto) {
    var k = paisActual() + '|' + texto, g = vozMem['$' + k];
    if (g && Date.now() - g.t < VOZ_MEM_MS) return Promise.resolve(g.datos.slice(0));
    return new Promise(function (ok, ko) {
      var ab = typeof AbortController === 'function' ? new AbortController() : null, t = setTimeout(function () { if (ab) ab.abort(); }, VOZ_TIMEOUT);
      abVoz = ab;
      fetch(IA_URL + '/v1/api-web/voz', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: token }), signal: ab ? ab.signal : undefined, credentials: 'omit', cache: 'no-store' })
        .then(function (r) { if (!r.ok || !/^audio\//.test(r.headers.get('content-type') || '')) throw new Error('voz'); return r.arrayBuffer(); })
        .then(function (datos) {
          clearTimeout(t);
          if (!vozMem['$' + k]) vozClaves.push('$' + k);
          vozMem['$' + k] = { datos: datos.slice(0), t: Date.now() };
          if (vozClaves.length > VOZ_MEM_MAX) delete vozMem[vozClaves.shift()];
          ok(datos);
        })
        .catch(function (e) { clearTimeout(t); ko(e); });
    });
  }
  function viaAudio(datos, mi, arranca, fin) { return viaElemento(datos, mi, arranca, fin).catch(function () { return viaBuffer(datos, mi, arranca, fin); }); }
  function pasoIA(token, texto, mi, arranca, termina) {
    return pedirVoz(token, texto).then(function (datos) { if (mi === llamada) return viaAudio(datos, mi, arranca, termina); });
  }
  /* Trozo siguiente en el mismo <audio> del primero: Safari no deja empezar otro sin un toque, y ya lleva puesto el efecto. */
  function otroTrozo(a, datos, mi, fin) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(new Blob([datos], { type: 'audio/mpeg' }));
      function suelta() { if (blobUrl === url) { try { URL.revokeObjectURL(url); } catch (e) {} blobUrl = ''; } }
      blobUrl = url; a.onended = function () { suelta(); fin(); };
      a.src = url; a.defaultPlaybackRate = VEL; a.playbackRate = VEL; sinCambioDeTono(a);
      a.play().then(function () { if (mi !== llamada) { try { a.pause(); } catch (e) {} suelta(); } res(); },
        function (e) { suelta(); if (mi !== llamada) { res(); return; } if (audEl === a) audEl = null; rej(e); });
    });
  }
  /* Voz de IA por trozos: suena el primero mientras se pide el siguiente, de uno en uno. Si falla el primero, como siempre; si falla otro,
     la voz del navegador dice solo lo que falta. El turno acaba con el último. */
  function pasoTrozos(trozos, mi, arranca, termina) {
    var prox = null;
    function pide(i) { return i < trozos.length ? pedirVoz(trozos[i].token, trozos[i].texto).catch(function () { return null; }) : null; }
    function falta(i) { if (mi !== llamada) return; sinAudio = true; pintaSub(); pasoNavegador(trozos.slice(i).map(function (x) { return x.texto; }).join(' '), mi, arranca, termina).catch(termina); }
    function suena(i, datos) {
      function sigue() {
        if (mi !== llamada) return;
        if (i + 1 >= trozos.length) { termina(); return; }
        prox.then(function (d) { if (mi !== llamada) return; if (!d) { falta(i + 1); return; } suena(i + 1, d).catch(function () { falta(i + 1); }); });
      }
      var a = audEl, p;
      if (!i) p = viaAudio(datos, mi, arranca, sigue);
      else if (a) p = otroTrozo(a, datos, mi, sigue).catch(function () { return viaBuffer(datos, mi, arranca, sigue); });
      else p = viaBuffer(datos, mi, arranca, sigue);
      return p.then(function () { if (mi === llamada) prox = pide(i + 1); });
    }
    return pide(0).then(function (d) { if (mi !== llamada) return; if (!d) throw new Error('voz'); return suena(0, d); });
  }
  /* El Worker nuevo manda la voz partida (2 o 3 trozos); el publicado hasta ahora, solo vozToken. */
  function trozosDe(j) {
    var v = j.vozTrozos;
    return Array.isArray(v) && v.length > 1 && v.length <= 3 && v.every(function (x) { return x && typeof x.texto === 'string' && x.texto && typeof x.token === 'string' && x.token; }) ? v : null;
  }
  /* mp3 local. Fuera de iOS se pasa por un AnalyserNode para que el robot siga el volumen real; si algo falla, el audio suena igual y el robot usa sílabas simuladas. */
  function medirElemento(a) {
    if (ES_IOS) return;
    var c = ctxA; if (!c || c.state !== 'running') return;
    try {
      /* Las frases grabadas suenan unos 10 dB por debajo de la voz de IA con efecto: se suben (x3) con un limitador para que todas las respuestas tengan el mismo volumen. */
      var s = c.createMediaElementSource(a), g = c.createGain(), lim = c.createDynamicsCompressor(), an = c.createAnalyser(); an.fftSize = 256;
      g.gain.value = 3; lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
      s.connect(g); g.connect(lim); lim.connect(an); an.connect(c.destination); analyser = an; ampBuf = new Uint8Array(an.fftSize);
    } catch (e) { analyser = null; ampBuf = null; }
  }
  function pasoMp3(id, mi, arranca, termina, corte) {
    return new Promise(function (ok, ko) {
      var a = new Audio(base + 'voz/api-' + id + '.mp3'), listo = false; audEl = a;
      a.addEventListener('error', function () { if (!listo) ko(); });
      a.onended = function () { termina(); };
      if (corte) a.ontimeupdate = function () { if (mi === llamada && a.currentTime >= corte) { a.ontimeupdate = a.onended = null; a.pause(); termina(); } };
      a.defaultPlaybackRate = VEL; a.playbackRate = VEL; sinCambioDeTono(a);
      /* Igual que la voz de IA: se espera (hasta 0,8 s) a que el contexto de audio despierte, para que la frase pase por la ganancia y suene al mismo volumen. */
      var cx = ES_IOS ? null : ctxAudio();
      var despierto = cx && cx.state !== 'running' && cx.resume ? Promise.race([cx.resume(), new Promise(function (r) { setTimeout(r, 800); })]).catch(function () {}) : Promise.resolve();
      despierto.then(function () {
        if (mi !== llamada) { ok(); return; }
        medirElemento(a);
        var p = a.play();
        if (p && p.then) p.then(function () { if (mi !== llamada) { ok(); return; } listo = true; rutaVoz = 'mp3'; arranca(); ok(); }, function () { analyser = null; ampBuf = null; ko(); }); else { listo = true; rutaVoz = 'mp3'; arranca(); ok(); }
      });
    });
  }
  function textoHablado(t) { return String(t).replace(/(\d)\.(?=\d{3}\b)/g, '$1').replace(/pesos\/mes/g, 'pesos al mes').replace(/\s*\+\s*/g, ' más ').replace(/€\/mes/g, ' euros al mes').replace(/€/g, ' euros').replace(/24\/7/g, 'veinticuatro horas'); }
  function pasoNavegador(texto, mi, arranca, termina) {
    return new Promise(function (ok, ko) {
      if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== 'function') { ko(); return; }
      try {
        var u = new SpeechSynthesisUtterance(textoHablado(texto)), vs = speechSynthesis.getVoices ? speechSynthesis.getVoices() : [];
        u.lang = 'es-ES'; u.rate = VEL; for (var i = 0; i < vs.length; i++) { if (/^es(-|_)ES/i.test(vs[i].lang)) { u.voice = vs[i]; break; } }
        var empezado = false;
        u.onstart = function () { empezado = true; rutaVoz = 'navegador'; arranca(); ok(); };
        u.onend = function () { termina(); }; u.onerror = function () { if (!empezado) ko(); else termina(); };
        speechSynthesis.cancel(); speechSynthesis.speak(u);
        /* Si no ha arrancado se abandona y se cancela: si sonara tarde gastaría dos veces el turno de escucha */
        setTimeout(function () { if (!empezado && mi === llamada) { u.onstart = u.onend = u.onerror = null; speechSynthesis.cancel(); ko(); } }, 1500);
      } catch (e) { ko(); }
    });
  }

  /* ---------- Respuesta en pantalla: sin chat; solo botones de acción y, a petición, subtítulos ---------- */
  /* Lo que dice Api, por escrito. En móvil (mismo corte de 700 px que la burbuja) no se escribe; en ordenador, solo el saludo.
     ¿Escribir también las respuestas en ordenador? Basta con poner esto en true. Se ve siempre si el audio falla, si se preguntó escribiendo o con «Ver texto». */
  var ORDENADOR_ESCRIBE_RESPUESTAS = false;
  var mqMovil = window.matchMedia ? matchMedia('(max-width: 700px)') : null;
  var asked = {}, lastId = null, ultimoTexto = '', verTexto = false, aviso = false, sinAudio = false, escrito = false, botonesAct = [];
  var RE_HREF = /^(https:\/\/www\.apibusiness\.app\/[A-Za-z0-9\-_\/.#?=]*|https:\/\/wa\.me\/34685758321(\?text=[A-Za-z0-9%+]*)?|\/[A-Za-z0-9\-_\/.#?=]*)$/;
  function pintaSub() {
    var deSerie = !(mqMovil && mqMovil.matches) && (ORDENADOR_ESCRIBE_RESPUESTAS || ultimoTexto === BY.hola.t);
    sub.classList.toggle('apimo-saludo', ultimoTexto === BY.hola.t);
    sub.textContent = ultimoTexto; sub.hidden = !(ultimoTexto && (verTexto || aviso || sinAudio || escrito || deSerie));
  }
  if (mqMovil && mqMovil.addEventListener) mqMovil.addEventListener('change', pintaSub);
  /* links: ids de L ('demo', 'wa'…) o {etiqueta, href} del Worker. Máximo 2 botones grandes, la demo primero. */
  function botones(links) {
    acc.textContent = ''; botonesAct = [];
    var lista = [];
    (links || []).forEach(function (l) {
      var et, h, id = '';
      if (typeof l === 'string') { if (!L[l]) return; et = L[l][0]; h = L[l][1]; id = l; if (!(h.charAt(0) === '#' || /^https?:/.test(h))) h = base + h; }
      else { if (!l || typeof l.etiqueta !== 'string' || !RE_HREF.test(l.href || '')) return; et = l.etiqueta; h = l.href; if (h.charAt(0) === '/') h = location.origin + h; if (/wa\.me/.test(h)) id = 'wa'; if (/modo-de-prueba/.test(h)) id = 'demo'; }
      lista.push({ et: et, h: h, id: id });
    });
    lista.sort(function (a, b) { return (a.id === 'demo' ? 0 : 1) - (b.id === 'demo' ? 0 : 1); });
    lista.slice(0, 2).forEach(function (x) {
      var a = el('a', { href: x.h, text: x.et });
      if (x.id === 'wa') { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); }
      if (x.id) a.setAttribute('data-apivoz', x.id);
      acc.appendChild(a); botonesAct.push(x.id || x.et);
    });
  }
  function pulsarDemo() { var a = acc.querySelector('a[data-apivoz="demo"]'); if (a) { a.classList.add('apimo-pulso'); setTimeout(function () { a.classList.remove('apimo-pulso'); }, 3200); } }
  function anota(q, t) { sinResp = ''; hist.push({ rol: 'usuario', texto: q.slice(0, 400) }); hist.push({ rol: 'api', texto: String(t).slice(0, 600) }); if (hist.length > 12) hist = hist.slice(-12); }
  function linksFor(e) {
    if (e.l === null) return [];
    var l = (e.l || []).filter(function (id) { return id !== 'wa' && id !== 'demo'; }).slice(0, 1);
    return l.concat(['demo', 'wa']);
  }

  /* En Colombia no vale nada en euros: ni el texto ni la voz de la IA, y tampoco viaja en el historial. */
  var RE_EUROS = /€|\beuros?\b|\bEUR\b/i;
  /* Pregunta a la IA en directo. Devuelve la respuesta validada o null (el llamador usa entonces las respuestas locales). */
  function preguntarIA(q, mi) {
    return new Promise(function (ok) {
      var ab = typeof AbortController === 'function' ? new AbortController() : null, vencido = false, t = setTimeout(function () { vencido = true; ok({ tarde: true }); if (ab) ab.abort(); }, IA_TIMEOUT); /* solo el reloj dice «tarde»; un fallo de red va siempre a las respuestas preparadas */
      abIA = ab;
      var pagina = /^\/[A-Za-z0-9\-_\/.]*$/.test(location.pathname) ? location.pathname : '/';
      fetch(IA_URL + '/v1/api-web', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ab ? ab.signal : undefined, credentials: 'omit', cache: 'no-store',
        body: JSON.stringify({ pregunta: q.slice(0, 400), historial: hist.filter(function (h) { return paisActual() !== 'CO' || h.rol !== 'api' || !RE_EUROS.test(h.texto); }).slice(-6), pagina: pagina, pais: paisActual() }) })
        .then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }); })
        .then(function (x) {
          clearTimeout(t); var j = x.j;
          if (!x.r.ok && !(j && j.fallback)) throw new Error('http');
          if (!j || j.fallback || typeof j.texto !== 'string' || !j.texto) { if (!(j && j.fallback)) throw new Error('forma'); iaFallos = 0; ok(null); return; }
          iaFallos = 0; ok(j);
        })
        .catch(function () { clearTimeout(t); if (vencido) return; if (mi !== pet) { ok(null); return; } iaFallos++; if (iaFallos >= 3 && !iaMuerta) { iaMuerta = true; nota.textContent = NOTA_LOCAL; } ok(null); });
    });
  }
  function respuestaLocal(q, forceId, mi) {
    var e = forceId ? BY[forceId] : match(q);
    if (!e) e = BY.noent;
    ultimoTexto = e.t; pintaSub(); botones(linksFor(e));
    asked[e.id] = 1; lastId = e.id; anota(q, e.t);
    var g = POSITIVO.test(norm(q)) ? 'celebra' : (GESTO_LOCAL[e.id] || 'explica'); gesto(g); if (g === 'senala-demo') pulsarDemo();
    decir(e.t, e.id, null, mi);
  }
  function respuestaIA(j, q) {
    var enlaces = Array.isArray(j.enlaces) ? j.enlaces.slice(0, 3) : [];
    ultimoTexto = j.texto; pintaSub(); botones(enlaces);
    hist.push({ rol: 'api', texto: String(j.texto).slice(0, 600) }); if (hist.length > 12) hist = hist.slice(-12);
    var g = POSITIVO.test(norm(q || '')) ? 'celebra' : (GESTOS.indexOf(j.gesto) >= 0 ? j.gesto : 'explica'); gesto(g); if (g === 'senala-demo') pulsarDemo();
  }
  var ultima = null;
  /* La respuesta ya está escrita y la voz no llega: se deja el texto a la vista, sin aviso ni voz tardía */
  function sinVozATiempo() { if (recogido) desplegar(); parar(true); setEstado('reposo'); finVozT = Date.now(); aviso = true; pintaSub(); estatus('Tócame para preguntar otra cosa'); }
  /* Esperas de cada pregunta (definidas en scripts/probar_robot.py): la respuesta, hasta IA_TIMEOUT; la voz, hasta TOPE_TOTAL desde la pregunta.
     Van una detrás de otra, nunca a la vez, y en cuanto suena la voz no queda ningún reloj. */
  var reloj = 0;
  /* Quién soy y qué pasa con la voz se contestan siempre con el texto fijo de arriba: no se dejan a la IA en directo. */
  var RE_IA = /\b(eres|es usted|hablo con)( (un|una))?( )?(ia|inteligencia artificial|robot|bot|persona|humano|maquina)\b|\bpersona o (una )?(ia|maquina|robot)\b|\bcon quien hablo\b|\bque ia\b/;
  var RE_VOZ = /\b(mi voz|me grabas|me grabais|estas grabando|estais grabando|grabas lo que|grabais lo que|guardas (el |mi )?audio|guardais (el |mi )?audio|con lo que (te )?digo|privacidad)\b/;
  function decir(texto, id, token, mi, trozos) {
    var sono = false;
    hablar(texto, id, token, function () { sono = true; clearTimeout(reloj); }, trozos);
    if (sono) return;
    var voz = llamada; /* el reloj nace sabiendo a qué voz vigila: si se corta o se cambia, no hace nada */
    clearTimeout(reloj); reloj = setTimeout(function () { if (mi === pet && voz === llamada && abierto) sinVozATiempo(); }, Math.max(0, TOPE_TOTAL - (Date.now() - preguntaT)));
  }
  function avisoTarde() {
    setEstado('reposo'); if (recogido) desplegar();
    aviso = true; ultimoTexto = 'Estoy tardando más de lo normal. Pulsa «Reintentar» o tócame y pregúntame otra vez.'; pintaSub(); botones([]); bReintentar.hidden = false;
  }
  function ask(q, hintId) {
    q = (q || '').trim(); if (!q) return;
    desbloquear(); parar(true); var mi = ++pet;
    /* la pregunta anterior se quedó sin respuesta: se recuerda para la siguiente, siempre en pareja usuario-api, salvo que se esté reintentando la misma */
    if (sinResp && sinResp !== q) anota(sinResp, 'No llegué a responder a esa pregunta.');
    sinResp = q;
    if (abIA) { try { abIA.abort(); } catch (e) {} abIA = null; }
    aviso = false; pintaSub(); acc.textContent = ''; botonesAct = []; vacios = 0; ultima = [q, hintId]; bReintentar.hidden = true; preguntaT = Date.now();
    var nq = norm(q), fija = RE_VOZ.test(nq) ? 'voz' : RE_IA.test(nq) && !/\b(como|donde|cuando) hablo\b/.test(nq) ? 'priv' : '';
    if (fija) hintId = fija;
    if (IA_ACTIVA && !iaMuerta && !fija) {
      setEstado('pensando');
      preguntarIA(q, mi).then(function (j) {
        if (mi !== pet || !abierto) return;
        if (!j || (paisActual() === 'CO' && RE_EUROS.test(j.texto))) { respuestaLocal(q, hintId, mi); return; }
        if (j.tarde) { avisoTarde(); return; }
        sinResp = ''; hist.push({ rol: 'usuario', texto: q.slice(0, 400) }); respuestaIA(j, q);
        if (speakOn && j.vozToken) { estatus('Preparando la voz…'); decir(j.texto, null, j.vozToken, mi, trozosDe(j)); }
        else decir(j.texto, null, null, mi);
      });
      return;
    }
    setEstado('pensando');
    setTimeout(function () { if (mi !== pet || !abierto) return; respuestaLocal(q, hintId, mi); }, reducido ? 0 : 450);
  }

  /* ---------- Micrófono: máquina de estados única (como la de la app): libre -> abriendo -> escuchando -> cerrando -> libre ----------
     Una sola sesión viva y NUEVA en cada turno; «escuchando» solo cuando el motor lo demuestra; todo camino acaba en «libre». */
  var ARRANQUE_MAX_MS = 8000, ESCUCHA_MAX_MS = 20000, FIN_MAX_MS = 800, GUARDA_MIC_MS = 400;
  var micro = { s: null, n: 0 }, pausa = false, vacios = 0, micDenegado = false, turnoT = 0, autoEscucha = false, unaEscucha = false;
  function microViva(s) { return micro.s === s && s.estado !== 'cerrando'; }
  function microTimers(s) { ['tArranque', 'tTope', 'tCierre', 'tAbort'].forEach(function (k) { if (s[k]) { clearTimeout(s[k]); s[k] = null; } }); }
  function microLiberar(s) { microTimers(s); if (micro.s === s) micro.s = null; }
  /* Corte inmediato: stop() y DESPUÉS abort(); si no llega onend se libera a los 800 ms */
  function microCortar(s) {
    if (!s || micro.s !== s) return;
    microTimers(s); s.estado = 'cerrando'; s.cierre = s.cierre || 'cancelar';
    try { s.r.stop(); } catch (e) {} try { s.r.abort(); } catch (e) {}
    if (s.fin) { microLiberar(s); return; }
    s.tAbort = setTimeout(function () { s.tAbort = null; if (micro.s !== s) return; try { s.r.abort(); } catch (e) {} microLiberar(s); }, FIN_MAX_MS);
  }
  /* Cierre normal (la frase ya está): stop() y se espera a onend, que entrega lo oído */
  function microSoltar(s) {
    if (!s || !microViva(s)) return;
    microTimers(s); s.estado = 'cerrando'; s.cierre = 'enviar';
    try { s.r.stop(); } catch (e) {}
    s.tCierre = setTimeout(function () { s.tCierre = null; if (micro.s !== s) return; try { s.r.abort(); } catch (e) {} s.tAbort = setTimeout(function () { s.tAbort = null; if (micro.s !== s) return; entrega(s); }, 400); }, s.grab ? (s.r.esperaFinal || 14000) : FIN_MAX_MS);
  }
  function entrega(s) {
    var t = (s.final || s.parcial || '').trim(); microLiberar(s);
    if (s.cierre === 'cancelar') return;
    if (t) hFrase(t); else hVacio();
  }
  function microAbrir() {
    if (micro.s && micro.s.estado !== 'cerrando') microCortar(micro.s);
    var s = { n: ++micro.n, r: null, estado: 'abriendo', fin: false, final: '', parcial: '', cierre: '', t0: Date.now(), grab: !!(GRAB && SR === GRAB) };
    try {
      var r = s.r = new SR(); r.lang = 'es-ES'; r.continuous = false; r.interimResults = true; r.maxAlternatives = 1;
      function escucha() { if (!microViva(s) || s.estado !== 'abriendo') return; s.estado = 'escuchando'; if (s.tArranque) { clearTimeout(s.tArranque); s.tArranque = null; } hEscucha(); }
      ['start', 'audiostart', 'soundstart', 'speechstart'].forEach(function (n) { r['on' + n] = escucha; });
      r.onresult = function (e) {
        /* Tras cerrar para enviar (toque o tope) el resultado final llega después: se acepta; la grabadora solo entrega texto así */
        if (micro.s !== s || (s.estado === 'cerrando' && s.cierre !== 'enviar')) return; escucha();
        var fin = '', par = '';
        for (var i = 0; i < e.results.length; i++) { var x = e.results[i]; if (!x || !x[0]) continue; if (x.isFinal) fin += x[0].transcript; else par += x[0].transcript; }
        s.final = fin; s.parcial = par || s.parcial; if (fin) s.parcial = '';
        ampVal = 0.5; if (layer) layer.style.setProperty('--amp', (0.35 + Math.random() * 0.4).toFixed(2));
      };
      r.onerror = function (e) {
        var cod = String(e && e.error || '').replace(/[^a-z-]/g, '').slice(0, 30);
        if (micro.s !== s || s.estado === 'cerrando') return;
        microCortar(s); hError(cod);
      };
      r.onend = function () {
        s.fin = true;
        /* iPhone deja el indicador del micrófono encendido si la sesión no se aborta de forma explícita: se aborta y se sueltan sus avisos */
        try { r.abort(); } catch (e) {} r.onresult = r.onerror = r.onstart = r.onaudiostart = r.onsoundstart = r.onspeechstart = null;
        if (micro.s !== s) return;
        entrega(s);
      };
      micro.s = s;
      r.start();
    } catch (e) { if (micro.s === s) microCortar(s); return null; }
    /* La grabadora espera al aviso de permiso del micrófono (puede tardar) y sube el audio al acabar: más margen que el dictado */
    s.tArranque = setTimeout(function () { s.tArranque = null; if (!microViva(s) || s.estado !== 'abriendo') return; microCortar(s); hSinArranque(); }, s.grab ? 30000 : ARRANQUE_MAX_MS);
    s.tTope = setTimeout(function () { s.tTope = null; if (!microViva(s)) return; microSoltar(s); }, s.grab ? 28000 : ESCUCHA_MAX_MS);
    return s;
  }
  /* Manejadores de la conversación */
  function hEscucha() { setEstado('escuchando'); }
  function hFrase(t) { vacios = 0; setEstado('pensando'); ask(t); }
  function hVacio() {
    setEstado('reposo');
    if (!abierto || pausa) return;
    vacios++;
    if (vacios < 3 && autoEscucha) { turnoT = setTimeout(escuchar, 250); return; }
    pausarEscucha('No te he oído. Tócame y pregunta');
  }
  function hSinArranque() { setEstado('reposo'); if (abierto) pausarEscucha('El micrófono no ha arrancado. Toca a Api para intentarlo otra vez'); }
  function hError(cod) {
    setEstado('reposo');
    if (cod === 'aborted') return;
    if (cod === 'no-speech') { hVacio(); return; }
    if (cod === 'not-allowed' || cod === 'service-not-allowed') { micDenegado = true; sinOido('No puedo oírte: activa el micrófono en tu navegador y tócame'); return; }
    if (cod === 'audio-capture') { micDenegado = true; sinOido('No encuentro un micrófono. Conéctalo y tócame'); return; }
    if (cod === 'network') { if (GRAB && SR === GRAB) { pausarEscucha('No he podido transcribir ahora. Toca a Api para repetir'); return; } sinOido('No hay conexión para oírte. Tócame para intentarlo otra vez'); return; }
    pausarEscucha('No he podido usar el micrófono. Toca a Api para reintentar');
  }
  /* Api no puede oír: lo explica y ofrece la demo y WhatsApp, que es donde se escribe. Un toque vuelve a probar el micrófono */
  function sinOido(msg) { pausarEscucha(msg || 'Este navegador no me deja oírte. Pruébame en la demo o por WhatsApp'); botones(['demo', 'wa']); panel.classList.add('avisa'); }
  function pausarEscucha(msg) { pausa = true; if (micro.s) microCortar(micro.s); actualizaPausa(); estatus(msg || 'En pausa. Toca a Api para hablar'); }
  function actualizaPausa() {
    bPausa.setAttribute('aria-pressed', pausa ? 'true' : 'false'); bPausa.innerHTML = pausa ? SVG_MIC_OFF : SVG_MIC;
    bPausa.setAttribute('aria-label', pausa ? 'Activar el micrófono' : 'Silenciar el micrófono');
  }
  /* Abre el micrófono (siempre en un turno limpio: Api callada, sin sesión viva). Si Api acaba de hablar, espera la guarda de 400 ms. */
  function escuchar() {
    clearTimeout(turnoT);
    if (!abierto || pausa || !SR || micDenegado || document.hidden) return;
    if (estado === 'hablando' || estado === 'pensando') return;
    var espera = GUARDA_MIC_MS - (Date.now() - finVozT);
    if (espera > 0) { turnoT = setTimeout(escuchar, espera); return; }
    if (micro.s && micro.s.estado === 'cerrando') { turnoT = setTimeout(escuchar, 150); return; }
    if (panel.classList.contains('avisa')) botones([]);
    estatus('Abriendo el micrófono…'); sesionAudio('auto');
    if (!microAbrir()) { setEstado('reposo'); pausarEscucha('No he podido usar el micrófono. Toca a Api para reintentar'); }
  }
  /* Tras hablar Api: de nuevo a escuchar sin tocar nada (salvo iOS, que exige un toque por turno) */
  function siguienteTurno(sinVoz) {
    if (!abierto || pausa || !SR || micDenegado) { if (abierto && !pausa && !SR) sinOido(); return; }
    if (recogido) { cerrarModo(); return; }
    if (!autoEscucha && !unaEscucha) { setTimeout(function () { if (estado === 'reposo' && !micro.s) dormirAudio(); }, 600); estatus('Tócame para preguntar otra cosa'); return; }
    unaEscucha = false;
    clearTimeout(turnoT); turnoT = setTimeout(escuchar, sinVoz ? 700 : GUARDA_MIC_MS);
  }

  /* ---------- Abrir y cerrar el Modo asistente ---------- */
  var antesFoco = null, antesOverflow = '', recogido = false, ocioT = 0, scroll0 = 0;
  /* Cuenta de cierre, en un solo sitio (la llama setEstado): abierto y en reposo, por la vía que sea, el saludo se cierra a los 12 s
     sin actividad y una respuesta a los 60 s; tocar o escribir vuelve a contar. Con texto a medias o el micrófono abriéndose, espera. */
  function cuentaCierre() {
    clearTimeout(ocioT); ocioT = 0;
    if (!abierto || estado !== 'reposo') return;
    ocioT = setTimeout(function () { if (micro.s && micro.s.estado !== 'cerrando') cuentaCierre(); else cerrarModo(); }, ultimoTexto === BY.hola.t ? 12000 : 60000);
  }
  ['pointerdown', 'keydown', 'input', 'wheel'].forEach(function (ev) { document.addEventListener(ev, function () { if (ocioT) cuentaCierre(); }, { capture: true, passive: true }); });
  function abrirModo() {
    desbloquear(); setSpk(true);
    abierto = true; yaAbierto = true; pausa = false; vacios = 0; micDenegado = false; unaEscucha = !ES_IOS; bur.classList.remove('on'); alinea();
    antesFoco = document.activeElement; layer.hidden = false; btn.setAttribute('aria-expanded', 'true'); btn.hidden = true;
    escena.insertBefore(robotEl, toca);
    cargar3d(); actualizaPausa(); recogido = false; layer.classList.remove('apimo-mini'); clearTimeout(ocioT); scroll0 = window.pageYOffset;
    document.documentElement.classList.add('apimo-uso'); acc.textContent = ''; botonesAct = []; aviso = false; bReintentar.hidden = true;
    ultimoTexto = BY.hola.t; pintaSub();
    setEstado('reposo'); estatus('Api se presenta…');
    gesto('saludo'); r3('saluda');
    acomoda();
    hablar(BY.hola.t, 'hola', null, null);
    try { bCerrar.focus({ preventScroll: true }); } catch (e) {}
  }
  function cerrarModo() {
    if (!abierto) return;
    abierto = false; pet++; sinResp = ''; clearTimeout(turnoT); if (abIA) { try { abIA.abort(); } catch (e) {} abIA = null; }
    if (micro.s) microCortar(micro.s);
    parar(true); setEstado('reposo'); paraLluvia(); acc.textContent = ''; botonesAct = [];
    document.documentElement.classList.remove('apimo-uso'); layer.hidden = true; btn.hidden = false; btn.setAttribute('aria-expanded', 'false'); btn.insertBefore(robotEl, bur); acomoda();
    clearTimeout(ocioT); recogido = false; layer.classList.remove('apimo-mini'); setTimeout(dormirAudio, 300);
    try { btn.focus({ preventScroll: true }); } catch (e) {}
  }
  function desplegar() { clearTimeout(ocioT); recogido = false; layer.classList.remove('apimo-mini'); scroll0 = window.pageYOffset; }
  /* Tocar a Api: interrumpe si habla o piensa y pasa a escuchar; si ya escucha, envía lo oído; en pausa, reanuda */
  function tocarApi() {
    desbloquear(); desplegar();
    if (estado === 'hablando' || estado === 'pensando') { pet++; if (abIA) { try { abIA.abort(); } catch (e) {} abIA = null; } parar(true); finVozT = 0; setEstado('reposo'); pausa = false; actualizaPausa(); vacios = 0; micDenegado = false; if (SR) escuchar(); else sinOido(); return; }
    if (micro.s && micro.s.estado !== 'cerrando') { microSoltar(micro.s); return; }
    parar(true); /* la voz puede estar aún cargando: que no empiece a sonar encima del micrófono */
    if (!SR) { sinOido(); return; }
    micDenegado = false; pausa = false; actualizaPausa(); vacios = 0; finVozT = 0; escuchar();
  }
  /* Alineado con el botón de WhatsApp: misma base */
  function alinea() {
    /* La imagen del robot trae margen transparente: 11,2 % bajo los pies y 21,75 % a cada lado. Se descuenta para que los pies
       queden a la altura de la base del botón de WhatsApp y el cuerpo guarde el mismo margen lateral que él. */
    var w = document.querySelector('.whatsapp-float'); var r = w && w.getBoundingClientRect();
    var grande = window.innerWidth >= 900; if (!r || !r.height) { if (grande) { [btn, layer].forEach(function (x) { x.style.bottom = x.style.left = ''; }); acomoda(); return; } r = { bottom: 0, right: window.innerWidth }; } /* páginas interiores: sin botón de WhatsApp */
    var ancho = grande ? 152 : 96, alto = grande ? 190 : 120;
    var b = Math.round(window.innerHeight - r.bottom - alto * 0.112) + 'px', cuerpo = Math.max(8, window.innerWidth - r.right), l = Math.round(cuerpo - ancho * 0.2175) + 'px'; /* l puede ser negativo: fuera solo queda el margen transparente; el cuerpo se ve a 8 px o más del borde */
    if (!grande) b = Math.round(6 - alto * 0.112) + 'px'; /* en móvil y tableta, al pie: no pisa los botones de la portada */
    b = 'calc(' + b + ' + var(--sube,0px))'; btn.style.bottom = b; layer.style.bottom = b; btn.style.left = l; layer.style.left = l; acomoda();
  }
  /* Api está fijo en la pantalla y la página no le guarda sitio: si debajo queda un botón, sube lo justo hasta el primer hueco libre
     (nunca se mueve de lado). Se mira al parar de desplazar, al abrir y cuando cambia de tamaño su panel o la página. */
  var sube = 0, acomodaT = 0, subeAnim = null;
  function acomoda() {
    clearTimeout(acomodaT);
    if (subeAnim) { subeAnim.cancel(); subeAnim = null; }
    var zonas = [], c = (abierto ? escena : btn).getBoundingClientRect(), nuevo = 0, tope;
    if (!c.width) return;
    zonas.push({ left: c.left + c.width * 0.2175, right: c.right - c.width * 0.2175, top: c.top + c.height * 0.112, bottom: c.bottom - c.height * 0.112 });
    if (abierto) { c = panel.getBoundingClientRect(); if (c.width) zonas.push(c); }
    var quietos = obstaculos();
    tope = Math.min.apply(null, zonas.map(function (z) { return z.top; })) + sube - 8;
    /* si no hay hueco (una lista de preguntas que llena la pantalla), donde menos parte tape de lo que se pulsa; el texto, solo a igualdad */
    for (var s = 0, menos = Infinity; s <= tope && menos; s += 4) {
      var coste = 0, d = sube - s;
      quietos.forEach(function (o) { zonas.forEach(function (z) {
        var x = Math.min(o.right, z.right) - Math.max(o.left, z.left), y = Math.min(o.bottom, z.bottom + d + 2) - Math.max(o.top, z.top + d - 2);
        if (x > 0 && y > 0) coste += x * y / ((o.right - o.left) * (o.bottom - o.top)) * (o.texto ? 0.001 : 1);
      }); });
      if (coste < menos) { menos = coste; nuevo = s; }
    }
    if (nuevo === sube) return;
    var salto = nuevo - sube; sube = nuevo;
    [btn, layer].forEach(function (x) { x.style.setProperty('--sube', sube + 'px'); });
    if (robotEl.animate && !matchMedia('(prefers-reduced-motion:reduce)').matches) subeAnim = robotEl.animate([{ translate: '0 ' + salto + 'px' }, { translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' });
    if (!abierto && bur.classList.contains('on')) saluda();
  }
  function pideAcomodo() { clearTimeout(acomodaT); acomodaT = setTimeout(acomoda, 140); }
  window.addEventListener('scroll', pideAcomodo, { passive: true });
  if (window.ResizeObserver) { var mide = new ResizeObserver(function () { acomoda(); }); mide.observe(panel); mide.observe(document.body); }
  alinea(); setTimeout(alinea, 600); setTimeout(alinea, 2500); window.addEventListener('load', alinea); window.addEventListener('resize', alinea);
  /* Poco invasivo: si el visitante sigue navegando (desliza la página o toca fuera), los botones y el aviso se recogen.
     Si Api está hablando termina la frase y se cierra; si no, se cierra al momento. El micrófono se suelta siempre. */
  function recoger() {
    if (!abierto || recogido) return;
    if (micro.s) { var s = micro.s; s.cierre = 'cancelar'; microCortar(s); }
    clearTimeout(turnoT); unaEscucha = false;
    if (estado === 'hablando' || estado === 'pensando') { recogido = true; layer.classList.add('apimo-mini'); return; }
    cerrarModo();
  }
  window.addEventListener('scroll', function () { if (abierto && Math.abs(window.pageYOffset - scroll0) > 60) recoger(); }, { passive: true });
  document.addEventListener('click', function (e) { if (abierto && !layer.contains(e.target) && !btn.contains(e.target)) recoger(); }, true);
  btn.addEventListener('click', function () { if (!abierto) abrirModo(); });
  toca.addEventListener('click', tocarApi);
  bCerrar.addEventListener('click', cerrarModo);
  bPausa.addEventListener('click', function () {
    desbloquear();
    if (pausa) { if (!SR) { sinOido(); return; } micDenegado = false; pausa = false; actualizaPausa(); vacios = 0; if (estado === 'reposo') { estatus(''); escuchar(); } }
    else { pausarEscucha('Micrófono en pausa. Toca a Api para hablar'); if (estado === 'escuchando') setEstado('reposo'); estatus('Micrófono en pausa. Toca a Api para hablar'); }
  });
  bTexto.addEventListener('click', function () { verTexto = !verTexto; bTexto.setAttribute('aria-pressed', verTexto ? 'true' : 'false'); bTexto.textContent = verTexto ? 'Ocultar texto' : 'Ver texto'; pintaSub(); });
  bReintentar.addEventListener('click', function () { if (ultima) ask(ultima[0], ultima[1]); });
  acc.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a'); if (!a) return;
    var h = a.getAttribute('href') || '';
    if (a.getAttribute('data-apivoz') === 'demo') gesto('celebra');
    if (h.charAt(0) === '#' || (h.indexOf('#') > 0 && h.split('#')[0] === location.pathname.split('/').pop())) { cerrarModo(); }
  });
  layer.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { e.stopPropagation(); cerrarModo(); return; }
    if (e.key === 'Tab') {
      var f = Array.prototype.filter.call(layer.querySelectorAll('button,a[href]'), function (x) { return !x.disabled && !x.closest('[hidden]') && x.offsetParent !== null; });
      if (!f.length) return; var p = f[0], u = f[f.length - 1];
      if (e.shiftKey && document.activeElement === p) { e.preventDefault(); u.focus(); } else if (!e.shiftKey && document.activeElement === u) { e.preventDefault(); p.focus(); }
    }
  });
  /* Pestaña oculta: Api se calla y el micrófono se cierra (nada queda abierto sin que se vea) */
  /* Al salir de la página, cambiar de pestaña o de aplicación: micrófono cerrado del todo y Api callado */
  /* iPhone mantiene el indicador del micrófono mientras la sesión de audio de la página siga viva: al quedar en reposo se duerme el audio */
  function dormirAudio() { try { if (ctxA && ctxA.state === 'running') ctxA.suspend(); } catch (e) {} try { if (audEl && audEl.paused) { audEl.removeAttribute('src'); audEl.load(); } } catch (e) {} }
  function soltarTodo() {
    if (micro.s) { var s = micro.s; s.cierre = 'cancelar'; try { s.r.onend = null; s.r.stop(); } catch (e) {} try { s.r.abort(); } catch (e) {} microLiberar(s); }
    clearTimeout(turnoT); unaEscucha = false;
    if (abierto) { parar(true); setEstado('reposo'); pausa = true; actualizaPausa(); estatus('Tócame para preguntar'); }
    dormirAudio();
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) soltarTodo(); });
  window.addEventListener('pagehide', soltarTodo);
  if (mq && mq.addEventListener) mq.addEventListener('change', function () { reducido = mq.matches; });

  /* Diagnóstico y pruebas */
  window.__apivoz = { kb: KB, start: START, match: function (q) { var e = match(q); return e ? e.id : 'noent'; }, speak: function (id) { hablar(BY[id] ? BY[id].t : '', id, null, null); }, setSpeak: setSpk,
    estado: function () { return estado; }, ruta: function () { return rutaVoz; }, nota: function () { return nota.textContent; }, gesto: function () { return gestoActual; }, ia: function () { return IA_ACTIVA; }, hist: function () { return hist.slice(); },
    modo: function () { return abierto; }, robot3d: function () { return !!api3d; }, subtitulo: function () { return sub.hidden ? '' : sub.textContent; }, texto: function () { return ultimoTexto; },
    botones: function () { return botonesAct.slice(); }, pausa: function () { return pausa; }, estatus: function () { return est.textContent; }, estado3d: function () { return api3d ? api3d.estadoActual : ''; }, amp: function () { return ampVal; }, ampReal: function () { return ampReal; },
    preguntar: function (q) { ask(q); } };

  document.body.appendChild(btn); document.body.appendChild(layer);
  setEstado('reposo');
})();
