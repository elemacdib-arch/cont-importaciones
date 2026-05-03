import { NavLink, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useAuth } from '../context/AuthContext'

const menuItems = [
  { label: 'Dashboard', path: '/dashboard', icon: '📊', roles: ['admin', 'agente'] },
  { label: 'Clientes', path: '/clientes', icon: '👥', roles: ['admin', 'agente'] },
  { label: 'Productos', path: '/productos', icon: '📦', roles: ['admin', 'agente'] },
  { label: 'Contratos', path: '/contratos', icon: '📄', roles: ['admin', 'agente', 'cliente'] },
  { label: 'Pagos', path: '/pagos', icon: '💰', roles: ['admin', 'agente', 'cliente'] },
  { label: 'Tracking', path: '/tracking', icon: '📍', roles: ['admin', 'agente', 'cliente'] },
  { label: 'Contenedores', path: '/contenedores', icon: '📊', roles: ['admin'] },
  { label: 'Usuarios', path: '/usuarios', icon: '⚙️', roles: ['admin'] },
]

export default function Sidebar({ collapsed, setCollapsed }) {
  const { user, logout, hasRole } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <motion.aside
      animate={{ width: collapsed ? 70 : 260 }}
      className="bg-gray-900 min-h-screen flex flex-col border-r border-gray-800 overflow-hidden flex-shrink-0"
    >
      <div className="flex items-center gap-2 p-4 border-b border-gray-800">
        <div className="w-10 h-10 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-xl flex items-center justify-center flex-shrink-0">
          <span className="text-gray-900 font-bold text-lg">C</span>
        </div>
        {!collapsed && (
          <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-white font-bold text-lg whitespace-nowrap">
            CONT
          </motion.span>
        )}
      </div>

      <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
        {menuItems.filter(m => hasRole(m.roles)).map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 ${
                isActive ? 'bg-yellow-500/20 text-yellow-400' : 'text-gray-400 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            <span className="text-lg flex-shrink-0">{item.icon}</span>
            {!collapsed && (
              <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm font-medium truncate">
                {item.label}
              </motion.span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-gray-800">
        {!collapsed && (
          <div className="px-3 py-2 mb-2">
            <p className="text-xs text-gray-500 truncate">{user?.email}</p>
            <p className="text-xs text-gray-600 capitalize">{user?.role}</p>
          </div>
        )}
        {!collapsed && (
          <button onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all duration-200 text-sm"
          >
            <span>🚪</span>
            <span>Cerrar sesión</span>
          </button>
        )}
      </div>
    </motion.aside>
  )
}

