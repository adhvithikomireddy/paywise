import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { SectionHeading } from '../components/common/SectionHeading';
import { PdfDropzone } from '../components/upload/PdfDropzone';
import { ExtractionPreviewCard } from '../components/upload/ExtractionPreviewCard';
import { uploadInvoicePdf } from '../services/paywiseApi';
import { useAppState } from '../context/AppStateContext';

const PIPELINE_STEPS = [
  {
    num: '01',
    title: 'PDF Extraction (FastAPI)',
    detail: 'Parses header totals, remittance ACH digits, PO reference, and line items via POST /api/invoices/upload.',
  },
  {
    num: '02',
    title: 'Hindsight Recall',
    detail: 'Retrieves isolated vendor disputes, prior invoice corrections, and active AP policies.',
  },
  {
    num: '03',
    title: 'Groq Risk Assessment',
    detail: 'Evaluates PO variance and recalled memory via POST /api/agent/analyze to score risk (0–100).',
  },
  {
    num: '04',
    title: 'Human Sign-off & Retention',
    detail: 'Reviewer decisions commit to SQL first and persist to Hindsight for future invoice cycles.',
  },
];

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
    <div className="space-y-8">
      <PageHeader
        title="Upload Invoice"
        subtitle="Submit a supplier PDF to extract line items and verify it against purchase orders and Hindsight memory."
      />

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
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

        {/* Quiet Editorial Pipeline Notes */}
        <aside className="lg:col-span-4">
          <SectionHeading
            title="Processing stages"
            subtitle="Executed server-side in Live API mode"
          />
          <ol className="mt-4 divide-y divide-rule border-y border-rule">
            {PIPELINE_STEPS.map((step) => (
              <li key={step.num} className="flex items-baseline gap-3.5 py-3.5">
                <span className="font-mono text-xs font-medium text-accent">
                  {step.num}
                </span>
                <div>
                  <p className="text-[13px] font-semibold text-ink">{step.title}</p>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-muted">
                    {step.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}
