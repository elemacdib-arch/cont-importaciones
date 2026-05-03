import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

const ESTADOS = ['Pendiente', 'En proceso', 'Completado', 'Cancelado']
const ESTADOS_COLORS = {
  'Pendiente': 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  'En proceso': 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  'Completado': 'bg-green-500/20 text-green-400 border-green-500/30',
  'Cancelado': 'bg-red-500/20 text-red-400 border-red-500/30',
}

export default function ContratosPage() {
  const { user, hasRole } = useAuth()
  const [contratos, setContratos] = useState([])
  const [clientes, setClientes] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedCliente, setSelectedCliente] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [editContrato, setEditContrato] = useState(null)
  const [form, setForm] = useState({ cliente_id: '', monto_total: '', descripcion: '', estado: 'Pendiente', observaciones: '' })
  const [saving, setSaving] = useState(false)

  const isAdminAgent = hasRole(['admin', 'agente'])

  useEffect(() => {
    if (isAdminAgent) {
      api.get('/usuarios/?role=cliente&page_size=100').then(res => setClientes(res.data.items || [])).catch(() => {})
    }
  }, [isAdminAgent])

  const loadContratos = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page_size: 50 }
      if (isAdminAgent && selectedCliente) params.cliente_id = selectedCliente
      if (!isAdminAgent && user?.id) params.cliente_id = user.id
      const res = await api.get('/contratos/', { params })
      setContratos(res.data.items || [])
    } catch { setContratos([]) }
    finally { setLoading(false) }
  }, [selectedCliente, isAdminAgent, user?.id])

  useEffect(() => { loadContratos() }, [loadContratos])

  const openNew = () => {
    setEditContrato(null)
    setForm({ cliente_id: selectedCliente || (clientes[0]?.id || ''), monto_total: '', descripcion: '', estado: 'Pendiente', observaciones: '' })
    setShowModal(true)
  }

  const openEdit = (c) => {
    setEditContrato(c)
    setForm({ cliente_id: c.cliente_id, monto_total: String(c.monto_total), descripcion: c.descripcion || '', estado: c.estado, observaciones: c.observaciones || '' })
    setShowModal(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = { ...form, monto_total: parseFloat(form.monto_total) }
      if (editContrato) {
        await api.patch(`/contratos/${editContrato.id}`, payload)
        toast.success('Contrato actualizado')
      } else {
        await api.post('/contratos/', payload)
        toast.success('Contrato creado')
      }
      setShowModal(false)
      loadContratos()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Error al guardar')
    } finally { setSaving(false) }
  }

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar este contrato?')) return
    try {
      await api.delete(`/contratos/${id}`)
      toast.success('Contrato eliminado')
      loadContratos()
    } catch { toast.error('Error al eliminar') }
  }

  const getNombreCliente = (id) => clientes.find(c => c.id === id) || { nombre: '...', apellido: '' }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Contratos</h1>
          <p className="text-gray-400 text-sm">
            {isAdminAgent ? `${contratos.length} contratos registrados` : 'Tu contrato'}
          </p>
        </div>
        {isAdminAgent && (
          <button onClick={openNew} className="px-4 py-2 bg-yellow-500 text-gray-900 font-semibold rounded-xl hover:bg-yellow-400 transition"
          >+ Nuevo Contrato</button>
        )}
      </div>

      {isAdminAgent && (
        <div className="flex gap-4">
          <select value={selectedCliente || ''} onChange={(e) => setSelectedCliente(e.target.value || null)}
            className="flex-1 px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
          >
            <option value="">Todos los clientes</option>
            {clientes.map(c => <option key={c.id} value={c.id}>{c.nombre} {c.apellido}</option>)}
          </select>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-gray-500">Cargando contratos...</div>
      ) : contratos.length === 0 ? (
        <div className="text-center py-12 text-gray-500">No hay contratos registrados</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {contratos.map((c, i) => (
            <motion.div key={c.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
              className="bg-gray-800/50 border border-gray-700/50 rounded-2xl p-5 hover:border-yellow-500/30 transition-all group"
            >
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h3 className="font-bold text-white text-sm font-mono">{c.nro_contrato}</h3>
                  <p className="text-xs text-gray-500">Creado {new Date(c.created_at).toLocaleDateString()}</p>
                </div>
                <span className={`px-2.5 py-1 text-xs rounded-full border ${ESTADOS_COLORS[c.estado] || 'bg-gray-600 text-gray-300'}`}>
                  {c.estado}
                </span>
              </div>

              <p className="text-lg font-bold text-yellow-400 mb-2">$ {c.monto_total?.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              
              {c.descripcion && <p className="text-sm text-gray-400 mb-3 line-clamp-2">{c.descripcion}</p>}

              <div className="flex items-center gap-2 text-xs text-gray-500 mb-3">
                <span>👤 {isAdminAgent ? getNombreCliente(c.cliente_id).nombre + ' ' + getNombreCliente(c.cliente_id).apellido : user?.nombre}</span>
              </div>

              {c.observaciones && <p className="text-xs text-gray-500 italic mb-3">📝 {c.observaciones}</p>}

              {isAdminAgent && (
                <div className="flex gap-2 pt-3 border-t border-gray-700/30 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openEdit(c)} className="text-xs px-3 py-1 bg-blue-500/20 text-blue-400 rounded-lg hover:bg-blue-500/30 transition">Editar</button>
                  <button onClick={() => handleDelete(c.id)} className="text-xs px-3 py-1 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition">Eliminar</button>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* Modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            onClick={() => setShowModal(false)}
          >
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-xl font-bold text-white mb-6">{editContrato ? 'Editar Contrato' : 'Nuevo Contrato'}</h2>
              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Cliente</label>
                  <select value={form.cliente_id} onChange={(e) => setForm({...form, cliente_id: e.target.value})}
                    className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white"
                    disabled={!!editContrato}
                  >{clientes.map(c => <option key={c.id} value={c.id}>{c.nombre} {c.apellido}</option>)}</select>
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Monto Total ($)</label>
                  <input type="number" step="0.01" min="0" value={form.monto_total}
                    onChange={(e) => setForm({...form, monto_total: e.target.value})}
                    className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white" required
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Estado</label>
                  <select value={form.estado} onChange={(e) => setForm({...form, estado: e.target.value})}
                    className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white"
                  >{ESTADOS.map(e => <option key={e} value={e}>{e}</option>)}</select>
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Descripción</label>
                  <textarea value={form.descripcion} onChange={(e) => setForm({...form, descripcion: e.target.value})}
                    className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white" rows="2"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Observaciones</label>
                  <textarea value={form.observaciones} onChange={(e) => setForm({...form, observaciones: e.target.value})}
                    className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white" rows="2"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-4">
                  <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-gray-400 hover:text-white transition">Cancelar</button>
                  <button type="submit" disabled={saving}
                    className="px-6 py-2 bg-yellow-500 text-gray-900 font-semibold rounded-xl hover:bg-yellow-400 transition disabled:opacity-50"
                  >{saving ? 'Guardando...' : editContrato ? 'Actualizar' : 'Crear Contrato'}</button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
