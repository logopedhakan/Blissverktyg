/* Kontoret — Skriv's file work, without the page (2026-12-11), so node can test it:
   the text as paragraphs, and as a Word file (.docx). Needs js/zip.js. */
'use strict';
const KtSkriv = (() => {
  const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  /** the text as paragraphs: an empty line between them; a single line break stays a break */
  function paragraphs(text) {
    return String(text || '').replace(/\r\n?/g, '\n').split(/\n{2,}/).map(p => p.replace(/^\n+|\n+$/g, '')).filter(p => p.trim());
  }
  /** the document.xml of a Word file: every paragraph in the chosen size (px on screen → pt in Word) */
  function documentXML(text, { sizePx = 24, lineHeight = 1.5, font = 'Atkinson Hyperlegible Next', bold = false } = {}) {
    const pt = Math.round(sizePx * 0.75 * 2);          // half-points
    const line = Math.round(240 * lineHeight);          // 240 = single spacing
    const run = (t) => `<w:r><w:rPr><w:rFonts w:ascii="${xml(font)}" w:hAnsi="${xml(font)}" w:cs="${xml(font)}"/>${bold ? '<w:b/>' : ''}<w:sz w:val="${pt}"/><w:szCs w:val="${pt}"/></w:rPr><w:t xml:space="preserve">${xml(t)}</w:t></w:r>`;
    const body = paragraphs(text).map(p => `<w:p><w:pPr><w:spacing w:after="${Math.round(pt * 6)}" w:line="${line}" w:lineRule="auto"/></w:pPr>` +
      p.split('\n').map((l, i) => (i ? '<w:r><w:br/></w:r>' : '') + run(l)).join('') + '</w:p>').join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      (body || '<w:p/>') +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>' +
      '</w:body></w:document>';
  }
  /** a whole .docx as bytes */
  function docx(text, opts) {
    return ktZip([
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
      { name: 'word/document.xml', data: documentXML(text, opts) },
    ]);
  }
  /** the text of an opened file: UTF-8, UTF-16 (with its mark) or, when it is neither, an older
      Windows file. "Spara" writes back into the file, so å, ä and ö must be read right. */
  function decode(buf) {
    const b = new Uint8Array(buf);
    if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b);
    if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (_) { return new TextDecoder('windows-1252').decode(b); }
  }
  return { paragraphs, documentXML, docx, decode };
})();
if (typeof module === 'object' && module.exports) module.exports = KtSkriv;
