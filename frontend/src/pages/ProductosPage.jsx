import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

export default function ProductosPage() {
  const { hasRole } = useAuth()
  const [productos, setProductos] = useState([])
  const [clientes, setClientes] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({
    codigo: '', cliente_id: '', descripcion: '',
    peso: '', volumen: '', cantidad: 1, observaciones: ''
  })
  const [saving, setSaving] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, page_size: 10 }
      if (search) params.search = search
      const [prodRes, cliRes] = await Promise.all([
        api.get('/productos/', { params }),
        api.get('/usuarios/?role=cliente&page_size=100'),
      ])
      setProductos(prodRes.data.items || [])
      setTotalPages(prodRes.data.total_pages || 1)
      setTotal(prodRes.data.total || 0)
      setClientes(cliRes.data.items || [])
    } catch {
      toast.error('Error al cargar datos')
    } finally {
      setLoading(false)
    }
  }, [page, search])

  useEffect(() => { loadData() }, [loadData])

  const openNew = () => {
    setEditing(null)
    setForm({ codigo: '', cliente_id: '', descripcion: '', peso: '', volumen: '', cantidad: 1, observaciones: '' })
    setShowModal(true)
  }

  const openEdit = (p) => {
    setEditing(p)
    setForm({
      codigo: p.codigo || '', cliente_id: p.cliente_id || '',
      descripcion: p.descripcion || '', peso: p.peso || '',
      volumen: p.volumen || '', cantidad: p.cantidad || 1,
      observaciones: p.observaciones || ''
    })
    setShowModal(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        ...form,
        peso: parseFloat(form.peso) || 0,
        volumen: parseFloat(form.volumen) || 0,
        cantidad: parseInt(form.cantidad) || 1,
      }
      if (editing) {
        await api.patch(`/productos/${editing.id}`, payload)
        toast.success('Producto actualizado')
      } else {
        await api.post('/productos/', payload)
        toast.success('Producto registrado')
      }
      setShowModal(false)
      loadData()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id, codigo) => {
    if (!confirm(`¿Eliminar producto ${codigo}?`)) return
    try {
      await api.delete(`/productos/${id}`)
      toast.success('Producto eliminado')
      loadData()
    } catch {
      toast.error('Error al eliminar')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Productos / Importaciones</h1>
          <p className="text-gray-400 text-sm">{total} productos registrados</p>
        </div>
        {hasRole(['admin', 'agente']) && (
          <button onClick={openNew}
            className="px-4 py-2 bg-yellow-500 text-gray-900 font-semibold rounded-xl hover:bg-yellow-400 transition"
          >
            + Nuevo Producto
          </button>
        )}
      </div>

      {/* Buscador */}
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">🔍</span>
        <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          placeholder="Buscar por código o descripción..."
          className="w-full pl-10 pr-4 py-3 bg-gray-800/50 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-500"
        />
      </div>

      {/* Tabla */}
      <div className="bg-gray-800/30 border border-gray-700/50 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-700/50">
                <th className="text-left p-3 text-gray-400 text-xs uppercase">Código</th>
                <th className="text-left p-3 text-gray-400 text-xs uppercase">Descripción</th>
                <th className="text-left p-3 text-gray-400 text-xs uppercase">Cliente</th>
                <th className="text-right p-3 text-gray-400 text-xs uppercase">Peso (kg)</th>
                <th className="text-right p-3 text-gray-400 text-xs uppercase">Vol (m³)</th>
                <th className="text-right p-3 text-gray-400 text-xs uppercase">Cant.</th>
                <th className="text-right p-3 text-gray-400 text-xs uppercase">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" className="p-8 text-center text-gray-500">Cargando...</td></tr>
              ) : productos.length === 0 ? (
                <tr><td colSpan="7" className="p-8 text-center text-gray-500">No hay productos registrados</td></tr>
              ) : productos.map((p, i) => (
                <motion.tr key={p.id}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className="border-b border-gray-700/30 hover:bg-white/5"
                >
                  <td className="p-3 text-yellow-400 font-mono text-sm">{p.codigo}</td>
                  <td className="p-3 text-white text-sm max-w-[200px] truncate">{p.descripcion}</td>
                  <td className="p-3 text-gray-300 text-sm">{clientes.find(c => c.id === p.cliente_id)?.nombre || '—'}</td>
                  <td className="p-3 text-right text-white text-sm">{p.peso.toFixed(1)}</td>
                  <td className="p-3 text-right text-white text-sm">{p.volumen.toFixed(2)}</td>
                  <td className="p-3 text-right text-white text-sm">{p.cantidad}</td>
                  <td className="p-3 text-right">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => openEdit(p)}
                        className="px-2.5 py-1 text-xs bg-blue-500/10 text-blue-400 rounded-lg hover:bg-blue-500/20"
                      >Editar</button>
                      <button onClick={() => handleDelete(p.id, p.codigo)}
                        className="px-2.5 py-1 text-xs bg-red-500/10 text-red-400 rounded-lg hover:bg-red-500/20"
                      >Eliminar</button>
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-gray-700/50">
            <span className="text-gray-400 text-sm">Página {page} de {totalPages}</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage(p => p - 1)}
                className="px-3 py-1.5 text-sm bg-gray-700 text-white rounded-lg disabled:opacity-50 hover:bg-gray-600"
              >Anterior</button>
              <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}
                className="px-3 py-1.5 text-sm bg-gray-700 text-white rounded-lg disabled:opacity-50 hover:bg-gray-600"
              >Siguiente</button>
            </div>
          </div>
        )}
      </div>

      {/* Modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            onClick={() => setShowModal(false)}
          >
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-full max-w-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-xl font-bold text-white mb-6">{editing ? 'Editar Producto' : 'Nuevo Producto'}</h2>

              <form onSubmit={handleSave} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Código</label>
                    <input type="text" value={form.codigo}
                      onChange={(e) => setForm({ ...form, codigo: e.target.value })}
                      className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                      placeholder="Ej: IMP-001" required
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Cliente</label>
                    <select value={form.cliente_id}
                      onChange={(e) => setForm({ ...form, cliente_id: e.target.value })}
                      className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                      required
                    >
                      <option value="">Seleccionar cliente</option>
                      {clientes.map(c => (
                        <option key={c.id} value={c.id}>{c.nombre} {c.apellido} - {c.ci}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-gray-400 mb-1">Descripción</label>
                  <textarea value={form.descripcion}
                    onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                    className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    rows="2" required
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Peso (kg)</label>
                    <input type="number" step="0.1" value={form.peso}
                      onChange={(e) => setForm({ ...form, peso: e.target.value })}
                      className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Volumen (m³)</label>
                    <input type="number" step="0.01" value={form.volumen}
                      onChange={(e) => setForm({ ...form, volumen: e.target.value })}
                      className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Cantidad</label>
                    <input type="number" min="1" value={form.cantidad}
                      onChange={(e) => setForm({ ...form, cantidad: e.target.value })}
                      className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-gray-400 mb-1">Observaciones</label>
                  <textarea value={form.observaciones}
                    onChange={(e) => setForm({ ...form, observaciones: e.target.value })}
                    className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    rows="2"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-4">
                  <button type="button" onClick={() => setShowModal(false)}
                    className="px-4 py-2 text-gray-400 hover:text-white transition"
                  >Cancelar</button>
                  <button type="submit" disabled={saving}
                    className="px-6 py-2 bg-yellow-500 text-gray-900 font-semibold rounded-xl hover:bg-yellow-400 transition disabled:opacity-50"
                  >{saving ? 'Guardando...' : editing ? 'Actualizar' : 'Registrar'}</button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
