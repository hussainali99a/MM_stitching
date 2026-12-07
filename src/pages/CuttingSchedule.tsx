import { useMemo, useState } from 'react'
import { AlertTriangle, CalendarDays, CheckCircle2, Clock3, Scissors } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { cuttingDateForDelivery, formatDate, kolkataToday } from '../utils/dates'
import { compareCuttingPriority, cuttingTaskState, type CuttingTaskState } from '../utils/cutting'
import { updateCuttingTask } from '../services/supabase/adminApi'

type ScheduleFilter = 'All' | 'Overdue' | 'Today' | 'Upcoming' | 'Completed'
const scheduleFilters: ScheduleFilter[] = ['All', 'Overdue', 'Today', 'Upcoming', 'Completed']

export default function CuttingSchedule() {
  const { customers, orders, refreshData } = useApp()
  const today = kolkataToday()
  const [filter, setFilter] = useState<ScheduleFilter>('All')
  const [selectedDate, setSelectedDate] = useState('')
  const [error, setError] = useState('')

  const tasks = useMemo(() => orders.flatMap((order) => order.garments.map((garment) => {
    const customer = customers.find((item) => item.id === order.customerId)
    const cuttingDate = cuttingDateForDelivery(order.deliveryDate)
    const state: CuttingTaskState = cuttingTaskState(cuttingDate, garment.cuttingStatus, today)
    return {
      order,
      garment,
      cuttingDate,
      state,
      customerName: customer ? `${customer.firstName} ${customer.surname}` : 'Unknown customer',
      mobile: customer?.mobile || '—',
    }
  })).filter((task) => task.order.status !== 'Cancelled'), [orders, customers, today])

  const counts = {
    Overdue: tasks.filter((task) => task.state === 'Overdue').length,
    Today: tasks.filter((task) => task.state === 'Today').length,
    Upcoming: tasks.filter((task) => task.state === 'Upcoming').length,
    Completed: tasks.filter((task) => task.state === 'Completed').length,
  }

  const visible = tasks.filter((task) => {
    const matchesFilter = filter === 'All' || task.state === filter
    return matchesFilter && (!selectedDate || task.cuttingDate === selectedDate)
  }).sort((a, b) => compareCuttingPriority(
    { ...a, bookingDate: a.order.bookingDate, slipNumber: a.order.slipNumber },
    { ...b, bookingDate: b.order.bookingDate, slipNumber: b.order.slipNumber },
  ))

  async function toggle(garmentId: string, completed: boolean) {
    setError('')
    try {
      await updateCuttingTask(garmentId, completed)
      await refreshData()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update cutting status.')
    }
  }

  const cards = [
    { label: 'Overdue pending', value: counts.Overdue, icon: AlertTriangle, tone: 'red' },
    { label: "Today's cutting", value: counts.Today, icon: CalendarDays, tone: 'amber' },
    { label: 'Upcoming', value: counts.Upcoming, icon: Clock3, tone: 'blue' },
    { label: 'Completed history', value: counts.Completed, icon: CheckCircle2, tone: 'green' },
  ]

  return (
    <div className="page cutting-page">
      <div className="page-heading"><div><span className="eyebrow">Workshop</span><h2>Daily Cutting Schedule</h2><p className="page-subtitle">Prioritized by due date. Cutting date is delivery date minus 3 calendar days.</p></div><div className="date-filter"><CalendarDays size={17} /><input aria-label="Filter cutting date" type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} /></div></div>
      <section className="summary-grid cutting-summary" aria-label="Cutting task counts">{cards.map(({ label, value, icon: Icon, tone }) => <article className="summary-card" key={label}><div className={`summary-icon ${tone}`}><Icon size={19} /></div><div><span>{label}</span><strong>{value}</strong></div></article>)}</section>
      <section className="panel">
        {error && <div className="alert error" role="alert">{error}</div>}
        <div className="filter-row cutting-filters" role="group" aria-label="Filter cutting tasks">
          {scheduleFilters.map((item) => <button key={item} type="button" className={`option ${filter === item ? 'active' : ''}`} onClick={() => setFilter(item)}>{item}{item !== 'All' ? ` (${counts[item as keyof typeof counts]})` : ` (${tasks.length})`}</button>)}
          {selectedDate && <button className="text-button" type="button" onClick={() => setSelectedDate('')}>Clear date</button>}
        </div>
        <div className="table-wrap"><table className="cutting-table"><thead><tr><th>Done</th><th>Priority</th><th>Customer</th><th>Mobile</th><th>Slip</th><th>Garment</th><th>Delivery</th><th>Cutting date</th></tr></thead><tbody>
          {visible.map((task) => <tr key={`${task.order.id}-${task.garment.id}`} className={task.state === 'Overdue' ? 'cutting-overdue' : ''}>
            <td><input type="checkbox" checked={task.garment.cuttingStatus === 'Completed'} onChange={(event) => { void toggle(task.garment.id, event.target.checked) }} aria-label={`Mark ${task.garment.name} ${task.order.slipNumber} cutting complete`} /></td>
            <td><span className={`status ${task.state === 'Overdue' ? 'red' : task.state === 'Today' ? 'amber' : task.state === 'Completed' ? 'green' : 'gray'}`}>{task.state === 'Today' ? "Today's pending" : task.state}</span></td>
            <td><strong>{task.customerName}</strong></td><td>{task.mobile}</td><td><strong>{task.order.slipNumber}</strong></td><td>{task.garment.name} × {task.garment.quantity}</td><td>{formatDate(task.order.deliveryDate)}</td><td>{formatDate(task.cuttingDate)}</td>
          </tr>)}
        </tbody></table></div>
        {visible.length === 0 && <div className="empty-state"><Scissors size={28} /><h3>No cutting tasks match</h3><p>Tasks stay in this schedule until marked complete. Try another filter or date.</p></div>}
      </section>
    </div>
  )
}
