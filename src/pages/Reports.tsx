import { printBusinessReport } from '../utils/reportPrint'
import { useEffect, useState, type FormEvent } from 'react'
import { useApp } from '../context/appContext'
import { getSupabaseClient } from '../lib/supabase'
import { kolkataToday } from '../utils/dates'
import './Reports.css'

type Booking = {id:string; customer_id:string; booking_date:string; status:string; total_amount:number}
type Invoice = {booking_id:string; balance_amount:number | null; discount_amount:number}
type Payment = {id:string; amount:number; received_at:string; payment_method:string}
type Expense = {id:string; description:string; category:string; amount:number; expense_date:string}
type Data = {bookings:Booking[]; invoices:Invoice[]; payments:Payment[]; expenses:Expense[]}
const money = (n:number) => n.toLocaleString('en-IN',{style:'currency',currency:'INR'})
const sum = <T,>(rows:T[], value:(row:T)=>number) => rows.reduce((n,row)=>n+Math.round(value(row)*100),0)/100
async function pages<T>(fetchPage:(from:number,to:number)=>PromiseLike<{data:T[]|null;error:{message:string}|null}>):Promise<T[]> {
  const rows:T[]=[]
  for(let from=0;;from+=500){const result=await fetchPage(from,from+499);if(result.error)throw new Error(result.error.message);const batch=result.data??[];rows.push(...batch);if(batch.length<500)return rows}
}
function totals(data:Data,start:string,end:string){
 const bookings=data.bookings.filter(b=>b.booking_date>=start&&b.booking_date<end&&b.status!=='Cancelled')
 const ids=new Set(bookings.map(b=>b.id));const invoices=data.invoices.filter(i=>ids.has(i.booking_id))
 const payments=data.payments.filter(p=>{const d=new Date(p.received_at).toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});return d>=start&&d<end})
 const expenses=data.expenses.filter(e=>e.expense_date>=start&&e.expense_date<end)
 const collected=sum(payments,p=>p.amount), spent=sum(expenses,e=>e.amount)
 return {customers:new Set(bookings.map(b=>b.customer_id)).size,bookings:bookings.length,value:sum(bookings,b=>b.total_amount),collected,discount:sum(invoices,i=>i.discount_amount),outstanding:sum(invoices,i=>i.balance_amount ?? 0),spent,net:collected-spent}
}
export default function Reports(){
 const {shopId,shopRole,refreshVersion}=useApp();const today=kolkataToday();const [year,setYear]=useState(Number(today.slice(0,4)));const [month,setMonth]=useState(today.slice(5,7));const [mode,setMode]=useState('month');const [customStart,setCustomStart]=useState(today);const [customEnd,setCustomEnd]=useState(today)
 const [data,setData]=useState<Data|null>(null);const [error,setError]=useState('');const [revision,setRevision]=useState(0);const [busy,setBusy]=useState(false);const [editing,setEditing]=useState<string|null>(null);const [description,setDescription]=useState('');const [category,setCategory]=useState('Materials');const [amount,setAmount]=useState('');const [date,setDate]=useState(today)
 const start=mode==='custom'?customStart:mode==='year'?`${year}-01-01`:`${year}-${month}-01`
 const end=mode==='custom'?(customEnd?new Date(Date.parse(customEnd+'T00:00:00Z')+86400000).toISOString().slice(0,10):''):mode==='year'?`${year+1}-01-01`:new Date(Date.UTC(year,Number(month),1)).toISOString().slice(0,10)
 const valid=Boolean(start&&end&&start<end)
 useEffect(()=>{if(!shopId||shopRole!=='owner'||!valid)return;let cancelled=false;const c=getSupabaseClient();async function load(){try{const [bookings,payments,expenses]=await Promise.all([
 pages<Booking>((a,b)=>c.from('bookings').select('id,customer_id,booking_date,status,total_amount').eq('shop_id',shopId!).gte('booking_date',start).lt('booking_date',end).order('id').range(a,b)),
 pages<Payment>((a,b)=>c.from('payments').select('id,amount,received_at,payment_method').eq('shop_id',shopId!).gte('received_at',start+'T00:00:00+05:30').lt('received_at',end+'T00:00:00+05:30').order('id').range(a,b)),
 pages<Expense>((a,b)=>c.from('expenses').select('id,description,category,amount,expense_date').eq('shop_id',shopId!).gte('expense_date',start).lt('expense_date',end).order('id').range(a,b)) ]);const invoices:Invoice[]=[];for(let i=0;i<bookings.length;i+=100){const ids=bookings.slice(i,i+100).map(b=>b.id);invoices.push(...await pages<Invoice>((a,b)=>c.from('invoices').select('booking_id,balance_amount,discount_amount').eq('shop_id',shopId!).in('booking_id',ids).order('id').range(a,b)))}if(!cancelled){setData({bookings,payments,expenses,invoices});setError('')}}catch(e){if(!cancelled)setError(e instanceof Error?e.message:String(e))}}void load();return()=>{cancelled=true}},[shopId,shopRole,start,end,valid,revision,refreshVersion])
 function change(fn:()=>void){setData(null);setError('');fn()}
 function reset(){setEditing(null);setDescription('');setAmount('');setCategory('Materials');setDate(today)}
 async function save(e:FormEvent){e.preventDefault();if(!shopId||busy)return;setBusy(true);try{const c=getSupabaseClient();const payload={shop_id:shopId,description:description.trim(),category:category.trim(),amount:Number(amount),expense_date:date};if(!payload.description||!payload.category||!Number.isFinite(payload.amount)||payload.amount<=0)throw new Error('Enter valid expense details.');const result=editing?await c.from('expenses').update(payload).eq('shop_id',shopId).eq('id',editing).select('id').single():await c.from('expenses').insert(payload).select('id').single();if(result.error)throw result.error;reset();change(()=>setRevision(v=>v+1))}catch(e){setError(e instanceof Error?e.message:JSON.stringify(e))}finally{setBusy(false)}}
 async function remove(id:string){if(!shopId||busy||!window.confirm('Delete this expense?'))return;setBusy(true);try{const r=await getSupabaseClient().from('expenses').delete().eq('shop_id',shopId).eq('id',id).select('id').single();if(r.error)throw r.error;reset();change(()=>setRevision(v=>v+1))}catch(e){setError(e instanceof Error?e.message:JSON.stringify(e))}finally{setBusy(false)}}
 if(shopRole!=='owner')return <div className="page">Reports are available to the owner only.</div>
 const t=data?totals(data,start,end):null
 const breakdown=data&&mode==='year'?Array.from({length:12},(_,i)=>({label:new Date(Date.UTC(year,i,1)).toLocaleString('en',{month:'long',timeZone:'UTC'}),...totals(data,new Date(Date.UTC(year,i,1)).toISOString().slice(0,10),new Date(Date.UTC(year,i+1,1)).toISOString().slice(0,10))})):[]

function printReport() {
  if (!data || !t || error || busy || !valid) return

  const lastDate = new Date(
    Date.parse(end + 'T00:00:00Z') - 86400000
  ).toISOString().slice(0, 10)

  printBusinessReport(
    start + ' to ' + lastDate,
    [
      {
        title: 'Financial summary',
        headers: ['Description', 'Value'],
        rows: [
          ['Total customers', t.customers],
          ['Total bookings', t.bookings],
          ['Order value', money(t.value)],
          ['Collected payments', money(t.collected)],
          ['Discount', money(t.discount)],
          ['Outstanding balance', money(t.outstanding)],
          ['Business expenses', money(t.spent)],
          ['Net cash earnings', money(t.net)],
        ],
      },
      ...(breakdown.length ? [{
        title: 'Monthly breakdown',
        headers: [
          'Month', 'Bookings', 'Order value',
          'Collected', 'Expenses', 'Net cash',
          'Outstanding'
        ],
        rows: [
          ...breakdown.map(b => [
            b.label, b.bookings, money(b.value),
            money(b.collected), money(b.spent),
            money(b.net), money(b.outstanding)
          ]),
          [
            'Total', t.bookings, money(t.value),
            money(t.collected), money(t.spent),
            money(t.net), money(t.outstanding)
          ]
        ],
      }] : []),
      {
        title: 'Expense details',
        headers: [
          'Date', 'Description', 'Category', 'Amount'
        ],
        rows: data.expenses.map(e => [
          e.expense_date,
          e.description,
          e.category,
          money(e.amount)
        ]),
      },
      {
        title: 'Payment details',
        headers: ['Received date', 'Payment method', 'Amount'],
        rows: data.payments.map(p => [
          new Date(p.received_at).toLocaleDateString(
            'en-IN', { timeZone: 'Asia/Kolkata' }
          ),
          p.payment_method,
          money(p.amount)
        ]),
      },
    ]
  )
}

 function csv(){if(!data||!t)return;const rows=[['Period','Customers','Bookings','Order value','Collected','Discount','Outstanding','Expenses','Net cash'],[`${start} to before ${end}`,t.customers,t.bookings,t.value,t.collected,t.discount,t.outstanding,t.spent,t.net],...breakdown.map(b=>[b.label,b.customers,b.bookings,b.value,b.collected,b.discount,b.outstanding,b.spent,b.net]),[],['Expense date','Description','Category','Amount'],...data.expenses.map(e=>[e.expense_date,e.description,e.category,e.amount]),[],['Payment date','Method','Amount'],...data.payments.map(p=>[p.received_at,p.payment_method,p.amount])];const text=rows.map(r=>r.map(v=>'"'+String(v).replace(/^[=+\-@\t\r]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`MM-Reports-${start}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 return <div className="page reports-page"><section className="panel"><div className="report-toolbar"><div><span className="eyebrow">A LOOK BACK</span><h2>Your work, accounted for</h2><p>MM STITCHING ART · Business earnings and payments</p></div><div className="report-controls"><label>Period<select value={mode} onChange={e=>change(()=>setMode(e.target.value))}><option value="month">Monthly</option><option value="year">Yearly</option><option value="custom">Custom period</option></select></label>{mode!=='custom'&&<label>Year<input type="number" min="1900" max="9998" value={year} onChange={e=>{const n=Number(e.target.value);if(n>=1900&&n<=9998)change(()=>setYear(n))}}/></label>}{mode==='month'&&<label>Month<select value={month} onChange={e=>change(()=>setMonth(e.target.value))}>{Array.from({length:12},(_,i)=><option key={i} value={String(i+1).padStart(2,'0')}>{new Date(2000,i,1).toLocaleString('en',{month:'long'})}</option>)}</select></label>}{mode==='custom'&&<><label>From<input type="date" value={customStart} onChange={e=>change(()=>setCustomStart(e.target.value))}/></label><label>To<input type="date" value={customEnd} onChange={e=>change(()=>setCustomEnd(e.target.value))}/></label></>}<button className="secondary" disabled={!t || !!error || busy || !valid} onClick={printReport}>Earnings PDF</button><button className="secondary" disabled={!t} onClick={csv}>CSV backup</button></div></div>{error&&<div className="alert error">{error} <button onClick={()=>change(()=>setRevision(v=>v+1))}>Retry</button></div>}{!valid?<p>Select a valid date range.</p>:!t?<p>Loading report…</p>:<><p>Period: {start} to {new Date(Date.parse(end+'T00:00:00Z')-86400000).toISOString().slice(0,10)}</p><div className="report-grid">{[['Customers',t.customers,'Unique booked customers'],['Bookings',t.bookings,'Non-cancelled orders'],['Collected',money(t.collected),'Payments received in period'],['Order value',money(t.value),'Non-cancelled order totals'],['Discount',money(t.discount),'Selected bookings'],['Outstanding',money(t.outstanding),'Current balance on selected bookings'],['Expenses',money(t.spent),'Recorded expenses'],['Net cash earnings',money(t.net),'Collections minus expenses']].map(([label,value,note])=><article key={label} className="report-stat"><span>{label}</span><strong>{value}</strong><small>{note}</small></article>)}</div>{breakdown.length>0&&<div className="report-scroll"><h3>Monthly breakdown</h3><table><thead><tr>{['Month','Bookings','Order value','Collected','Expenses','Net cash','Outstanding'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{breakdown.map(b=><tr key={b.label}><td>{b.label}</td><td>{b.bookings}</td>{[b.value,b.collected,b.spent,b.net,b.outstanding].map((v,i)=><td key={i}>{money(v)}</td>)}</tr>)}<tr><th>Total</th><td>{t.bookings}</td>{[t.value,t.collected,t.spent,t.net,t.outstanding].map((v,i)=><td key={i}>{money(v)}</td>)}</tr></tbody></table></div>}</>}</section><section className="panel"><h2>Manage expenses</h2><form className="report-controls report-expense-form" onSubmit={save}><label>Description<input required maxLength={240} value={description} onChange={e=>setDescription(e.target.value)}/></label><label>Category<input required maxLength={100} value={category} onChange={e=>setCategory(e.target.value)}/></label><label>Amount (₹)<input required type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)}/></label><label>Date<input required type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><button className="secondary" disabled={busy}>{editing?'Save expense':'Add expense'}</button>{editing&&<button type="button" onClick={reset}>Cancel</button>}</form><div className="report-scroll"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Amount</th><th className="report-actions">Actions</th></tr></thead><tbody>{data?.expenses.map(e=><tr key={e.id}><td>{e.expense_date}</td><td>{e.description}</td><td>{e.category}</td><td>{money(e.amount)}</td><td className="report-actions"><button disabled={busy} onClick={()=>{setEditing(e.id);setDescription(e.description);setCategory(e.category);setAmount(String(e.amount));setDate(e.expense_date)}}>Edit</button> <button disabled={busy} onClick={()=>void remove(e.id)}>Delete</button></td></tr>)}</tbody></table></div></section></div>
}
