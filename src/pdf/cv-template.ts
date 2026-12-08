// Print layout for the PDF version of the CV (A4). Built from the same cv.json as the web page.

export interface PdfOptions {
  showPhone: boolean;
  photoDataUri?: string | null;
}

const esc = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// "Lead text: rest" -> bold lead, like the classic CV bullet style
const bullet = (text: string): string => {
  const m = /^([^:]{3,45}):\s+(.+)$/.exec(text);
  return m ? `<strong>${esc(m[1])}:</strong> ${esc(m[2])}` : esc(text);
};

const stripUrl = (url: string): string => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

const section = (title: string, body: string): string =>
  body ? `<section><h2>${esc(title)}</h2>${body}</section>` : '';

export function renderCvHtml(cv: any, opts: PdfOptions): string {
  const contact = [
    cv.location,
    opts.showPhone ? cv.phone : null,
    cv.email,
    cv.linkedin ? stripUrl(cv.linkedin) : null,
    cv.github ? stripUrl(cv.github) : null,
  ]
    .filter(Boolean)
    .map(esc)
    .join(' &nbsp;|&nbsp; ');

  const skills = Object.entries(cv.skills || {})
    .map(
      ([group, list]) =>
        `<tr><th>${esc(group)}</th><td>${(list as string[]).map(esc).join(', ')}</td></tr>`,
    )
    .join('');

  const experience = (cv.experience || [])
    .map(
      (e: any) => `
      <div class="item">
        <h3>${esc(e.role)}</h3>
        <div class="meta">${esc(e.company)} &nbsp;|&nbsp; ${esc(e.period)}</div>
        <ul>${(e.highlights || []).map((h: string) => `<li>${bullet(h)}</li>`).join('')}</ul>
      </div>`,
    )
    .join('');

  const projects = (cv.projects || [])
    .map(
      (p: any) => `
      <div class="item project">
        <h3>${esc(p.name)}</h3>
        <p>${esc(p.description)}</p>
        ${p.tech ? `<div class="meta">${esc(p.tech)}</div>` : ''}
      </div>`,
    )
    .join('');

  const education = (cv.education || [])
    .map(
      (ed: any) =>
        `<p class="line"><strong>${esc(ed.title)}</strong>${ed.place ? ` &nbsp;|&nbsp; ${esc(ed.place)}` : ''}${ed.period ? ` (${esc(ed.period)})` : ''}</p>`,
    )
    .join('');

  const extras = (cv.extras || [])
    .map((x: any) => `<p class="line"><strong>${esc(x.label)}:</strong> ${esc(x.value)}</p>`)
    .join('');

  const photo = opts.photoDataUri
    ? `<img class="photo" src="${opts.photoDataUri}" alt="">`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>${esc(cv.name)} - CV</title>
<style>
  * { box-sizing: border-box; }
  body {
    font-family: Arial, 'Liberation Sans', Helvetica, sans-serif;
    font-size: 10.5pt; line-height: 1.45; color: #222; margin: 0;
  }
  header { display: flex; align-items: center; gap: 18px; margin-bottom: 6px; }
  header .text { flex: 1; }
  h1 { font-size: 26pt; color: #1f3864; margin: 0; letter-spacing: 0.5px; text-transform: uppercase; }
  .subtitle { font-size: 13pt; color: #2e74b5; font-weight: bold; margin: 4px 0 8px; }
  .contact { font-size: 9.5pt; color: #555; }
  .photo { width: 32mm; height: 38mm; object-fit: cover; border-radius: 4px; }
  section { margin-top: 14px; }
  h2 {
    font-size: 13pt; color: #1f3864; margin: 0 0 8px;
    padding-bottom: 4px; border-bottom: 1px solid #999;
    break-after: avoid;
  }
  h3 { font-size: 10.5pt; color: #1f3864; margin: 0; }
  .meta { font-style: italic; color: #555; font-size: 9.5pt; }
  .item { margin-bottom: 10px; }
  .item h3, .item .meta { break-after: avoid; }
  li, .project { break-inside: avoid; }
  ul { margin: 4px 0 0; padding-left: 18px; }
  li { margin-bottom: 3px; }
  p { margin: 0 0 4px; }
  p.line { margin: 0 0 3px; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th, td { border: 1px solid #333; padding: 5px 7px; vertical-align: top; text-align: left; font-size: 9.5pt; }
  th { width: 30%; background: #f2f6fc; color: #2e74b5; }
  tr { break-inside: avoid; }
</style>
</head>
<body>
  <header>
    <div class="text">
      <h1>${esc(cv.name)}</h1>
      <div class="subtitle">${esc(cv.title)}</div>
      <div class="contact">${contact}</div>
    </div>
    ${photo}
  </header>
  ${section('Professional Summary', cv.summary || cv.bio ? `<p>${esc(cv.summary || cv.bio)}</p>` : '')}
  ${section('Technical Skills', skills ? `<table>${skills}</table>` : '')}
  ${section('Professional Experience', experience)}
  ${section('Projects', projects)}
  ${section('Education & Training', education)}
  ${section('Languages & Other', extras)}
</body>
</html>`;
}
