import { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { LandingPage } from './pages/LandingPage';
import { CreateTripPage } from './pages/CreateTripPage';
import { TripResultsPage } from './pages/TripResultsPage';
import { MyTripsPage } from './pages/MyTripsPage';
import { TripDetailsPage } from './pages/TripDetailsPage';
import { ProfilePage } from './pages/ProfilePage';
import { RoadTripPage } from './pages/RoadTripPage';
import { ExploreAIPage } from './pages/ExploreAIPage';
import { CommunityPage } from './pages/CommunityPage';
import { PublicSharePage } from './pages/PublicSharePage';

function AppShell() {
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | undefined>(undefined);

  const openAuth = (reason?: string) => {
    setAuthReason(reason);
    setAuthModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <Navbar onOpenAuth={() => openAuth()} />
      <main>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/create" element={<CreateTripPage />} />
          <Route path="/road-trip" element={<RoadTripPage />} />
          <Route path="/explore-ai" element={<ExploreAIPage />} />
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/share" element={<PublicSharePage />} />
          <Route path="/results" element={<TripResultsPage onOpenAuth={openAuth} />} />
          <Route path="/trips" element={<MyTripsPage onOpenAuth={openAuth} />} />
          <Route path="/trips/:id" element={<TripDetailsPage />} />
          <Route path="/profile" element={<ProfilePage onOpenAuth={openAuth} />} />
        </Routes>
      </main>
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        reasonMessage={authReason}
      />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
