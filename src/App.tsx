import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { AppShell } from './components/layout';
import { LoadingBlock } from './components/ui';
const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const MistakesPage = lazy(() => import('./pages/MistakesPage'));
const DailyChallengePage = lazy(() => import('./pages/DailyChallengePage'));
const Academy = lazy(() => import('./pages/Academy').then((m) => ({ default: m.Academy })));
const ChapterPage = lazy(() => import('./pages/Academy').then((m) => ({ default: m.ChapterPage })));
const LessonPage = lazy(() => import('./pages/Academy').then((m) => ({ default: m.LessonPage })));
const PracticePage = lazy(() => import('./pages/PracticePage'));
const PlayPage = lazy(() => import('./pages/PlayPage'));
const ResultPage = lazy(() => import('./pages/ResultPage'));
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage'));
const LeaguesPage = lazy(() => import('./pages/LeaguesPage'));
const TeamsPage = lazy(() => import('./pages/TeamsPage'));
const TournamentsPage = lazy(() => import('./pages/TournamentsPage'));
const SeasonsPage = lazy(() => import('./pages/SeasonsPage'));
const SocialPage = lazy(() => import('./pages/SocialPage'));
const RankedPage = lazy(() => import('./pages/Compete').then((m) => ({ default: m.RankedPage })));
const RoomsPage = lazy(() => import('./pages/Compete').then((m) => ({ default: m.RoomsPage })));
const SurvivalPage = lazy(() => import('./pages/Compete').then((m) => ({ default: m.SurvivalPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePages').then((m) => ({ default: m.ProfilePage })));
const SettingsPage = lazy(() => import('./pages/ProfilePages').then((m) => ({ default: m.SettingsPage })));
const AdminPage = lazy(() => import('./pages/AdminPage'));
import type { ReactNode } from 'react';

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingBlock label="Restoring your session" />;
  if (!user) return <Navigate to="/login" replace />;
  return <AppShell>{children}</AppShell>;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingBlock label="Checking your session" />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function Home() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingBlock label="Loading Math Arena" />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <Landing />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingBlock label="Preparing your arena" />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route
          path="/login"
          element={
            <GuestOnly>
              <Login />
            </GuestOnly>
          }
        />
        <Route
          path="/dashboard"
          element={
            <Protected>
              <Dashboard />
            </Protected>
          }
        />
        <Route
          path="/academy"
          element={
            <Protected>
              <Academy />
            </Protected>
          }
        />
        <Route
          path="/chapter/:id"
          element={
            <Protected>
              <ChapterPage />
            </Protected>
          }
        />
        <Route
          path="/lesson/:topicId"
          element={
            <Protected>
              <LessonPage />
            </Protected>
          }
        />
        <Route
          path="/practice"
          element={
            <Protected>
              <PracticePage />
            </Protected>
          }
        />
        <Route
          path="/daily-challenge"
          element={
            <Protected>
              <DailyChallengePage />
            </Protected>
          }
        />
        <Route
          path="/mistakes"
          element={
            <Protected>
              <MistakesPage />
            </Protected>
          }
        />
        <Route
          path="/play/:kind/:id"
          element={
            <Protected>
              <PlayPage />
            </Protected>
          }
        />
        <Route
          path="/result/:kind/:id"
          element={
            <Protected>
              <ResultPage />
            </Protected>
          }
        />
        <Route
          path="/ranked"
          element={
            <Protected>
              <RankedPage />
            </Protected>
          }
        />
        <Route
          path="/survival"
          element={
            <Protected>
              <SurvivalPage />
            </Protected>
          }
        />
        <Route
          path="/social"
          element={
            <Protected>
              <SocialPage />
            </Protected>
          }
        />
        <Route
          path="/rooms"
          element={
            <Protected>
              <RoomsPage />
            </Protected>
          }
        />
        <Route
          path="/seasons"
          element={
            <Protected>
              <SeasonsPage />
            </Protected>
          }
        />
        <Route
          path="/tournaments"
          element={
            <Protected>
              <TournamentsPage />
            </Protected>
          }
        />
        <Route
          path="/teams"
          element={
            <Protected>
              <TeamsPage />
            </Protected>
          }
        />
        <Route
          path="/leagues"
          element={
            <Protected>
              <LeaguesPage />
            </Protected>
          }
        />
        <Route
          path="/leaderboard"
          element={
            <Protected>
              <LeaderboardPage />
            </Protected>
          }
        />
        <Route
          path="/profile/:tag"
          element={
            <Protected>
              <ProfilePage />
            </Protected>
          }
        />
        <Route
          path="/settings"
          element={
            <Protected>
              <SettingsPage />
            </Protected>
          }
        />
        <Route
          path="/admin"
          element={
            <Protected>
              <AdminPage />
            </Protected>
          }
        />
        <Route
          path="*"
          element={
            <Protected>
              <div className="card mx-auto max-w-md p-10 text-center">
                <p className="font-display text-4xl font-bold text-white">404</p>
                <p className="mt-2 text-sm text-ink-400">That page does not exist in the arena.</p>
              </div>
            </Protected>
          }
        />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
