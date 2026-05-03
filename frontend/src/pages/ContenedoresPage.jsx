import { useState, useEffect, useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

const DEPARTAMENTOS = ['La Paz', 'Cochabamba', 'Santa Cruz', 'Oruro', 'Potosi', 'Tarija', 'Beni', 'Pando', 'Chuquisaca']

function getColor(pct) {
  if (pct >= 95) return { bg: 'from-red-500 to-red-600', text: 'text-red-400', bar: 'bg-red-500', border: 'border-red-500/30' }
  if (pct >= 50) return { bg: 'from-yellow-500 to-yellow-600', text: 'text-yellow-400', bar: 'bg-yellow-500', border: 'border-yellow-500/30' }
  return { bg: 'from-green-500 to-green-600', text: 'text-green-400', bar: 'bg-green-500', border: 'border-green-500/30' }
}

export default function ContenedoresPage() {
  const location = useLocation()
  const { hasRole } = useAuth()
  const [contenedores, setContenedores] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedDep, setSelectedDep] = useState(null)
  const [expanded, setExpanded] = useState(null)
  const [initializing, setInitializing] = useState(false)

  const isAdminAgent = hasRole(['admin', 'agente'])

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page_size: 50 }
      if (selectedDep) params.departamento = selectedDep
      const res = await api.get('/contenedores/', { params })
      setContenedores(res.data.items || [])
    } catch {
      toast.error('Error al cargar contenedores')
    } finally {
      setLoading(false)
    }
  }, [selectedDep])

  // Recarga al entrar de nuevo a Contenedores (p. ej. tras crear/eliminar productos en otra pantalla)
  useEffect(() => { loadData() }, [loadData, location.key])

  const handleInit = async () => {
    setInitializing(true)
    try {
      const res = await api.post('/contenedores/inicializar')
      toast.success(res.data.message)
      loadData()
    } catch { toast.error('Error al inicializar') }
    finally { setInitializing(false) }
  }

  const handleAsignarMasivo = async () => {
    try {
      const res = await api.post('/contenedores/asignar-masivo')
      toast.success(res.data.message)
      loadData()
    } catch { toast.error('Error al asignar') }
  }

  // Agrupar contenedores por departamento
  const grouped = {}
  DEPARTAMENTOS.forEach(d => { grouped[d] = [] })
  contenedores.forEach(c => {
    if (grouped[c.departamento]) grouped[c.departamento].push(c)
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Contenedores</h1>
          <p className="text-gray-400 text-sm">{contenedores.length} contenedores activos</p>
        </div>
        <div className="flex gap-2">
          {isAdminAgent && !loading && contenedores.length === 0 && (
            <button onClick={handleInit} disabled={initializing}
              className="px-4 py-2 bg-yellow-500 text-gray-900 font-semibold rounded-xl hover:bg-yellow-400 transition disabled:opacity-50"
            >{initializing ? 'Creando...' : 'Inicializar 9 Contenedores'}</button>
          )}
          {isAdminAgent && contenedores.length > 0 && (
            <button onClick={handleAsignarMasivo}
              className="px-4 py-2 bg-blue-500 text-white font-semibold rounded-xl hover:bg-blue-400 transition"
            >Asignar Productos</button>
          )}
        </div>
      </div>

      {/* Filtro por departamento */}
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => setSelectedDep(null)}
          className={`px-3 py-1.5 text-sm rounded-xl transition ${!selectedDep ? 'bg-yellow-500 text-gray-900' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}
        >Todos</button>
        {DEPARTAMENTOS.map(d => (
          <button key={d} onClick={() => setSelectedDep(d)}
            className={`px-3 py-1.5 text-sm rounded-xl transition ${selectedDep === d ? 'bg-yellow-500 text-gray-900' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}
          >{d}</button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-500">Cargando contenedores...</div>
      ) : contenedores.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">No hay contenedores. Haz clic en "Inicializar 9 Contenedores"</p>
        </div>
      ) : (
        <div className="space-y-8">
          {DEPARTAMENTOS.filter(d => grouped[d].length > 0).map(depto => (
            <div key={depto}>
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <span className="text-yellow-500">▨</span> {depto}
                <span className="text-sm font-normal text-gray-500">({grouped[depto].length} contenedor{grouped[depto].length > 1 ? 'es' : ''})</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {grouped[depto].map((container, i) => {
                  const pctPeso = (container.peso_actual / container.peso_maximo) * 100
                  const pctVol = (container.volumen_actual / container.volumen_maximo) * 100
                  const maxPct = Math.max(pctPeso, pctVol)
                  const colors = getColor(maxPct)
                  const isExpanded = expanded === container.id

                  return (
                    <motion.div
                      key={container.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05, type: 'spring' }}
                      className={`bg-gray-800/50 border ${colors.border} rounded-2xl overflow-hidden hover:shadow-lg hover:shadow-yellow-500/5 transition-all duration-300 cursor-pointer`}
                      onClick={() => setExpanded(isExpanded ? null : container.id)}
                    >
                      {/* Header */}
                      <div className={`p-4 bg-gradient-to-br ${colors.bg} bg-opacity-10`}>
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="font-bold text-white text-lg">{container.codigo}</h3>
                            <p className="text-gray-400 text-xs">{container.departamento} #{container.numero}</p>
                          </div>
                          <div className="text-right">
                            <p className={`text-2xl font-bold ${colors.text}`}>{Math.round(maxPct)}%</p>
                            <p className="text-gray-400 text-xs">ocupado</p>
                          </div>
                        </div>
                      </div>

                      {/* Barras de progreso */}
                      <div className="p-4 space-y-3">
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-gray-400">Peso</span>
                            <span className={`font-medium ${colors.text}`}>{container.peso_actual.toFixed(1)} / {container.peso_maximo} kg</span>
                          </div>
                          <div className="w-full bg-gray-700 rounded-full h-2.5">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(pctPeso, 100)}%` }}
                              transition={{ duration: 0.8, delay: 0.1 }}
                              className={`${colors.bar} h-2.5 rounded-full`}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-gray-400">Volumen</span>
                            <span className={`font-medium ${colors.text}`}>{container.volumen_actual.toFixed(1)} / {container.volumen_maximo} m³</span>
                          </div>
                          <div className="w-full bg-gray-700 rounded-full h-2.5">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(pctVol, 100)}%` }}
                              transition={{ duration: 0.8, delay: 0.2 }}
                              className={`${colors.bar} h-2.5 rounded-full`}
                            />
                          </div>
                        </div>

                        {/* Clientes */}
                        {container.clientes_ids?.length > 0 && (
                          <div className="pt-2 border-t border-gray-700/50">
                            <p className="text-xs text-gray-500 mb-1">
                              {container.productos?.length || 0} producto{(container.productos?.length || 0) !== 1 ? 's' : ''}
                              · {container.clientes_ids.length} cliente{(container.clientes_ids.length) !== 1 ? 's' : ''}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Productos expandidos */}
                      <AnimatePresence>
                        {isExpanded && container.productos?.length > 0 && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="border-t border-gray-700/50"
                          >
                            <div className="px-4 py-3 bg-gray-900/50">
                              <p className="text-xs font-semibold text-gray-400 mb-2 uppercase tracking-wider">Productos</p>
                              <div className="space-y-2 max-h-48 overflow-y-auto">
                                {container.productos.map(p => (
                                  <div key={p.id} className="flex justify-between items-center text-xs p-2 bg-gray-800/50 rounded-lg">
                                    <div>
                                      <span className="text-yellow-400 font-mono">{p.codigo}</span>
                                      <span className="text-gray-300 ml-2">{p.descripcion?.length > 25 ? p.descripcion.slice(0, 25) + '...' : p.descripcion}</span>
                                    </div>
                                    <div className="text-right text-gray-400">
                                      <span>{p.peso} kg</span>
                                      <span className="ml-2">{p.volumen} m³</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Indicador de expandir */}
                      <div className="px-4 pb-3 text-center">
                        <span className="text-xs text-gray-500">
                          {container.productos?.length > 0 ? (isExpanded ? '▲ Mostrar menos' : '▼ Ver productos') : 'Sin productos'}
                        </span>
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

