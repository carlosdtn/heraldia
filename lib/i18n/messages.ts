export const LOCALES = ["en", "es"] as const;
export type Locale = (typeof LOCALES)[number];

const en = {
  "meta.title": "Heraldia — One surname. A visual history.",
  "meta.description":
    "Research the probable historical, linguistic, and geographic context of a surname and create an original artistic emblem.",
  "language.label": "Language",
  "language.en": "English",
  "language.es": "Spanish",
  "header.tagline": "Contemporary heraldic archive",
  "hero.eyebrow": "Original emblems",
  "hero.title": "One surname.",
  "hero.emphasis": "A visual history.",
  "hero.description":
    "Explore the probable context of your surname and create an original emblem inspired by its history.",
  "form.aria": "Surname research form",
  "form.surname": "Surname",
  "form.country": "Family country or territory · optional",
  "form.province": "State, province, region or department · optional",
  "form.locality": "City, town, municipality or locality · optional",
  "form.period": "Approximate period, year or century · optional",
  "form.countryPlaceholder": "Country or territory",
  "form.provincePlaceholder": "State, province, region or department",
  "form.localityPlaceholder": "City, town, municipality or locality",
  "form.periodPlaceholder": "For example, 1880 or 19th century",
  "form.style": "Visual style",
  "form.working": "Working…",
  "form.researchAgain": "Research again",
  "form.discover": "Discover my surname",
  "form.tryExample": "Try Castañeda",
  "form.invalidSurname":
    "Enter a valid surname using letters, spaces, hyphens, or apostrophes.",
  "form.privacy":
    "Your surname and family context are sent to the research provider. Visual briefs are sent to OpenAI. Heraldia may reuse a canonical surname-and-style image to reduce cost. A personal variation is public only after you choose Share, and family context is never included.",
  "style.traditional-heraldic": "Traditional heraldic",
  "style.iberian-medieval": "Medieval Iberian",
  "style.contemporary-minimal": "Contemporary minimal",
  "style.epic-fantasy": "Epic fantasy",
  "loading.map": "Preparing the map…",
  "loading.origin": "Searching for the probable origin…",
  "loading.sources": "Comparing independent sources…",
  "loading.evidence": "Separating evidence from inference…",
  "loading.brief": "Building the visual brief…",
  "results.disclaimer":
    "These emblems are original artistic interpretations inspired by probable historical and cultural context. Sharing a surname does not establish descent from a lineage or rights to a historical coat of arms.",
  "results.clear": "Start a new search",
  "results.storageWarning":
    "This research could not be saved in your browser and may be lost if you refresh or leave this page.",
  "footer.builtBy": "Built by",
  "footer.collaboration": "in collaboration with",
  "footer.privacy": "Privacy",
  "confidence.high": "High confidence",
  "confidence.medium": "Medium confidence",
  "confidence.low": "Low confidence",
  "confidence.unknown": "Unknown confidence",
  "common.notEstablished": "Not established",
  "common.noEvidence": "No sufficient evidence was found.",
  "result.viewSurname": "View surname page",
  "result.originalEmblem": "original emblem",
  "result.generating": "Generating original emblem",
  "result.composing": "Composing symbols",
  "result.paletteBalance": "Balancing the palette",
  "result.rendering": "Rendering the final artwork",
  "result.notGenerated": "Emblem not generated",
  "result.download": "Download PNG",
  "result.regenerate": "Create another version",
  "result.openShare": "Open share page",
  "result.share": "Share",
  "result.creatingLink": "Creating link…",
  "result.shareFailed":
    "The share link could not be created. Please try again.",
  "result.etymology": "Etymology",
  "result.probableOrigin": "Probable origin",
  "result.earliest": "Earliest reference found",
  "result.familyBranch": "User-declared family branch",
  "result.variants": "Spelling variants",
  "result.symbols": "Suggested symbols",
  "result.palette": "Emblem palette",
  "result.interpretation": "Artistic interpretation",
  "result.distribution": "Current distribution",
  "result.contradictions": "Source contradictions",
  "result.heraldry": "Lineage-specific heraldic references",
  "result.sources": "Sources consulted",
  "map.aria": "Probable surname origins map",
  "map.context": "Geographic context",
  "map.title": "Probable surname origins",
  "map.disclaimer":
    "Approximate map positions based on the researched places, not proof of ancestry.",
  "map.approximate": "{confidence} confidence · approximate position",
  "error.researchFailed": "Research failed.",
  "error.imageFailed": "Image generation failed.",
  "error.requestFailed": "The request could not be completed.",
  "error.RESEARCH_FAILED": "Research could not be completed.",
  "error.RESEARCH_TIMEOUT": "Research took too long.",
  "error.CONFIGURATION_ERROR": "This feature is not configured.",
  "error.IMAGE_GENERATION_FAILED": "The emblem could not be generated.",
  "error.INVALID_REQUEST": "The request is invalid.",
  "error.PUBLISH_FAILED": "The share link could not be created.",
  "rate.title": "Request limit reached",
  "rate.DAILY_LIMIT":
    "You have reached today’s limit. You can try again after the daily window resets.",
  "rate.COOLDOWN": "Please wait before trying this action again.",
  "rate.CONCURRENT_LIMIT":
    "Another request is still running for this connection.",
  "rate.RATE_LIMIT_UNAVAILABLE":
    "This feature is temporarily unavailable because its protection service could not be reached.",
  "rate.retry": "Try again in {time}.",
  "rate.close": "Close",
  "surname.archive": "Surname archive",
  "surname.metaTitle": "{surname}: origin, meaning and history — Heraldia",
  "surname.metaDescription":
    "Research about the probable historical and linguistic context of the surname {surname}.",
  "surname.reviewed": "Research reviewed {date}",
  "surname.modernDistribution": "Modern distribution",
  "surname.sources": "Sources",
  "surname.createEmblem": "Create an original emblem",
  "surname.empty":
    "This permanent surname page exists, but its research is not currently available. Search the surname again to refresh it.",
  "surname.research": "Research this surname",
  "surname.disclaimer":
    "This page summarizes public-record research about a surname. Sharing a surname does not establish ancestry, membership in a historical lineage, nobility, or rights to a coat of arms.",
  "emblem.title": "an original emblem by Heraldia",
  "emblem.metaDescription":
    "{style} emblem inspired by the probable history of the surname {surname}.",
  "emblem.palette": "Palette",
  "emblem.symbols": "Symbols",
  "emblem.create": "Create your own emblem",
  "emblem.copy": "Copy link",
  "emblem.copied": "Link copied",
  "emblem.disclaimer":
    "This emblem is an original artistic interpretation inspired by the probable historical and cultural context of the surname {surname}. Sharing a surname does not establish descent from a lineage or rights to a historical coat of arms.",
} as const;

