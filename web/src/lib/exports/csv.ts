import Papa from 'papaparse';

interface ExportCsvOptions {
  filename: string;
  data: Record<string, unknown>[];
  columns: { key: string; label: string }[];
}

export function exportCsv({ filename, data, columns }: ExportCsvOptions) {
  const headers = columns.map((c) => c.label);
  const rows = data.map((row) => columns.map((c) => row[c.key] ?? ''));

  const csv = Papa.unparse({ fields: headers, data: rows }, { escapeFormulae: true });
  // BOM prefix ensures correct encoding in Excel
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
