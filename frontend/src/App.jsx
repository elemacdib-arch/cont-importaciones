import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import MainLayout from './layouts/MainLayout'
import LoginPage from './pages/LoginPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import DashboardPage from './pages/DashboardPage'
import ClientesPage from './pages/ClientesPage'
import ProductosPage from './pages/ProductosPage'
import TrackingPage from './pages/TrackingPage'
import ContenedoresPage from './pages/ContenedoresPage'
import ContratosPage from './pages/ContratosPage'
import PagosPage from './pages/PagosPage'
import UsuariosPage from './pages/UsuariosPage'

function HomeRedirect() {
  const { user, loading, hasRole } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-yellow-500" />
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  if (hasRole(['agente'])) return <Navigate to="/clientes" replace />
  return <Navigate to="/dashboard" replace />
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/dashboard" element={<ProtectedRoute roles={['admin']}><MainLayout /></ProtectedRoute>}>
          <Route index element={<DashboardPage />} />
        </Route>
        <Route path="/clientes" element={<ProtectedRoute roles={['admin', 'agente']}><MainLayout /></ProtectedRoute>}>
          <Route index element={<ClientesPage />} />
        </Route>
        <Route path="/productos" element={<ProtectedRoute roles={['admin', 'agente']}><MainLayout /></ProtectedRoute>}>
          <Route index element={<ProductosPage />} />
        </Route>
        <Route path="/tracking" element={<ProtectedRoute roles={['admin', 'agente', 'cliente']}><MainLayout /></ProtectedRoute>}>
          <Route index element={<TrackingPage />} />
        </Route>
        <Route path="/contenedores" element={<ProtectedRoute roles={['admin']}><MainLayout /></ProtectedRoute>}>
          <Route index element={<ContenedoresPage />} />
        </Route>
        <Route path="/contratos" element={<ProtectedRoute roles={['admin', 'agente', 'cliente']}><MainLayout /></ProtectedRoute>}>
          <Route index element={<ContratosPage />} />
        </Route>
        <Route path="/pagos" element={<ProtectedRoute roles={['admin', 'agente', 'cliente']}><MainLayout /></ProtectedRoute>}>
          <Route index element={<PagosPage />} />
        </Route>
        <Route path="/usuarios" element={<ProtectedRoute roles={['admin']}><MainLayout /></ProtectedRoute>}>
          <Route index element={<UsuariosPage />} />
        </Route>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="*" element={<HomeRedirect />} />
      </Routes>
    </AuthProvider>
  )
}

