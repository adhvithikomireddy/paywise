import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppStateProvider } from './context/AppStateContext';
import { AppShell } from './components/layout/AppShell';
import { OverviewPage } from './pages/OverviewPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { UploadInvoicePage } from './pages/UploadInvoicePage';
import { AiReviewPage } from './pages/AiReviewPage';
import { ExceptionsPage } from './pages/ExceptionsPage';
import { VendorsPage } from './pages/VendorsPage';
import { MemoryInsightsPage } from './pages/MemoryInsightsPage';
import { SettingsPage } from './pages/SettingsPage';
import { HelpPage } from './pages/HelpPage';

export default function App() {
  return (
    <AppStateProvider>
      <BrowserRouter>
        <AppShell>
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/upload" element={<UploadInvoicePage />} />
            <Route path="/review" element={<AiReviewPage />} />
            <Route path="/review/:invoiceId" element={<AiReviewPage />} />
            <Route path="/exceptions" element={<ExceptionsPage />} />
            <Route path="/vendors" element={<VendorsPage />} />
            <Route path="/memory-insights" element={<MemoryInsightsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </AppStateProvider>
  );
}
