"use client";

import { useState, useEffect, useCallback } from "react";
import type { Shiur } from "../data/shiurim";
import type { UserProfile } from "../lib/content/store";
import {
  COURSES_CATALOG,
  DEFAULT_CONTACT_NOTICE,
  type Course,
  type CourseEnrollment,
  type EnrollmentStatus
} from "../data/courses";

interface CoursesSectionProps {
  shiurim: Shiur[];
  currentUser: UserProfile | null;
  onOpenShiur: (shiurId: string) => void;
  onOpenLogin: () => void;
}

export default function CoursesSection({
  shiurim,
  currentUser,
  onOpenShiur,
  onOpenLogin
}: CoursesSectionProps) {
  const [courses, setCourses] = useState<Course[]>(COURSES_CATALOG);
  const [enrollments, setEnrollments] = useState<CourseEnrollment[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "info" | "error"; text: string } | null>(null);

  // Formulario rápido de creación de curso (Admin / Docente)
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newCourse, setNewCourse] = useState({
    id: "",
    title: "",
    description: "",
    teacher: "Moré Julio Valdez",
    level: "Inicial / Intermedio",
    durationLabel: "3 clases · 3 semanas",
    contactInfo: "admin@beitavraham.org",
    shiurIds: [] as string[]
  });

  const isStaff = currentUser?.role === "admin" || currentUser?.role === "docente";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const cRes = await fetch("/api/cursos", { cache: "no-store" });
      if (cRes.ok) {
        const cData = await cRes.json();
        if (Array.isArray(cData.items) && cData.items.length > 0) {
          setCourses(cData.items);
        }
      }
      if (currentUser) {
        const eRes = await fetch("/api/inscripciones", { cache: "no-store" });
        if (eRes.ok) {
          const eData = await eRes.json();
          if (Array.isArray(eData.items)) {
            setEnrollments(eData.items);
          }
        }
      } else {
        setEnrollments([]);
      }
    } catch {
      // Mantener catálogo base en caso de fallo de red
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function requestEnrollment(course: Course) {
    if (!currentUser) {
      onOpenLogin();
      return;
    }
    setBusyId(course.id);
    setFeedback(null);
    try {
      const res = await fetch("/api/inscripciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ course_slug: course.id })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "No se pudo enviar la solicitud.");
      setFeedback({
        tone: "info",
        text: data?.notice || DEFAULT_CONTACT_NOTICE
      });
      await loadData();
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : "Error al solicitar inscripción."
      });
    } finally {
      setBusyId(null);
    }
  }

  async function reviewEnrollment(enrollmentId: string, status: EnrollmentStatus) {
    setBusyId(enrollmentId);
    setFeedback(null);
    try {
      const res = await fetch("/api/inscripciones", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: enrollmentId, status })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "No se pudo actualizar la solicitud.");
      setFeedback({
        tone: "ok",
        text: status === "activo" ? "Inscripción aprobada y habilitada para el alumno." : "Solicitud marcada como rechazada."
      });
      await loadData();
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : "Error al actualizar inscripción."
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault();
    setBusyId("create-course");
    setFeedback(null);
    try {
      const res = await fetch("/api/cursos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...newCourse, requiresEnrollment: true })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "No se pudo crear el curso.");
      setFeedback({ tone: "ok", text: `Curso "${newCourse.title}" guardado correctamente.` });
      setShowCreateForm(false);
      setNewCourse({
        id: "",
        title: "",
        description: "",
        teacher: "Moré Julio Valdez",
        level: "Inicial / Intermedio",
        durationLabel: "3 clases · 3 semanas",
        contactInfo: "admin@beitavraham.org",
        shiurIds: []
      });
      await loadData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Error al crear curso." });
    } finally {
      setBusyId(null);
    }
  }

  function startEditCourse(course: Course) {
    setNewCourse({
      id: course.id,
      title: course.title,
      description: course.description,
      teacher: course.teacher,
      level: course.level,
      durationLabel: course.durationLabel,
      contactInfo: course.contactInfo || "admin@beitavraham.org",
      shiurIds: [...course.shiurIds]
    });
    setShowCreateForm(true);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function toggleCourseEnabled(course: Course) {
    const nextEnabled = course.enabled === false;
    setBusyId(`toggle-${course.id}`);
    setFeedback(null);
    try {
      const res = await fetch("/api/cursos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...course, enabled: nextEnabled })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "No se pudo cambiar el estado del curso.");
      setFeedback({
        tone: "ok",
        text: nextEnabled
          ? `Curso "${course.title}" habilitado y visible para estudiantes.`
          : `Curso "${course.title}" deshabilitado (oculto para estudiantes, visible solo para admin/docente).`
      });
      await loadData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Error al actualizar estado del curso." });
    } finally {
      setBusyId(null);
    }
  }

  const pendingRequests = enrollments.filter(e => e.status === "pendiente");
  const myEnrollmentByCourse = new Map(
    enrollments
      .filter(e => currentUser && e.user_id === currentUser.id)
      .map(e => [e.course_slug, e])
  );

  return (
    <section className="library-section" style={{ maxWidth: "1020px", margin: "0 auto", padding: "24px 16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "12px", flexWrap: "wrap", marginBottom: "20px" }}>
        <div>
          <p className="eyebrow">PROGRAMA DE ESTUDIO</p>
          <h1 style={{ margin: "4px 0 6px" }}>Cursos e Inscripciones</h1>
          <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.92rem" }}>
            Podés solicitar inscripción a uno o más cursos. El equipo docente o administrativo confirmará tu acceso en la plataforma.
          </p>
        </div>
        {isStaff && (
          <button
            type="button"
            className="primary-button"
            style={{ marginTop: 0 }}
            onClick={() => setShowCreateForm(prev => !prev)}
          >
            {showCreateForm ? "✕ Cerrar formulario" : "+ Nuevo Curso"}
          </button>
        )}
      </div>

      {feedback && (
        <div
          role="status"
          style={{
            marginBottom: "18px",
            padding: "12px 16px",
            borderRadius: "8px",
            fontSize: "0.88rem",
            border: feedback.tone === "error" ? "1px solid #dc2626" : feedback.tone === "ok" ? "1px solid #16a34a" : "1px solid #c5a059",
            background: feedback.tone === "error" ? "#fef2f2" : feedback.tone === "ok" ? "#f0fdf4" : "#fbf8f0",
            color: "#1a2639"
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* Panel Staff: Crear Curso */}
      {isStaff && showCreateForm && (
        <form
          onSubmit={handleCreateCourse}
          style={{
            background: "#fff",
            border: "1px solid var(--line)",
            borderRadius: "10px",
            padding: "18px",
            marginBottom: "24px",
            display: "grid",
            gap: "12px"
          }}
        >
          <h3 style={{ margin: 0 }}>Crear / Actualizar Curso</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px" }}>
            <div className="admin-field">
              <label>ID (slug sin espacios)</label>
              <input
                required
                value={newCourse.id}
                onChange={e => setNewCourse({ ...newCourse, id: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })}
                placeholder="curso-shabat-avanzado"
              />
            </div>
            <div className="admin-field">
              <label>Título del curso</label>
              <input
                required
                value={newCourse.title}
                onChange={e => setNewCourse({ ...newCourse, title: e.target.value })}
                placeholder="Ej: Leyes de Shabat Nivel 1"
              />
            </div>
            <div className="admin-field">
              <label>Extensión / Duración</label>
              <input
                value={newCourse.durationLabel}
                onChange={e => setNewCourse({ ...newCourse, durationLabel: e.target.value })}
                placeholder="Ej: 4 clases · 4 semanas"
              />
            </div>
            <div className="admin-field">
              <label>Contacto de responsables</label>
              <input
                value={newCourse.contactInfo}
                onChange={e => setNewCourse({ ...newCourse, contactInfo: e.target.value })}
                placeholder="admin@beitavraham.org"
              />
            </div>
          </div>
          <div className="admin-field">
            <label>Descripción</label>
            <textarea
              rows={2}
              value={newCourse.description}
              onChange={e => setNewCourse({ ...newCourse, description: e.target.value })}
              placeholder="Objetivos y alcance del curso..."
            />
          </div>
          <div className="admin-field">
            <label>Clases (Shiurim) incluidas en este curso</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "6px" }}>
              {shiurim.map(s => {
                const checked = newCourse.shiurIds.includes(s.id);
                return (
                  <label
                    key={s.id}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "6px 10px",
                      borderRadius: "6px",
                      border: checked ? "1px solid #c5a059" : "1px solid var(--line)",
                      background: checked ? "#fbf8f0" : "#fff",
                      fontSize: "0.8rem",
                      cursor: "pointer"
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setNewCourse(prev => ({
                          ...prev,
                          shiurIds: checked
                            ? prev.shiurIds.filter(id => id !== s.id)
                            : [...prev.shiurIds, s.id]
                        }));
                      }}
                    />
                    {s.title}
                  </label>
                );
              })}
            </div>
          </div>
          <div>
            <button type="submit" className="primary-button" disabled={busyId === "create-course"}>
              {busyId === "create-course" ? "Guardando..." : "💾 Guardar Curso"}
            </button>
          </div>
        </form>
      )}

      {/* Panel Staff: Bandeja de Solicitudes Pendientes */}
      {isStaff && (
        <div
          style={{
            background: "#fbf8f0",
            border: "1px solid rgba(197, 160, 89, 0.45)",
            borderRadius: "10px",
            padding: "16px 18px",
            marginBottom: "24px"
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "10px" }}>
            <h2 style={{ margin: 0, fontSize: "1.05rem", color: "var(--ink)" }}>
              📋 Solicitudes de Inscripción ({pendingRequests.length} {pendingRequests.length === 1 ? "pendiente" : "pendientes"})
            </h2>
            <button type="button" className="notes-btn" onClick={loadData} disabled={loading}>
              ↻ Actualizar
            </button>
          </div>

          {enrollments.length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--muted)" }}>
              No hay solicitudes registradas todavía.
            </p>
          ) : (
            <div style={{ display: "grid", gap: "8px" }}>
              {enrollments.map(enr => {
                const courseTitle = courses.find(c => c.id === enr.course_slug)?.title ?? enr.course_slug;
                return (
                  <div
                    key={enr.id}
                    style={{
                      background: "#fff",
                      border: "1px solid var(--line)",
                      borderRadius: "8px",
                      padding: "10px 14px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "12px",
                      flexWrap: "wrap"
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: "0.88rem", color: "var(--ink)" }}>
                        {enr.user_name || enr.user_email}
                      </strong>{" "}
                      <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>({enr.user_email})</span>
                      <div style={{ fontSize: "0.8rem", color: "var(--muted)", marginTop: "2px" }}>
                        Curso: <strong>{courseTitle}</strong> · Estado:{" "}
                        <strong style={{ color: enr.status === "activo" ? "#15803d" : enr.status === "rechazado" ? "#b91c1c" : "#b45309" }}>
                          {enr.status === "activo" ? "✓ Aprobado" : enr.status === "rechazado" ? "✕ Rechazado" : "⏳ Pendiente"}
                        </strong>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "8px" }}>
                      {enr.status !== "activo" && (
                        <button
                          type="button"
                          className="primary-button"
                          style={{ marginTop: 0, padding: "6px 12px", fontSize: "0.78rem" }}
                          disabled={busyId === enr.id}
                          onClick={() => reviewEnrollment(enr.id, "activo")}
                        >
                          ✅ Aprobar
                        </button>
                      )}
                      {enr.status !== "rechazado" && (
                        <button
                          type="button"
                          className="notes-btn"
                          disabled={busyId === enr.id}
                          onClick={() => reviewEnrollment(enr.id, "rechazado")}
                        >
                          ✕ Rechazar
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Catálogo de Cursos */}
      <div style={{ display: "grid", gap: "16px" }}>
        {courses.filter(c => isStaff || c.enabled !== false).map(course => {
          const isDisabled = course.enabled === false;
          const enrollment = myEnrollmentByCourse.get(course.id);
          const hasAccess = isStaff || !course.requiresEnrollment || enrollment?.status === "activo";
          const isPending = !isStaff && enrollment?.status === "pendiente";
          const isRejected = !isStaff && enrollment?.status === "rechazado";
          const courseShiurim = course.shiurIds
            .map(id => shiurim.find(s => s.id === id))
            .filter((s): s is Shiur => Boolean(s));

          return (
            <article
              key={course.id}
              style={{
                background: isDisabled ? "#f8fafc" : "#fff",
                opacity: isDisabled ? 0.85 : 1,
                border: isDisabled ? "1px dashed #94a3b8" : "1px solid var(--line)",
                borderRadius: "12px",
                padding: "18px 20px"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
                <div>
                  <span style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#855812" }}>
                    {course.level} · {course.durationLabel}
                  </span>
                  <h2 style={{ margin: "4px 0 6px", fontSize: "1.15rem", color: "var(--ink)" }}>{course.title}</h2>
                  <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--muted)", lineHeight: 1.55 }}>
                    {course.description}
                  </p>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  {isStaff && (
                    <>
                      <button
                        type="button"
                        className="notes-btn"
                        disabled={busyId === `toggle-${course.id}`}
                        onClick={() => toggleCourseEnabled(course)}
                        title={isDisabled ? "Volver a habilitar curso para estudiantes" : "Ocultar curso a estudiantes"}
                      >
                        {isDisabled ? "🟢 Habilitar" : "⛔ Deshabilitar"}
                      </button>
                      <button
                        type="button"
                        className="notes-btn"
                        onClick={() => startEditCourse(course)}
                        title="Editar título, duración, contacto o clases del curso"
                      >
                        ✏️ Editar
                      </button>
                    </>
                  )}
                  {isDisabled && (
                    <span style={{ display: "inline-block", padding: "4px 10px", borderRadius: "999px", background: "#f1f5f9", border: "1px solid #cbd5e1", color: "#475569", fontSize: "0.76rem", fontWeight: 600 }}>
                      Oculto para alumnos
                    </span>
                  )}
                  {hasAccess ? (
                    <span style={{ display: "inline-block", padding: "4px 10px", borderRadius: "999px", background: "#f0fdf4", border: "1px solid #86efac", color: "#15803d", fontSize: "0.78rem", fontWeight: 600 }}>
                      ✓ Acceso habilitado
                    </span>
                  ) : isPending ? (
                    <span style={{ display: "inline-block", padding: "4px 10px", borderRadius: "999px", background: "#fffbeb", border: "1px solid #fcd34d", color: "#b45309", fontSize: "0.78rem", fontWeight: 600 }}>
                      ⏳ En proceso de aprobación
                    </span>
                  ) : isRejected ? (
                    <span style={{ display: "inline-block", padding: "4px 10px", borderRadius: "999px", background: "#fef2f2", border: "1px solid #fca5a5", color: "#b91c1c", fontSize: "0.78rem", fontWeight: 600 }}>
                      ✕ Solicitud no aprobada
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="primary-button"
                      style={{ marginTop: 0, padding: "8px 16px", fontSize: "0.84rem" }}
                      disabled={busyId === course.id}
                      onClick={() => requestEnrollment(course)}
                    >
                      {busyId === course.id ? "Enviando..." : "📩 Solicitar inscripción"}
                    </button>
                  )}
                </div>
              </div>

              {/* Aviso de espera y contacto cuando está pendiente */}
              {isPending && (
                <div style={{ marginTop: "12px", padding: "10px 14px", borderRadius: "8px", background: "#fffbeb", border: "1px solid #fde68a", fontSize: "0.84rem", color: "#78350f" }}>
                  <strong>Tu solicitud está en proceso de aprobación.</strong> El equipo docente o administrativo habilitará tu acceso pronto. Si no se habilita a la brevedad, por favor comunicate con los responsables ({course.contactInfo || "admin@beitavraham.org"}).
                </div>
              )}

              {isRejected && (
                <div style={{ marginTop: "12px", padding: "10px 14px", borderRadius: "8px", background: "#fef2f2", border: "1px solid #fecaca", fontSize: "0.84rem", color: "#991b1b" }}>
                  Tu solicitud no fue habilitada. Por favor comunicate con los responsables ({course.contactInfo || "admin@beitavraham.org"}) o volvé a solicitar acceso.
                </div>
              )}

              {/* Extensión de clases del curso */}
              <div style={{ marginTop: "14px", paddingTop: "12px", borderTop: "1px solid rgba(0,0,0,0.06)" }}>
                <div style={{ fontSize: "0.76rem", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", marginBottom: "8px" }}>
                  Extensión del curso ({courseShiurim.length} {courseShiurim.length === 1 ? "clase" : "clases"}) · {course.teacher}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {courseShiurim.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      disabled={!hasAccess}
                      onClick={() => hasAccess && onOpenShiur(s.id)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "6px",
                        border: "1px solid var(--line)",
                        background: hasAccess ? "#fdfbf7" : "#f8fafc",
                        color: hasAccess ? "var(--ink)" : "#94a3b8",
                        fontSize: "0.8rem",
                        cursor: hasAccess ? "pointer" : "not-allowed"
                      }}
                      title={hasAccess ? `Abrir clase: ${s.title}` : "Requiere inscripción aprobada para acceder"}
                    >
                      {hasAccess ? `${idx + 1}. ${s.title} →` : `🔒 ${idx + 1}. ${s.title}`}
                    </button>
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
