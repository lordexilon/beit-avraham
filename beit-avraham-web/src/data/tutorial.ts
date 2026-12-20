export type TutorialRoleId = "docente" | "admin" | "estudiante";

export type TutorialTargetSection = "study" | "alefato" | "listen" | "admin" | "users";

export interface TutorialStep {
  id: string;
  title: string;
  summary: string;
  checklist: string[];
  tip: string;
  targetSection?: TutorialTargetSection;
  targetLabel?: string;
}

export interface TutorialTrack {
  id: TutorialRoleId;
  badge: string;
  title: string;
  subtitle: string;
  steps: TutorialStep[];
}

export interface TutorialFaqItem {
  id: string;
  question: string;
  answer: string;
  /** Roles que pueden visualizar esta pregunta frecuente. */
  roles: TutorialRoleId[];
}

export const TUTORIAL_TRACKS: TutorialTrack[] = [
  {
    id: "docente",
    badge: "Moré / Docente",
    title: "Cómo grabar y cargar una clase (Shiur)",
    subtitle: "Flujo 100 % gratuito: graba desde PC o teléfono, sube a YouTube e importa la transcripción sincronizada en minutos.",
    steps: [
      {
        id: "doc-1",
        title: "Grabar la clase en vivo (sin costos)",
        summary: "Si usas Google Meet gratuito, la grabación se realiza localmente en la computadora o el teléfono del docente (o de un asistente conectado a la sala).",
        checklist: [
          "En PC: usa OBS Studio (gratuito) grabando pantalla/ventana de Meet + micrófono y audio del sistema en formato .mp4.",
          "En teléfono (Android / iOS): usa la app grabadora de pantalla con audio interno y micrófono activados.",
          "Antes de comenzar la clase, haz una prueba de 10 segundos para confirmar que tu voz se escucha clara."
        ],
        tip: "Grabar en resolución 720p o 1080p con buen audio es suficiente y hace mucho más rápida la subida a YouTube."
      },
      {
        id: "doc-2",
        title: "Subir el video a YouTube y obtener la transcripción",
        summary: "YouTube aloja el video gratis, genera streaming adaptable y produce subtítulos automáticos con marcas de tiempo.",
        checklist: [
          "Sube el .mp4 al canal de Beit Avraham eligiendo visibilidad «No listado» (solo visible en la plataforma) o «Público».",
          "Evita la opción «Privado»: YouTube bloquea la reproducción incrustada de videos privados.",
          "Copia el enlace normal del video (youtu.be/... o youtube.com/watch?v=...).",
          "Cuando YouTube termine de procesar los subtítulos, abre «Mostrar transcripción» debajo del video y copia el texto, o descarga el archivo .srt/.vtt desde YouTube Studio → Subtítulos."
        ],
        tip: "Los subtítulos automáticos pueden tardar entre 5 y 20 minutos tras subir el video. Mientras tanto ya puedes dejar el Shiur listo."
      },
      {
        id: "doc-3",
        title: "Cargar la clase e importar la transcripción",
        summary: "Dentro de Gestión de Contenidos, el importador gratuito convierte el enlace de YouTube y divide la transcripción en fragmentos sincronizados.",
        checklist: [
          "Inicia sesión con tu cuenta de Docente o Administrador y abre «Gestión de contenidos» (o /contenido).",
          "En la pestaña «Shiurim», pulsa «+ Nuevo» y completa id (slug sin espacios, ej. shabat-02), título, tema, docente y descripción.",
          "Pulsa «📥 Importar transcripción YouTube», pega el enlace del video y sube el .srt/.vtt (o pega la transcripción copiada).",
          "Elige la duración aproximada de cada fragmento (recomendado: ~3 min) y pulsa «Generar fragmentos»."
        ],
        tip: "El botón «Normalizar YouTube» convierte cualquier enlace normal a embed con enablejsapi=1 para que los alumnos salten al segundo exacto al hacer clic en un texto.",
        targetSection: "admin",
        targetLabel: "Ir a Gestión de contenidos"
      },
      {
        id: "doc-4",
        title: "Revisar fragmentos y publicar",
        summary: "Antes de guardar en la base de datos, siempre puedes editar manualmente cada fragmento para corregir términos en hebreo o títulos.",
        checklist: [
          "Revisa los títulos y corrige palabras hebreas que YouTube haya transcrito mal (ej. Shabat, Halajá, Mishná, Melajot, Javrutá).",
          "Si el servidor tiene IA editorial configurada, puedes marcar «Pulir títulos y términos hebreos con IA (opcional)» manteniendo intactos los tiempos.",
          "Pulsa «Guardar cambios» y confirma el aviso verde de guardado en la base de datos.",
          "Abre el Folio de Estudio y haz clic en dos fragmentos para comprobar que el video salta al minuto correcto."
        ],
        tip: "Al actualizar un Shiur, tanto el Folio como las respuestas de la Javrutá leen automáticamente la clase actualizada desde el servidor.",
        targetSection: "study",
        targetLabel: "Verificar en Folio de estudio"
      },
      {
        id: "doc-5",
        title: "Sumar Fuentes Halájicas y Podcast",
        summary: "Complementa tus clases con textos de referencia en el Índice de Fuentes y episodios de audio para escuchar en movimiento.",
        checklist: [
          "En la pestaña «Fuentes» de Gestión de contenidos, carga la cita canónica, categoría, época, resumen y texto fuente.",
          "En la pestaña «Podcast», crea un episodio vinculado al shiurId con su audioUrl, tamaño en bytes (para el feed RSS) y capítulos.",
          "También puedes generar un resumen en audio a dos voces desde la sección «Escuchar (Podcast)» eligiendo una clase del selector."
        ],
        tip: "Solo los episodios marcados como listos para feed con URL y tamaño de audio válido se publican en el RSS público.",
        targetSection: "listen",
        targetLabel: "Abrir sección Escuchar"
      }
    ]
  },
  {
    id: "admin",
    badge: "Administrador",
    title: "Cómo administrar portada, Meet, RAG y usuarios",
    subtitle: "Control editorial completo con sesiones verificadas por rol, textos institucionales, Corpus RAG (PDF/texto) y perfiles de la comunidad.",
    steps: [
      {
        id: "adm-1",
        title: "Acceso por sesión y primer ingreso (/cuenta)",
        summary: "Todas las escrituras y la gestión de usuarios se autorizan en el servidor mediante tu sesión autenticada y tu rol asignado.",
        checklist: [
          "Inicia sesión con tu correo y contraseña desde el botón de acceso superior.",
          "Si ingresas por primera vez con contraseña temporal, entra a /cuenta para fijar tu contraseña definitiva: hasta completar ese paso, las operaciones privadas permanecen bloqueadas.",
          "Si un guardado falla por red o permisos, verás un aviso rojo explícito y no se declarará publicado."
        ],
        tip: "Las claves privadas (SCA_SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY, GROQ_API_KEY) viven exclusivamente en las variables de entorno de Vercel Production.",
        targetSection: "admin",
        targetLabel: "Abrir Gestión de contenidos"
      },
      {
        id: "adm-2",
        title: "Personalizar la Portada y Google Meet en vivo",
        summary: "Edita los textos de bienvenida, la frase en hebreo y los datos de la sala semanal de Google Meet sin tocar código.",
        checklist: [
          "En Gestión de contenidos, abre la pestaña «🏠 Configuración Landing».",
          "Actualiza título, subtítulo, aviso comunitario y la URL oficial de la sala de Google Meet con su horario.",
          "Usa el botón «Probar ↗» para comprobar que el enlace de Meet abre correctamente.",
          "Pulsa «💾 Guardar Configuración de la Landing Page» y espera el mensaje verde confirmando la escritura remota."
        ],
        tip: "La vista pública de la portada solo se actualiza cuando el servidor confirma que el cambio se guardó correctamente."
      },
      {
        id: "adm-3",
        title: "Alimentar el Corpus RAG con PDFs o texto",
        summary: "La pestaña Corpus RAG indexa libros en PDF (hasta 20 MB) y textos sueltos con vectores semánticos de 768 dimensiones (Gemini Embeddings) y búsqueda híbrida HNSW + GIN + RRF.",
        checklist: [
          "En Gestión de contenidos, ingresa a la pestaña «Corpus RAG».",
          "Para subir un libro o apunte en PDF (máx. 20 MB), selecciónalo en «📄 Subir PDF al Corpus RAG» y pulsa «Subir e indexar PDF»: tu navegador extrae el texto y lo divide automáticamente en fragmentos (~900 caracteres con overlap y referencia de página).",
          "También puedes cargar o editar fragmentos de texto manualmente indicando una referencia clara en source_file.",
          "Si activas o cambias GEMINI_API_KEY en Vercel, pulsa «Reindexar» una sola vez para recalcular los vectores de todos los fragmentos sin resubir los PDFs."
        ],
        tip: "El chat de Javrutá usa Gemini Flash como motor principal (con respaldo gratuito en Groq) y muestra las fuentes citadas de forma plegable para mantener limpia la vista móvil."
      },
      {
        id: "adm-4",
        title: "Administrar Usuarios y Roles",
        summary: "La lista de usuarios permanece protegida en el servidor y solo es accesible con sesión de Administrador activa.",
        checklist: [
          "Entra en «Gestión de usuarios» con tu sesión de Administrador para consultar los perfiles registrados.",
          "Usa el buscador y el filtro de rol (Estudiantes, Docentes, Administradores) para encontrar cualquier perfil.",
          "Registra nuevos alumnos con «+ Nuevo Usuario» o edita su rol, estado (activo/pendiente/inactivo) y séder activo."
        ],
        tip: "Cada cuenta nueva con contraseña temporal debe cambiar su clave en /cuenta en el primer ingreso para activar sus permisos.",
        targetSection: "users",
        targetLabel: "Ir a Gestión de usuarios"
      }
    ]
  },
  {
    id: "estudiante",
    badge: "Estudiante",
    title: "Cómo estudiar en Beit Avraham",
    subtitle: "Aprovecha al máximo las clases grabadas sincronizadas, tu Javrutá de estudio, el Alefato Hebreo interactivo y tus notas.",
    steps: [
      {
        id: "est-1",
        title: "Estudiar con el Folio sincronizado",
        summary: "Cada clase combina el video del Moré con la transcripción organizada por tramos de tiempo.",
        checklist: [
          "Elige una clase desde la Biblioteca de Shiurim o el selector superior del Folio de Estudio.",
          "Reproduce el video y lee los fragmentos numerados que acompañan la explicación.",
          "Haz clic sobre cualquier pasaje para saltar automáticamente a ese minuto exacto del video."
        ],
        tip: "Tu último pasaje estudiado en cada clase queda recordado en tu navegador para retomar donde dejaste.",
        targetSection: "study",
        targetLabel: "Ir al Folio de estudio"
      },
      {
        id: "est-2",
        title: "Dialogar con Tu Javrutá",
        summary: "Tu compañero de estudio conoce la clase y el minuto exacto que estás mirando, y cita fuentes halájicas tradicionales.",
        checklist: [
          "En el panel derecho del Folio, escribe cualquier pregunta sobre el concepto que acaba de explicar el Moré.",
          "También puedes tocar las sugerencias rápidas para iniciar una pregunta reflexiva.",
          "Revisa las insignias de fuentes citadas debajo de cada respuesta para profundizar."
        ],
        tip: "Para decisiones halájicas prácticas personales, consulta siempre directamente con el Moré o tu rabino."
      },
      {
        id: "est-3",
        title: "Practicar hebreo en el Alefato Interactivo",
        summary: "El Alefato está integrado nativamente en Beit Avraham con 4 modos de práctica sin salir de la plataforma.",
        checklist: [
          "Explora las 22 Consonantes (con sus 5 formas finales Sofit y valor numérico Guematría) y escucha su pronunciación.",
          "Revisa las 13 Vocales (Niqqud) sobre la letra base Álef (א).",
          "Pon a prueba tu memoria con las Flashcards 3D y practica el trazo a mano en el Taller de Caligrafía.",
          "Activa «Modo Inmersivo (Pantalla Completa)» para practicar sin distracciones en móvil o escritorio."
        ],
        tip: "En el Taller de Caligrafía puedes alternar entre la forma Normal y Final (Sofit) en las letras Kaf, Mem, Nun, Pe y Tsadi.",
        targetSection: "alefato",
        targetLabel: "Abrir Alefato interactivo"
      },
      {
        id: "est-4",
        title: "Tomar notas y escuchar en Podcast",
        summary: "Guarda reflexiones propias de cada clase y repasa contenidos en formato audio cuando no puedas ver video.",
        checklist: [
          "Usa la pestaña «Mis notas» dentro del Folio: se autoguardan separadas por cada clase.",
          "Descarga tus apuntes en formato Markdown (.md) en cualquier momento para archivarlos.",
          "Visita «Escuchar (Podcast)» para oír episodios con capítulos, control de velocidad y saltos de 15 segundos."
        ],
        tip: "Las notas actuales se guardan en este navegador; si cambias de dispositivo, expórtalas primero en .md.",
        targetSection: "listen",
        targetLabel: "Ir a Escuchar (Podcast)"
      }
    ]
  }
];

