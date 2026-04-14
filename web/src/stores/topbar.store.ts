import { create } from 'zustand';

export interface ExportConfig {
  data: Record<string, unknown>[];
  columns: { key: string; label: string }[];
  filenameBase: string;
  title: string;
  merchantName: string;
  period?: string;
  marketplace?: string;
}

interface TopbarStore {
  exportConfig: ExportConfig | null;
  setExportConfig: (config: ExportConfig | null) => void;
}

export const useTopbarStore = create<TopbarStore>((set) => ({
  exportConfig: null,
  setExportConfig: (config) => set({ exportConfig: config }),
}));
