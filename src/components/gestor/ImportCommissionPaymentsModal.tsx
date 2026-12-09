import React, { useMemo, useState } from 'react';
import { AlertTriangle, Banknote, CheckCircle2, FileSpreadsheet, ListChecks, Loader2, Search, UploadCloud, XCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Commission, InstallmentStatus } from '@/types';
import toast from 'react-hot-toast';
import {
  buildCommissionPaymentLookup,
  CommissionPaymentMatchStatus,
  CommissionPaymentPreviewRow,
  CommissionPaymentReportRow,
  findPendingInstallmentsOutsideReport,
  matchCommissionPaymentRows,
  parseCommissionPaymentWorkbook,
} from '@/lib/commissionPaymentImport';

interface ImportCommissionPaymentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  commissions: Commission[];
  onImport: (payments: Array<{ commission: Commission; installmentNumber: number; paidDate: string }>) => Promise<void>;
  onSetStatus: (updates: Array<{ commissionId: string; installmentNumber: number; status: InstallmentStatus; paidDate?: string; competenceMonth?: string }>) => Promise<void>;
  calculateCompetenceMonth: (paidDate: string) => string;
}

const todayIso = () => new Date().toISOString().split('T')[0];

/** Evita renderizar milhares de linhas de uma vez na conferência. */
const OUTSIDE_ROWS_LIMIT = 500;

const formatCompetenceLabel = (value: string) => {
  if (!value) return '';
  const [year, month] = value.split('-');
  if (!year || !month) return value;
  return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  });
};

const statusStyles: Record<CommissionPaymentMatchStatus, string> = {
  ready: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
  alreadyPaid: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
  notFound: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  ambiguous: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  invalidInstallment: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
  blocked: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
};

const statusLabels: Record<CommissionPaymentMatchStatus, string> = {
  ready: 'Pronta para baixa',
  alreadyPaid: 'Já paga',
  notFound: 'Não encontrada',
  ambiguous: 'Cota ambígua',
  invalidInstallment: 'Parcela inválida',
  blocked: 'Parcela cancelada',
};

const rowTone: Record<CommissionPaymentMatchStatus, string> = {
  ready: 'bg-emerald-50/40 dark:bg-emerald-950/10',
  alreadyPaid: '',
  notFound: 'bg-red-50/40 dark:bg-red-950/10',
  ambiguous: 'bg-amber-50/40 dark:bg-amber-950/10',
  invalidInstallment: 'bg-orange-50/40 dark:bg-orange-950/10',
  blocked: 'bg-red-50/40 dark:bg-red-950/10',
};

