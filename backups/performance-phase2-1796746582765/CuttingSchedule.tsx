import { useMemo, useState } from 'react'
import { CalendarDays, CheckCircle2, AlertTriangle, Clock3, Scissors } from 'lucide-react'
import { useApp } from '../context/appContext'
import { formatDate, kolkataToday } from '../utils/dates'

export default function CuttingSchedule() {
  const { customers, orders, updateCuttingStatus } = useApp()
  const [date, setDate] = useState(kolkataToday())
  const [saveError, setSaveError] = useState('')
  const today = kolkataToday()
  const tasks = useMemo(() => orders.flatMap((order) => order.garments.map((garment) => {
    const customer = customers.find((item) => item.id === order.customerId)
    return { order, garment, customerName: customer ? `${customer.firstName} ${customer.surname}` : 'Unknown', mobile: customer?.mobile || '—' }
  })).filter((task) => !['Cancelled', 'Delivered'].includes(task.order.status)), [orders, customers])
  const visible = tasks.filter((task) => !date || task.order.cuttingDate === date).sort((a, b) => a.order.cuttingDate.localeCompare(b.order.cuttingDate))
  const scheduledToday = tasks.filter((task) => task.order.cuttingDate === today && task.garment.cuttingStatus === 'Pending').length
  const pending = tasks.filter((task) => task.garment.cuttingStatus === 'Pending').length
  const overdue = tasks.filter((task) => task.order.cuttingDate < today && task.garment.cuttingStatus === 'Pending').length
  const completed = tasks.filter((task) => task.garment.cuttingStatus === 'Completed').length
  const upcoming = tasks.filter((task) => task.order.cuttingDate > today).length

  async function toggle(orderId: string, garmentId: string, completedValue: boolean) {
    setSaveError('')
    try {
      await updateCuttingStatus(orderId, garmentId, completedValue ? 'Completed' : 'Pending')
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Cutting status could not be updated.')
    }
  }

  const cards = [
    { label: "Today's Scheduled", value: scheduledToday, icon: CalendarDays, tone: 'blue' },
    { label: 'Pending Cutting', value: pending, icon: Clock3, tone: 'amber' },
    { label: 'Overdue Cutting', value: overdue, icon: AlertTriangle, tone: 'red' },
    { label: 'Completed Cutting', value: completed, icon: CheckCircle2, tone: 'green' },
    { label: 'Upcoming Cutting', value: upcoming, icon: Scissors, tone: 'gold' },
  ]

  return (
    <div className="page">
      <div className="page-heading"><div><span className="eyebrow">Workshop</span><h2>Daily Cutting Schedule</h2></div><div className="date-filter"><CalendarDays size={17} /><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div></div>
      <section className="summary-grid five">{cards.map(({ label, value, icon: Icon, tone }) => <article className="summary-card" key={label}><div className={`summary-icon ${tone}`}><Icon size={19} /></div><div><span>{label}</span><strong>{value}</strong></div></article>)}</section>
      <section className="panel">
        {saveError && <div className="alert error" role="alert">{saveError}</div>}
        <div className="table-wrap"><table><thead><tr><th>Complete</th><th>Customer</th><th>Mobile</th><th>Slip</th><th>Garment</th><th>Delivery</th><th>Cutting</th><th>Status</th></tr></thead><tbody>{visible.map((task) => {
          const overdueTask = task.order.cuttingDate < today && task.garment.cuttingStatus === 'Pending'
          const todayTask = task.order.cuttingDate === today && task.garment.cuttingStatus === 'Pending'
          const status = task.garment.cuttingStatus === 'Completed' ? 'Completed' : overdueTask ? 'Overdue' : todayTask ? "Today's Pending" : 'Upcoming'
          const tone = task.garment.cuttingStatus === 'Completed' ? 'green' : overdueTask ? 'red' : todayTask ? 'amber' : 'gray'
          return <tr key={task.garment.id}><td><input type="checkbox" checked={task.garment.cuttingStatus === 'Completed'} onChange={(e) => toggle(task.order.id, task.garment.id, e.target.checked)} aria-label={`Complete ${task.garment.name} cutting`} /></td><td><strong>{task.customerName}</strong></td><td>{task.mobile}</td><td>{task.order.slipNumber}</td><td>{task.garment.name}</td><td>{formatDate(task.order.deliveryDate)}</td><td>{formatDate(task.order.cuttingDate)}</td><td><span className={`status ${tone}`}>{status}</span></td></tr>
        })}</tbody></table></div>
        {visible.length === 0 && <div className="empty-state"><CalendarDays size={28} /><h3>No cutting work on this date</h3><p>Try another date or select today.</p></div>}
      </section>
    </div>
  )
}
