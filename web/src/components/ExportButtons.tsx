import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { exportCsv, exportPdf } from '@/lib/exports';
import { useToast } from '@/hooks/useToast';
import { STRINGS } from '@/lib/constants/strings';

interface ExportColumn {
  key: string;
  label: string;
}

interface ExportButtonsProps {
  data: Record<string, unknown>[];
  columns: ExportColumn[];
  filenameBase: string;
  title: string;
  merchantName: string;
  period?: string;
  marketplace?: string;
}

export function ExportButtons({
  data,
  columns,
  filenameBase,
  title,
  merchantName,
  period,
  marketplace,
}: ExportButtonsProps) {
  const { toast } = useToast();

  function handleCsv() {
    try {
      exportCsv({ filename: filenameBase, data, columns });
      toast({ title: STRINGS.exports.csvSuccess, variant: 'success' });
    } catch {
      toast({ title: STRINGS.exports.csvError, variant: 'destructive' });
    }
  }

  function handlePdf() {
    try {
      exportPdf({ filename: filenameBase, title, merchantName, period, marketplace, data, columns });
      toast({ title: STRINGS.exports.pdfSuccess, variant: 'success' });
    } catch {
      toast({ title: STRINGS.exports.pdfError, variant: 'destructive' });
    }
  }

  return (
    <div className="flex gap-2">
      <Button variant="outline" size="sm" onClick={handleCsv} disabled={data.length === 0}>
        <Download className="mr-1.5 h-3.5 w-3.5" />
        CSV
      </Button>
      <Button variant="outline" size="sm" onClick={handlePdf} disabled={data.length === 0}>
        <Download className="mr-1.5 h-3.5 w-3.5" />
        PDF
      </Button>
    </div>
  );
}
