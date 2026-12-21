import type { Email } from "./types";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderEmail({ to, subject, text, link }: Email) {
  return `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head>
<body style="font-family:sans-serif;line-height:1.5;color:#20352c">
<h1>${escapeHtml(subject)}</h1>
<p>${escapeHtml(text)}</p>
<p><a href="${escapeHtml(link.url)}">${escapeHtml(link.label)}</a></p>
<p>Correo enviado a ${escapeHtml(to)}. Si no lo has pedido, puedes ignorarlo.</p>
</body>
</html>
`;
}
