import { useEffect, useMemo, useRef, useState } from 'react'
import {
  createSharedRecordId,
  deleteSharedRecord,
  saveSharedRecord,
  seedSharedDataIfEmpty,
  subscribeToSharedData,
  updateSharedRecord,
} from './firestoreService'

const STORAGE_KEY = 'labora-laboratory-data'

const starterData = {
  volunteers: [
    { id: 1, name: 'Sofía Martínez', area: 'OPERACIONES', schedule: [{ day: 'Lun', start: '09:00', end: '13:00' }, { day: 'Mié', start: '09:00', end: '13:00' }, { day: 'Vie', start: '10:00', end: '14:00' }], color: 'lilac' },
    { id: 2, name: 'Mateo Rivera', area: 'MARKETING', schedule: [{ day: 'Mar', start: '10:00', end: '14:00' }, { day: 'Jue', start: '10:00', end: '14:00' }, { day: 'Sáb', start: '09:00', end: '12:00' }], color: 'mint' },
    { id: 3, name: 'Valentina Cruz', area: 'ADMINISTRACIÓN', schedule: [{ day: 'Lun', start: '08:30', end: '12:30' }, { day: 'Mar', start: '08:30', end: '12:30' }, { day: 'Jue', start: '08:30', end: '12:30' }], color: 'peach' },
    { id: 4, name: 'Tomás Herrera', area: 'OTROS', schedule: [{ day: 'Mié', start: '13:00', end: '17:00' }, { day: 'Vie', start: '13:00', end: '17:00' }], color: 'blue' },
  ],
  courses: [
    { id: 1, title: 'Introducción a la microbiología', instructor: 'Dra. Elena Ríos', date: '2026-12-09', time: '10:00', frequency: 'Repetitivo', students: 18 },
    { id: 2, title: 'Técnicas de cultivo celular', instructor: 'Dr. Pablo Luna', date: '2026-12-10', time: '14:30', frequency: 'Solo un día', students: 12 },
    { id: 3, title: 'Seguridad en el laboratorio', instructor: 'Dra. Elena Ríos', date: '2026-12-12', time: '09:00', frequency: 'Solo un día', students: 24 },
  ],
  tasks: [
    { id: 1, title: 'Preparar muestras para análisis', area: 'OPERACIONES', priority: 'Alta', due: '2026-12-09', status: 'En progreso' },
    { id: 2, title: 'Revisar inventario de reactivos', area: 'ADMINISTRACIÓN', priority: 'Media', due: '2026-12-10', status: 'Pendiente' },
    { id: 3, title: 'Calibrar microscopio óptico', area: 'OPERACIONES', priority: 'Baja', due: '2026-12-12', status: 'Pendiente' },
    { id: 4, title: 'Enviar informe mensual', area: 'MARKETING', priority: 'Media', due: '2026-12-14', status: 'Completada' },
  ],
  transactions: [
    { id: 1, description: 'Inscripciones de cursos', type: 'Ingreso', amount: 1250, date: '2026-12-08', category: 'Cursos' },
    { id: 2, description: 'Reactivos y materiales', type: 'Egreso', amount: 385, date: '2026-12-07', category: 'Insumos' },
    { id: 3, description: 'Taller de microbiología', type: 'Ingreso', amount: 840, date: '2026-12-05', category: 'Cursos' },
    { id: 4, description: 'Mantenimiento de equipos', type: 'Egreso', amount: 210, date: '2026-12-03', category: 'Operación' },
  ],
}

const tabs = [
  { id: 'overview', label: 'Resumen', icon: 'grid' },
  { id: 'volunteers', label: 'Voluntarios', icon: 'users' },
  { id: 'courses', label: 'Cursos', icon: 'book' },
  { id: 'tasks', label: 'Tareas', icon: 'check' },
  { id: 'finances', label: 'Finanzas', icon: 'wallet' },
  { id: 'qrs', label: 'QR', icon: 'qr' },
]

const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const areas = ['ADMINISTRACIÓN', 'MARKETING', 'OPERACIONES', 'OTROS']
const hasSharedRecords = (sharedData) => Object.values(sharedData).some((records) => records.length > 0)
const money = (value) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 0 }).format(value)
const prettyDate = (date, options = { day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat('es', options).format(new Date(`${date}T12:00:00`))

function readSavedData() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (!saved) return starterData
    const parsed = JSON.parse(saved)
    return {
      volunteers: Array.isArray(parsed.volunteers) ? parsed.volunteers.map((person) => {
        const details = { ...person }
        delete details.email
        delete details.days
        delete details.role
        return {
          ...details,
          area: person.area || 'OPERACIONES',
          schedule: Array.isArray(person.schedule)
            ? person.schedule
            : (person.days || []).map((day) => ({ day, start: '09:00', end: '13:00' })),
          color: person.color || 'lilac',
        }
      }) : starterData.volunteers,
      courses: Array.isArray(parsed.courses) ? parsed.courses.map((course) => ({ ...course, frequency: course.frequency || 'Solo un día' })) : starterData.courses,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks.map((task, index) => ({ ...task, area: task.area || areas[index % areas.length] })) : starterData.tasks,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : starterData.transactions,
    }
  } catch (error) {
    console.error('No se pudieron cargar los datos guardados del laboratorio.', error)
    return starterData
  }
}

