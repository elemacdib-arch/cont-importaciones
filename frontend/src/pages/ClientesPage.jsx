import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

const DEPARTAMENTOS = [
  'La Paz', 'Cochabamba', 'Santa Cruz', 'Oruro', 'Potosí',
  'Chuquisaca', 'Tarija', 'Beni', 'Pando'
]

export default function ClientesPage() {
  const { hasRole } = useAuth()
  const [clientes, setClientes] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({
    ci: '', nombre: '', apellido: '', email: '', celular: '', departamento: '',
    password: '', role: 'cliente'
  })
  const [saving, setSaving] = useState(false)
  const [ciChecking, setCiChecking] = useState(false)

  const loadClientes = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, page_size: 10, role: 'cliente' }
      if (search) params.search = search
      const res = await api.get('/usuarios/', { params })
      setClientes(res.data.items || [])
      setTotalPages(res.data.total_pages || 1)
      setTotal(res.data.total || 0)
    } catch (err) {
      toast.error('Error al cargar clientes')
    } finally {
      setLoading(false)
    }
  }, [page, search])

  useEffect(() => { loadClientes() }, [loadClientes])

  const handleSearch = (e) => {
    setSearch(e.target.value)
    setPage(1)
  }

  const checkCI = async (ci) => {
    if (!ci || ci.length < 5) return
    setCiChecking(true)
    try {
      const res = await api.get(`/usuarios/by-ci/${ci}`)
      if (res.data) {
        setForm(prev => ({
          ...prev,
          nombre: res.data.nombre || '',
          apellido: res.data.apellido || '',
          email: res.data.email || '',
          celular: res.data.celular || '',
          departamento: res.data.departamento || '',
          role: res.data.role || 'cliente',
        }))
        toast.success('Cliente encontrado por CI. Datos cargados.')
      }
    } catch {
      // CI no existe, continuar registro normal
    } finally {
      setCiChecking(false)
    }
  }

  const openNew = () => {
    setEditing(null)
    setForm({ ci: '', nombre: '', apellido: '', email: '', celular: '', departamento: '', password: '', role: 'cliente' })
    setShowModal(true)
  }

  const openEdit = (cliente) => {
    setEditing(cliente)
    setForm({
      ci: cliente.ci || '',
      nombre: cliente.nombre || '',
      apellido: cliente.apellido || '',
      email: cliente.email || '',
      celular: cliente.celular || '',
      departamento: cliente.departamento || '',
      password: '',
      role: cliente.role || 'cliente',
    })
    setShowModal(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (editing) {
        const payload = { ...form }
        if (!payload.password) delete payload.password
        await api.patch(`/usuarios/${editing.id}`, payload)
        toast.success('Cliente actualizado')
      } else {
        if (!form.password) { toast.error('Contraseña requerida'); setSaving(false); return }
        await api.post('/usuarios/', form)
        toast.success('Cliente registrado')
      }
      setShowModal(false)
      loadClientes()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id, nombre) => {
    if (!confirm(`¿Eliminar a ${nombre}?`)) return
    try {
      await api.delete(`/usuarios/${id}`)
      toast.success('Cliente eliminado')
      loadClientes()
    } catch {
      toast.error('Error al eliminar')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Gestión de Clientes</h1>
          <p className="text-gray-400 text-sm">{total} clientes registrados</p>
        </div>
        {hasRole(['admin', 'agente']) && (
          <button onClick={openNew}
            className="px-4 py-2 bg-yellow-500 text-gray-900 font-semibold rounded-xl hover:bg-yellow-400 transition"
          >
            + Nuevo Cliente
          </button>
        )}
      </div>

      {/* Buscador */}
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">🔍</span>
        <input
          type="text" value={search} onChange={handleSearch}
          placeholder="Buscar por CI, nombre, email o celular..."
          className="w-full pl-10 pr-4 py-3 bg-gray-800/50 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-500"
        />
      </div>

      {/* Tabla */}
      <div className="bg-gray-800/30 border border-gray-700/50 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-700/50">
                <th className="text-left p-4 text-gray-400 text-xs uppercase tracking-wider">CI</th>
                <th className="text-left p-4 text-gray-400 text-xs uppercase tracking-wider">Nombre</th>
                <th className="text-left p-4 text-gray-400 text-xs uppercase tracking-wider">Email</th>
                <th className="text-left p-4 text-gray-400 text-xs uppercase tracking-wider">Celular</th>
                <th className="text-left p-4 text-gray-400 text-xs uppercase tracking-wider">Departamento</th>
                <th className="text-right p-4 text-gray-400 text-xs uppercase tracking-wider">Acciones</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence>
                {loading ? (
                  <tr><td colSpan="6" className="p-8 text-center text-gray-500">Cargando...</td></tr>
                ) : clientes.length === 0 ? (
                  <tr><td colSpan="6" className="p-8 text-center text-gray-500">No hay clientes registrados</td></tr>
                ) : clientes.map((c, i) => (
                  <motion.tr
                    key={c.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="border-b border-gray-700/30 hover:bg-white/5 transition"
                  >
                    <td className="p-4 text-white font-medium">{c.ci || '—'}</td>
                    <td className="p-4 text-white">{c.nombre} {c.apellido}</td>
                    <td className="p-4 text-gray-300">{c.email}</td>
                    <td className="p-4 text-gray-300">{c.celular || '—'}</td>
                    <td className="p-4 text-gray-300">{c.departamento || '—'}</td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => openEdit(c)}
                          className="px-3 py-1.5 text-xs bg-blue-500/10 text-blue-400 rounded-lg hover:bg-blue-500/20 transition"
                        >Editar</button>
                        <button onClick={() => handleDelete(c.id, c.nombre)}
                          className="px-3 py-1.5 text-xs bg-red-500/10 text-red-400 rounded-lg hover:bg-red-500/20 transition"
                        >Eliminar</button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-gray-700/50">
            <span className="text-gray-400 text-sm">Página {page} de {totalPages}</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage(p => p - 1)}
                className="px-3 py-1.5 text-sm bg-gray-700 text-white rounded-lg disabled:opacity-50 hover:bg-gray-600 transition"
              >Anterior</button>
              <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}
                className="px-3 py-1.5 text-sm bg-gray-700 text-white rounded-lg disabled:opacity-50 hover:bg-gray-600 transition"
              >Siguiente</button>
            </div>
          </div>
        )}
      </div>

      {/* Modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            onClick={() => setShowModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-full max-w-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-xl font-bold text-white mb-6">
                {editing ? 'Editar Cliente' : 'Nuevo Cliente'}
              </h2>

              <form onSubmit={handleSave} className="space-y-4">
                {/* CI con búsqueda automática */}
                <div>
                  <label className="block text-sm text-gray-400 mb-1">CI (Cédula de Identidad)</label>
                  <div className="relative">
                    <input
                      type="text" value={form.ci}
                      onChange={(e) => {
                        setForm({ ...form, ci: e.target.value })
                        if (e.target.value.length >= 5) checkCI(e.target.value)
                      }}
                      className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                      placeholder="Buscar por CI..."
                      disabled={!!editing}
                    />
                    {ciChecking && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-yellow-400 text-sm">
                        Buscando...
                      </span>
                    )}
                  </div>
                  {!editing && (
                    <p className="text-xs text-gray-500 mt-1">Escribe el CI para autocompletar si el cliente ya existe</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Nombre</label>
                    <input type="text" value={form.nombre}
                      onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                      className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Apellido</label>
                    <input type="text" value={form.apellido}
                      onChange={(e) => setForm({ ...form, apellido: e.target.value })}
                      className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-gray-400 mb-1">Email</label>
                  <input type="email" value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Celular</label>
                    <input type="text" value={form.celular}
                      onChange={(e) => setForm({ ...form, celular: e.target.value })}
                      className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Departamento</label>
                    <select value={form.departamento}
                      onChange={(e) => setForm({ ...form, departamento: e.target.value })}
                      className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    >
                      <option value="">Seleccionar</option>
                      {DEPARTAMENTOS.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                </div>

                {!editing && (
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Contraseña</label>
                    <input type="password" value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                      placeholder="Mínimo 6 caracteres"
                      required={!editing}
                    />
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4">
                  <button type="button" onClick={() => setShowModal(false)}
                    className="px-4 py-2 text-gray-400 hover:text-white transition"
                  >Cancelar</button>
                  <button type="submit" disabled={saving}
                    className="px-6 py-2 bg-yellow-500 text-gray-900 font-semibold rounded-xl hover:bg-yellow-400 transition disabled:opacity-50"
                  >
                    {saving ? 'Guardando...' : editing ? 'Actualizar' : 'Registrar'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
