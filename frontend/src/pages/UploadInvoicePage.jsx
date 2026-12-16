import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, ShieldCheck, Cpu, BrainCircuit } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { DemoDisclaimer } from '../components/common/DemoBanner';
import { PdfDropzone } from '../components/upload/PdfDropzone';
import { ExtractionPreviewCard } from '../components/upload/ExtractionPreviewCard';
import { uploadInvoicePdf } from '../services/paywiseApi';
import { useAppState } from '../context/AppStateContext';

export function UploadInvoicePage() {
  const navigate = useNavigate();
  const { dataMode, addDemoUploadedInvoice, showToast } = useAppState();

  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [extracted, setExtracted] = useState(null);
  const [isSimulated, setIsSimulated] = useState(false);

  const runUpload = async (file) => {
    setError(null);
    setExtracted(null);

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setError('Unsupported file format. Please upload a PDF (.pdf) supplier invoice.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('File exceeds the 25 MB upload limit.');
      return;
    }

    setSelectedFile(file);
    setUploading(true);
    setProgress(20);

    const timer = setInterval(() => {
      setProgress((prev) => (prev < 85 ? prev + 18 : prev));
    }, 150);

    try {
      const response = await uploadInvoicePdf(file, dataMode);
      clearInterval(timer);
      setProgress(100);
      setExtracted(response.result);
      setIsSimulated(Boolean(response.isSimulatedPreview));

      if (response.isSimulatedPreview) {
        addDemoUploadedInvoice(response.result, response.demoAnalysis);
      }
      showToast(
        response.isSimulatedPreview
          ? `Simulated extraction ready for ${response.result.vendorName} (${response.result.invoiceNumber}).`
          : 'Invoice uploaded and extracted by backend.',
        'success'
      );
    } catch (err) {
      clearInterval(timer);
      setError(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleLoadSampleCloudMatrix = () => {
    const sampleBlob = new Blob(['%PDF-1.4\n% Illustrative CloudMatrix Demo Invoice'], {
      type: 'application/pdf',
    });
    const sampleFile = new File([sampleBlob], 'CloudMatrix_INV-2026-8892.pdf', {
      type: 'application/pdf',
    });
    runUpload(sampleFile);
  };

  const handleReset = () => {
    setSelectedFile(null);
    setExtracted(null);
    setError(null);
    setProgress(0);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Upload Invoice"
        subtitle="Submit supplier PDF invoices to extract structured line items and prepare them for Groq + Hindsight review."
      />

      <DemoDisclaimer
        text={
          dataMode === 'demo'
            ? 'Simulated Demonstration (Demo Mode): Uploading a PDF or loading the sample CloudMatrix invoice renders an illustrative extraction preview locally. Live Groq analysis and Hindsight retention run through FastAPI in Live Mode.'
            : null
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <PdfDropzone
            onFileSelect={runUpload}
            onLoadSample={handleLoadSampleCloudMatrix}
            dataMode={dataMode}
            uploading={uploading}
            progress={progress}
            selectedFile={selectedFile}
            error={error}
          />

          <ExtractionPreviewCard
            extracted={extracted}
            isSimulated={isSimulated}
            onReset={handleReset}
            onSendToReview={(inv) => navigate(`/review/${inv.id}`)}
          />
        </div>

        {/* Supported Pipeline Info Card */}
        <div className="space-y-4">
          <div className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card">
            <h2 className="text-sm font-semibold text-slate-900">Backend Processing Pipeline</h2>
            <p className="mt-1 text-xs text-slate-500">
              Invoice extraction and agent reasoning are executed server-side in Live Mode.
            </p>

            <div className="mt-4 space-y-4 text-xs">
              <div className="flex items-start gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-700">
                  <FileText className="h-3.5 w-3.5" />
                </div>
                <div>
                  <p className="font-semibold text-slate-900">1. PDF Extraction (FastAPI)</p>
                  <p className="mt-0.5 text-slate-500">
                    Parses invoice header, vendor tax/remittance fields, PO number, and line items via{' '}
                    <code className="font-mono text-[11px] text-slate-700">POST /api/invoices/upload</code>.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-700">
                  <BrainCircuit className="h-3.5 w-3.5" />
                </div>
                <div>
                  <p className="font-semibold text-slate-900">2. Hindsight Recall</p>
                  <p className="mt-0.5 text-slate-500">
                    Retrieves past vendor issues, invoice corrections, company payment policies, and prior decisions.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-emerald-700">
                  <Cpu className="h-3.5 w-3.5" />
                </div>
                <div>
                  <p className="font-semibold text-slate-900">3. Groq Risk Assessment</p>
                  <p className="mt-0.5 text-slate-500">
                    Produces <code className="font-mono text-[11px]">APPROVE</code>,{' '}
                    <code className="font-mono text-[11px]">HOLD</code>, or{' '}
                    <code className="font-mono text-[11px]">NEEDS_REVIEW</code> via{' '}
                    <code className="font-mono text-[11px]">POST /api/agent/analyze</code>.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-amber-50 text-amber-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                </div>
                <div>
                  <p className="font-semibold text-slate-900">4. Human Sign-off &amp; Learning</p>
                  <p className="mt-0.5 text-slate-500">
                    Verified reviewer feedback is stored in Hindsight for future invoice cycles.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
