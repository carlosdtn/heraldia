import type { Metadata } from "next";
import Link from "next/link";

import { LanguageToggle } from "@/components/i18n/language-toggle";
import { getServerTranslator } from "@/lib/i18n/server";
import { withLocale } from "@/lib/i18n/url";

import styles from "./privacy.module.css";

const copy = {
  en: {
    title: "Privacy at Heraldia",
    description:
      "How Heraldia handles surname research, family context, generated emblems, public links and rate-limit data.",
    updated: "Last updated: August 10, 2026",
    intro:
      "Heraldia is a surname research and artistic-emblem service, not a genealogy database. It stores only what is needed to reduce model cost, restore a local draft, protect the service and create links that a visitor explicitly chooses to share.",
    sections: [
      {
        title: "What is sent to AI providers",
        paragraphs: [
          "The surname and optional family geographic or period context are sent to the configured research provider. The resulting visual brief is sent to OpenAI for image generation.",
          "Family context is treated as a statement from the visitor. It is not evidence of origin, ancestry, lineage membership, nobility or heraldic rights.",
        ],
      },
      {
        title: "Shared surname research",
        paragraphs: [
          "Public-record surname research is cached by normalized surname and generated-content language and may be reused for every visitor requesting that language. Family context is removed before this shared copy is stored.",
          "The language toggle translates the interface. New research is generated in the selected language, while existing generated research and emblem descriptions are never automatically translated when the toggle changes.",
          "Research becomes eligible for refresh after 30 days. A permanent surname page may retain the latest available version so its URL does not disappear while research is refreshed.",
        ],
      },
      {
        title: "Generated emblems and sharing",
        paragraphs: [
          "A canonical surname-and-style image may be stored internally and reused to reduce image-generation cost. It contains no family context and does not receive a public personal page by default.",
          "A personal variation is not stored on the server unless the visitor chooses Share. That action creates a public, unguessable link. Public share links are retained so links do not break; removal can be requested through the contact page below.",
        ],
      },
      {
        title: "Data kept in the browser",
        paragraphs: [
          "The current draft's research and metadata may be saved in localStorage. PNG files are kept as local blobs in IndexedDB instead of base64 text. If an emblem was shared, Heraldia first attempts to restore it from its public URL and uses the local blob as a fallback.",
          "Starting a new search clears the local draft and its image blobs only; it does not delete a public link that was already created.",
        ],
      },
      {
        title: "Rate-limit data",
        paragraphs: [
          "The client IP address is transformed with a keyed HMAC before storage. Heraldia stores only the resulting identifier and request counters. The original IP address is not stored in the rate-limit table, and rows older than seven days are removed during normal limit checks.",
          "The site owner may temporarily authorize a trusted browser for production testing with a server-only secret. The browser receives a signed, secure, HTTP-only cookie that expires after 12 hours; the secret itself is not stored in the browser. This access changes quotas and cooldowns only and does not expose visitor data.",
        ],
      },
      {
        title: "Anonymous usage analytics",
        paragraphs: [
          "Heraldia uses Vercel Web Analytics to understand aggregate page views, referrers, countries, devices and browsers. Vercel reports anonymized usage metrics and does not use cookies to identify visitors for this service.",
        ],
      },
      {
        title: "Security and access",
        paragraphs: [
          "Supabase tables use row-level security and deny direct browser access. Elevated database and OpenAI keys remain on the server. Emblem files are stored in a private bucket and are served only through Heraldia after the shareability check succeeds.",
        ],
      },
    ],
    contact: "Questions or removal requests can be sent through",
    contactLink: "the Carlos Tarmeno contact page",
    back: "Back to Heraldia",
  },
  es: {
    title: "Privacidad en Heraldia",
    description:
      "Cómo Heraldia maneja la investigación de apellidos, el contexto familiar, los emblemas generados, los enlaces públicos y los límites de uso.",
    updated: "Última actualización: 10 de agosto de 2026",
    intro:
      "Heraldia es un servicio de investigación de apellidos y emblemas artísticos, no una base de datos genealógica. Solo almacena lo necesario para reducir costos de modelos, restaurar un borrador local, proteger el servicio y crear enlaces que una persona decide compartir explícitamente.",
    sections: [
      {
        title: "Información enviada a proveedores de IA",
        paragraphs: [
          "El apellido y el contexto geográfico o temporal familiar opcional se envían al proveedor de investigación configurado. El brief visual resultante se envía a OpenAI para generar la imagen.",
          "El contexto familiar se trata como una declaración del visitante. No es evidencia de origen, ascendencia, pertenencia a un linaje, nobleza ni derechos heráldicos.",
        ],
      },
      {
        title: "Investigación compartida del apellido",
        paragraphs: [
          "La investigación de registros públicos se almacena por apellido normalizado e idioma del contenido generado, y puede reutilizarse para visitantes que soliciten ese idioma. El contexto familiar se elimina antes de guardar esta copia compartida.",
          "El selector de idioma traduce la interfaz. Las investigaciones nuevas se generan en el idioma elegido; una investigación y las descripciones de un emblema ya generados nunca se traducen automáticamente al cambiar el selector.",
          "La investigación puede actualizarse después de 30 días. Una página permanente del apellido puede conservar la última versión disponible para que su URL no desaparezca durante una actualización.",
        ],
      },
      {
        title: "Emblemas generados y enlaces compartidos",
        paragraphs: [
          "Una imagen canónica por apellido y estilo puede almacenarse internamente y reutilizarse para reducir el costo de generación. No contiene contexto familiar ni recibe una página personal pública por defecto.",
          "Una variación personal no se almacena en el servidor hasta que el visitante elige Compartir. Esa acción crea un enlace público difícil de adivinar. Los enlaces se conservan para no romper URLs; se puede solicitar su eliminación mediante la página de contacto indicada abajo.",
        ],
      },
      {
        title: "Datos guardados en el navegador",
        paragraphs: [
          "La investigación y los metadatos del borrador actual pueden guardarse en localStorage. Los PNG se conservan como blobs locales en IndexedDB, no como texto base64. Si un emblema fue compartido, Heraldia primero intenta restaurarlo desde su URL pública y usa el blob local como respaldo.",
          "Iniciar una nueva búsqueda elimina el borrador local y sus blobs de imagen únicamente; no borra un enlace público creado previamente.",
        ],
      },
      {
        title: "Datos para límites de uso",
        paragraphs: [
          "La dirección IP se transforma con un HMAC con clave antes de almacenarse. Heraldia guarda únicamente el identificador resultante y contadores de solicitudes. La IP original no se almacena en la tabla de límites, y las filas de más de siete días se eliminan durante las verificaciones normales.",
          "El propietario del sitio puede autorizar temporalmente un navegador de confianza para hacer pruebas en producción mediante un secreto disponible solo en el servidor. El navegador recibe una cookie firmada, segura y HTTP-only que caduca después de 12 horas; el secreto no se almacena en el navegador. Este acceso solo modifica cuotas y tiempos de espera, y no expone datos de visitantes.",
        ],
      },
      {
        title: "Analíticas de uso anónimas",
        paragraphs: [
          "Heraldia utiliza Vercel Web Analytics para conocer de forma agregada las vistas de páginas, referencias, países, dispositivos y navegadores. Vercel presenta métricas de uso anonimizadas y no utiliza cookies para identificar visitantes en este servicio.",
        ],
      },
      {
        title: "Seguridad y acceso",
        paragraphs: [
          "Las tablas de Supabase usan seguridad por filas y rechazan el acceso directo desde el navegador. Las claves elevadas de base de datos y OpenAI permanecen en el servidor. Los emblemas viven en un bucket privado y solo se sirven después de comprobar que fueron compartidos.",
        ],
      },
    ],
    contact:
      "Las consultas o solicitudes de eliminación pueden enviarse mediante",
    contactLink: "la página de contacto de Carlos Tarmeno",
    back: "Volver a Heraldia",
  },
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getServerTranslator();
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://heraldia.carlostarmeno.com";
  const path = "/privacy";
  const canonical = `${siteUrl}${withLocale(path, locale)}`;
  return {
    title: `${copy[locale].title} — Heraldia`,
    description: copy[locale].description,
    alternates: {
      canonical,
      languages: {
        en: `${siteUrl}${withLocale(path, "en")}`,
        es: `${siteUrl}${withLocale(path, "es")}`,
      },
    },
    openGraph: { url: canonical },
  };
}

export default async function PrivacyPage() {
  const { locale } = await getServerTranslator();
  const content = copy[locale];
  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <Link className={styles.brand} href={withLocale("/", locale)}>
            Heraldia
          </Link>
          <LanguageToggle />
        </header>
        <article>
          <span className={styles.eyebrow}>{content.updated}</span>
          <h1>{content.title}</h1>
          <p className={styles.intro}>{content.intro}</p>
          {content.sections.map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </section>
          ))}
          <p className={styles.contact}>
            {content.contact}{" "}
            <a
              href="https://www.carlostarmeno.com/#contact"
              target="_blank"
              rel="noreferrer"
            >
              {content.contactLink}
            </a>
            .
          </p>
          <Link className={styles.back} href={withLocale("/", locale)}>
            {content.back}
          </Link>
        </article>
      </div>
    </main>
  );
}
