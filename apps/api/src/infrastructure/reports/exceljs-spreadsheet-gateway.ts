import ExcelJS from 'exceljs';
import type { SpreadsheetGateway, SpreadsheetTemplate } from '../../application/ports/services.js';
import type { SheetRow } from '../../domain/asset/inventory-import.js';
import { ValidationError } from '../../domain/shared/errors.js';

/** Convierte cualquier celda de ExcelJS (texto, número, fórmula, enlace, fecha) a texto plano. */
const cellText = (value: ExcelJS.CellValue): string => {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'object') {
    if ('richText' in value) return value.richText.map((r) => r.text).join('');
    if ('result' in value) return cellText(value.result as ExcelJS.CellValue);
    if ('text' in value) return String(value.text);
    if ('error' in value) return '';
  }
  return String(value);
};

export class ExcelJsSpreadsheetGateway implements SpreadsheetGateway {
  async read(file: Buffer): Promise<{ headers: string[]; rows: SheetRow[] }> {
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(file as unknown as ArrayBuffer);
    } catch {
      throw new ValidationError('El archivo no es un Excel (.xlsx) válido.');
    }
    const sheet = workbook.worksheets[0];
    if (!sheet) throw new ValidationError('El archivo no tiene hojas.');

    const headerRow = sheet.getRow(1);
    const headers: string[] = [];
    headerRow.eachCell({ includeEmpty: true }, (cell, col) => {
      headers[col - 1] = cellText(cell.value).trim();
    });

    const rows: SheetRow[] = [];
    sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber === 1) return;
      const values: Record<string, string> = {};
      headers.forEach((header, i) => {
        if (header) values[header] = cellText(row.getCell(i + 1).value).trim();
      });
      rows.push({ row: rowNumber, values });
    });
    return { headers: headers.filter(Boolean), rows };
  }

  async buildTemplate(template: SpreadsheetTemplate): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'SILK';
    const sheet = workbook.addWorksheet(template.sheetName, {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    sheet.columns = template.columns.map((c) => ({ header: c.header, key: c.key, width: c.width }));
    const header = sheet.getRow(1);
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F3A5F' } };
    template.columns.forEach((c, i) => {
      if (c.note) header.getCell(i + 1).note = c.note;
    });
    sheet.addRows(template.examples);

    // Lista desplegable en las columnas con opciones cerradas (p. ej. Tipo).
    template.columns.forEach((c, i) => {
      if (!c.options) return;
      const letter = sheet.getColumn(i + 1).letter;
      for (let r = 2; r <= 1001; r += 1) {
        sheet.getCell(`${letter}${r}`).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: [`"${c.options.join(',')}"`],
          showErrorMessage: true,
          errorTitle: 'Valor inválido',
          error: `Usa uno de: ${c.options.join(', ')}`,
        };
      }
    });

    const help = workbook.addWorksheet('Instrucciones');
    help.getColumn(1).width = 110;
    help.addRow(['Cómo usar esta plantilla']).font = { bold: true, size: 14 };
    template.instructions.forEach((line, i) => help.addRow([`${i + 1}. ${line}`]));
    help.addRow([]);
    help.addRow(['Columnas']).font = { bold: true };
    template.columns.forEach((c) => help.addRow([`• ${c.header}: ${c.note ?? ''}`]));

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }
}