export const SAMPLE_YOUTUBE_URL = "https://youtu.be/MvF15g_3Fek?si=ejemplo";

export const SAMPLE_TRANSCRIPT_YOUTUBE = [
  "0:00",
  "Shalom a todos, bienvenidos a esta clase de Beit Avraham sobre Shabat y Halajá.",
  "0:48",
  "Hoy veremos por qué la Torá vincula el descanso de Shabat con la creación del universo y las 39 melajot.",
  "3:20",
  "En la Mishná y el Talmud se analiza cada categoría creadora para entender el sentido espiritual de detenernos.",
  "6:45",
  "Para cerrar, el Shulján Aruj nos enseña cómo llevar esta santidad a la mesa familiar y la tefilá."
].join("\n");

export const SAMPLE_TRANSCRIPT_SRT = [
  "1",
  "00:00:02,000 --> 00:00:18,000",
  "Bienvenidos al estudio semanal de Kashrut y fuentes del Talmud.",
  "",
  "2",
  "00:00:20,000 --> 00:00:45,000",
  "La Torá repite tres veces el principio de separación entre carne y leche.",
  "",
  "3",
  "00:03:15,000 --> 00:03:50,000",
  "El Zóhar aporta la mirada mística de equilibrio entre Din y Jesed para la vida cotidiana."
].join("\n");

