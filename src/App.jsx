import React, { useEffect, useState } from 'react';
import { useApp } from './context/AppContext';
import AppShell from './components/layout/AppShell';
import ToastContainer from './components/ui/Toast';
import Modal from './components/ui/Modal';
import UnifiedGuestForm from './components/guests/UnifiedGuestForm';
import SettingsModal from './components/settings/SettingsModal';

import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import GuestsPage from './pages/GuestsPage';
import VehiclesPage from './pages/VehiclesPage';
import CardsPage from './pages/CardsPage';
import PhotosPage from './pages/PhotosPage';
import TasksPage from './pages/TasksPage';
import VendorsPage from './pages/VendorsPage';
import RunSheetPage from './pages/RunSheetPage';
import RolesPage from './pages/RolesPage';

export default function App() {
  const { user, data, initializing, allowedSections, addRow } = useApp();
  const [activeSection, setActiveSection] = useState('dashboard');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickBusy, setQuickBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [guestPhotosMode, setGuestPhotosMode] = useState(false);

  // Keep activeSection within user's RBAC allowed sections
  useEffect(() => {
    if (!user) return;
    if (!allowedSections.includes(activeSection)) {
      setActiveSection(allowedSections[0] || 'dashboard');
    }
  }, [user, allowedSections, activeSection]);

  if (initializing) {
    return (
      <div className="min-h-screen bg-ivory flex flex-col items-center justify-center gap-3">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-burgundy-700 to-burgundy-900 text-gold-200 flex items-center justify-center font-serif font-bold text-2xl animate-pulse border border-gold-400/30">
          W
        </div>
        <p className="text-xs font-medium text-stone-500">Loading Wedding Manager…</p>
      </div>
    );
  }

  if (!user) {
    if (guestPhotosMode) {
      return (
        <>
          <PhotosPage guestMode onBack={() => setGuestPhotosMode(false)} />
          <ToastContainer />
        </>
      );
    }
    return (
      <>
        <LoginPage onOpenGuestPhotos={() => setGuestPhotosMode(true)} />
        <ToastContainer />
      </>
    );
  }

  const handleQuickAdd = async (payload) => {
    setQuickBusy(true);
    try {
      await addRow('Guests_Master', payload, 'Guest added & synced to Cards, Totals & Baraat.');
      setQuickAddOpen(false);
    } finally {
      setQuickBusy(false);
    }
  };

  const renderSection = () => {
    if (!allowedSections.includes(activeSection)) {
      return <DashboardPage onNavigate={setActiveSection} onOpenQuickAdd={() => setQuickAddOpen(true)} />;
    }
    switch (activeSection) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActiveSection} onOpenQuickAdd={() => setQuickAddOpen(true)} />;
      case 'guests':
        return <GuestsPage />;
      case 'vehicles':
        return <VehiclesPage />;
      case 'cards':
        return <CardsPage />;
      case 'photos':
        return <PhotosPage />;
      case 'tasks':
        return <TasksPage />;
      case 'vendors':
        return <VendorsPage />;
      case 'runsheet':
        return <RunSheetPage />;
      case 'roles':
        return <RolesPage />;
      default:
        return <DashboardPage onNavigate={setActiveSection} onOpenQuickAdd={() => setQuickAddOpen(true)} />;
    }
  };

  return (
    <>
      <AppShell
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onOpenSettings={() => setSettingsOpen(true)}
      >
        {renderSection()}
      </AppShell>

      {/* Quick Unified Guest Form Modal */}
      <Modal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        title="Quick Add Guest (Unified Form)"
        subtitle="Adds to Guests_Master, Card Tracker, Totals & auto-assigns Baraat Innova seat."
        maxWidth="max-w-2xl"
      >
        <UnifiedGuestForm
          vehicles={data.Baraat_Vehicles || []}
          defaultSentBy={user?.Name || ''}
          allowSeatControls={user?.Role === 'Admin' || user?.Role === 'Baraat_Coordinator'}
          submitting={quickBusy}
          onSubmit={handleQuickAdd}
          onCancel={() => setQuickAddOpen(false)}
        />
      </Modal>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ToastContainer />
    </>
  );
}
