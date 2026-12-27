import React, { useEffect, useState } from 'react';
import { useApp } from './context/AppContext';
import AppShell from './components/layout/AppShell';
import ToastContainer from './components/ui/Toast';
import Modal from './components/ui/Modal';
import GlobalSearchModal from './components/ui/GlobalSearchModal';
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
  const [searchOpen, setSearchOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [guestPhotosMode, setGuestPhotosMode] = useState(false);

  // Global Ctrl+K / Cmd+K Quick Search shortcut
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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
        <p className="text-xs font-medium text-stone-500">Connecting to Google Cloud Run…</p>
      </div>
    );
  }

  if (!user || loginOpen) {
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
        <LoginPage
          onOpenGuestPhotos={() => setGuestPhotosMode(true)}
          onBack={user ? () => setLoginOpen(false) : null}
          onSuccess={() => setLoginOpen(false)}
        />
        <ToastContainer />
      </>
    );
  }

  const handleQuickAdd = async (payload) => {
    setQuickBusy(true);
    try {
      await addRow('Guests_Master', payload, 'Guest added & synced live across all devices.');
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
        onOpenLogin={() => setLoginOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
      >
        {renderSection()}
      </AppShell>

      <Modal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        title="Quick Add Guest (Unified Form)"
        subtitle="Saves to Firestore, syncs Card Tracker, Totals & auto-assigns Innova seat."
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

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onJump={(sec) => allowedSections.includes(sec) && setActiveSection(sec)}
      />

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ToastContainer />
    </>
  );
}
