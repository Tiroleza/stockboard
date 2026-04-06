import jsPDF from 'jspdf';

interface ExportPdfOptions {
  filename: string;
  title: string;
  merchantName: string;
  period?: string;
  marketplace?: string;
  data: Record<string, unknown>[];
  columns: { key: string; label: string; width?: number }[];
}

export function exportPdf({
  filename,
  title,
  merchantName,
  period,
  marketplace,
  data,
  columns,
}: ExportPdfOptions) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFontSize(16);
  doc.text(title, 14, 20);

  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Empresa: ${merchantName}`, 14, 28);
  doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 33);
  if (period) doc.text(`Período: ${period}`, 14, 38);
  if (marketplace) doc.text(`Marketplace: ${marketplace}`, 14, 43);

  // Table start Y
  const startY = marketplace ? 50 : period ? 45 : 40;
  const colWidth = (pageWidth - 28) / columns.length;

  // Table header
  doc.setFontSize(8);
  doc.setTextColor(80);
  columns.forEach((col, i) => {
    doc.text(col.label, 14 + i * colWidth, startY);
  });

  // Separator
  doc.setDrawColor(200);
  doc.line(14, startY + 2, pageWidth - 14, startY + 2);

  // Table rows
  doc.setTextColor(40);
  let y = startY + 7;
  data.forEach((row) => {
    if (y > 280) {
      doc.addPage();
      y = 20;
    }
    columns.forEach((col, i) => {
      const value = String(row[col.key] ?? '');
      doc.text(value.substring(0, 30), 14 + i * colWidth, y);
    });
    y += 5;
  });

  doc.save(`${filename}.pdf`);
}
