import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Queue from './pages/Queue'
import Patients from './pages/Patients'
import Appointments from './pages/Appointments'
import Pharmacy from './pages/Pharmacy'
import Analytics from './pages/Analytics'
import Admin from './pages/Admin'
import Setup from './pages/Setup'
import Display from './pages/Display'
import Support from './pages/Support'
import Signage from './pages/Signage'
import DisplayPlayer from './pages/DisplayPlayer'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/display" element={<Display />} />
        <Route path="/display/:id" element={<DisplayPlayer />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="queue" element={<Queue />} />
          <Route path="patients" element={<Patients />} />
          <Route path="appointments" element={<Appointments />} />
          <Route path="pharmacy" element={<Pharmacy />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="signage" element={<Signage />} />
          <Route path="setup" element={<Setup />} />
          <Route path="admin" element={<Admin />} />
          <Route path="support" element={<Support />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