export const TUTORIAL_FAQS: TutorialFaqItem[] = [
  {
    id: "faq-seek",
    question: "¿Cómo salto a un minuto exacto de una clase?",
    answer: "Dentro del Folio de estudio, haz clic sobre cualquier fragmento numerado de la transcripción: el reproductor de YouTube saltará automáticamente a ese segundo exacto.",
    roles: ["estudiante", "docente", "admin"]
  },
  {
    id: "faq-notes",
    question: "¿Se conservan mis notas si cambio de computadora o celular?",
    answer: "Actualmente tus notas se autoguardan en el navegador que estés usando, separadas por cada clase. Si vas a estudiar en otro dispositivo, usa los botones «📄 Word» o «🖨️ PDF» para descargar una copia lista para leer o imprimir.",
    roles: ["estudiante", "docente", "admin"]
  },
  {
    id: "faq-share",
    question: "¿Cómo comparto este tutorial por WhatsApp o correo?",
    answer: "Usa el botón «Copiar enlace /tutorial» arriba de esta página. Esa dirección abre la guía directamente en cualquier teléfono o computadora.",
    roles: ["estudiante", "docente", "admin"]
  },
  {
    id: "faq-privacy",
    question: "¿Qué visibilidad debo elegir en YouTube: «No listado» o «Privado»?",
    answer: "Elige siempre «No listado» (si quieres que solo lo vean quienes entren a Beit Avraham) o «Público». Nunca uses «Privado», porque YouTube impide reproducir videos privados dentro de otra página web.",
    roles: ["docente", "admin"]
  },
  {
    id: "faq-hebrew",
    question: "¿Qué hago si los subtítulos automáticos de YouTube escriben mal palabras en hebreo?",
    answer: "Al pulsar «Generar fragmentos», todos los bloques aparecen editables en pantalla antes de guardar. Puedes corregir palabras como Shabat, Halajá, Mishná o Zóhar en segundos — o activar el pulido opcional con IA si está habilitado en el servidor.",
    roles: ["docente", "admin"]
  },
  {
    id: "faq-token",
    question: "¿Por qué me dice que no tengo permiso al intentar guardar o sembrar contenido?",
    answer: "Si acabas de ingresar con una contraseña temporal, el servidor bloquea las operaciones privadas hasta que fijes tu contraseña definitiva en /cuenta y vuelvas a iniciar sesión.",
    roles: ["docente", "admin"]
  },
  {
    id: "faq-pdf-rag",
    question: "¿Qué tamaño máximo de PDF admite el Corpus RAG y cómo se procesa?",
    answer: "Admite PDFs con texto seleccionable de hasta 20 MB. Tu navegador extrae el texto y lo divide automáticamente en fragmentos con overlap y número de página, que luego se indexan en lotes con vectores de 768 dimensiones.",
    roles: ["docente", "admin"]
  }
];

/** Roles de tutorial visibles según el rol autenticado (visitantes y estudiantes solo ven Estudiante). */
export function getAllowedTutorialRoles(userRole?: TutorialRoleId | null): TutorialRoleId[] {
  if (userRole === "admin") return ["admin", "docente", "estudiante"];
  if (userRole === "docente") return ["docente", "estudiante"];
  return ["estudiante"];
}

/** Solo docentes y administradores ven el simulador de carga de YouTube y transcripciones. */
export function canSeeTutorialSimulator(userRole?: TutorialRoleId | null): boolean {
  return userRole === "admin" || userRole === "docente";
}

export function getVisibleTutorialTracks(userRole?: TutorialRoleId | null): TutorialTrack[] {
  const allowed = getAllowedTutorialRoles(userRole);
  return allowed
    .map(roleId => TUTORIAL_TRACKS.find(track => track.id === roleId))
    .filter((track): track is TutorialTrack => Boolean(track));
}

export function getVisibleTutorialFaqs(userRole?: TutorialRoleId | null): TutorialFaqItem[] {
  const allowed = new Set(getAllowedTutorialRoles(userRole));
  return TUTORIAL_FAQS.filter(faq => faq.roles.some(role => allowed.has(role)));
}
