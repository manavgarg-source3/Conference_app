'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { AlertCircle, CheckCircle2, Download, LoaderCircle, Upload, X } from 'lucide-react';
import { useImportParticipantsMutation } from '../hooks/use-participants';
import type { ParticipantImportReport } from '../api/participant-types';
import { parseParticipantCsv, participantCsvColumns, validateParticipantCsvRows, type ParsedParticipantCsvRow, type ValidatedParticipantCsvRow } from '../lib/participant-csv';

interface ParticipantImportDialogProps {
  open: boolean;
  onClose: () => void;
  conferenceEditionId: string;
  conferenceName?: string;
  conferenceEditionCode?: string;
}

const inputLimitBytes = 1024 * 1024;
const stepLabels = ['Template', 'Upload', 'Preview', 'Validate', 'Confirm', 'Report'];

function downloadTemplate() {
  const content = `${participantCsvColumns.join(',')}\r\n`;
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'participants-template.csv';
  anchor.click();
  URL.revokeObjectURL(url);
}

export function ParticipantImportDialog({ open, onClose, conferenceEditionId, conferenceName, conferenceEditionCode }: ParticipantImportDialogProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const mutation = useImportParticipantsMutation(conferenceEditionId);
  const [step, setStep] = useState(1);
  const [parsedRows, setParsedRows] = useState<ParsedParticipantCsvRow[]>([]);
  const [validatedRows, setValidatedRows] = useState<ValidatedParticipantCsvRow[]>([]);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [report, setReport] = useState<ParticipantImportReport | null>(null);
  const [error, setError] = useState('');

  if (!open) return null;

  const clear = () => {
    setStep(1);
    setParsedRows([]);
    setValidatedRows([]);
    setIdempotencyKey('');
    setReport(null);
    setError('');
    if (fileRef.current) fileRef.current.value = '';
    onClose();
  };

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    if (!file.name.toLowerCase().endsWith('.csv') || (file.type && !['text/csv', 'application/vnd.ms-excel', 'application/csv'].includes(file.type))) {
      setError('Choose a CSV file.');
      return;
    }
    if (file.size > inputLimitBytes) {
      setError('The CSV file must be 1 MiB or smaller.');
      return;
    }
    try {
      const rows = parseParticipantCsv(await file.text());
      setParsedRows(rows);
      setValidatedRows([]);
      setIdempotencyKey(globalThis.crypto.randomUUID());
      setReport(null);
      setStep(3);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The CSV file could not be read.');
    }
  };

  const handleValidate = () => {
    setValidatedRows(validateParticipantCsvRows(parsedRows));
    setStep(4);
    setError('');
  };

  const validRows = validatedRows.filter((row) => row.input && !row.errorCode);
  const invalidCount = validatedRows.length - validRows.length;

  const submitImport = async () => {
    setError('');
    try {
      const result = await mutation.mutateAsync({
        idempotencyKey,
        rows: parsedRows.map(({ values }) => values),
      });
      setReport(result);
      setStep(6);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The import could not be completed.');
    }
  };

  const header = conferenceName ? `${conferenceName} (${conferenceEditionCode})` : 'Selected conference edition';
  const fieldNames = (row: ValidatedParticipantCsvRow) => row.errorFields.length ? row.errorFields.join(', ') : row.errorCode;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="participant-import-title" style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(15, 23, 42, 0.52)', display: 'grid', placeItems: 'center', padding: 16 }}>
      <section style={{ width: 'min(920px, 100%)', maxHeight: '92vh', overflowY: 'auto', background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 20px 60px rgba(15,23,42,.25)' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start' }}>
          <div>
            <p className="eyebrow">PARTICIPANT IMPORT · {header}</p>
            <h2 id="participant-import-title" style={{ margin: '4px 0 0' }}>Import participants from CSV</h2>
          </div>
          <button type="button" onClick={clear} disabled={mutation.isPending} aria-label="Close import" className="button"> <X size={16} /> </button>
        </header>

        <ol aria-label="Import steps" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 8, padding: 0, listStyle: 'none', margin: '24px 0' }}>
          {stepLabels.map((label, index) => <li key={label} aria-current={step === index + 1 ? 'step' : undefined} style={{ borderBottom: step === index + 1 ? '3px solid #243c5a' : '1px solid #cbd5e1', padding: '0 0 8px', fontSize: 12, color: step === index + 1 ? '#172337' : '#64748b' }}>{index + 1}. {label}</li>)}
        </ol>

        {error && <p role="alert" className="form-error" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><AlertCircle size={16} />{error}</p>}

        {step === 1 && <div>
          <p>Download a blank CSV template. Required columns are <strong>name, email, registrationId, participantCategory</strong>; <strong>passType</strong> (<code>CONFERENCE_ONLY</code>, <code>WORKSHOP_ONLY</code>, or <code>BOTH</code> — defaults to <code>BOTH</code>), phone, affiliation, designation, department and country are optional.</p>
          <p className="muted">Imports allow up to 100 data rows and 1 MiB. Rows succeed independently. Existing email addresses are never linked to existing accounts.</p>
          <button type="button" className="button" onClick={downloadTemplate}><Download size={16} /> Download CSV template</button>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24 }}><button type="button" className="button button--primary" onClick={() => setStep(2)}>Continue to upload</button></div>
        </div>}

        {step === 2 && <div>
          <label className="field-label" htmlFor="participant-csv">CSV file (max 1 MiB, 100 rows)</label>
          <input ref={fileRef} id="participant-csv" type="file" accept=".csv,text/csv" onChange={(event) => void handleUpload(event)} />
          <p className="field-help">The file is parsed locally for preview. Only validated row data is sent to the backend.</p>
          <button type="button" className="button" onClick={() => setStep(1)}>Back</button>
        </div>}

        {step === 3 && <div>
          <p>Previewing {parsedRows.length} row{parsedRows.length === 1 ? '' : 's'}. The import keeps source row numbers for the final report.</p>
          <div style={{ maxHeight: 360, overflow: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead><tr>{['Row', 'Name', 'Email', 'Registration ID', 'Category', 'Pass Type'].map((name) => <th key={name} style={{ textAlign: 'left', padding: 10, background: '#f8fafc' }}>{name}</th>)}</tr></thead>
              <tbody>{parsedRows.slice(0, 20).map((row) => <tr key={row.rowNumber}><td style={{ padding: 10 }}>{row.rowNumber}</td><td style={{ padding: 10 }}>{row.values.name}</td><td style={{ padding: 10 }}>{row.values.email}</td><td style={{ padding: 10 }}>{row.values.registrationId}</td><td style={{ padding: 10 }}>{row.values.participantCategory}</td><td style={{ padding: 10 }}>{row.values.passType || 'BOTH'}</td></tr>)}</tbody>
            </table>
            {parsedRows.length > 20 && <p className="muted" style={{ padding: 10 }}>Showing first 20 rows. All {parsedRows.length} rows will be validated.</p>}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20 }}><button type="button" className="button" onClick={() => setStep(2)}>Back</button><button type="button" className="button button--primary" onClick={handleValidate}>Validate rows</button></div>
        </div>}

        {step === 4 && <div>
          <p><strong>{validRows.length}</strong> ready to import; <strong>{invalidCount}</strong> invalid or duplicate row{invalidCount === 1 ? '' : 's'} will be skipped.</p>
          {invalidCount > 0 && <div style={{ maxHeight: 300, overflow: 'auto', border: '1px solid #fecaca', borderRadius: 8 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead><tr><th style={{ textAlign: 'left', padding: 10 }}>Row</th><th style={{ textAlign: 'left', padding: 10 }}>Issue</th></tr></thead>
              <tbody>{validatedRows.filter((row) => row.errorCode).map((row) => <tr key={row.rowNumber}><td style={{ padding: 10 }}>{row.rowNumber}</td><td style={{ padding: 10 }}>{row.errorCode}: {fieldNames(row)}</td></tr>)}</tbody>
            </table>
          </div>}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20 }}><button type="button" className="button" onClick={() => setStep(3)}>Back</button><button type="button" className="button button--primary" onClick={() => setStep(5)} disabled={validRows.length === 0}>Continue to confirm</button></div>
        </div>}

        {step === 5 && <div>
          <p>Import <strong>{validRows.length}</strong> validated row{validRows.length === 1 ? '' : 's'} into this conference. {invalidCount} invalid/duplicate rows will be reported and skipped.</p>
          <p className="muted">The request is idempotent. Do not submit it again if the network is interrupted; the same batch key is retained for safe retry.</p>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24 }}>
            <button type="button" className="button" onClick={() => setStep(4)} disabled={mutation.isPending}>Back</button>
            <button type="button" className="button button--primary" onClick={() => void submitImport()} disabled={mutation.isPending || validRows.length === 0}>
              {mutation.isPending ? <><LoaderCircle size={16} className="spin" /> Importing…</> : 'Confirm import'}
            </button>
          </div>
        </div>}

        {step === 6 && report && <div>
          <p style={{ display: 'flex', gap: 8, alignItems: 'center' }}><CheckCircle2 size={20} /> Import status: <strong>{report.status}</strong></p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
            {[
              ['Total rows', report.totalRows], ['Imported', report.successfulRecords], ['Failed', report.failedRows],
              ['Duplicates', report.duplicateRows], ['Invalid', report.invalidRows], ['Invitation failures', report.invitationDeliveryFailures],
            ].map(([label, count]) => <div key={label} style={{ padding: 12, border: '1px solid #e2e8f0', borderRadius: 8 }}><span className="muted" style={{ display: 'block', fontSize: 12 }}>{label}</span><strong>{count}</strong></div>)}
          </div>
          <div style={{ maxHeight: 320, overflow: 'auto', marginTop: 16, border: '1px solid #e2e8f0', borderRadius: 8 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead><tr>{['Row', 'Result', 'Registration ID', 'Invitation', 'Error code'].map((name) => <th key={name} style={{ textAlign: 'left', padding: 10, background: '#f8fafc' }}>{name}</th>)}</tr></thead>
              <tbody>{report.rows.map((row) => <tr key={row.rowNumber}><td style={{ padding: 10 }}>{row.rowNumber}</td><td style={{ padding: 10 }}>{row.status}</td><td style={{ padding: 10 }}>{row.registrationId ?? '—'}</td><td style={{ padding: 10 }}>{row.invitationDeliveryStatus ?? '—'}</td><td style={{ padding: 10 }}>{row.errorCode ?? '—'}</td></tr>)}</tbody>
            </table>
          </div>
          {report.status === 'PROCESSING' && <p className="muted">Some invitation delivery is still processing. Refresh the directory and use the import report or resend action before starting another batch.</p>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}><button type="button" className="button button--primary" onClick={clear}>Close report</button></div>
        </div>}

        {step !== 6 && !mutation.isPending && <button type="button" className="button" onClick={clear} style={{ marginTop: 18 }}>Cancel import</button>}
        {mutation.isPending && <p role="status" className="muted"><Upload size={14} /> Import is running. Please keep this dialog open.</p>}
      </section>
    </div>
  );
}