const ImportCommissionPaymentsModal = ({
  isOpen,
  onClose,
  commissions,
  onImport,
  onSetStatus,
  calculateCompetenceMonth,
}: ImportCommissionPaymentsModalProps) => {
  const [rows, setRows] = useState<CommissionPaymentReportRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [ignoredRows, setIgnoredRows] = useState(0);
  const [paymentDate, setPaymentDate] = useState(todayIso());
  const [isProcessing, setIsProcessing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [activeView, setActiveView] = useState<'report' | 'outside'>('report');
  const [outsideSearch, setOutsideSearch] = useState('');
  const [selectedOutside, setSelectedOutside] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<InstallmentStatus>('Pago');
  const [bulkPaidDate, setBulkPaidDate] = useState(todayIso());
  const [bulkCompetence, setBulkCompetence] = useState(() => calculateCompetenceMonth(todayIso()));
  const [isApplyingBulk, setIsApplyingBulk] = useState(false);

  const lookup = useMemo(() => buildCommissionPaymentLookup(commissions), [commissions]);
  const previewRows = useMemo(() => matchCommissionPaymentRows(rows, lookup), [rows, lookup]);

  const outsideRows = useMemo(
    () => findPendingInstallmentsOutsideReport(commissions, rows),
    [commissions, rows],
  );

  const filteredOutsideRows = useMemo(() => {
    const term = outsideSearch.trim().toLowerCase();
    if (!term) return outsideRows;
    return outsideRows.filter(({ commission, installmentNumber }) =>
      [commission.clientName, commission.group, commission.quota, commission.consultant, String(installmentNumber)]
        .filter(Boolean)
        .some(value => String(value).toLowerCase().includes(term)),
    );
  }, [outsideRows, outsideSearch]);

  const outsideRowKey = (commission: Commission, installmentNumber: number) =>
    `${commission.db_id || commission.id}-${installmentNumber}`;

  const visibleOutsideRows = useMemo(
    () => filteredOutsideRows.slice(0, OUTSIDE_ROWS_LIMIT),
    [filteredOutsideRows],
  );

  const selectedOutsideRows = useMemo(
    () => outsideRows.filter(({ commission, installmentNumber }) =>
      selectedOutside.includes(outsideRowKey(commission, installmentNumber)),
    ),
    [outsideRows, selectedOutside],
  );

  const toggleOutsideRow = (commission: Commission, installmentNumber: number) => {
    const key = outsideRowKey(commission, installmentNumber);
    setSelectedOutside(prev => (prev.includes(key) ? prev.filter(item => item !== key) : [...prev, key]));
  };

  const toggleAllVisibleOutside = () => {
    const visibleKeys = visibleOutsideRows.map(({ commission, installmentNumber }) =>
      outsideRowKey(commission, installmentNumber),
    );
    const allSelected = visibleKeys.length > 0 && visibleKeys.every(key => selectedOutside.includes(key));

    setSelectedOutside(prev =>
      allSelected
        ? prev.filter(key => !visibleKeys.includes(key))
        : Array.from(new Set([...prev, ...visibleKeys])),
    );
  };

  const handleApplyBulkStatus = async () => {
    if (selectedOutsideRows.length === 0) {
      toast.error('Selecione pelo menos uma parcela fora do relatório.');
      return;
    }
    if (bulkStatus === 'Pago' && !bulkPaidDate) {
      toast.error('Informe a data do pagamento.');
      return;
    }

    setIsApplyingBulk(true);
    try {
      await onSetStatus(
        selectedOutsideRows.map(({ commission, installmentNumber }) => ({
          commissionId: commission.db_id!,
          installmentNumber,
          status: bulkStatus,
          ...(bulkStatus === 'Pago'
            ? { paidDate: bulkPaidDate, competenceMonth: bulkCompetence || calculateCompetenceMonth(bulkPaidDate) }
            : {}),
        })),
      );
      toast.success(
        `${selectedOutsideRows.length} parcela(s) atualizada(s) como ${bulkStatus}.`,
      );
      setSelectedOutside([]);
    } catch (error: any) {
      toast.error(`Erro ao atualizar as parcelas: ${error?.message || error}`);
    } finally {
      setIsApplyingBulk(false);
    }
  };

  const readyRows = useMemo(
    () => previewRows.filter((row): row is CommissionPaymentPreviewRow & { commission: Commission; installment: number } =>
      row.matchStatus === 'ready' && Boolean(row.commission) && Boolean(row.installment),
    ),
    [previewRows],
  );

  const counts = useMemo(() => ({
    ready: previewRows.filter(row => row.matchStatus === 'ready').length,
    alreadyPaid: previewRows.filter(row => row.matchStatus === 'alreadyPaid').length,
    notFound: previewRows.filter(row => row.matchStatus === 'notFound').length,
    ambiguous: previewRows.filter(row => row.matchStatus === 'ambiguous').length,
    invalid: previewRows.filter(row => row.matchStatus === 'invalidInstallment' || row.matchStatus === 'blocked').length,
  }), [previewRows]);

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setIsProcessing(true);
    try {
      const buffer = await file.arrayBuffer();
      const XLSX = await import('xlsx');
      const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
      const { rows: parsed, ignoredRows: ignored } = await parseCommissionPaymentWorkbook(workbook);

      if (!parsed.length) {
        toast.error('Nenhuma parcela de pagamento encontrada. Verifique se o relatório tem Grupo, Cota e Parcela.');
        return;
      }

      setRows(parsed);
      setIgnoredRows(ignored);
      setFileName(file.name);
      setActiveView('report');
      setOutsideSearch('');
      setSelectedOutside([]);
      setBulkPaidDate(paymentDate);
      setBulkCompetence(calculateCompetenceMonth(paymentDate));
      toast.success(
        `${parsed.length} parcela(s) carregada(s).${ignored > 0 ? ` ${ignored} linha(s) ignorada(s).` : ''}`,
      );
    } catch (error: any) {
      toast.error(`Falha ao ler o relatório: ${error?.message || error}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClose = () => {
    setRows([]);
    setFileName('');
    setIgnoredRows(0);
    setPaymentDate(todayIso());
    setIsProcessing(false);
    setIsImporting(false);
    setActiveView('report');
    setOutsideSearch('');
    setSelectedOutside([]);
    setIsApplyingBulk(false);
    onClose();
  };

  const handleImport = async () => {
    if (readyRows.length === 0) {
      toast.error('Nenhuma parcela pronta para baixa.');
      return;
    }

    setIsImporting(true);
    try {
      await onImport(
        readyRows.map(row => ({
          commission: row.commission,
          installmentNumber: row.installment,
          paidDate: row.paymentDate || paymentDate,
        })),
      );
      toast.success(`${readyRows.length} parcela(s) marcada(s) como paga(s).`);
      handleClose();
    } catch (error: any) {
      toast.error(`Erro ao dar baixa nos pagamentos: ${error?.message || error}`);
    } finally {
      setIsImporting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[96vw] xl:max-w-[1250px] bg-white dark:bg-slate-800 dark:text-white p-6">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            <Banknote className="w-6 h-6 text-emerald-600" />
            <span>Importar pagamentos do relatório</span>
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
              Baixa por Grupo + Cota + Parcela
            </span>
          </DialogTitle>
          <DialogDescription>
            Envie o relatório do outro sistema. O sistema cruza Grupo, Cota e Parcela com o histórico e mostra uma prévia antes de marcar as parcelas como pagas. Linhas de desconto, canceladas ou sem cota são ignoradas.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[78vh] space-y-4 overflow-y-auto custom-scrollbar pr-1">
          <div className="grid gap-3 lg:grid-cols-[1.5fr_1fr]">
            <div>
              <Label htmlFor="commissionPaymentsSpreadsheet" className="flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> Relatório de pagamentos
              </Label>
              <label
                htmlFor="commissionPaymentsSpreadsheet"
                className={`mt-2 flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${fileName ? 'border-green-400 bg-green-50 dark:border-green-700 dark:bg-green-950/30' : 'border-gray-300 bg-gray-50 hover:border-emerald-400 hover:bg-emerald-50 dark:border-slate-600 dark:bg-slate-700/50 dark:hover:border-emerald-500'}`}
              >
                {isProcessing ? (
                  <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
                ) : fileName ? (
                  <CheckCircle2 className="h-7 w-7 text-green-500" />
                ) : (
                  <UploadCloud className="h-7 w-7 text-gray-400" />
                )}
                <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
                  {fileName ? `Arquivo: ${fileName}` : 'Clique para selecionar o relatório'}
                </span>
                <span className="text-xs text-gray-400 dark:text-slate-400">
                  .xlsx, .xls ou .csv com as colunas Grupo, Cota, Parcela e Status
                </span>
                <input
                  id="commissionPaymentsSpreadsheet"
                  type="file"
                  accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                  className="hidden"
                  onChange={handleFile}
                />
              </label>
            </div>

            <div className="flex flex-col justify-end gap-2 rounded-xl border border-gray-200 p-3 dark:border-slate-700">
              <Label htmlFor="commissionPaymentDate">Data do pagamento</Label>
              <Input
                id="commissionPaymentDate"
                type="date"
                value={paymentDate}
                onChange={event => setPaymentDate(event.target.value)}
                className="bg-white dark:bg-slate-900"
              />
              <p className="text-[11px] text-gray-500 dark:text-slate-400">
                Usada quando o relatório não trouxer uma coluna de data de pagamento. Se o relatório tiver a data, ela prevalece.
              </p>
            </div>
          </div>

          {rows.length > 0 && (
            <>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-emerald-100 px-2 py-1 font-semibold text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
                  {counts.ready} para dar baixa
                </span>
                {counts.alreadyPaid > 0 && (
                  <span className="rounded-full bg-slate-100 px-2 py-1 font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                    {counts.alreadyPaid} já paga(s)
                  </span>
                )}
                {counts.notFound > 0 && (
                  <span className="flex items-center gap-1 rounded-full bg-red-100 px-2 py-1 font-semibold text-red-700 dark:bg-red-900/30 dark:text-red-300">
                    <XCircle className="h-3 w-3" /> {counts.notFound} não encontrada(s)
                  </span>
                )}
                {counts.ambiguous > 0 && (
                  <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 font-semibold text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                    <AlertTriangle className="h-3 w-3" /> {counts.ambiguous} ambígua(s)
                  </span>
                )}
                {counts.invalid > 0 && (
                  <span className="flex items-center gap-1 rounded-full bg-orange-100 px-2 py-1 font-semibold text-orange-700 dark:bg-orange-900/30 dark:text-orange-300">
                    <AlertTriangle className="h-3 w-3" /> {counts.invalid} com problema
                  </span>
                )}
                {ignoredRows > 0 && (
                  <span className="rounded-full bg-slate-100 px-2 py-1 font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                    {ignoredRows} linha(s) ignorada(s)
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setActiveView('report')}
                  className={`flex items-center gap-1.5 rounded-t-lg px-3 py-2 text-xs font-semibold transition ${activeView === 'report' ? 'border-b-2 border-emerald-600 text-emerald-700 dark:text-emerald-300' : 'text-gray-500 hover:text-gray-700 dark:text-slate-400 dark:hover:text-slate-200'}`}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Prévia do relatório ({previewRows.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('outside')}
                  className={`flex items-center gap-1.5 rounded-t-lg px-3 py-2 text-xs font-semibold transition ${activeView === 'outside' ? 'border-b-2 border-amber-500 text-amber-700 dark:text-amber-300' : 'text-gray-500 hover:text-gray-700 dark:text-slate-400 dark:hover:text-slate-200'}`}
                >
                  <ListChecks className="h-3.5 w-3.5" /> Fora do relatório ({outsideRows.length})
                </button>
              </div>

              {activeView === 'report' ? (
                <>
                  <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-slate-700">
                    <table className="w-full min-w-[980px] text-xs">
                      <thead className="bg-gray-50 text-left uppercase tracking-wide text-gray-500 dark:bg-slate-700 dark:text-gray-300">
                        <tr>
                          <th className="px-3 py-2">Grupo</th>
                          <th className="px-3 py-2">Cota</th>
                          <th className="px-3 py-2">Parcela</th>
                          <th className="px-3 py-2">Cliente do relatório</th>
                          <th className="px-3 py-2">Status do relatório</th>
                          <th className="px-3 py-2">Venda no sistema</th>
                          <th className="px-3 py-2">Situação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                        {previewRows.map(row => (
                          <tr key={row.id} className={rowTone[row.matchStatus]}>
                            <td className="px-3 py-2 font-mono">{row.group}</td>
                            <td className="px-3 py-2 font-mono font-semibold">{row.quota}</td>
                            <td className="px-3 py-2 font-mono">{row.installment || '-'}</td>
                            <td className="px-3 py-2">
                              <div className="max-w-[220px] truncate" title={row.clientName}>{row.clientName || '-'}</div>
                              {row.contract && <div className="text-[10px] text-gray-400">Contrato {row.contract}</div>}
                              {row.sourceRows > 1 && (
                                <div className="text-[10px] text-gray-400">{row.sourceRows} linhas do relatório</div>
                              )}
                            </td>
                            <td className="px-3 py-2">{row.status || '-'}</td>
                            <td className="px-3 py-2">
                              {row.commission ? (
                                <>
                                  <div className="max-w-[220px] truncate font-medium" title={row.commission.clientName}>
                                    {row.commission.clientName || 'Sem cliente'}
                                  </div>
                                  <div className="text-[10px] text-gray-400">
                                    {row.commission.group}/{row.commission.quota} • {row.commission.consultant || 'Sem consultor'}
                                  </div>
                                </>
                              ) : (
                                <span className="text-gray-400">-</span>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              <span className={`inline-flex rounded-full px-2 py-0.5 font-semibold ${statusStyles[row.matchStatus]}`}>
                                {statusLabels[row.matchStatus]}
                              </span>
                              {row.reason && <div className="mt-1 text-[10px] text-gray-500 dark:text-slate-400">{row.reason}</div>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {readyRows.some(row => !row.paymentDate) && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">
                      Algumas linhas não têm data de pagamento no relatório. Para elas será usada a data informada acima.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/20 dark:text-amber-200">
                    Estas são as parcelas <strong>ainda não pagas no sistema</strong> que <strong>não aparecem no relatório</strong>.
                    Selecione as que precisam de ajuste e defina o status manualmente — as não selecionadas continuam como estão.
                  </div>

                  <div className="grid gap-3 rounded-xl border border-gray-200 p-3 dark:border-slate-700 lg:grid-cols-[170px_170px_150px_auto] lg:items-end">
                    <div>
                      <Label htmlFor="outsideBulkStatus" className="text-xs">Status</Label>
                      <select
                        id="outsideBulkStatus"
                        value={bulkStatus}
                        onChange={event => setBulkStatus(event.target.value as InstallmentStatus)}
                        className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm text-gray-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                      >
                        <option value="Pago">Pago</option>
                        <option value="Atraso">Atraso</option>
                        <option value="Pendente">Pendente</option>
                        <option value="Cancelado">Cancelado</option>
                      </select>
                    </div>

                    {bulkStatus === 'Pago' && (
                      <>
                        <div>
                          <Label htmlFor="outsideBulkPaidDate" className="text-xs">Data do pagamento</Label>
                          <Input
                            id="outsideBulkPaidDate"
                            type="date"
                            value={bulkPaidDate}
                            onChange={event => {
                              setBulkPaidDate(event.target.value);
                              setBulkCompetence(calculateCompetenceMonth(event.target.value));
                            }}
                            className="mt-1 bg-white dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <Label htmlFor="outsideBulkCompetence" className="text-xs">Competência</Label>
                          <Input
                            id="outsideBulkCompetence"
                            type="month"
                            value={bulkCompetence}
                            onChange={event => setBulkCompetence(event.target.value)}
                            className="mt-1 bg-white dark:bg-slate-900"
                          />
                        </div>
                      </>
                    )}

                    <Button
                      type="button"
                      onClick={handleApplyBulkStatus}
                      disabled={isApplyingBulk || selectedOutsideRows.length === 0}
                      className="bg-indigo-600 hover:bg-indigo-700"
                    >
                      {isApplyingBulk ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ListChecks className="mr-2 h-4 w-4" />}
                      {isApplyingBulk ? 'Aplicando...' : `Aplicar em ${selectedOutsideRows.length}`}
                    </Button>
                  </div>

                  {bulkStatus === 'Pago' && bulkCompetence && (
                    <p className="text-[11px] text-gray-500 dark:text-slate-400">
                      As parcelas marcadas como pagas aqui serão registradas na competência{' '}
                      <strong>{formatCompetenceLabel(bulkCompetence)}</strong>.
                    </p>
                  )}

                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      value={outsideSearch}
                      onChange={event => setOutsideSearch(event.target.value)}
                      placeholder="Filtrar por cliente, grupo, cota, consultor ou parcela..."
                      className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 focus:border-brand-500 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-slate-700">
                    <table className="w-full min-w-[940px] text-xs">
                      <thead className="bg-gray-50 text-left uppercase tracking-wide text-gray-500 dark:bg-slate-700 dark:text-gray-300">
                        <tr>
                          <th className="px-3 py-2">
                            <input
                              type="checkbox"
                              checked={visibleOutsideRows.length > 0 && visibleOutsideRows.every(({ commission, installmentNumber }) => selectedOutside.includes(outsideRowKey(commission, installmentNumber)))}
                              onChange={toggleAllVisibleOutside}
                              title="Selecionar as parcelas visíveis"
                              className="h-3.5 w-3.5 cursor-pointer accent-indigo-600"
                            />
                          </th>
                          <th className="px-3 py-2">Grupo</th>
                          <th className="px-3 py-2">Cota</th>
                          <th className="px-3 py-2">Parcela</th>
                          <th className="px-3 py-2">Cliente</th>
                          <th className="px-3 py-2">Consultor</th>
                          <th className="px-3 py-2">Status atual</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                        {filteredOutsideRows.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-3 py-6 text-center text-gray-500 dark:text-slate-400">
                              {outsideRows.length === 0
                                ? 'Todas as parcelas pendentes do sistema estão no relatório.'
                                : 'Nenhuma parcela encontrada para o filtro informado.'}
                            </td>
                          </tr>
                        ) : (
                          visibleOutsideRows.map(({ commission, installmentNumber, status }) => {
                            const key = outsideRowKey(commission, installmentNumber);
                            return (
                              <tr key={key} className="hover:bg-gray-50 dark:hover:bg-slate-700/40">
                                <td className="px-3 py-2">
                                  <input
                                    type="checkbox"
                                    checked={selectedOutside.includes(key)}
                                    onChange={() => toggleOutsideRow(commission, installmentNumber)}
                                    className="h-3.5 w-3.5 cursor-pointer accent-indigo-600"
                                  />
                                </td>
                                <td className="px-3 py-2 font-mono">{commission.group || 'N/A'}</td>
                                <td className="px-3 py-2 font-mono font-semibold">{commission.quota || 'N/A'}</td>
                                <td className="px-3 py-2 font-mono">{installmentNumber}</td>
                                <td className="px-3 py-2">
                                  <div className="max-w-[240px] truncate" title={commission.clientName}>{commission.clientName || 'Sem cliente'}</div>
                                </td>
                                <td className="px-3 py-2">
                                  <div className="max-w-[180px] truncate" title={commission.consultant}>{commission.consultant || 'Sem consultor'}</div>
                                </td>
                                <td className="px-3 py-2">
                                  <span className={`inline-flex rounded-full px-2 py-0.5 font-semibold ${status === 'Atraso' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'}`}>
                                    {status}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {filteredOutsideRows.length > 0 && (
                    <p className="text-[11px] text-gray-500 dark:text-slate-400">
                      {filteredOutsideRows.length > OUTSIDE_ROWS_LIMIT
                        ? `Mostrando ${OUTSIDE_ROWS_LIMIT} de ${filteredOutsideRows.length} parcela(s). Use a busca para refinar.`
                        : `Mostrando ${filteredOutsideRows.length} de ${outsideRows.length} parcela(s) fora do relatório.`}
                      {selectedOutsideRows.length > 0 && ` • ${selectedOutsideRows.length} selecionada(s)`}
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-4 dark:border-slate-700">
          <p className="text-xs text-gray-500 dark:text-slate-400">
            {rows.length === 0
              ? 'A prévia só aparece depois que você selecionar o relatório.'
              : activeView === 'report'
                ? `${readyRows.length} parcela(s) serão marcadas como pagas.`
                : `${selectedOutsideRows.length} de ${outsideRows.length} parcela(s) selecionada(s) para ajuste manual.`}
          </p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={handleClose} disabled={isImporting}>
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleImport}
              disabled={isImporting || readyRows.length === 0}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {isImporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Banknote className="mr-2 h-4 w-4" />}
              {isImporting ? 'Dando baixa...' : `Dar baixa em ${readyRows.length || ''} parcela(s)`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ImportCommissionPaymentsModal;
