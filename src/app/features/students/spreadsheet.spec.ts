import { Workbook } from 'exceljs';
import { createStudentTemplate } from './spreadsheet';

describe('student spreadsheet template', () => {
  it('creates a guided workbook with the supported columns and dropdown values', async () => {
    const blob = await createStudentTemplate();
    const workbook = new Workbook();
    await workbook.xlsx.load(await blob.arrayBuffer());

    const students = workbook.worksheets[0];
    expect(students.name).toBe('Students');
    expect(students.getRow(1).getCell(1).text).toBe('Student name');
    expect(students.getRow(1).getCell(2).text).toBe('Admission number');
    expect(students.getRow(1).getCell(3).text).toBe('Class');
    expect(students.getRow(1).getCell(4).text).toBe('Section');
    expect(students.getCell('C2').dataValidation?.formulae[0]).toContain('12');
    expect(students.getCell('D2').dataValidation?.formulae[0]).toBe('"A,B,C"');
    expect(workbook.getWorksheet('Instructions')?.getCell('A2').text).toBe('Workbook');
  });
});
