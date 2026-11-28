import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import type { ExportDocument, ReportRenderer } from '../../application/ports/services.js';

const dateLabel = (date: Date) =>
  new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Bogota',
  }).format(date);

export class ExcelJsPdfKitRenderer implements ReportRenderer {
  async excel(doc: ExportDocument): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'SILK';
    const sheet = workbook.addWorksheet(doc.title.slice(0, 31));
    sheet.columns = doc.columns.map((c) => ({
      header: c.header,
      key: c.key,
      width: c.width ?? 18,
    }));
    sheet.getRow(1).font = { bold: true };
    sheet.addRows(doc.rows);
    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  pdf(doc: ExportDocument): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const pdf = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
      const chunks: Buffer[] = [];
      pdf.on('data', (c: Buffer) => chunks.push(c));
      pdf.on('end', () => resolve(Buffer.concat(chunks)));
      pdf.on('error', reject);

      pdf.fontSize(16).text(doc.title, { continued: false });
      pdf
        .fontSize(10)
        .fillColor('#444')
        .text(doc.subtitle ?? '');
      pdf.text(`Generado: ${dateLabel(doc.generatedAt)} (hora Colombia)`);
      pdf.moveDown();
      pdf.fillColor('#000');

      const widths = doc.columns.map((c) => c.width ?? 18);
      const total = widths.reduce((a, b) => a + b, 0);
      const tableWidth = pdf.page.width - pdf.page.margins.left - pdf.page.margins.right;
      const colW = widths.map((w) => (w / total) * tableWidth);
      const startX = pdf.page.margins.left;

      const drawRow = (values: string[], header = false) => {
        const rowHeight = 18;
        if (pdf.y + rowHeight > pdf.page.height - pdf.page.margins.bottom) pdf.addPage();
        let x = startX;
        pdf.font(header ? 'Helvetica-Bold' : 'Helvetica').fontSize(8);
        values.forEach((value, i) => {
          pdf.text(value, x + 2, pdf.y, { width: colW[i]! - 4, lineBreak: false, ellipsis: true });
          x += colW[i]!;
        });
        pdf.moveDown(1.1);
      };

      drawRow(
        doc.columns.map((c) => c.header),
        true,
      );
      for (const row of doc.rows) {
        drawRow(doc.columns.map((c) => String(row[c.key] ?? '—')));
      }
      pdf.end();
    });
  }
}
