/**
 * Utilidades ligeras de exportación a Word (.doc) y PDF (vista de impresión)
 * sin dependencias pesadas. Compatibles con Word, Google Docs, LibreOffice y móviles.
 */

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function plainTextToHtml(text: string): string {
  return escapeHtml(text).replace(/\r?\n/g, "<br/>");
}

function buildPrintableHtml(title: string, subtitle: string, bodyHtml: string): string {
  const fecha = new Date().toLocaleDateString("es-AR", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} — Beit Avraham</title>
<style>
  body { font-family: Georgia, "Times New Roman", serif; color: #1a2639; line-height: 1.65; max-width: 720px; margin: 32px auto; padding: 0 20px; }
  .brand { font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #855812; margin-bottom: 6px; }
  h1 { font-size: 22px; margin: 0 0 6px; color: #1a2639; }
  .meta { font-size: 13px; color: #64748b; border-bottom: 1px solid #d6c5a3; padding-bottom: 12px; margin-bottom: 20px; }
  .content { font-size: 14px; }
  .msg { margin-bottom: 14px; padding: 10px 14px; border-radius: 6px; border: 1px solid #e2e8f0; }
  .msg-user { background: #f8fafc; border-left: 3px solid #1a2639; }
  .msg-javruta { background: #fdfbf7; border-left: 3px solid #c5a059; }
  .msg-role { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 4px; }
</style>
</head>
<body>
  <div class="brand">BEIT AVRAHAM · CASA DE ESTUDIO</div>
  <h1>${escapeHtml(title)}</h1>
  <div class="meta">${escapeHtml(subtitle)} · Exportado el ${escapeHtml(fecha)}</div>
  <div class="content">${bodyHtml}</div>
</body>
</html>`;
}

export function downloadWordDocument(filenameBase: string, title: string, subtitle: string, bodyHtml: string): void {
  const html = buildPrintableHtml(title, subtitle, bodyHtml);
  const blob = new Blob(["\ufeff", html], { type: "application/msword;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${filenameBase}.doc`;
  link.click();
  URL.revokeObjectURL(url);
}

export function printAsPdf(title: string, subtitle: string, bodyHtml: string): void {
  const html = buildPrintableHtml(title, subtitle, bodyHtml);
  const win = window.open("", "_blank", "width=840,height=900");
  if (!win) {
    // Fallback si el navegador bloquea popups: descargar Word
    downloadWordDocument(title.toLowerCase().replace(/[^a-z0-9]+/g, "-"), title, subtitle, bodyHtml);
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 250);
}