type MessageKey = keyof typeof en;

const es: Record<MessageKey, string> = {
  "meta.title": "Heraldia — Un apellido. Una historia visual.",
  "meta.description":
    "Investiga el probable contexto histórico, lingüístico y geográfico de un apellido y crea un emblema artístico original.",
  "language.label": "Idioma",
  "language.en": "Inglés",
  "language.es": "Español",
  "header.tagline": "Archivo heráldico contemporáneo",
  "hero.eyebrow": "Emblemas originales",
  "hero.title": "Un apellido.",
  "hero.emphasis": "Una historia visual.",
  "hero.description":
    "Explora el contexto probable de tu apellido y crea un emblema original inspirado en su historia.",
  "form.aria": "Formulario de investigación de apellidos",
  "form.surname": "Apellido",
  "form.country": "País o territorio de la rama familiar · opcional",
  "form.province": "Estado, provincia, región o departamento · opcional",
  "form.locality": "Ciudad, pueblo, municipio o localidad · opcional",
  "form.period": "Periodo, año o siglo aproximado · opcional",
  "form.countryPlaceholder": "País o territorio",
  "form.provincePlaceholder": "Estado, provincia, región o departamento",
  "form.localityPlaceholder": "Ciudad, pueblo, municipio o localidad",
  "form.periodPlaceholder": "Por ejemplo, 1880 o siglo XIX",
  "form.style": "Estilo visual",
  "form.working": "Procesando…",
  "form.researchAgain": "Investigar otra vez",
  "form.discover": "Descubrir mi apellido",
  "form.tryExample": "Probar Castañeda",
  "form.invalidSurname":
    "Ingresa un apellido válido usando letras, espacios, guiones o apóstrofes.",
  "form.privacy":
    "Tu apellido y contexto familiar se envían al proveedor de investigación. Los briefs visuales se envían a OpenAI. Heraldia puede reutilizar una imagen canónica por apellido y estilo para reducir costos. Una variación personal solo es pública cuando eliges Compartir, y el contexto familiar nunca se incluye.",
  "style.traditional-heraldic": "Heráldico tradicional",
  "style.iberian-medieval": "Ibérico medieval",
  "style.contemporary-minimal": "Minimalista contemporáneo",
  "style.epic-fantasy": "Fantasía épica",
  "loading.map": "Preparando el mapa…",
  "loading.origin": "Buscando el origen probable…",
  "loading.sources": "Comparando fuentes independientes…",
  "loading.evidence": "Separando evidencia de inferencias…",
  "loading.brief": "Construyendo el brief visual…",
  "results.disclaimer":
    "Estos emblemas son interpretaciones artísticas originales inspiradas en un contexto histórico y cultural probable. Compartir un apellido no demuestra descendencia ni derechos sobre un escudo histórico.",
  "results.clear": "Iniciar una nueva búsqueda",
  "results.storageWarning":
    "Esta investigación no pudo guardarse en tu navegador y podría perderse si recargas o abandonas la página.",
  "footer.builtBy": "Creado por",
  "footer.collaboration": "en colaboración con",
  "footer.privacy": "Privacidad",
  "confidence.high": "Confianza alta",
  "confidence.medium": "Confianza media",
  "confidence.low": "Confianza baja",
  "confidence.unknown": "Confianza desconocida",
  "common.notEstablished": "No establecido",
  "common.noEvidence": "No se encontró evidencia suficiente.",
  "result.viewSurname": "Ver página del apellido",
  "result.originalEmblem": "emblema original",
  "result.generating": "Generando emblema original",
  "result.composing": "Componiendo símbolos",
  "result.paletteBalance": "Equilibrando la paleta",
  "result.rendering": "Renderizando la obra final",
  "result.notGenerated": "Emblema no generado",
  "result.download": "Descargar PNG",
  "result.regenerate": "Crear otra versión",
  "result.openShare": "Abrir página compartida",
  "result.share": "Compartir",
  "result.creatingLink": "Creando enlace…",
  "result.shareFailed": "No se pudo crear el enlace. Inténtalo nuevamente.",
  "result.etymology": "Etimología",
  "result.probableOrigin": "Origen probable",
  "result.earliest": "Referencia más antigua encontrada",
  "result.familyBranch": "Rama familiar declarada por el usuario",
  "result.variants": "Variantes ortográficas",
  "result.symbols": "Símbolos sugeridos",
  "result.palette": "Paleta del emblema",
  "result.interpretation": "Interpretación artística",
  "result.distribution": "Distribución actual",
  "result.contradictions": "Contradicciones entre fuentes",
  "result.heraldry": "Referencias heráldicas de linajes específicos",
  "result.sources": "Fuentes consultadas",
  "map.aria": "Mapa de orígenes probables del apellido",
  "map.context": "Contexto geográfico",
  "map.title": "Orígenes probables del apellido",
  "map.disclaimer":
    "Posiciones aproximadas basadas en los lugares investigados; no demuestran ascendencia.",
  "map.approximate": "confianza {confidence} · posición aproximada",
  "error.researchFailed": "La investigación falló.",
  "error.imageFailed": "La generación de imagen falló.",
  "error.requestFailed": "No se pudo completar la solicitud.",
  "error.RESEARCH_FAILED": "No se pudo completar la investigación.",
  "error.RESEARCH_TIMEOUT": "La investigación tardó demasiado.",
  "error.CONFIGURATION_ERROR": "Esta función no está configurada.",
  "error.IMAGE_GENERATION_FAILED": "No se pudo generar el emblema.",
  "error.INVALID_REQUEST": "La solicitud no es válida.",
  "error.PUBLISH_FAILED": "No se pudo crear el enlace para compartir.",
  "rate.title": "Límite de solicitudes alcanzado",
  "rate.DAILY_LIMIT":
    "Alcanzaste el límite de hoy. Podrás intentarlo nuevamente cuando se reinicie la ventana diaria.",
  "rate.COOLDOWN": "Espera antes de volver a intentar esta acción.",
  "rate.CONCURRENT_LIMIT":
    "Todavía hay otra solicitud en curso para esta conexión.",
  "rate.RATE_LIMIT_UNAVAILABLE":
    "Esta función está temporalmente inhabilitada porque no se pudo acceder a su servicio de protección.",
  "rate.retry": "Inténtalo nuevamente en {time}.",
  "rate.close": "Cerrar",
  "surname.archive": "Archivo de apellidos",
  "surname.metaTitle": "{surname}: origen, significado e historia — Heraldia",
  "surname.metaDescription":
    "Investigación sobre el probable contexto histórico y lingüístico del apellido {surname}.",
  "surname.reviewed": "Investigación revisada el {date}",
  "surname.modernDistribution": "Distribución moderna",
  "surname.sources": "Fuentes",
  "surname.createEmblem": "Crear un emblema original",
  "surname.empty":
    "Esta página permanente del apellido existe, pero su investigación no está disponible actualmente. Busca el apellido nuevamente para actualizarla.",
  "surname.research": "Investigar este apellido",
  "surname.disclaimer":
    "Esta página resume investigación de registros públicos sobre un apellido. Compartir un apellido no demuestra ascendencia, pertenencia a un linaje histórico, nobleza ni derechos sobre un escudo.",
  "emblem.title": "un emblema original de Heraldia",
  "emblem.metaDescription":
    "Emblema de estilo {style} inspirado en la historia probable del apellido {surname}.",
  "emblem.palette": "Paleta",
  "emblem.symbols": "Símbolos",
  "emblem.create": "Crea tu propio emblema",
  "emblem.copy": "Copiar enlace",
  "emblem.copied": "Enlace copiado",
  "emblem.disclaimer":
    "Este emblema es una interpretación artística original inspirada en el probable contexto histórico y cultural del apellido {surname}. Compartir un apellido no demuestra descendencia ni derechos sobre un escudo histórico.",
};

export const messages = { en, es } as const;

export function isLocale(value: string | null | undefined): value is Locale {
  return value === "en" || value === "es";
}

export function translate(
  locale: Locale,
  key: MessageKey,
  values: Record<string, string | number> = {},
) {
  let message: string = messages[locale][key];
  for (const [name, value] of Object.entries(values)) {
    message = message.replaceAll(`{${name}}`, String(value));
  }
  return message;
}

export type { MessageKey };
