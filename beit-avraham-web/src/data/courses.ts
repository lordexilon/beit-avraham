export interface Course {
  id: string;
  title: string;
  description: string;
  teacher: string;
  level: string;
  durationLabel: string;
  shiurIds: string[];
  requiresEnrollment: boolean;
  enabled?: boolean;
  contactInfo?: string;
}

export type EnrollmentStatus = "pendiente" | "activo" | "rechazado";

export interface CourseEnrollment {
  id: string;
  project_name: string;
  user_id: string;
  user_name: string;
  user_email: string;
  course_slug: string;
  status: EnrollmentStatus;
  requested_at: string;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  note?: string | null;
}

export const DEFAULT_CONTACT_NOTICE =
  "Tu solicitud está en proceso de aprobación. Si no se habilita a la brevedad, por favor comunicate con los responsables de Beit Avraham.";

/**
 * Catálogo inicial de cursos agrupando los shiurim base.
 * Puede personalizarse y ampliarse desde Gestión de Contenidos -> Cursos.
 */
export const COURSES_CATALOG: Course[] = [
  {
    id: "curso-halaja-shabat",
    title: "Fundamentos de Halajá, Shabat y Kashrut",
    description:
      "Recorrido práctico y profundo por las leyes de Shabat, las 39 Melajot y los principios esenciales de Kashrut en el hogar judío.",
    teacher: "Moré Julio Valdez",
    level: "Inicial / Intermedio",
    durationLabel: "2 clases · 2 semanas",
    shiurIds: ["shabat-01", "kashrut-01"],
    requiresEnrollment: true,
    contactInfo: "admin@beitavraham.org"
  },
  {
    id: "curso-cabala-mistica",
    title: "Introducción a la Cábala y el Árbol de la Vida",
    description:
      "Estudio guiado de las 10 Sefirot, el Séfer Yetzirá y el Zóhar aplicados al crecimiento espiritual cotidiano.",
    teacher: "Moré Julio Valdez",
    level: "Intermedio",
    durationLabel: "2 clases · 2 semanas",
    shiurIds: ["cabala-01", "cabala-02"],
    requiresEnrollment: true,
    contactInfo: "admin@beitavraham.org"
  },
  {
    id: "curso-tora-avot-tefila",
    title: "Torá, Pirké Avot y el Sentido de la Tefilá",
    description:
      "Transmisión de la Torá desde el Sinaí, ética de nuestros sabios y herramientas para una plegaria con Kavaná.",
    teacher: "Moré Julio Valdez",
    level: "Abierto a todos",
    durationLabel: "3 clases · 3 semanas",
    shiurIds: ["avot-01", "bereshit-01", "tefila-01"],
    requiresEnrollment: true,
    contactInfo: "admin@beitavraham.org"
  }
];