function Icon({ name, size = 20 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
  const shapes = {
    grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></>,
    users: <><path d="M16 20v-1.6a3.4 3.4 0 0 0-3.4-3.4H7.4A3.4 3.4 0 0 0 4 18.4V20" /><circle cx="10" cy="7.5" r="3.5" /><path d="M20 20v-1.6a3.4 3.4 0 0 0-2.5-3.3M16 4.2a3.5 3.5 0 0 1 0 6.7" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21z" /><path d="M4 5.5v13A2.5 2.5 0 0 1 6.5 16H20M8 7h8M8 10h6" /></>,
    check: <><rect x="4" y="4" width="16" height="17" rx="3" /><path d="M8 4.5h8M8.5 12l2.2 2.2 4.8-5" /></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="3" /><path d="M3 9h18M16 14h2M6 5V4a2 2 0 0 1 2-2h10" /><circle cx="16" cy="14" r=".5" fill="currentColor" /></>,
    qr: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="5" y="5" width="3" height="3" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="16" y="5" width="3" height="3" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="5" y="16" width="3" height="3" /><path d="M14 14h3v3h-3zM20 14v2M14 20h2M18 18h3v3h-3z" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    repeat: <><path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3" /></>,
    pencil: <><path d="m15 5 4 4M4 20l4.2-.8L19 8.4a2.1 2.1 0 0 0-3-3L5.2 16.2 4 20z" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    trash: <><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3" /></>,
    flask: <><path d="M9 3h6M10 3v6l-5.3 8.5A2.3 2.3 0 0 0 6.6 21h10.8a2.3 2.3 0 0 0 1.9-3.5L14 9V3M8 16h8" /></>,
    up: <><path d="m5 15 7-7 7 7" /></>,
    down: <><path d="m5 9 7 7 7-7" /></>,
    chevron: <><path d="m9 18 6-6-6-6" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
  }
  return <svg {...common}>{shapes[name] || shapes.grid}</svg>
}

function App() {
  const [data, setData] = useState(readSavedData)
  const initialData = useRef(data)
  const [activeTab, setActiveTab] = useState('overview')
  const [modalOpen, setModalOpen] = useState(false)
  const [filter, setFilter] = useState('Todas')
  const [form, setForm] = useState({})
  const [formError, setFormError] = useState('')
  const [selectedDay, setSelectedDay] = useState('Mar')
  const [editingRecord, setEditingRecord] = useState(null)
  const [syncStatus, setSyncStatus] = useState('connecting')
  const [syncError, setSyncError] = useState('')
  const [syncAttempt, setSyncAttempt] = useState(0)

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch (error) {
      console.error('No se pudieron guardar los cambios del laboratorio.', error)
    }
  }, [data])

  useEffect(() => {
    let active = true
    let listenerFailed = false
    let snapshotsReady = false
    let seedReady = false
    let seededRecordsPending = false
    let latestSharedData = null

    const showError = (error, action) => {
      console.error(`Firestore: no se pudo ${action}.`, error)
      const description = error.code === 'permission-denied'
        ? 'Firestore denegó el acceso. Revisa las reglas de seguridad para usuarios autorizados.'
        : error.message || 'Comprueba la conexión y la configuración de Firebase.'
      setSyncStatus('error')
      setSyncError(description)
    }

    let unsubscribe = () => {}
    try {
      unsubscribe = subscribeToSharedData((sharedData) => {
        if (!active) return
        snapshotsReady = true
        latestSharedData = sharedData
        if (seedReady && seededRecordsPending && hasSharedRecords(sharedData)) seededRecordsPending = false
        if ((!seedReady && hasSharedRecords(sharedData)) || (seedReady && !seededRecordsPending)) setData(sharedData)
        if (seedReady && !listenerFailed) {
          setSyncStatus('connected')
          setSyncError('')
        }
      }, (error, section) => {
        listenerFailed = true
        if (active) showError(error, `leer la colección ${section}`)
      })
    } catch (error) {
      listenerFailed = true
      showError(error, 'iniciar la sincronización')
    }

    seedSharedDataIfEmpty(initialData.current).then((seeded) => {
      if (!active) return
      seedReady = true
      seededRecordsPending = seeded && hasSharedRecords(initialData.current)
      if (snapshotsReady && (!seededRecordsPending || hasSharedRecords(latestSharedData))) setData(latestSharedData)
      if (snapshotsReady && !listenerFailed) {
        setSyncStatus('connected')
        setSyncError('')
      }
    }).catch((error) => {
      if (active) showError(error, 'preparar los datos compartidos')
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [syncAttempt])

  const balance = useMemo(() => data.transactions.reduce((total, item) => total + (item.type === 'Ingreso' ? item.amount : -item.amount), 0), [data.transactions])
  const income = data.transactions.filter((item) => item.type === 'Ingreso').reduce((total, item) => total + item.amount, 0)
  const expenses = data.transactions.filter((item) => item.type === 'Egreso').reduce((total, item) => total + item.amount, 0)
  const pendingTasks = data.tasks.filter((task) => task.status !== 'Completada').length
  const currentTab = tabs.find((tab) => tab.id === activeTab)

  const openNewModal = () => {
    const defaults = {
      volunteers: { area: areas[0], schedule: [] },
      courses: { date: '2026-12-15', time: '10:00', frequency: 'Solo un día', students: 10 },
      tasks: { area: areas[0], priority: 'Media', due: '2026-12-15', status: 'Pendiente' },
      finances: { type: 'Ingreso', amount: '', date: '2026-12-08', category: 'Cursos' },
    }
    setEditingRecord(null)
    setForm(defaults[activeTab] || {})
    setFormError('')
    setModalOpen(true)
  }

  const openEditModal = (section, record) => {
    setActiveTab(section)
    setEditingRecord(record)
    setForm({
      ...record,
      schedule: record.schedule?.map((shift) => ({ ...shift })),
    })
    setFormError('')
    setModalOpen(true)
  }

  const showWriteError = (error, action) => {
    console.error(`Firestore: no se pudo ${action}.`, error)
    setSyncStatus('error')
    const message = error.code === 'permission-denied'
      ? 'Firestore denegó el acceso. Revisa las reglas de seguridad para usuarios autorizados.'
      : error.message || 'Comprueba la conexión y la configuración de Firebase.'
    setSyncError(message)
    return message
  }

  const saveRecord = async (event) => {
    event.preventDefault()
    if (activeTab === 'volunteers' && !form.schedule?.length) {
      setFormError('Selecciona al menos un día y define su horario.')
      return
    }
    if (activeTab === 'volunteers' && form.schedule.some((shift) => shift.end <= shift.start)) {
      setFormError('La hora de fin debe ser posterior a la hora de inicio.')
      return
    }
    const section = activeTab === 'finances' ? 'transactions' : activeTab
    const isEditing = Boolean(editingRecord)
    const record = { ...form, id: editingRecord?.id || createSharedRecordId(section) }
    if (section === 'transactions') record.amount = Number(record.amount)
    if (section === 'courses') record.students = Number(record.students)
    if (section === 'tasks') record.area = record.area || areas[0]
    if (section === 'volunteers' && !record.color) record.color = ['lilac', 'mint', 'peach', 'blue'][data.volunteers.length % 4]
    try {
      await saveSharedRecord(section, record, isEditing)
      setData((current) => ({
        ...current,
        [section]: isEditing
          ? current[section].map((item) => item.id === record.id ? record : item)
          : [record, ...current[section].filter((item) => item.id !== record.id)],
      }))
      setSyncStatus('connected')
      setSyncError('')
      setModalOpen(false)
      setEditingRecord(null)
      setFormError('')
    } catch (error) {
      const message = showWriteError(error, isEditing ? 'actualizar el registro' : 'crear el registro')
      setFormError(`No se guardaron los cambios. ${message}`)
    }
  }

  const removeRecord = async (section, id) => {
    try {
      await deleteSharedRecord(section, id)
      setData((current) => ({ ...current, [section]: current[section].filter((record) => record.id !== id) }))
      setSyncStatus('connected')
      setSyncError('')
    } catch (error) {
      showWriteError(error, 'eliminar el registro')
    }
  }

  const toggleTask = async (id) => {
    const task = data.tasks.find((item) => item.id === id)
    if (!task) return
    const status = task.status === 'Completada' ? 'Pendiente' : 'Completada'
    try {
      await updateSharedRecord('tasks', id, { status })
      setData((current) => ({
        ...current,
        tasks: current.tasks.map((item) => item.id === id ? { ...item, status } : item),
      }))
      setSyncStatus('connected')
      setSyncError('')
    } catch (error) {
      showWriteError(error, 'actualizar el estado de la tarea')
    }
  }

  const updateForm = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    setFormError('')
  }
  const toggleDay = (day) => {
    setForm((current) => {
      const schedule = current.schedule || []
      return {
        ...current,
        schedule: schedule.some((item) => item.day === day)
          ? schedule.filter((item) => item.day !== day)
          : [...schedule, { day, start: '09:00', end: '13:00' }],
      }
    })
    setFormError('')
  }
  const updateSchedule = (day, key, value) => {
    setForm((current) => ({
      ...current,
      schedule: current.schedule.map((item) => item.day === day ? { ...item, [key]: value } : item),
    }))
  }

  const pageTitle = activeTab === 'overview' ? 'Resumen general' : activeTab === 'qrs' ? 'Códigos QR' : currentTab.label
  const pageSubtitle = activeTab === 'overview' ? 'Aquí tienes lo que sucede en tu laboratorio.' : activeTab === 'qrs' ? '' : `Administra ${currentTab.label.toLowerCase()} y mantén todo organizado.`

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setActiveTab('overview') }}>
          <span className="brand-mark"><Icon name="flask" size={23} /></span>
          <span className="brand-word">SNOOPYLAB</span>
        </a>
        <div className="workspace-label">ESPACIO DE TRABAJO</div>
        <nav className="side-nav" aria-label="Navegación principal">
          {tabs.map((tab) => (
            <button key={tab.id} className={`nav-item ${activeTab === tab.id ? 'active' : ''}`} onClick={() => { setActiveTab(tab.id); setFilter('Todas') }}>
              <Icon name={tab.icon} size={19} /><span>{tab.label}</span>
              {tab.id === 'tasks' && <span className="nav-count">{pendingTasks}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Icon name="flask" size={18} /></div>
            <strong>¿Necesitas ayuda?</strong>
            <p>Estamos aquí para ti.</p>
            <button onClick={() => window.alert('Escríbenos a hola@snoopylab.pe')}>Contactar soporte <Icon name="arrow" size={14} /></button>
          </div>
          <div className="profile">
            <div className="avatar avatar-lilac">ER</div>
            <div className="profile-copy"><strong>Elena Ríos</strong><span>Administradora</span></div>
            <button className="icon-button profile-more" aria-label="Más opciones"><Icon name="more" size={18} /></button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>Laboratorio</span><Icon name="chevron" size={15} /><strong>{pageTitle}</strong></div>
          <div className="topbar-right">
            <span className="today-label"><Icon name="calendar" size={16} /> {prettyDate('2026-12-08', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
            <div className={`sync-indicator sync-${syncStatus}`} role="status" title={syncError || 'Sincronización en tiempo real con Firestore'}>
              <span className="sync-dot" />
              <span className="sync-label">{syncStatus === 'connected' ? 'Compartido' : syncStatus === 'connecting' ? 'Conectando' : 'Sin conexión'}</span>
              {syncStatus === 'error' && <button className="sync-retry" onClick={() => { setSyncError(''); setSyncStatus('connecting'); setSyncAttempt((attempt) => attempt + 1) }}>Reintentar</button>}
            </div>
            <div className="avatar avatar-lilac top-avatar">ER</div>
          </div>
        </header>
        {syncError && <div className="sync-alert" role="alert">{syncError}</div>}

        <div className="content-wrap">
          <div className="page-heading">
            <div>{activeTab !== 'qrs' && <p className="eyebrow">MARTES, 8 DE DICIEMBRE</p>}<h1>{pageTitle}</h1>{pageSubtitle && <p className="page-subtitle">{pageSubtitle}</p>}</div>
            {activeTab !== 'overview' && activeTab !== 'qrs' && <button className="primary-button" onClick={openNewModal}><Icon name="plus" size={18} /> Agregar {activeTab === 'finances' ? 'movimiento' : activeTab === 'volunteers' ? 'voluntario' : activeTab === 'courses' ? 'curso' : 'tarea'}</button>}
          </div>

          {activeTab === 'overview' && (
            <>
              <section className="stats-grid">
                <article className="stat-card">
                  <div className="stat-top"><span className="stat-icon lavender"><Icon name="users" /></span><span className="stat-trend positive"><Icon name="up" size={14} /> 12%</span></div>
                  <p>Voluntarios activos</p><strong>{data.volunteers.length}</strong><span className="stat-foot">En el equipo del laboratorio</span>
                </article>
                <article className="stat-card">
                  <div className="stat-top"><span className="stat-icon mint"><Icon name="book" /></span><span className="stat-trend positive"><Icon name="up" size={14} /> 8%</span></div>
                  <p>Cursos este mes</p><strong>{data.courses.length}</strong><span className="stat-foot">Programados para diciembre</span>
                </article>
                <article className="stat-card">
                  <div className="stat-top"><span className="stat-icon peach"><Icon name="check" /></span><span className="stat-trend neutral">{pendingTasks} pendientes</span></div>
                  <p>Tareas por completar</p><strong>{pendingTasks}</strong><span className="stat-foot">Mantén el laboratorio al día</span>
                </article>
                <article className="stat-card">
                  <div className="stat-top"><span className="stat-icon blue"><Icon name="wallet" /></span><span className="stat-trend positive"><Icon name="up" size={14} /> 6.4%</span></div>
                  <p>Balance total</p><strong>{money(balance)}</strong><span className="stat-foot">Ingresos menos egresos</span>
                </article>
              </section>

              <section className="overview-grid">
                <article className="panel activity-panel">
                  <div className="panel-heading"><div><h2>Actividad financiera</h2><p>Resumen de ingresos y egresos</p></div><button className="select-button" onClick={() => setActiveTab('finances')}>Este mes <Icon name="chevron" size={15} /></button></div>
                  <div className="chart-total"><strong>{money(balance)}</strong><span className="chart-caption"><span className="legend-dot income-dot" /> Ingresos <span className="legend-dot expense-dot" /> Egresos</span></div>
                  <div className="chart">
                    <div className="chart-y-labels"><span>S/ 2k</span><span>S/ 1.5k</span><span>S/ 1k</span><span>S/ 500</span><span>S/ 0</span></div>
                    <div className="chart-plot">
                      <div className="grid-lines"><i /><i /><i /><i /><i /></div>
                      <svg viewBox="0 0 620 180" preserveAspectRatio="none" role="img" aria-label="Gráfico de ingresos y egresos">
                        <defs><linearGradient id="area-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#8975dc" stopOpacity=".19" /><stop offset="100%" stopColor="#8975dc" stopOpacity="0" /></linearGradient></defs>
                        <path d="M0 128 C45 119 48 109 88 113 S146 138 177 102 S230 85 265 96 S317 64 354 79 S410 48 443 69 S500 88 531 47 S582 55 620 30 V180 H0Z" fill="url(#area-fill)" />
                        <path d="M0 128 C45 119 48 109 88 113 S146 138 177 102 S230 85 265 96 S317 64 354 79 S410 48 443 69 S500 88 531 47 S582 55 620 30" fill="none" stroke="#8874d7" strokeWidth="3" vectorEffect="non-scaling-stroke" />
                        <path d="M0 154 C46 147 57 157 88 144 S145 151 177 138 S232 150 265 130 S320 136 354 118 S408 132 443 111 S501 127 531 105 S582 116 620 92" fill="none" stroke="#a9d8c6" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeDasharray="5 6" />
                      </svg>
                      <div className="chart-x-labels"><span>01 Dic</span><span>05 Dic</span><span>10 Dic</span><span>15 Dic</span><span>20 Dic</span><span>25 Dic</span><span>31 Dic</span></div>
                    </div>
                  </div>
                </article>

                <article className="panel tasks-panel">
                  <div className="panel-heading"><div><h2>Tareas pendientes</h2><p>Lo que necesita tu atención</p></div><button className="text-button" onClick={() => setActiveTab('tasks')}>Ver todas <Icon name="arrow" size={15} /></button></div>
                  <div className="task-preview-list">
                    {data.tasks.filter((task) => task.status !== 'Completada').slice(0, 3).map((task) => (
                      <button key={task.id} className="task-preview" onClick={() => setActiveTab('tasks')}>
                        <span className={`priority-mark priority-${task.priority.toLowerCase()}`} />
                        <span className="task-preview-copy"><strong>{task.title}</strong><span><Icon name="calendar" size={13} /> {prettyDate(task.due)}</span></span>
                        <span className={`priority-label priority-text-${task.priority.toLowerCase()}`}>{task.priority}</span>
                      </button>
                    ))}
                    {pendingTasks === 0 && <div className="empty-small">¡Todo al día! No tienes tareas pendientes.</div>}
                  </div>
                  <button className="add-task-link" onClick={() => { setActiveTab('tasks'); setForm({ area: areas[0], priority: 'Media', due: '2026-12-15', status: 'Pendiente' }); setFormError(''); setModalOpen(true) }}><span><Icon name="plus" size={15} /></span> Agregar una tarea</button>
                </article>

                <article className="panel schedule-panel">
                  <div className="panel-heading"><div><h2>Voluntarios esta semana</h2><p>Horarios del equipo</p></div><button className="text-button" onClick={() => setActiveTab('volunteers')}>Ver equipo <Icon name="arrow" size={15} /></button></div>
                  <div className="week-strip">{weekdays.map((day, index) => <button type="button" key={day} onClick={() => setSelectedDay(day)} className={`week-day ${selectedDay === day ? 'today' : ''}`}><span>{day}</span><strong>{[7, 8, 9, 10, 11, 12][index]}</strong></button>)}</div>
                  <div className="volunteer-schedule-list">
                    {data.volunteers.filter((volunteer) => volunteer.schedule?.some((shift) => shift.day === selectedDay)).slice(0, 3).map((volunteer) => {
                      const shift = volunteer.schedule.find((item) => item.day === selectedDay)
                      return <div key={volunteer.id} className="schedule-person"><div className={`avatar avatar-${volunteer.color}`}>{volunteer.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</div><div className="schedule-person-copy"><strong>{volunteer.name}</strong><span>{volunteer.area}</span></div><span className="schedule-hours"><Icon name="clock" size={14} /> {shift.start}–{shift.end}</span></div>
                    })}
                    {!data.volunteers.some((volunteer) => volunteer.schedule?.some((shift) => shift.day === selectedDay)) && <div className="empty-small">No hay voluntarios programados para {selectedDay}.</div>}
                  </div>
                </article>

                <article className="panel course-panel">
                  <div className="panel-heading"><div><h2>Próximos cursos</h2><p>Sesiones programadas</p></div><button className="text-button" onClick={() => setActiveTab('courses')}>Ver cursos <Icon name="arrow" size={15} /></button></div>
                  <div className="course-preview-list">
                    {data.courses.slice(0, 3).map((course) => <div className="course-preview" key={course.id}><div className="course-date"><strong>{prettyDate(course.date, { day: '2-digit' })}</strong><span>{prettyDate(course.date, { month: 'short' })}</span></div><div className="course-info"><strong>{course.title}</strong><span>{course.time} · {course.frequency === 'Repetitivo' ? 'Cada semana' : 'Solo un día'}</span></div><span className="student-count"><Icon name="users" size={14} /> {course.students}</span></div>)}
                    {data.courses.length === 0 && <div className="empty-small">Todavía no hay cursos programados.</div>}
                  </div>
                </article>
              </section>
            </>
          )}

          {activeTab === 'volunteers' && (
            <section className="panel data-panel">
              <div className="panel-heading"><div><h2>Equipo de voluntarios</h2><p>{data.volunteers.length} personas colaborando en el laboratorio</p></div><span className="section-chip"><span className="live-dot" /> Equipo activo</span></div>
              <div className="schedule-banner"><div className="banner-icon"><Icon name="calendar" size={20} /></div><div><strong>Asistencia por día</strong><p>Selecciona un día para ver quién asiste y en qué horario.</p></div></div>
              <div className="attendance-days" role="group" aria-label="Seleccionar día de asistencia">{weekdays.map((day) => <button type="button" className={selectedDay === day ? 'selected' : ''} key={day} onClick={() => setSelectedDay(day)}>{day}</button>)}</div>
              <div className="selected-day-roster">
                <div className="roster-heading"><strong>Asistencia del {selectedDay}</strong><span>{data.volunteers.filter((person) => person.schedule?.some((shift) => shift.day === selectedDay)).length} voluntarios</span></div>
                {data.volunteers.filter((person) => person.schedule?.some((shift) => shift.day === selectedDay)).map((person) => {
                  const shift = person.schedule.find((item) => item.day === selectedDay)
                  return <div className="roster-person" key={person.id}><div className={`avatar avatar-${person.color}`}>{person.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</div><div className="roster-person-copy"><strong>{person.name}</strong><span>{person.area}</span></div><span className="roster-time"><Icon name="clock" size={15} /> {shift.start}–{shift.end}</span></div>
                })}
                {!data.volunteers.some((person) => person.schedule?.some((shift) => shift.day === selectedDay)) && <p className="empty-roster">No hay voluntarios programados para este día.</p>}
              </div>
              {data.volunteers.length ? <div className="table-wrap"><table><thead><tr><th>Voluntario</th><th>Área</th><th>Horario semanal</th><th /></tr></thead><tbody>{data.volunteers.map((person) => <tr key={person.id}><td><div className="table-person"><div className={`avatar avatar-${person.color}`}>{person.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</div><strong>{person.name}</strong></div></td><td><span className="area-pill">{person.area}</span></td><td><div className="day-pills schedule-pills">{person.schedule.map((shift) => <span key={shift.day}>{shift.day} · {shift.start}–{shift.end}</span>)}</div></td><td><div className="record-actions"><button className="icon-button" aria-label={`Editar a ${person.name}`} onClick={() => openEditModal('volunteers', person)}><Icon name="pencil" size={16} /></button><button className="icon-button delete-button" aria-label={`Eliminar a ${person.name}`} onClick={() => removeRecord('volunteers', person.id)}><Icon name="trash" size={17} /></button></div></td></tr>)}</tbody></table></div> : <EmptyState title="Aún no hay voluntarios" text="Agrega a tu primer voluntario para organizar sus horarios." />}
            </section>
          )}

          {activeTab === 'courses' && (
            <section className="panel data-panel">
              <div className="panel-heading"><div><h2>Cursos dictados</h2><p>Programa y controla las sesiones del laboratorio.</p></div><button className="select-button" onClick={() => setFilter(filter === 'Todas' ? 'Próximos' : 'Todas')}>{filter} <Icon name="chevron" size={15} /></button></div>
              <div className="course-cards">
                {data.courses.filter((course) => filter !== 'Próximos' || course.date >= '2026-12-08').map((course, index) => <article className="course-card" key={course.id}><div className={`course-card-art art-${index % 3}`}><span className="course-art-icon"><Icon name="book" size={25} /></span><span className="course-status">Programado</span></div><div className="course-card-body"><span className="course-kicker">CURSO DE LABORATORIO</span><h3>{course.title}</h3><p className="instructor-line"><span className="avatar avatar-lilac mini-avatar">{course.instructor.split(' ').slice(-2).map((part) => part[0]).join('')}</span>{course.instructor}</p><div className="course-card-footer"><span><Icon name="calendar" size={15} /> {prettyDate(course.date, { day: 'numeric', month: 'short', year: 'numeric' })}</span><span><Icon name="clock" size={15} /> {course.time}</span><span className="frequency-line"><Icon name="repeat" size={15} /> {course.frequency === 'Repetitivo' ? 'Cada semana' : 'Solo un día'}</span><span><Icon name="users" size={15} /> {course.students} alumnos</span></div><div className="record-actions course-record-actions"><button className="icon-button" aria-label={`Editar ${course.title}`} onClick={() => openEditModal('courses', course)}><Icon name="pencil" size={16} /></button><button className="icon-button delete-button" aria-label={`Eliminar ${course.title}`} onClick={() => removeRecord('courses', course.id)}><Icon name="trash" size={16} /></button></div></div></article>)}
                {!data.courses.length && <EmptyState title="Sin cursos programados" text="Agrega un curso para comenzar a organizar tus sesiones." />}
              </div>
            </section>
          )}

          {activeTab === 'tasks' && (
            <section className="panel data-panel">
              <div className="panel-heading"><div><h2>Lista de tareas</h2><p>{pendingTasks} pendientes · {data.tasks.length - pendingTasks} completadas</p></div><div className="filter-tabs">{['Todas', 'Pendiente', 'En progreso', 'Completada'].map((option) => <button key={option} className={filter === option ? 'selected' : ''} onClick={() => setFilter(option)}>{option}</button>)}</div></div>
              <div className="task-list">
                {data.tasks.filter((task) => filter === 'Todas' || task.status === filter).map((task) => <div className={`task-row ${task.status === 'Completada' ? 'task-done' : ''}`} key={task.id}><button className={`task-check ${task.status === 'Completada' ? 'checked' : ''}`} onClick={() => toggleTask(task.id)} aria-label={task.status === 'Completada' ? 'Marcar como pendiente' : 'Completar tarea'}>{task.status === 'Completada' && '✓'}</button><div className="task-title-area"><strong>{task.title}</strong><span><Icon name="calendar" size={14} /> Fecha límite: {prettyDate(task.due, { day: 'numeric', month: 'long' })}</span></div><span className="area-pill">{task.area}</span><span className={`priority-badge badge-${task.priority.toLowerCase()}`}><i /> Prioridad {task.priority.toLowerCase()}</span><span className={`status-badge status-${task.status.toLowerCase().replace(' ', '-')}`}>{task.status}</span><div className="record-actions"><button className="icon-button" aria-label={`Editar tarea ${task.title}`} onClick={() => openEditModal('tasks', task)}><Icon name="pencil" size={16} /></button><button className="icon-button delete-button" aria-label={`Eliminar tarea ${task.title}`} onClick={() => removeRecord('tasks', task.id)}><Icon name="trash" size={17} /></button></div></div>)}
                {!data.tasks.filter((task) => filter === 'Todas' || task.status === filter).length && <EmptyState title="No hay tareas en esta lista" text="Puedes agregar una tarea nueva cuando lo necesites." />}
              </div>
            </section>
          )}

          {activeTab === 'finances' && (
            <>
              <section className="finance-summary">
                <article className="finance-card balance-card"><div className="finance-label"><span>Balance total</span><span className="finance-symbol"><Icon name="wallet" size={18} /></span></div><strong>{money(balance)}</strong><p>Ingresos menos egresos registrados</p><div className="balance-decoration"><span /><span /><span /><span /><span /><span /><span /></div></article>
                <article className="finance-card"><div className="finance-label"><span>Ingresos</span><span className="finance-symbol income-symbol"><Icon name="down" size={18} /></span></div><strong className="income-amount">{money(income)}</strong><p className="finance-helper"><span className="live-dot" /> Total acumulado</p></article>
                <article className="finance-card"><div className="finance-label"><span>Egresos</span><span className="finance-symbol expense-symbol"><Icon name="up" size={18} /></span></div><strong className="expense-amount">{money(expenses)}</strong><p className="finance-helper">Gastos del laboratorio</p></article>
              </section>
              <section className="panel data-panel transactions-panel"><div className="panel-heading"><div><h2>Movimientos recientes</h2><p>Registro de ingresos y egresos</p></div><button className="select-button" onClick={() => setFilter(filter === 'Todas' ? 'Ingreso' : filter === 'Ingreso' ? 'Egreso' : 'Todas')}>{filter === 'Todas' ? 'Todos los movimientos' : filter} <Icon name="chevron" size={15} /></button></div>
                {data.transactions.length ? <div className="table-wrap"><table><thead><tr><th>Movimiento</th><th>Categoría</th><th>Fecha</th><th>Tipo</th><th className="amount-column">Monto</th><th /></tr></thead><tbody>{data.transactions.filter((item) => filter === 'Todas' || item.type === filter).map((item) => <tr key={item.id}><td><div className="transaction-title"><span className={`transaction-icon ${item.type === 'Ingreso' ? 'transaction-income' : 'transaction-expense'}`}><Icon name={item.type === 'Ingreso' ? 'down' : 'up'} size={17} /></span><strong>{item.description}</strong></div></td><td>{item.category}</td><td>{prettyDate(item.date, { day: 'numeric', month: 'short', year: 'numeric' })}</td><td><span className={`type-pill ${item.type === 'Ingreso' ? 'type-income' : 'type-expense'}`}>{item.type}</span></td><td className={`amount-column ${item.type === 'Ingreso' ? 'income-amount' : 'expense-amount'}`}>{item.type === 'Ingreso' ? '+' : '−'}{money(item.amount)}</td><td><div className="record-actions"><button className="icon-button" aria-label={`Editar movimiento ${item.description}`} onClick={() => openEditModal('finances', item)}><Icon name="pencil" size={16} /></button><button className="icon-button delete-button" aria-label={`Eliminar movimiento ${item.description}`} onClick={() => removeRecord('transactions', item.id)}><Icon name="trash" size={17} /></button></div></td></tr>)}</tbody></table></div> : <EmptyState title="No hay movimientos registrados" text="Agrega ingresos o egresos para llevar el balance." />}</section>
            </>
          )}

          {activeTab === 'qrs' && (
            <section className="qr-grid" aria-label="Códigos QR">
              <article className="qr-card">
                <h2>Yape</h2>
                <img src="/qr-yape.jpeg" alt="Código QR de Yape" />
              </article>
              <article className="qr-card">
                <h2>Otro código QR</h2>
                <img src="/qr-laboratorio.png" alt="Segundo código QR" />
              </article>
            </section>
          )}
        </div>
      </main>

      <nav className="mobile-nav" aria-label="Navegación móvil">{tabs.map((tab) => <button key={tab.id} className={activeTab === tab.id ? 'active' : ''} onClick={() => { setActiveTab(tab.id); setFilter('Todas') }}><Icon name={tab.icon} size={20} /><span>{tab.label}</span></button>)}</nav>

      {modalOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false) }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><div><span className="modal-kicker">SNOOPYLAB · {editingRecord ? 'EDITAR REGISTRO' : 'NUEVO REGISTRO'}</span><h2 id="modal-title">{editingRecord ? 'Editar' : 'Agregar'} {activeTab === 'finances' ? 'movimiento' : activeTab === 'volunteers' ? 'voluntario' : activeTab === 'courses' ? 'curso' : 'tarea'}</h2></div><button className="icon-button" onClick={() => setModalOpen(false)} aria-label="Cerrar"><Icon name="close" /></button></div>
        <form onSubmit={saveRecord}>
          {activeTab === 'volunteers' && <>
            <label>Nombre completo<input required autoFocus value={form.name || ''} onChange={(event) => updateForm('name', event.target.value)} placeholder="Ej. Camila Torres" /></label>
            <label>Área<select required value={form.area || ''} onChange={(event) => updateForm('area', event.target.value)}><option value="" disabled>Selecciona un área</option>{areas.map((area) => <option key={area}>{area}</option>)}</select></label>
            <fieldset className="days-field"><legend>Días y horarios de asistencia</legend><div className="day-select">{weekdays.map((day) => <button type="button" className={form.schedule?.some((item) => item.day === day) ? 'chosen' : ''} key={day} onClick={() => toggleDay(day)}>{day}</button>)}</div>
              <div className="volunteer-days-control">{(form.schedule || []).map((shift) => <div className="volunteer-day-row" key={shift.day}><strong>{shift.day}</strong><label>Inicio<input required aria-label={`Hora de inicio ${shift.day}`} type="time" value={shift.start} onChange={(event) => updateSchedule(shift.day, 'start', event.target.value)} /></label><label>Fin<input required aria-label={`Hora de fin ${shift.day}`} type="time" value={shift.end} onChange={(event) => updateSchedule(shift.day, 'end', event.target.value)} /></label></div>)}</div>
            </fieldset>
          </>}
          {activeTab === 'courses' && <><label>Nombre del curso<input required autoFocus value={form.title || ''} onChange={(event) => updateForm('title', event.target.value)} placeholder="Ej. Técnicas de microscopía" /></label><label>Instructor/a<input required value={form.instructor || ''} onChange={(event) => updateForm('instructor', event.target.value)} placeholder="Nombre del instructor" /></label><div className="form-two-col"><label>Fecha<input required type="date" value={form.date || ''} onChange={(event) => updateForm('date', event.target.value)} /></label><label>Horario<input required type="time" value={form.time || ''} onChange={(event) => updateForm('time', event.target.value)} /></label></div><label>Frecuencia<select required value={form.frequency || 'Solo un día'} onChange={(event) => updateForm('frequency', event.target.value)}><option>Solo un día</option><option>Repetitivo</option></select></label>{form.frequency === 'Repetitivo' && <p className="field-note">Se repetirá cada semana en el mismo día y horario.</p>}<label>Cantidad de alumnos<input required type="number" min="1" value={form.students || ''} onChange={(event) => updateForm('students', event.target.value)} /></label></>}
          {activeTab === 'tasks' && <><label>Nombre de la tarea<input required autoFocus value={form.title || ''} onChange={(event) => updateForm('title', event.target.value)} placeholder="¿Qué hay que hacer?" /></label><label>Área<select required value={form.area || ''} onChange={(event) => updateForm('area', event.target.value)}><option value="" disabled>Selecciona un área</option>{areas.map((area) => <option key={area}>{area}</option>)}</select></label><div className="form-two-col"><label>Prioridad<select value={form.priority || 'Media'} onChange={(event) => updateForm('priority', event.target.value)}><option>Alta</option><option>Media</option><option>Baja</option></select></label><label>Estado<select value={form.status || 'Pendiente'} onChange={(event) => updateForm('status', event.target.value)}><option>Pendiente</option><option>En progreso</option><option>Completada</option></select></label></div><label>Fecha límite<input required type="date" value={form.due || ''} onChange={(event) => updateForm('due', event.target.value)} /></label></>}
          {activeTab === 'finances' && <><label>Descripción<input required autoFocus value={form.description || ''} onChange={(event) => updateForm('description', event.target.value)} placeholder="Ej. Compra de materiales" /></label><div className="form-two-col"><label>Tipo<select value={form.type || 'Ingreso'} onChange={(event) => updateForm('type', event.target.value)}><option>Ingreso</option><option>Egreso</option></select></label><label>Monto (S/)<input required type="number" min="1" step="0.01" value={form.amount || ''} onChange={(event) => updateForm('amount', event.target.value)} placeholder="0.00" /></label></div><div className="form-two-col"><label>Categoría<select value={form.category || 'Cursos'} onChange={(event) => updateForm('category', event.target.value)}><option>Cursos</option><option>Insumos</option><option>Operación</option><option>Donaciones</option><option>Otro</option></select></label><label>Fecha<input required type="date" value={form.date || ''} onChange={(event) => updateForm('date', event.target.value)} /></label></div></>}
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setModalOpen(false)}>Cancelar</button><button type="submit" className="primary-button"><Icon name="plus" size={17} /> {editingRecord ? 'Guardar cambios' : 'Guardar registro'}</button></div>
        </form></section></div>}
    </div>
  )
}

function EmptyState({ title, text }) {
  return <div className="empty-state"><span className="empty-icon"><Icon name="flask" size={23} /></span><strong>{title}</strong><p>{text}</p></div>
}

export default App
