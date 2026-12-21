/* Kontoret — Bildspel as a PowerPoint file (.pptx), 2026-12-21. No library: the file is a
   ZIP (js/zip.js) of a few XML parts. The page measures every slide as it looks on the
   screen and gives a plan, in parts of the slide (0–1), so PowerPoint shows the same thing:
     KtPptx.build({ format: '16:9' | '4:3', auto: seconds (0 = by click), title,
       slides: [{ bg: '#RRGGBB',
                  img: { bytes: Uint8Array, ext: 'png' | 'jpeg' | 'gif', x, y, w, h } | null,
                  text: { lines: ['…'], x, y, w, h, pt, color: '#RRGGBB', bold, align: 'ctr' | 'l', font } | null }] })
     → Uint8Array
   Needs js/zip.js. */
'use strict';
const KtPptx = (() => {
  const H = 6858000;                                     // the slide's height in EMU (7.5 in)
  const WIDTH = { '16:9': 12192000, '4:3': 9144000 };
  const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  // text in XML: the five signs escaped, and nothing XML forbids
  const esc = (t) => String(t).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const hex = (c) => (/^#[0-9A-Fa-f]{6}$/.test(c) ? c.slice(1).toUpperCase() : '000000');
  const emu = (f, size) => Math.max(0, Math.round(f * size));
  const MIME = { png: 'image/png', jpeg: 'image/jpeg', gif: 'image/gif' };
  const group = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
  const rels = (list) => XML + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${
    list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${type.startsWith('http') ? type : REL + '/' + type}" Target="${target}"/>`).join('')}</Relationships>`;
  const box = (o, W) => `<a:xfrm><a:off x="${emu(o.x, W)}" y="${emu(o.y, H)}"/><a:ext cx="${Math.max(1, emu(o.w, W))}" cy="${Math.max(1, emu(o.h, H))}"/></a:xfrm>`;

  function theme() {
    const c = (n, v) => `<a:${n}><a:srgbClr val="${v}"/></a:${n}>`;
    const font = '<a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/>';
    const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
    return XML + `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Kontoret"><a:themeElements>` +
      `<a:clrScheme name="Kontoret">${c('dk1', '000000')}${c('lt1', 'FFFFFF')}${c('dk2', '12324F')}${c('lt2', 'E7E6E6')}` +
      `${c('accent1', '2F5D8A')}${c('accent2', 'C62828')}${c('accent3', '2E7D32')}${c('accent4', 'E65100')}${c('accent5', '6A1B9A')}${c('accent6', '616161')}` +
      `${c('hlink', '0563C1')}${c('folHlink', '954F72')}</a:clrScheme>` +
      `<a:fontScheme name="Kontoret"><a:majorFont>${font}</a:majorFont><a:minorFont>${font}</a:minorFont></a:fontScheme>` +
      `<a:fmtScheme name="Kontoret"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst>` +
      `<a:lnStyleLst>${`<a:ln w="6350">${fill}</a:ln>`.repeat(3)}</a:lnStyleLst>` +
      `<a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst>` +
      `<a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme>` +
      `</a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;
  }

  function slideXml(s, W, auto, n) {
    let shapes = '', id = 2;
    if (s.img) {
      shapes += `<p:pic><p:nvPicPr><p:cNvPr id="${id++}" name="Bild ${n}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>` +
        `<p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
        `<p:spPr>${box(s.img, W)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
    }
    const t = s.text;
    if (t && t.lines.some(l => l.trim())) {
      const sz = Math.min(400000, Math.max(100, Math.round(t.pt * 100)));
      const rPr = `lang="sv-SE" sz="${sz}"${t.bold ? ' b="1"' : ''} dirty="0"`;
      const look = `<a:solidFill><a:srgbClr val="${hex(t.color)}"/></a:solidFill><a:latin typeface="${esc(t.font || 'Atkinson Hyperlegible Next')}"/>`;
      // the rows as on the slide: 1.25 × the letters' height apart (PowerPoint's single row is about 1.2)
      const pPr = `<a:pPr algn="${t.align === 'l' ? 'l' : 'ctr'}"><a:lnSpc><a:spcPct val="104000"/></a:lnSpc></a:pPr>`;
      const paras = t.lines.map(l => l ? `<a:p>${pPr}<a:r><a:rPr ${rPr}>${look}</a:rPr><a:t>${esc(l)}</a:t></a:r></a:p>`
        : `<a:p>${pPr}<a:endParaRPr ${rPr}>${look}</a:endParaRPr></a:p>`).join('');
      shapes += `<p:sp><p:nvSpPr><p:cNvPr id="${id++}" name="Text ${n}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>` +
        `<p:spPr>${box(t, W)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>` +
        `<p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"><a:noAutofit/></a:bodyPr><a:lstStyle/>${paras}</p:txBody></p:sp>`;
    }
    const go = auto > 0 ? `<p:transition spd="med" advTm="${Math.round(auto * 1000)}"/>` : '';
    return XML + `<p:sld ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${hex(s.bg)}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>` +
      `<p:spTree>${group}${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>${go}</p:sld>`;
  }

  function build(plan) {
    const W = WIDTH[plan.format] || WIDTH['16:9'];
    const slides = plan.slides && plan.slides.length ? plan.slides : [{ bg: '#FFFFFF' }];
    const files = [], types = [];
    const ov = (part, type) => types.push(`<Override PartName="/${part}" ContentType="application/vnd.openxmlformats-officedocument.${type}"/>`);
    slides.forEach((s, i) => {
      const n = i + 1, img = s.img && MIME[s.img.ext] && s.img.bytes && s.img.bytes.length ? s.img : null;
      const one = Object.assign({}, s, { img });
      files.push({ name: `ppt/slides/slide${n}.xml`, data: slideXml(one, W, +plan.auto || 0, n) });
      const r = [['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml']];
      if (img) {
        files.push({ name: `ppt/media/image${n}.${img.ext}`, data: img.bytes });
        r.push(['rId2', 'image', `../media/image${n}.${img.ext}`]);
      }
      files.push({ name: `ppt/slides/_rels/slide${n}.xml.rels`, data: rels(r) });
      ov(`ppt/slides/slide${n}.xml`, 'presentationml.slide+xml');
    });
    ov('ppt/presentation.xml', 'presentationml.presentation.main+xml');
    ov('ppt/slideMasters/slideMaster1.xml', 'presentationml.slideMaster+xml');
    ov('ppt/slideLayouts/slideLayout1.xml', 'presentationml.slideLayout+xml');
    ov('ppt/theme/theme1.xml', 'theme+xml');
    ov('ppt/presProps.xml', 'presentationml.presProps+xml');
    ov('ppt/viewProps.xml', 'presentationml.viewProps+xml');
    ov('ppt/tableStyles.xml', 'presentationml.tableStyles+xml');
    ov('docProps/app.xml', 'extended-properties+xml');
    types.push('<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>');
    const N = slides.length;
    const pres = XML + `<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>` +
      `<p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join('')}</p:sldIdLst>` +
      `<p:sldSz cx="${W}" cy="${H}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`;
    const presRels = [['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'],
      ...slides.map((_, i) => [`rId${i + 2}`, 'slide', `slides/slide${i + 1}.xml`]),
      [`rId${N + 2}`, 'presProps', 'presProps.xml'], [`rId${N + 3}`, 'viewProps', 'viewProps.xml'],
      [`rId${N + 4}`, 'theme', 'theme/theme1.xml'], [`rId${N + 5}`, 'tableStyles', 'tableStyles.xml']];
    const master = XML + `<p:sldMaster ${NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree>${group}</p:spTree></p:cSld>` +
      `<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>` +
      `<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>` +
      `<p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr sz="4400"/></a:lvl1pPr></p:titleStyle><p:bodyStyle><a:lvl1pPr><a:defRPr sz="2800"/></a:lvl1pPr></p:bodyStyle><p:otherStyle><a:lvl1pPr><a:defRPr sz="1800"/></a:lvl1pPr></p:otherStyle></p:txStyles></p:sldMaster>`;
    const layout = XML + `<p:sldLayout ${NS} type="blank" preserve="1"><p:cSld name="Tom"><p:spTree>${group}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
    const title = esc(String(plan.title || 'Bildspel').slice(0, 200));
    return ktZip([
      { name: '[Content_Types].xml', data: XML + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
        Object.entries(MIME).map(([e, m]) => `<Default Extension="${e}" ContentType="${m}"/>`).join('') + types.join('') + '</Types>' },
      { name: '_rels/.rels', data: rels([['rId1', 'officeDocument', 'ppt/presentation.xml'],
        ['rId2', 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml'],
        ['rId3', 'extended-properties', 'docProps/app.xml']]) },
      { name: 'docProps/core.xml', data: XML + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${title}</dc:title><dc:creator>Kontoret</dc:creator></cp:coreProperties>` },
      { name: 'docProps/app.xml', data: XML + `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Kontoret</Application><Slides>${N}</Slides></Properties>` },
      { name: 'ppt/presentation.xml', data: pres },
      { name: 'ppt/_rels/presentation.xml.rels', data: rels(presRels) },
      { name: 'ppt/slideMasters/slideMaster1.xml', data: master },
      { name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', data: rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'theme', '../theme/theme1.xml']]) },
      { name: 'ppt/slideLayouts/slideLayout1.xml', data: layout },
      { name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', data: rels([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']]) },
      { name: 'ppt/theme/theme1.xml', data: theme() },
      { name: 'ppt/presProps.xml', data: XML + `<p:presentationPr ${NS}/>` },
      { name: 'ppt/viewProps.xml', data: XML + `<p:viewPr ${NS}><p:gridSpacing cx="76200" cy="76200"/></p:viewPr>` },
      { name: 'ppt/tableStyles.xml', data: XML + '<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>' },
      ...files,
    ]);
  }
  return { build, WIDTH, H };
})();
if (typeof module === 'object' && module.exports) module.exports = KtPptx;
