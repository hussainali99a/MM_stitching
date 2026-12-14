import { useMemo, useState } from 'react'
import { CalendarDays, CheckCircle2, AlertTriangle, Clock3, Scissors } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/appContext'
import { cuttingDateForDelivery, formatDate, kolkataToday } from '../utils/dates'
import { showToast } from '../utils/toast'

export default function CuttingSchedule() {
  const { customers, orders, settings, updateCuttingStatus, updateCuttingSchedule } = useApp()
  const navigate = useNavigate()
  const today = kolkataToday()
  const [date, setDate] = useState(today)
  const [addOrderId, setAddOrderId] = useState('')
  const [addCuttingDate, setAddCuttingDate] = useState(today)
  const customersById = useMemo(
    () => new Map(customers.map(customer => [customer.id, customer])),
    [customers]
  )

  const [page, setPage] = useState(1)

  const tasks = useMemo(() => orders.flatMap((order) => order.garments.map((garment) => {
    const customer = customersById.get(order.customerId)
    return {
      order,
      garment,
      customerName: customer ? `${customer.firstName} ${customer.surname}` : 'Unknown',
      mobile: customer?.mobile || '—',
      automaticallyScheduled: garment.cuttingScheduled === false && order.cuttingDate <= today,
    }
  })).filter((task) => (
    task.order.status !== 'Cancelled'
    && (task.order.status !== 'Delivered' || task.garment.cuttingStatus === 'Completed')
    && (task.garment.cuttingScheduled !== false || task.order.cuttingDate <= today)
  )), [orders, customersById, today])
  const visible = tasks.filter((task) => !date || task.order.cuttingDate === date).sort((a, b) => a.order.cuttingDate.localeCompare(b.order.cuttingDate))
  const totalPages = Math.max(1, Math.ceil(visible.length / 50))
  const currentPage = Math.min(page, totalPages)
  const visibleRows = visible.slice(
    (currentPage - 1) * 50,
    currentPage * 50
  )
  const addableOrders = useMemo(() => orders.filter((order) => (
    !['Cancelled', 'Delivered'].includes(order.status)
  )).sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate)), [orders])
  const selectedOrder = addableOrders.find((order) => order.id === addOrderId)
  const selectedOrderScheduled = selectedOrder
    ? selectedOrder.cuttingDate <= today || selectedOrder.garments.some((garment) => garment.cuttingScheduled !== false)
    : false

  const dateTasks = tasks.filter((task) => !date || task.order.cuttingDate === date)
  const scheduledForDate = dateTasks.length
  const pending = dateTasks.filter((task) => task.garment.cuttingStatus === 'Pending').length
  const overdue = tasks.filter((task) => task.order.cuttingDate < today && task.garment.cuttingStatus === 'Pending').length
  const completed = dateTasks.filter((task) => task.garment.cuttingStatus === 'Completed').length
  const upcoming = dateTasks.filter((task) => task.order.cuttingDate > today).length

  async function toggle(orderId: string, garmentId: string, completedValue: boolean) {
    try {
      await updateCuttingStatus(orderId, garmentId, completedValue ? 'Completed' : 'Pending')
      showToast(completedValue ? 'Cutting marked as completed.' : 'Cutting returned to pending.')
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Cutting status could not be updated.', 'error')
    }
  }

  async function removeFromSchedule(orderId: string) {
      try {
        const order = orders.find((item) => item.id === orderId)
        if (!order) return
        await updateCuttingSchedule(orderId, false, order.cuttingDate)
        showToast('The order and all its garments were removed from the cutting schedule.')
      } catch (error) {
        showToast(error instanceof Error ? error.message : 'The order could not be removed.', 'error')
      }
  }

  async function addToSchedule() {
      if (!addOrderId || !addCuttingDate) {
        showToast('Select an order and cutting date.', 'error')
        return
      }
      try {
        await updateCuttingSchedule(addOrderId, true, addCuttingDate)
        setDate(addCuttingDate)
        setPage(1)
        setAddOrderId('')
        showToast('Order added to the daily cutting schedule.')
      } catch (error) {
        showToast(error instanceof Error ? error.message : 'The order could not be added.', 'error')
      }
  }

  const cards = [
    { label: date ? 'Scheduled on Date' : 'Scheduled Cutting', value: scheduledForDate, icon: CalendarDays, tone: 'blue' },
    { label: 'Pending Cutting', value: pending, icon: Clock3, tone: 'amber' },
    { label: 'Overdue Cutting', value: overdue, icon: AlertTriangle, tone: 'red' },
    { label: 'Completed Cutting', value: completed, icon: CheckCircle2, tone: 'green' },
    { label: 'Upcoming Cutting', value: upcoming, icon: Scissors, tone: 'gold' },
  ]

  return (
    <div className="page">
      <div className="page-heading"><div><span className="eyebrow">Workshop</span><h2>Daily Cutting Schedule</h2></div><div className="cutting-date-controls"><button type="button" className="secondary" aria-pressed={!date} onClick={() => { setDate(''); setPage(1) }}>All Dates</button><div className="date-filter"><CalendarDays size={17} /><input type="date" aria-label="Filter cutting schedule by date" value={date} onChange={(e) => { setDate(e.target.value); setPage(1) }} /></div></div></div>
      <section className="summary-grid five">{cards.map(({ label, value, icon: Icon, tone }) => <article className="summary-card" key={label}><div className={`summary-icon ${tone}`}><Icon size={19} /></div><div><span>{label}</span><strong>{value}</strong></div></article>)}</section>
      <section className="panel">
        <div className="panel-header cutting-add-heading"><div><span className="eyebrow">Quick update</span><h3>Add or change a cutting day</h3><p>Choose an order, then set its cutting date. For same-day work, choose Today.</p></div></div>
        <div className="filter-row cutting-add-row">
          <select aria-label="Select a customer order" value={addOrderId} onChange={(event) => {
            const orderId = event.target.value
            setAddOrderId(orderId)
            const order = orders.find((item) => item.id === orderId)
            if (order) {
              const alreadyScheduled = order.cuttingDate <= today || order.garments.some((garment) => garment.cuttingScheduled !== false)
              setAddCuttingDate(alreadyScheduled ? order.cuttingDate : cuttingDateForDelivery(order.deliveryDate, settings.defaultCuttingDays))
            }
          }}>
            <option value="">Select customer / order</option>
            {addableOrders.map((order) => {
              const customer = customersById.get(order.customerId)
              const scheduled = order.cuttingDate <= today || order.garments.some((garment) => garment.cuttingScheduled !== false)
              return (
                <option key={order.id} value={order.id}>
                  {order.slipNumber} | {customer ? `${customer.firstName} ${customer.surname}` : 'Customer'} {customer?.mobile ? `(${customer.mobile})` : ''} | Delivery {formatDate(order.deliveryDate)} | {scheduled ? 'Scheduled' : 'Not scheduled'}
                </option>
              )
            })}
          </select>
          <div className="cutting-add-date"><div className="date-filter"><CalendarDays size={17} /><input type="date" aria-label="Set cutting date" value={addCuttingDate} onChange={(event) => setAddCuttingDate(event.target.value)} /></div><button type="button" className={`secondary${addCuttingDate === today ? ' is-today' : ''}`} aria-pressed={addCuttingDate === today} onClick={() => setAddCuttingDate(today)}>Today</button></div>
          <button type="button" className="primary" disabled={!addOrderId} onClick={() => void addToSchedule()}>{selectedOrderScheduled ? 'Update Cutting Day' : 'Add to Cutting'}</button>
        </div>
        <div className="table-wrap"><table><thead><tr><th>Complete</th><th>Customer</th><th>Mobile</th><th>Slip</th><th>Garment</th><th>Delivery</th><th>Cutting</th><th>Status</th><th>Schedule</th></tr></thead><tbody>{visibleRows.map((task) => {
          const overdueTask = task.order.cuttingDate < today && task.garment.cuttingStatus === 'Pending'
          const todayTask = task.order.cuttingDate === today && task.garment.cuttingStatus === 'Pending'
          const status = task.garment.cuttingStatus === 'Completed' ? 'Completed' : overdueTask ? 'Overdue' : todayTask ? "Today's Pending" : 'Upcoming'
          const tone = task.garment.cuttingStatus === 'Completed' ? 'green' : overdueTask ? 'red' : todayTask ? 'amber' : 'gray'
          return <tr key={task.garment.id}><td>{task.garment.cuttingStatus === 'Completed' ? <span className="cutting-complete-mark" aria-label="Cutting completed" title="Cutting completed"><CheckCircle2 size={18} /></span> : <input type="checkbox" onChange={(e) => toggle(task.order.id, task.garment.id, e.target.checked)} aria-label={`Mark ${task.garment.name} cutting as completed`} />}</td><td><button type="button" className="entity-link" onClick={() => navigate(`/customers/${task.order.customerId}`)}>{task.customerName}</button></td><td>{task.mobile}</td><td><button type="button" className="entity-link" onClick={() => navigate(`/orders?slip=${encodeURIComponent(task.order.slipNumber)}`)}>{task.order.slipNumber}</button></td><td>{task.garment.name}</td><td>{formatDate(task.order.deliveryDate)}</td><td>{formatDate(task.order.cuttingDate)}</td><td><span className={`status ${tone}`}>{status}</span></td><td>{task.automaticallyScheduled ? <span className="cutting-auto-label" title="Automatically included because its cutting date has arrived">Auto-added</span> : <button type="button" className="text-button" title="Remove this order and all its garments from the schedule" onClick={() => void removeFromSchedule(task.order.id)}>Remove order</button>}</td></tr>
        })}</tbody></table></div>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          paddingTop: 16
        }}>
          <span>{visible.length.toLocaleString('en-IN')} cutting tasks</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="secondary"
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}>
              Previous
            </button>
            <span>{currentPage} / {totalPages}</span>
            <button className="secondary"
              disabled={currentPage >= totalPages}
              onClick={() => setPage(currentPage + 1)}>
              Next
            </button>
          </div>
        </div>
        {visible.length === 0 && <div className="empty-state"><CalendarDays size={28} /><h3>{date ? 'No cutting work on this date' : 'No cutting work scheduled'}</h3><p>{date ? 'Choose All Dates or select another date.' : 'New orders will appear here on their scheduled cutting date.'}</p></div>}
      </section>
    </div>
  )
}
