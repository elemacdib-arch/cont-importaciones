import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

const DEPARTAMENTOS = ['La Paz', 'Cochabamba', 'Santa Cruz', 'Oruro', 'Potosi', 'Tarija', 'Beni', 'Pando', 'Chuquisaca']
const ESTADOS_TRACKING = [
  { key: 'Pedido recibido', icon: '📋', color: 'bg-gray-500' },
  { key: 'Salio de Estados Unidos', icon: '✈️', color: 'bg-blue-500' },
  { key: 'En transito', icon: '⛴️', color: 'bg-cyan-500' },
  { key: 'Llego a Chile', icon: '🇨🇱', color: 'bg-green-500' },
  { key: 'En aduana', icon: '🏛️', color: 'bg-yellow-500' },
  { key: 'En camino a Bolivia', icon: '🚛', color: 'bg-orange-500' },
  { key: 'Entregado', icon: '✅', color: 'bg-emerald-500' },
]

export default function DashboardPage() {
  const { user, hasRole } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/reportes/dashboard').then(res => setData(res.data)).catch(() => {}).finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="text-center py-20 text-gray-500">Cargando dashboard...</div>
  if (!data) return <div className="text-center py-20 text-gray-500">Error al cargar datos</div>

  const isAdminAgent = hasRole(['admin', 'agente'])

  const maxDepto = Math.max(...(data.clientes_por_departamento?.map(d => d.cantidad) || [1]), 1)
  const maxEstado = Math.max(...(data.productos_por_estado?.map(e => e.cantidad) || [1]), 1)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-gray-400 text-sm">Bienvenido, {user?.nombre} {user?.apellido}</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Clientes', value: data.total_clientes, icon: '👥', color: 'from-blue-500 to-blue-600' },
          { label: 'Productos', value: data.total_productos, icon: '📦', color: 'from-purple-500 to-purple-600' },
          { label: 'Contratos', value: data.total_contratos, icon: '📄', color: 'from-yellow-500 to-yellow-600' },
          { label: 'Contenedores', value: data.total_contenedores, icon: '📊', color: 'from-green-500 to-green-600' },
        ].map((kpi, i) => (
          <motion.div key={kpi.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
            className="bg-gray-800/50 border border-gray-700/50 rounded-2xl p-4"
          >
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${kpi.color} flex items-center justify-center text-lg`}>
                {kpi.icon}
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{kpi.value}</p>
                <p className="text-xs text-gray-400">{kpi.label}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Finanzas */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        <div className="bg-gray-800/50 border border-gray-700/50 rounded-2xl p-5">
          <p className="text-sm text-gray-400">💰 Total Contratos</p>
          <p className="text-2xl font-bold text-yellow-400">$ {data.monto_total_contratos?.toLocaleString('es-BO', { minimumFractionDigits: 2 })}</p>
        </div>
        <div className="bg-gray-800/50 border border-gray-700/50 rounded-2xl p-5">
          <p className="text-sm text-gray-400">✅ Total Pagado</p>
          <p className="text-2xl font-bold text-green-400">$ {data.total_pagos?.toLocaleString('es-BO', { minimumFractionDigits: 2 })}</p>
        </div>
        <div className="bg-gray-800/50 border border-gray-700/50 rounded-2xl p-5">
          <p className="text-sm text-gray-400">⏳ Pendiente</p>
          <p className="text-2xl font-bold text-red-400">$ {data.pendiente_pago?.toLocaleString('es-BO', { minimumFractionDigits: 2 })}</p>
        </div>
      </motion.div>

      {isAdminAgent && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Clientes por departamento */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
            className="bg-gray-800/30 border border-gray-700/50 rounded-2xl p-5"
          >
            <h3 className="text-lg font-semibold text-white mb-4">👥 Clientes por Departamento</h3>
            <div className="space-y-3">
              {DEPARTAMENTOS.map(dep => {
                const item = data.clientes_por_departamento?.find(d => d.departamento === dep)
                const count = item?.cantidad || 0
                const pct = maxDepto > 0 ? (count / maxDepto) * 100 : 0
                return (
                  <div key={dep}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-300">{dep}</span>
                      <span className="text-gray-400">{count}</span>
                    </div>
                    <div className="w-full bg-gray-700 rounded-full h-2">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.8 }}
                        className="bg-gradient-to-r from-yellow-500 to-yellow-400 h-2 rounded-full"
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </motion.div>

          {/* Productos por estado de tracking */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
            className="bg-gray-800/30 border border-gray-700/50 rounded-2xl p-5"
          >
            <h3 className="text-lg font-semibold text-white mb-4">📦 Estado de Importaciones</h3>
            <div className="space-y-3">
              {ESTADOS_TRACKING.map(est => {
                const item = data.productos_por_estado?.find(e => e.estado === est.key)
                const count = item?.cantidad || 0
                const pct = maxEstado > 0 ? (count / maxEstado) * 100 : 0
                return (
                  <div key={est.key}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-300">{est.icon} {est.key}</span>
                      <span className="text-gray-400">{count}</span>
                    </div>
                    <div className="w-full bg-gray-700 rounded-full h-2">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.8 }}
                        className={`${est.color} h-2 rounded-full`}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}
