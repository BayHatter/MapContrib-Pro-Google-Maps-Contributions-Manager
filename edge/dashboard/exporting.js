import { toast } from './ui.js';
import { toCSV, toJSON, recordsReport, download, printHTML, stamp } from '../shared/export.js';
import { updateSettings } from './state.js';
export const FORMATS = [['csv', 'CSV'], ['excel', 'Excel-compatible CSV'], ['json', 'JSON'], ['html', 'HTML report'], ['pdf', 'Printable PDF report']];
export async function exportRecords(list, format, name = 'contributions', title = 'Contributions report') {
  if (!list.length) return toast('Nothing to export for this selection.', 'err');
  const n = `mapcontrib-${name}-${stamp()}`;
  if (format === 'csv') download(n + '.csv', 'text/csv;charset=utf-8', toCSV(list));
  else if (format === 'excel') download(n + '.csv', 'text/csv;charset=utf-8', toCSV(list, { excel: true }));
  else if (format === 'json') download(n + '.json', 'application/json', toJSON(list));
  else if (format === 'html') download(n + '.html', 'text/html;charset=utf-8', recordsReport(list, title));
  else if (format === 'pdf') { printHTML(recordsReport(list, title)); toast('In the print dialog, choose "Save as PDF".'); }
  else return;
  await updateSettings({ lastExportAt: Date.now() });
  toast(`Exported ${list.length.toLocaleString()} record(s)`);
}
