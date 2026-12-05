import { Route, Routes } from 'react-router';
import Layout from './Layout';
import LandingPage from './pages/LandingPage';
import MedicinesPage from './pages/MedicinesPage';
import TodayPage from './pages/TodayPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<LandingPage />} />
        <Route path="today" element={<TodayPage />} />
        <Route path="medicines" element={<MedicinesPage />} />
      </Route>
    </Routes>
  );
}
