export interface Spreadsheet {
  headers: string[];
  rows: string[][];
}

export async function createStudentTemplate(): Promise<Blob> {
  const { Workbook } = await import('exceljs');
  const workbook = new Workbook();
  workbook.creator = 'Schooled';
  workbook.subject = 'Student import template';

  const sheet = workbook.addWorksheet('Students');
  sheet.columns = [
    { header: 'Student name', key: 'name', width: 30 },
    { header: 'Admission number', key: 'admissionNumber', width: 24 },
    { header: 'Class', key: 'grade', width: 14 },
    { header: 'Section', key: 'section', width: 14 },
  ];
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = 'A1:D1';
  sheet.getRow(1).height = 24;
  sheet.getRow(1).eachCell(cell => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3347D6' } };
    cell.alignment = { vertical: 'middle' };
  });

  for (let row = 2; row <= 2001; row++) {
    sheet.getCell(row, 3).dataValidation = {
      type: 'list', allowBlank: true, formulae: ['"1,2,3,4,5,6,7,8,9,10,11,12"'],
    };
    sheet.getCell(row, 4).dataValidation = {
      type: 'list', allowBlank: true, formulae: ['"A,B,C"'],
    };
  }

  const guide = workbook.addWorksheet('Instructions');
  guide.columns = [{ header: 'Step', width: 24 }, { header: 'Instructions', width: 100 }];
  guide.addRows([
    ['Workbook', 'Enter student records only on the Students worksheet. Keep the header row in row 1.'],
    ['Student name', 'Required. Enter one full student name per row. Do not leave this cell blank.'],
    ['Admission number', 'Required and unique within the school. Do not reuse an existing admission number.'],
    ['Class', 'Required. Enter a whole number from 1 through 12. The Students worksheet includes a dropdown.'],
    ['Section', 'Required. Enter A, B, or C. The Students worksheet includes a dropdown.'],
    ['Rows', 'Put one student on each row, starting at row 2. Do not merge cells or add title rows above the headers.'],
    ['Import limits', 'Upload .xlsx or .csv files under 5 MB, with no more than 2,000 student rows and 100 columns.'],
    ['Before import', 'Remove example or blank records, save the workbook, then upload it. Map each field and review every validation result before confirming.'],
  ]);
  guide.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  guide.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3347D6' } };
  guide.views = [{ state: 'frozen', ySplit: 1 }];

  const output = await workbook.xlsx.writeBuffer();
  return new Blob([new Uint8Array(output)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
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
