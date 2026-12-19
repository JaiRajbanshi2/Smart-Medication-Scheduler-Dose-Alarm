import { Route, Routes } from 'react-router';
import { AuthProvider } from './auth/AuthContext';
import RequireAuth from './auth/RequireAuth';
import Layout from './Layout';
import AboutPage from './pages/AboutPage';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import MedicinesPage from './pages/MedicinesPage';
import SupportPage from './pages/SupportPage';
import TodayPage from './pages/TodayPage';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<LandingPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route
            path="today"
            element={
              <RequireAuth>
                <TodayPage />
              </RequireAuth>
            }
          />
          <Route
            path="medicines"
            element={
              <RequireAuth>
                <MedicinesPage />
              </RequireAuth>
            }
          />
          <Route
            path="support"
            element={
              <RequireAuth>
                <SupportPage />
              </RequireAuth>
            }
          />
          <Route path="about" element={<AboutPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
