import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Pencil, Plus, RotateCcw, Eye } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { formatDate } from '../utils/dates'

export default function CustomerProfile() {
  const { customerId } = useParams()
  const navigate = useNavigate()
  const { customers, orders, measurementVersions } = useApp()
  const customer = customers.find((item) => item.id === customerId)
  if (!customer) return <div className="page"><div className="empty-state"><h3>Customer not found</h3><button className="secondary" onClick={() => navigate('/customers')}>Back to customers</button></div></div>
  const customerOrders = orders.filter((order) => order.customerId === customer.id)

  return (
    <div className="page">
      <button className="back-button" onClick={() => navigate('/customers')}><ArrowLeft size={17} />Back to Customers</button>
      <section className="profile-header"><div className="profile-avatar">{customer.firstName.charAt(0)}{customer.surname.charAt(0)}</div><div><h2>{customer.firstName} {customer.surname}</h2><p>{customer.mobile} · {customer.address || 'Address not recorded'}</p></div><div className="heading-actions"><button className="secondary"><Pencil size={17} />Edit Customer</button><button className="primary" onClick={() => navigate(`/booking?customer=${customer.id}`)}><Plus size={17} />Create New Booking</button></div></section>
      <div className="profile-stats"><div><span>Total Orders</span><strong>{customerOrders.length}</strong></div><div><span>Total Spent</span><strong>₹{customerOrders.reduce((sum, order) => sum + order.payment.total, 0).toLocaleString('en-IN')}</strong></div><div><span>Outstanding</span><strong>₹{customerOrders.reduce((sum, order) => sum + order.payment.balance, 0).toLocaleString('en-IN')}</strong></div></div>
      <section className="panel"><div className="panel-header"><div><span className="eyebrow">History</span><h3>Previous Orders</h3></div></div><div className="table-wrap"><table><thead><tr><th>Slip</th><th>Garments</th><th>Booking</th><th>Delivery</th><th>Fitting</th><th>Instructions</th><th>Actions</th></tr></thead><tbody>{customerOrders.map((order) => <tr key={order.id}><td><strong>{order.slipNumber}</strong></td><td>{order.garments.map((garment) => garment.name).join(', ')}</td><td>{formatDate(order.bookingDate)}</td><td>{formatDate(order.deliveryDate)}</td><td>{order.garments.map((garment) => garment.fitting).join(', ')}</td><td>{order.garments.map((garment) => garment.instructions || '—').join('; ')}</td>      <td><div className="action-buttons"><button className="icon-button" title="View previous order"><Eye size={16} /></button><button className="text-button" onClick={() => navigate(`/booking?customer=${customer.id}&reuse=1`)}><RotateCcw size={14} />Reuse Measurements</button></div></td></tr>)}</tbody></table></div></section>
      <section className="panel"><div className="panel-header"><div><span className="eyebrow">Versions</span><h3>Measurement History</h3></div></div>{measurementVersions.length ? measurementVersions.map((version) => <div className="history-row" key={version.id}><div><strong>{version.garmentName}</strong><span>{version.mode} · {version.unit} · {formatDate(version.createdAt)}</span></div><button className="text-button" onClick={() => navigate(`/booking?customer=${customer.id}`)}>Reuse</button></div>) : <div className="empty-inline">No independent measurement versions recorded yet.</div>}</section>
    </div>
  )
}
