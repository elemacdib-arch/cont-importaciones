import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import { authService } from '../services/api'
import toast from 'react-hot-toast'

export default function LoginPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [resetEmail, setResetEmail] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const data = await login(email, password)
      toast.success(`Bienvenido ${data.user?.nombre || ''}`)
      const role = (data.user?.role ?? '').toString().toLowerCase()
      if (role === 'agente') navigate('/clientes', { replace: true })
      else navigate('/dashboard', { replace: true })
    } catch (err) {
      const msg = err.response?.data?.detail || 'Credenciales inválidas'
      toast.error(msg)
      setLoading(false)
    }
  }

  const handleReset = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await authService.passwordReset({ email: resetEmail })
      toast.success('Si el email existe, recibirás instrucciones')
      setIsLogin(true)
    } catch {
      toast.error('Error al solicitar recuperación')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-black flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md"
      >
        <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-8 shadow-2xl border border-white/10">
          {/* Logo */}
          <div className="text-center mb-8">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
              className="w-20 h-20 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg"
            >
              <span className="text-gray-900 font-bold text-3xl">C</span>
            </motion.div>
            <h1 className="text-3xl font-bold text-white">CONT</h1>
            <p className="text-gray-400 mt-1">Sistema de Importaciones</p>
          </div>

          {isLogin ? (
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Correo electrónico</label>
                <input
                  type="email" value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition"
                  placeholder="admin@cont.com" required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Contraseña</label>
                <input
                  type="password" value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition"
                  placeholder="••••••••" required
                />
              </div>
              <button
                type="submit" disabled={loading}
                className="w-full py-3 bg-gradient-to-r from-yellow-500 to-yellow-600 text-gray-900 font-semibold rounded-xl hover:from-yellow-400 hover:to-yellow-500 focus:outline-none focus:ring-2 focus:ring-yellow-400 focus:ring-offset-2 focus:ring-offset-gray-900 transition-all duration-200 disabled:opacity-50"
              >
                {loading ? 'Ingresando...' : 'Ingresar'}
              </button>
              <div className="text-center">
                <button type="button" onClick={() => { setIsLogin(false); setResetEmail('') }}
                  className="text-yellow-400 hover:text-yellow-300 text-sm transition"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleReset} className="space-y-5">
              <p className="text-gray-400 text-sm text-center">Ingresa tu correo para recuperar tu contraseña</p>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Correo electrónico</label>
                <input
                  type="email" value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-500"
                  placeholder="tu@correo.com" required
                />
              </div>
              <button type="submit" disabled={loading}
                className="w-full py-3 bg-gradient-to-r from-yellow-500 to-yellow-600 text-gray-900 font-semibold rounded-xl hover:from-yellow-400 hover:to-yellow-500 transition disabled:opacity-50"
              >
                {loading ? 'Enviando...' : 'Enviar enlace'}
              </button>
              <div className="text-center">
                <button type="button" onClick={() => setIsLogin(true)}
                  className="text-yellow-400 hover:text-yellow-300 text-sm transition"
                >
                  Volver al inicio de sesión
                </button>
              </div>
            </form>
          )}

          <div className="mt-6 pt-6 border-t border-white/10">
            <p className="text-xs text-gray-500 text-center">Credenciales de prueba:</p>
            <div className="grid grid-cols-1 gap-1 mt-2 text-xs text-gray-400 text-center">
              <p><span className="text-yellow-400">admin</span> admin@cont.com / Admin123!</p>
              <p><span className="text-green-400">agente</span> agente@cont.com / Agente123!</p>
              <p><span className="text-blue-400">cliente</span> cliente@cont.com / Cliente123!</p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
