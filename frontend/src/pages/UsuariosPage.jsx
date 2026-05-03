import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import api from '../services/api'
import toast from 'react-hot-toast'

const ROLES = ['admin', 'agente', 'cliente']

export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editUser, setEditUser] = useState(null)
  const [form, setForm] = useState({ nombre: '', apellido: '', email: '', password: '', ci: '', celular: '', departamento: '', role: 'cliente' })
  const [saving, setSaving] = useState(false)
  const [filterRole, setFilterRole] = useState('')

  const loadUsers = async () => {
    setLoading(true)
    try {
      const params = { page_size: 100 }
      if (filterRole) params.role = filterRole
      const res = await api.get('/usuarios/', { params })
      setUsuarios(res.data.items || [])
    } catch { setUsuarios([]) }
    finally { setLoading(false) }
  }

  useEffect(() => { loadUsers() }, [filterRole])

  const openNew = () => {
    setEditUser(null)
    setForm({ nombre: '', apellido: '', email: '', password: '', ci: '', celular: '', departamento: '', role: 'cliente' })
    setShowModal(true)
  }

  const openEdit = (u) => {
    setEditUser(u)
    setForm({ nombre: u.nombre, apellido: u.apellido, email: u.email, password: '', ci: u.ci || '', celular: u.celular || '', departamento: u.departamento || '', role: u.role })
    setShowModal(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (editUser) {
        const payload = { nombre: form.nombre, apellido: form.apellido, email: form.email, ci: form.ci, celular: form.celular, departamento: form.departamento, role: form.role }
        if (form.password) payload.password = form.password
        await api.patch('/usuarios/' + editUser.id, payload)
        toast.success('Usuario actualizado')
      } else {
        await api.post('/auth/register', form)
        toast.success('Usuario creado')
      }
      setShowModal(false)
      loadUsers()
    } catch (err) { toast.error(err.response?.data?.detail || 'Error al guardar') }
    finally { setSaving(false) }
  }

  const handleToggleActive = async (u) => {
    try {
      await api.patch('/usuarios/' + u.id, { is_active: !u.is_active })
      toast.success(u.is_active ? 'Usuario desactivado' : 'Usuario activado')
      loadUsers()
    } catch { toast.error('Error') }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Usuarios</h1>
          <p className="text-gray-400 text-sm">{usuarios.length} usuarios registrados</p>
        </div>
        <button onClick={openNew} className="px-4 py-2 bg-yellow-500 text-gray-900 font-semibold rounded-xl hover:bg-yellow-400 transition">+ Nuevo Usuario</button>
      </div>
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => setFilterRole('')} className={'px-3 py-1.5 text-sm rounded-xl transition ' + (!filterRole ? 'bg-yellow-500 text-gray-900' : 'bg-gray-700 text-gray-300')}>Todos</button>
        {ROLES.map(r => (
          <button key={r} onClick={() => setFilterRole(r)} className={'px-3 py-1.5 text-sm rounded-xl transition capitalize ' + (filterRole === r ? 'bg-yellow-500 text-gray-900' : 'bg-gray-700 text-gray-300')}>{r}</button>
        ))}
      </div>
      {loading ? <div className="text-center py-12 text-gray-500">Cargando...</div>
      : (
        <div className="bg-gray-800/30 border border-gray-700/50 rounded-2xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-700/50">
                <th className="text-left p-3 text-gray-400 text-xs uppercase">Nombre</th>
                <th className="text-left p-3 text-gray-400 text-xs uppercase">Email</th>
                <th className="text-left p-3 text-gray-400 text-xs uppercase">CI</th>
                <th className="text-left p-3 text-gray-400 text-xs uppercase">Rol</th>
                <th className="text-left p-3 text-gray-400 text-xs uppercase">Estado</th>
                <th className="text-center p-3 text-gray-400 text-xs uppercase">Accion</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u, i) => (
                <motion.tr key={u.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }}
                  className="border-b border-gray-700/30 hover:bg-white/5">
                  <td className="p-3 text-white">{u.nombre} {u.apellido}</td>
                  <td className="p-3 text-gray-400 text-sm">{u.email}</td>
                  <td className="p-3 text-gray-400 text-sm">{u.ci || ''}</td>
                  <td className="p-3"><span className={'px-2 py-1 text-xs rounded-full capitalize ' + (u.role === 'admin' ? 'bg-red-500/20 text-red-400' : u.role === 'agente' ? 'bg-blue-500/20 text-blue-400' : 'bg-green-500/20 text-green-400')}>{u.role}</span></td>
                  <td className="p-3"><span className={'px-2 py-1 text-xs rounded-full ' + (u.is_active ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400')}>{u.is_active ? 'Activo' : 'Inactivo'}</span></td>
                  <td className="p-3 text-center">
                    <div className="flex gap-1 justify-center">
                      <button onClick={() => openEdit(u)} className="text-xs px-2 py-1 bg-blue-500/20 text-blue-400 rounded-lg hover:bg-blue-500/30">Editar</button>
                      <button onClick={() => handleToggleActive(u)} className={'text-xs px-2 py-1 rounded-lg ' + (u.is_active ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30' : 'bg-green-500/20 text-green-400 hover:bg-green-500/30')}>{u.is_active ? 'Desactivar' : 'Activar'}</button>
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AnimatePresence>
        {showModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowModal(false)}>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-xl font-bold text-white mb-6">{editUser ? 'Editar Usuario' : 'Nuevo Usuario'}</h2>
              <form onSubmit={handleSave} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="block text-sm text-gray-400 mb-1">Nombre</label>
                    <input type="text" value={form.nombre} onChange={e => setForm({...form, nombre: e.target.value})} className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white" required /></div>
                  <div><label className="block text-sm text-gray-400 mb-1">Apellido</label>
                    <input type="text" value={form.apellido} onChange={e => setForm({...form, apellido: e.target.value})} className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white" required /></div>
                </div>
                <div><label className="block text-sm text-gray-400 mb-1">Email</label>
                  <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white" required /></div>
                <div><label className="block text-sm text-gray-400 mb-1">Contrasena {editUser && '(dejar vacio)'}</label>
                  <input type="password" value={form.password} onChange={e => setForm({...form, password: e.target.value})} className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white" required={!editUser} /></div>
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="block text-sm text-gray-400 mb-1">CI</label>
                    <input type="text" value={form.ci} onChange={e => setForm({...form, ci: e.target.value})} className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white" /></div>
                  <div><label className="block text-sm text-gray-400 mb-1">Celular</label>
                    <input type="text" value={form.celular} onChange={e => setForm({...form, celular: e.target.value})} className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white" /></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="block text-sm text-gray-400 mb-1">Departamento</label>
                    <select value={form.departamento} onChange={e => setForm({...form, departamento: e.target.value})} className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white">
                      <option value="">Seleccionar</option>
                      {['La Paz','Cochabamba','Santa Cruz','Oruro','Potosi','Tarija','Beni','Pando','Chuquisaca'].map(d => <option key={d} value={d}>{d}</option>)}
                    </select></div>
                  <div><label className="block text-sm text-gray-400 mb-1">Rol</label>
                    <select value={form.role} onChange={e => setForm({...form, role: e.target.value})} className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white">
                      {ROLES.map(r => <option key={r} value={r} className="capitalize">{r}</option>)}
                    </select></div>
                </div>
                <div className="flex justify-end gap-3 pt-4">
                  <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-gray-400 hover:text-white">Cancelar</button>
                  <button type="submit" disabled={saving} className="px-6 py-2 bg-yellow-500 text-gray-900 font-semibold rounded-xl hover:bg-yellow-400 disabled:opacity-50">{saving ? 'Guardando...' : editUser ? 'Actualizar' : 'Crear Usuario'}</button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
