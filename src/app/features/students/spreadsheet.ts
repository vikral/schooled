export interface Spreadsheet {
  headers: string[];
  rows: string[][];
}

export async function readSpreadsheet(file: File): Promise<Spreadsheet> {
  if (file.size > 5_000_000) throw new Error('Choose a spreadsheet under 5 MB.');
  const name = file.name.toLowerCase();
  let rows: string[][];
  if (name.endsWith('.csv')) {
    rows = parseCsv(await file.text());
  } else if (name.endsWith('.xlsx')) {
    const { Workbook } = await import('exceljs');
    const book = new Workbook();
    await book.xlsx.load(await file.arrayBuffer());
    const sheet = book.worksheets[0];
    if (!sheet) throw new Error('The workbook has no worksheets.');
    if (sheet.rowCount > 2001 || sheet.columnCount > 100) throw new Error('Use at most 2,000 data rows and 100 columns.');
    rows = Array.from({ length: sheet.rowCount }, (_, i) =>
      Array.from({ length: sheet.columnCount }, (_, j) => sheet.getRow(i + 1).getCell(j + 1).text.trim()),
    );
  } else {
    throw new Error('Choose a CSV or XLSX file.');
  }
  const [headers, ...data] = rows;
  if (!headers?.some(Boolean) || !data.some(row => row.some(Boolean))) throw new Error('Include a header and at least one data row.');
  if (data.length > 2000 || headers.length > 100) throw new Error('Use at most 2,000 data rows and 100 columns.');
  return { headers, rows: data };
}

export function parseCsv(source: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const text = source.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') {
      if (field) throw new Error('Unexpected quote in CSV field.');
      quoted = true;
    } else if (char === ',' || char === '\n' || char === '\r') {
      row.push(field.trim());
      field = '';
      if (char !== ',') {
        if (char === '\r' && text[i + 1] === '\n') i++;
        rows.push(row);
        row = [];
      }
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error('An opening quote is missing its closing quote.');
  if (row.length || field) rows.push([...row, field.trim()]);
  return rows;
}
