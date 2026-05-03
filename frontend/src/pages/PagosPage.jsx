import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

export default function PagosPage() {
  const { user, hasRole } = useAuth()
  const [pagos, setPagos] = useState([])
  const [clientes, setClientes] = useState([])
  const [contratos, setContratos] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedCliente, setSelectedCliente] = useState(null)
  const [selectedContrato, setSelectedContrato] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ cliente_id: '', contrato_id: '', monto: '', observaciones: '' })
  const [saving, setSaving] = useState(false)
  const [saldoPendiente, setSaldoPendiente] = useState(null)

  const isAdminAgent = hasRole(['admin', 'agente'])

  useEffect(() => {
    if (isAdminAgent) {
      api.get('/usuarios/?role=cliente&page_size=100').then(res => setClientes(res.data.items || [])).catch(() => {})
    }
  }, [isAdminAgent])

  const loadPagos = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page_size: 50 }
      if (selectedContrato) params.contrato_id = selectedContrato
      else if (selectedCliente) params.cliente_id = selectedCliente
      const res = await api.get('/pagos/', { params })
      setPagos(res.data.items || [])
    } catch { setPagos([]) }
    finally { setLoading(false) }
  }, [selectedCliente, selectedContrato])

  useEffect(() => { loadPagos() }, [loadPagos])

  const loadContratos = async (clienteId) => {
    if (!clienteId) return
    try {
      const res = await api.get('/contratos/', { params: { cliente_id: clienteId, page_size: 50 } })
      setContratos(res.data.items || [])
    } catch { setContratos([]) }
  }

  const loadSaldo = async (contratoId) => {
    if (!contratoId) { setSaldoPendiente(null); return }
    try {
      const resCont = await api.get(`/contratos/${contratoId}`)
      const contrato = resCont.data
      const resPagos = await api.get('/pagos/', { params: { contrato_id: contratoId, page_size: 100 } })
      const totalPagado = (resPagos.data.items || []).reduce((sum, p) => sum + p.monto, 0)
      setSaldoPendiente(contrato.monto_total - totalPagado)
    } catch { setSaldoPendiente(null) }
  }

  useEffect(() => { if (selectedCliente) loadContratos(selectedCliente) }, [selectedCliente])
  useEffect(() => { if (selectedContrato) loadSaldo(selectedContrato) }, [selectedContrato])

  const openNew = () => {
    setForm({ cliente_id: selectedCliente || (clientes[0]?.id || ''), contrato_id: selectedContrato || '', monto: '', observaciones: '' })
    setShowModal(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = { cliente_id: form.cliente_id, monto: parseFloat(form.monto), observaciones: form.observaciones || null }
      if (form.contrato_id) payload.contrato_id = form.contrato_id
      await api.post('/pagos/', payload)
      toast.success('Pago registrado')
      setShowModal(false)
      loadPagos()
      loadSaldo(form.contrato_id)
    } catch (err) { toast.error(err.response?.data?.detail || 'Error al registrar pago') }
    finally { setSaving(false) }
  }

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar este pago?')) return
    try { await api.delete(`/pagos/${id}`); toast.success('Pago eliminado'); loadPagos() }
    catch { toast.error('Error al eliminar') }
  }

  const getNombreCliente = (id) => clientes.find(c => c.id === id) || { nombre: '...', apellido: '' }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Pagos</h1>
          <p className="text-gray-400 text-sm">{pagos.length} pagos registrados</p>
        </div>
        {isAdminAgent && <button onClick={openNew} className="px-4 py-2 bg-yellow-500 text-gray-900 font-semibold rounded-xl hover:bg-yellow-400 transition">+ Nuevo Pago</button>}
      </div>

      {isAdminAgent && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <select value={selectedCliente || ''} onChange={(e) => { setSelectedCliente(e.target.value || null); setSelectedContrato(null) }}
            className="px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
          >
            <option value="">Todos los clientes</option>
            {clientes.map(c => <option key={c.id} value={c.id}>{c.nombre} {c.apellido}</option>)}
          </select>
          <select value={selectedContrato || ''} onChange={(e) => setSelectedContrato(e.target.value || null)}
            className="px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
            disabled={!selectedCliente}
          >
            <option value="">Todos los contratos</option>
            {contratos.map(c => <option key={c.id} value={c.id}>{c.nro_contrato} - ${c.monto_total?.toLocaleString()}</option>)}
          </select>
        </div>
      )}

      {saldoPendiente !== null && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          className={`p-4 rounded-xl border ${saldoPendiente > 0 ? 'bg-yellow-500/10 border-yellow-500/30' : 'bg-green-500/10 border-green-500/30'}`}
        >
          <p className="text-sm text-gray-400">Saldo pendiente del contrato</p>
          <p className={`text-2xl font-bold ${saldoPendiente > 0 ? 'text-yellow-400' : 'text-green-400'}`}>
            $ {saldoPendiente.toLocaleString('es-BO', { minimumFractionDigits: 2 })}
            {saldoPendiente <= 0 && <span className="text-sm ml-2">✓ Pagado</span>}
          </p>
        </motion.div>
      )}

      {loading ? <div className="text-center py-12 text-gray-500">Cargando pagos...</div>
      : pagos.length === 0 ? <div className="text-center py-12 text-gray-500">No hay pagos registrados</div>
      : (
        <div className="bg-gray-800/30 border border-gray-700/50 rounded-2xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-700/50">
                <th className="text-left p-3 text-gray-400 text-xs uppercase">Nro. Pago</th>
                <th className="text-left p-3 text-gray-400 text-xs uppercase">Cliente</th>
                <th className="text-left p-3 text-gray-400 text-xs uppercase">Contrato</th>
                <th className="text-right p-3 text-gray-400 text-xs uppercase">Monto</th>
                <th className="text-left p-3 text-gray-400 text-xs uppercase">Fecha</th>
                <th className="text-left p-3 text-gray-400 text-xs uppercase">Obs.</th>
                {isAdminAgent && <th className="text-center p-3 text-gray-400 text-xs uppercase">Acción</th>}
              </tr>
            </thead>
            <tbody>
              {pagos.map((p, i) => (
                <motion.tr key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }}
                  className="border-b border-gray-700/30 hover:bg-white/5"
                >
                  <td className="p-3 text-white font-mono text-sm">{p.nro_pago}</td>
                  <td className="p-3 text-gray-300 text-sm">{isAdminAgent ? getNombreCliente(p.cliente_id).nombre + ' ' + getNombreCliente(p.cliente_id).apellido : user?.nombre}</td>
                  <td className="p-3 text-gray-400 text-sm font-mono">{p.contrato_id ? p.contrato_id.slice(0, 8) + '...' : '—'}</td>
                  <td className="p-3 text-yellow-400 font-bold text-sm text-right">$ {p.monto.toLocaleString('es-BO', { minimumFractionDigits: 2 })}</td>
                  <td className="p-3 text-gray-400 text-sm">{new Date(p.fecha).toLocaleDateString()}</td>
                  <td className="p-3 text-gray-500 text-sm">{p.observaciones || '—'}</td>
                  {isAdminAgent && <td className="p-3 text-center"><button onClick={() => handleDelete(p.id)} className="text-xs px-2 py-1 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30">Eliminar</button></td>}
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AnimatePresence>
        {showModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowModal(false)}
          >
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-xl font-bold text-white mb-6">Registrar Pago</h2>
              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Cliente</label>
                  <select value={form.cliente_id} onChange={(e) => { setForm({...form, cliente_id: e.target.value, contrato_id: '' }); loadContratos(e.target.value) }}
                    className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white"
                  >{clientes.map(c => <option key={c.id} value={c.id}>{c.nombre} {c.apellido}</option>)}</select>
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Contrato (opcional)</label>
                  <select value={form.contrato_id} onChange={(e) => { setForm({...form, contrato_id: e.target.value }); loadSaldo(e.target.value) }}
                    className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white"
                  >
                    <option value="">Sin contrato</option>
                    {contratos.map(c => <option key={c.id} value={c.id}>{c.nro_contrato} - ${c.monto_total?.toLocaleString()}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Monto ($)</label>
                  <input type="number" step="0.01" min="0" value={form.monto} onChange={(e) => setForm({...form, monto: e.target.value})}
                    className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white" required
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
                  <button type="submit" disabled={saving} className="px-6 py-2 bg-yellow-500 text-gray-900 font-semibold rounded-xl hover:bg-yellow-400 transition disabled:opacity-50">
                    {saving ? 'Guardando...' : 'Registrar Pago'}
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
