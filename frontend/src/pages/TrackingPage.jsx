import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

// Estados EXACTOS de BD con mapeo visual (los mismos nombres que pidio el usuario)
const ESTADOS = [
  { key: 'Pedido recibido', icon: '📋', color: 'bg-gray-500' },
  { key: 'Salio de Estados Unidos', icon: '✈️', color: 'bg-blue-500' },
  { key: 'En transito', icon: '⛴️', color: 'bg-cyan-500' },
  { key: 'Llego a Chile', icon: '🇨🇱', color: 'bg-green-500' },
  { key: 'En aduana', icon: '🏛️', color: 'bg-yellow-500' },
  { key: 'En camino a Bolivia', icon: '🚛', color: 'bg-orange-500' },
  { key: 'Entregado', icon: '✅', color: 'bg-emerald-500' },
]

export default function TrackingPage() {
  const { user, hasRole } = useAuth()
  const [clientes, setClientes] = useState([])
  const [selectedCliente, setSelectedCliente] = useState(null)
  const [tracking, setTracking] = useState([])
  const [loading, setLoading] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ cliente_id: '', estado: ESTADOS[0].key, observaciones: '' })
  const [saving, setSaving] = useState(false)

  const isAdminAgent = hasRole(['admin', 'agente'])

  useEffect(() => {
    if (isAdminAgent) {
      api.get('/usuarios/?role=cliente&page_size=100').then(res => {
        setClientes(res.data.items || [])
        if (res.data.items?.length > 0 && !selectedCliente) setSelectedCliente(res.data.items[0].id)
      }).catch(() => {})
    }
  }, [isAdminAgent])

  useEffect(() => {
    if (!isAdminAgent && user?.id) setSelectedCliente(user.id)
  }, [user, isAdminAgent])

  const loadTracking = useCallback(async (clienteId) => {
    if (!clienteId) return
    setLoading(true)
    try {
      const res = await api.get(`/tracking/cliente/${clienteId}`)
      setTracking(res.data || [])
    } catch { setTracking([]) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { if (selectedCliente) loadTracking(selectedCliente) }, [selectedCliente, loadTracking])

  const ultimoEstado = tracking.length > 0 ? tracking[tracking.length - 1]?.estado : null
  const currentIndex = ultimoEstado ? ESTADOS.findIndex(e => e.key === ultimoEstado) : -1

  const openNew = () => {
    setForm({ cliente_id: selectedCliente || (clientes[0]?.id || ''), estado: ESTADOS[0].key, observaciones: '' })
    setShowModal(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api.post('/tracking/', { cliente_id: form.cliente_id, estado: form.estado, observaciones: form.observaciones || null })
      toast.success('Estado actualizado')
      setShowModal(false)
      loadTracking(form.cliente_id)
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Error al actualizar')
    } finally { setSaving(false) }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Seguimiento de Carga</h1>
          <p className="text-gray-400 text-sm">
            {isAdminAgent ? 'Gestión de tracking de clientes' : 'Estado de tu importación'}
          </p>
        </div>
        {isAdminAgent && (
          <button onClick={openNew}
            className="px-4 py-2 bg-yellow-500 text-gray-900 font-semibold rounded-xl hover:bg-yellow-400 transition"
          >+ Nuevo Estado</button>
        )}
      </div>

      {isAdminAgent && (
        <div>
          <label className="block text-sm text-gray-400 mb-1">Cliente</label>
          <select value={selectedCliente || ''} onChange={(e) => setSelectedCliente(e.target.value)}
            className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
          >
            <option value="">Seleccionar cliente</option>
            {clientes.map(c => <option key={c.id} value={c.id}>{c.nombre} {c.apellido} - {c.ci}</option>)}
          </select>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-gray-500">Cargando seguimiento...</div>
      ) : !selectedCliente && isAdminAgent ? (
        <div className="text-center py-12 text-gray-500">Selecciona un cliente para ver su seguimiento</div>
      ) : tracking.length === 0 ? (
        <div className="text-center py-12 text-gray-500">No hay registros de seguimiento para este cliente</div>
      ) : (
        <>
          {/* Estado Actual */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-r from-yellow-500/10 to-yellow-600/5 border border-yellow-500/20 rounded-2xl p-6"
          >
            <p className="text-gray-400 text-sm mb-1">Estado Actual</p>
            <div className="flex items-center gap-3">
              <span className="text-3xl">{ESTADOS[currentIndex]?.icon || '📦'}</span>
              <div>
                <h2 className="text-xl font-bold text-white">{ultimoEstado}</h2>
                <p className="text-gray-400 text-sm">{new Date(tracking[tracking.length - 1]?.fecha).toLocaleDateString('es-BO', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
              </div>
            </div>
            {tracking[tracking.length - 1]?.observaciones && (
              <p className="mt-3 text-gray-300 text-sm border-t border-yellow-500/10 pt-3">📝 {tracking[tracking.length - 1].observaciones}</p>
            )}
          </motion.div>

          {/* Progreso */}
          <div className="bg-gray-800/30 border border-gray-700/50 rounded-2xl p-6">
            <h3 className="text-lg font-semibold text-white mb-6">Progreso</h3>
            <div className="mb-8">
              <div className="flex justify-between text-xs text-gray-500 mb-2">
                <span>Inicio</span>
                <span>{Math.round(((currentIndex + 1) / ESTADOS.length) * 100)}%</span>
              </div>
              <div className="w-full bg-gray-700 rounded-full h-2.5">
                <motion.div initial={{ width: 0 }} animate={{ width: `${((currentIndex + 1) / ESTADOS.length) * 100}%` }}
                  transition={{ duration: 0.8 }} className="bg-gradient-to-r from-yellow-500 to-yellow-400 h-2.5 rounded-full"
                />
              </div>
            </div>

            {/* Timeline */}
            <div className="relative">
              {ESTADOS.map((estado, i) => {
                const isCompleted = i <= currentIndex
                const isCurrent = i === currentIndex
                const record = tracking.find(t => t.estado === estado.key)
                return (
                  <div key={estado.key} className="flex gap-4 pb-6 relative last:pb-0">
                    {i < ESTADOS.length - 1 && (
                      <div className={`absolute left-[19px] top-8 w-0.5 h-full ${isCompleted ? 'bg-yellow-500' : 'bg-gray-700'}`} />
                    )}
                    <div className="relative z-10">
                      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * 0.1, type: 'spring' }}
                        className={`w-10 h-10 rounded-full flex items-center justify-center text-lg
                          ${isCompleted ? estado.color + ' text-white shadow-lg' : 'bg-gray-700 text-gray-500'}
                          ${isCurrent ? 'ring-2 ring-yellow-400 ring-offset-2 ring-offset-gray-900' : ''}`}
                      >{isCompleted ? estado.icon : '○'}</motion.div>
                    </div>
                    <div className="flex-1 pt-1">
                      <div className="flex items-center gap-2">
                        <h4 className={`font-semibold ${isCompleted ? 'text-white' : 'text-gray-500'}`}>{estado.key}</h4>
                        {isCurrent && <span className="px-2 py-0.5 text-xs bg-yellow-500 text-gray-900 rounded-full font-medium">Actual</span>}
                      </div>
                      {record && (
                        <div className="mt-1 text-xs text-gray-400">
                          <p>📅 {new Date(record.fecha).toLocaleDateString('es-BO', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                          {record.observaciones && <p className="text-gray-500 italic mt-0.5">📝 {record.observaciones}</p>}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Historial */}
          <div className="bg-gray-800/30 border border-gray-700/50 rounded-2xl p-6">
            <h3 className="text-lg font-semibold text-white mb-4">Historial de Estados</h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-700/50">
                    <th className="text-left p-3 text-gray-400 text-xs uppercase">Fecha</th>
                    <th className="text-left p-3 text-gray-400 text-xs uppercase">Estado</th>
                    <th className="text-left p-3 text-gray-400 text-xs uppercase">Observaciones</th>
                  </tr>
                </thead>
                <tbody>
                  {[...tracking].reverse().map((t, i) => (
                    <motion.tr key={t.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }}
                      className="border-b border-gray-700/30 hover:bg-white/5"
                    >
                      <td className="p-3 text-gray-300 text-sm">{new Date(t.fecha).toLocaleDateString('es-BO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                      <td className="p-3"><span className="px-3 py-1 text-xs rounded-full bg-gray-600 text-white">{ESTADOS.find(e => e.key === t.estado)?.icon} {t.estado}</span></td>
                      <td className="p-3 text-gray-400 text-sm">{t.observaciones || '—'}</td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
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
              <h2 className="text-xl font-bold text-white mb-6">Actualizar Estado</h2>
              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Cliente</label>
                  <select value={form.cliente_id} onChange={(e) => setForm({...form, cliente_id: e.target.value})}
                    className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white"
                  >{clientes.map(c => <option key={c.id} value={c.id}>{c.nombre} {c.apellido}</option>)}</select>
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Estado</label>
                  <select value={form.estado} onChange={(e) => setForm({...form, estado: e.target.value})}
                    className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white"
                  >{ESTADOS.map(e => <option key={e.key} value={e.key}>{e.icon} {e.key}</option>)}</select>
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Observaciones</label>
                  <textarea value={form.observaciones} onChange={(e) => setForm({...form, observaciones: e.target.value})}
                    className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white" rows="3"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-4">
                  <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-gray-400 hover:text-white transition">Cancelar</button>
                  <button type="submit" disabled={saving}
                    className="px-6 py-2 bg-yellow-500 text-gray-900 font-semibold rounded-xl hover:bg-yellow-400 transition disabled:opacity-50"
                  >{saving ? 'Guardando...' : 'Actualizar Estado'}</button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
