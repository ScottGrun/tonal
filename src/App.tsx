import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import AuthGate from './ui/AuthGate';
import CallbackPage from './ui/CallbackPage';
import MainScreen from './ui/MainScreen';
import NowPlayingBar from './ui/NowPlayingBar';
import { PageMessage } from './ui/Screens';

const MockPage = import.meta.env.DEV ? lazy(() => import('./dev/MockPage')) : null;
const ProfilePage = lazy(() => import('./ui/profile/ProfilePage'));

export default function App() {
  return (
    <>
    <Routes>
      {MockPage && (
        <Route
          path="/dev/mock"
          element={
            <Suspense fallback={null}>
              <MockPage />
            </Suspense>
          }
        />
      )}
      <Route path="/callback" element={<CallbackPage />} />
      <Route
        path="/track/:trackId"
        element={
          <AuthGate requireTracks>
            <Suspense fallback={<PageMessage>Loading…</PageMessage>}>
              <ProfilePage />
            </Suspense>
          </AuthGate>
        }
      />
      <Route
        path="/playlist/:playlistId"
        element={
          <AuthGate>
            <MainScreen />
          </AuthGate>
        }
      />
      <Route
        path="*"
        element={
          <AuthGate>
            <MainScreen />
          </AuthGate>
        }
      />
    </Routes>
    <NowPlayingBar />
    </>
  );
}
