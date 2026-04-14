import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { exportCsv, exportPdf } from '@/lib/exports';
import { useToast } from '@/hooks/useToast';
import { STRINGS } from '@/lib/constants/strings';

interface ExportColumn {
  key: string;
  label: string;
}

interface ExportMenuProps {
  data: Record<string, unknown>[];
  columns: ExportColumn[];
  filenameBase: string;
  title: string;
  merchantName: string;
  period?: string;
  marketplace?: string;
  label?: string;
}

export function ExportMenu({
  data,
  columns,
  filenameBase,
  title,
  merchantName,
  period,
  marketplace,
  label = 'Exportar',
}: ExportMenuProps) {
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
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={data.length === 0}
          className="border-2 border-primary text-primary font-bold hover:bg-primary/10 hover:text-primary px-2.5"
        >
          <Download className="mr-1.5 h-4 w-4" strokeWidth={2.5} />
          {label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={handleCsv}>
          <FileSpreadsheet className="mr-2 h-4 w-4" />
          Exportar CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handlePdf}>
          <FileText className="mr-2 h-4 w-4" />
          Exportar PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
