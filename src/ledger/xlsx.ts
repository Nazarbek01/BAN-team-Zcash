/**
 * Minimal .xlsx writer (one sheet, no dependencies).
 *
 * Why: a CSV opens as one column in Excel when the system list separator is ";" (Russian,
 * German, French… locales). An .xlsx opens in columns everywhere, keeps numbers as numbers
 * and Unicode memos intact. Text cells are inline strings, so a memo like "=HYPERLINK(…)"
 * is shown as text and never evaluated.
 */

export type Cell = string | number | null | undefined;
/** 'date' takes "YYYY-MM-DD" text and writes a real Excel date; 'wrap' is text that wraps. */
export type NumberFormat = 'text' | 'wrap' | 'zec' | 'money' | 'rate' | 'int' | 'date';

export interface Sheet {
  name: string;
  headers: string[];
  /** Format per column; numbers in a 'text' column are written as text. */
  formats: NumberFormat[];
  rows: Cell[][];
  /** Column widths in characters. */
  widths?: number[];
  /** Bold last row, e.g. ["Total", null, 1.5, …]. */
  total?: Cell[];
}

const enc = new TextEncoder();

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of data) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** ZIP with "stored" (uncompressed) entries: valid for Excel, LibreOffice, Numbers, Sheets. */
export function zipStored(files: { name: string; data: Uint8Array }[]): Uint8Array<ArrayBuffer> {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true); // version needed
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true); // stored
    local.setUint16(10, 0, true); // time
    local.setUint16(12, 0x21, true); // date 1980-01-01
    local.setUint32(14, crc, true);
    local.setUint32(18, f.data.length, true);
    local.setUint32(22, f.data.length, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    parts.push(new Uint8Array(local.buffer), name, f.data);

    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(10, 0, true);
    c.setUint16(12, 0, true);
    c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, f.data.length, true);
    c.setUint32(24, f.data.length, true);
    c.setUint16(28, name.length, true);
    c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + f.data.length;
  }
  const centralSize = central.reduce((n, p) => n + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) { out.set(p, at); at += p.length; }
  return out;
}

/** XML 1.0 text: escape markup, drop characters XML cannot hold. */
export function xmlText(s: string): string {
  return s
    .replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function colName(i: number): string {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

// Style ids in styles.xml. Body: 0 text, 2 zec, 3 money, 4 rate, 5 int, 6 date, 7 wrap.
// 1 header (bold, filled, bottom border). Total row: 8 text, 9 zec, 10 money, 11 int.
const BODY: Record<NumberFormat, number> = { text: 0, wrap: 7, zec: 2, money: 3, rate: 4, int: 5, date: 6 };
const TOTAL: Record<NumberFormat, number> = { text: 8, wrap: 8, zec: 9, money: 10, rate: 10, int: 11, date: 8 };

/** "2026-12-19" -> Excel serial day number (1900 date system). */
export function excelDate(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  return (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 86_400_000;
}

function cell(ref: string, v: Cell, fmt: NumberFormat, row: 'header' | 'body' | 'total'): string {
  const style = row === 'header' ? 1 : row === 'total' ? TOTAL[fmt] : BODY[fmt];
  if (v == null || v === '') return row === 'body' ? '' : `<c r="${ref}" s="${style}"/>`;
  if (row !== 'header' && fmt === 'date' && typeof v === 'string' && excelDate(v) != null) {
    return `<c r="${ref}" s="${style}"><v>${excelDate(v)}</v></c>`;
  }
  if (row !== 'header' && typeof v === 'number' && Number.isFinite(v) && fmt !== 'text' && fmt !== 'wrap') {
    return `<c r="${ref}" s="${style}"><v>${v}</v></c>`;
  }
  return `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${xmlText(String(v))}</t></is></c>`;
}

function sheetXml(sheet: Sheet): string {
  const all: [Cell[], 'header' | 'body' | 'total'][] = [
    [sheet.headers, 'header'], ...sheet.rows.map((r): [Cell[], 'body'] => [r, 'body']),
    ...(sheet.total ? [[sheet.total, 'total'] as [Cell[], 'total']] : []),
  ];
  const rows = all.map(([r, kind], ri) => {
    const cells = r.map((v, ci) => cell(`${colName(ci)}${ri + 1}`, v, sheet.formats[ci] ?? 'text', kind)).join('');
    const ht = kind === 'header' ? ' ht="30" customHeight="1"' : '';
    return `<row r="${ri + 1}"${ht}>${cells}</row>`;
  }).join('');
  const cols = sheet.widths?.length
    ? `<cols>${sheet.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
    : '';
  const last = colName(sheet.headers.length - 1);
  const filter = sheet.rows.length ? `<autoFilter ref="A1:${last}${sheet.rows.length + 1}"/>` : '';
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>'
    + '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    + `<sheetFormatPr defaultRowHeight="18"/>${cols}<sheetData>${rows}</sheetData>${filter}`
    // Printing: landscape, all columns on one page width.
    + '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>'
    + '<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
}

const XF = (num: number, font: number, fill = 0, border = 0, align = '<alignment vertical="top"/>') =>
  `<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${align}</xf>`;

const STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  + '<numFmts count="3"><numFmt numFmtId="164" formatCode="0.00000000"/>'
  + '<numFmt numFmtId="165" formatCode="#,##0.00"/><numFmt numFmtId="166" formatCode="#,##0.0000"/></numFmts>'
  + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>'
  + '<font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
  + '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FFF4B728"/><bgColor indexed="64"/></patternFill></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/><bgColor indexed="64"/></patternFill></fill></fills>'
  + '<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border>'
  + '<border><left/><right/><top/><bottom style="medium"><color rgb="FF111111"/></bottom><diagonal/></border>'
  + '<border><left/><right/><top style="thin"><color rgb="FF111111"/></top><bottom/><diagonal/></border></borders>'
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + '<cellXfs count="12">'
  + XF(0, 0)
  + XF(0, 1, 2, 1, '<alignment vertical="center" wrapText="1"/>')
  + XF(164, 0) + XF(165, 0) + XF(166, 0) + XF(1, 0) + XF(14, 0)
  + XF(0, 0, 0, 0, '<alignment vertical="top" wrapText="1"/>')
  + XF(0, 1, 3, 2) + XF(164, 1, 3, 2) + XF(165, 1, 3, 2) + XF(1, 1, 3, 2)
  + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

/** Excel expects the autofilter range as a hidden defined name too. */
function filterName(sheet: Sheet, name: string): string {
  if (!sheet.rows.length) return '';
  const quoted = name.replace(/'/g, "''");
  const ref = `'${quoted}'!$A$1:$${colName(sheet.headers.length - 1)}$${sheet.rows.length + 1}`;
  return `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">${ref}</definedName></definedNames>`;
}

export function toXlsx(sheet: Sheet): Uint8Array<ArrayBuffer> {
  const name = xmlText(sheet.name.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31) || 'Sheet1');
  const files: [string, string][] = [
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
      + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
      + '</Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
      + '</Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
      + `<sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets>${filterName(sheet, name)}</workbook>`],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
      + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
      + '</Relationships>'],
    ['xl/styles.xml', STYLES],
    ['xl/worksheets/sheet1.xml', sheetXml(sheet)],
  ];
  return zipStored(files.map(([n, s]) => ({ name: n, data: enc.encode(s) })));
}
