import { printBusinessReport } from '../utils/reportPrint'
import { useEffect, useState } from 'react'
import { useApp } from '../context/appContext'
import { getSupabaseClient } from '../lib/supabase'
import { kolkataToday } from '../utils/dates'
import './Reports.css'

type Booking = {id:string; customer_id:string; booking_date:string; status:string; total_amount:number}
type Invoice = {booking_id:string; balance_amount:number | null}
type Payment = {id:string; amount:number; received_at:string; payment_method:string}
type GarmentItem = {garment_type_id:string; garment_name:string; quantity:number; subtotal:number|null; unit_price:number; bookings:{booking_date:string;status:string}|{booking_date:string;status:string}[]}
type Data = {bookings:Booking[]; invoices:Invoice[]; payments:Payment[]}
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
 const collected=sum(payments,p=>p.amount)
 return {customers:new Set(bookings.map(b=>b.customer_id)).size,bookings:bookings.length,value:sum(bookings,b=>b.total_amount),collected,outstanding:sum(invoices,i=>i.balance_amount ?? 0)}
}
export default function Reports(){
 const {shopId,shopRole,refreshVersion}=useApp();const today=kolkataToday();const [year,setYear]=useState(Number(today.slice(0,4)));const [month,setMonth]=useState(today.slice(5,7));const [mode,setMode]=useState('month');const [customStart,setCustomStart]=useState(today);const [customEnd,setCustomEnd]=useState(today)
 const [data,setData]=useState<Data|null>(null);const [error,setError]=useState('');const [revision,setRevision]=useState(0)
 const start=mode==='custom'?customStart:mode==='year'?`${year}-01-01`:`${year}-${month}-01`
 const end=mode==='custom'?(customEnd?new Date(Date.parse(customEnd+'T00:00:00Z')+86400000).toISOString().slice(0,10):''):mode==='year'?`${year+1}-01-01`:new Date(Date.UTC(year,Number(month),1)).toISOString().slice(0,10)
 const valid=Boolean(start&&end&&start<end)
 useEffect(()=>{if(!shopId||shopRole!=='owner'||!valid)return;let cancelled=false;const c=getSupabaseClient();async function load(){try{const [bookings,payments]=await Promise.all([
 pages<Booking>((a,b)=>c.from('bookings').select('id,customer_id,booking_date,status,total_amount').eq('shop_id',shopId!).gte('booking_date',start).lt('booking_date',end).order('id').range(a,b)),
 pages<Payment>((a,b)=>c.from('payments').select('id,amount,received_at,payment_method').eq('shop_id',shopId!).gte('received_at',start+'T00:00:00+05:30').lt('received_at',end+'T00:00:00+05:30').order('id').range(a,b)),
 ]);const invoices:Invoice[]=[];for(let i=0;i<bookings.length;i+=100){const ids=bookings.slice(i,i+100).map(b=>b.id);invoices.push(...await pages<Invoice>((a,b)=>c.from('invoices').select('booking_id,balance_amount').eq('shop_id',shopId!).in('booking_id',ids).order('id').range(a,b)))}if(!cancelled){setData({bookings,payments,invoices});setError('')}}catch(e){if(!cancelled)setError(e instanceof Error?e.message:String(e))}}void load();return()=>{cancelled=true}},[shopId,shopRole,start,end,valid,revision,refreshVersion])
 function change(fn:()=>void){setData(null);setError('');fn()}
 const [garment,setGarment]=useState('')
 const [gYear,setGYear]=useState(today.slice(0,4))
 const [gMonth,setGMonth]=useState(today.slice(5,7))
 const [garmentData,setGarmentData]=useState<{key:string; categories:{garment_type_id:string;name:string}[]; items:GarmentItem[]}|null>(null)
 const [garmentError,setGarmentError]=useState('')
 const garmentKey=JSON.stringify([shopId,gYear,revision,refreshVersion])
 useEffect(()=>{
   if(!shopId||shopRole!=='owner')return
   let cancelled=false
   const c=getSupabaseClient()
   async function loadGarments(){
     try{
       const [categories,items]=await Promise.all([
         pages<{garment_type_id:string;name:string}>((a,b)=>c.from('garment_categories').select('garment_type_id,name').eq('shop_id',shopId!).order('id').range(a,b)),
         pages<GarmentItem>((a,b)=>c.from('booking_items').select('garment_type_id,garment_name,quantity,subtotal,unit_price,bookings!inner(booking_date,status)').eq('shop_id',shopId!).eq('bookings.shop_id',shopId!).gte('bookings.booking_date',`${gYear}-01-01`).lt('bookings.booking_date',`${Number(gYear)+1}-01-01`).neq('bookings.status','Cancelled').order('id').range(a,b))
       ])
       if(!cancelled){setGarmentData({key:garmentKey,categories,items});setGarmentError('')}
     }catch(e){if(!cancelled){setGarmentData(null);setGarmentError(e instanceof Error?e.message:String(e))}}
   }
   void loadGarments();return()=>{cancelled=true}
 },[shopId,shopRole,gYear,garmentKey])
 const currentGarments=garmentData?.key===garmentKey?garmentData:null
 const options=new Map<string,string>(currentGarments?.categories.map(c=>[c.garment_type_id,c.name])??[])
 for(const item of currentGarments?.items??[])if(!options.has(item.garment_type_id))options.set(item.garment_type_id,item.garment_name)
 const selectedItems=(currentGarments?.items??[]).filter(i=>!garment||i.garment_type_id===garment)
 const monthItems=selectedItems.filter(i=>{const booking=Array.isArray(i.bookings)?i.bookings[0]:i.bookings;return booking?.booking_date.startsWith(`${gYear}-${gMonth}-`)})
 const garmentName=garment?options.get(garment)??garment:'All garments'
 const garmentRows=[ [`${gYear}-${gMonth}`,sum(monthItems,i=>Number(i.quantity)),sum(monthItems,i=>Number(i.subtotal ?? i.quantity*i.unit_price))], [gYear,sum(selectedItems,i=>Number(i.quantity)),sum(selectedItems,i=>Number(i.subtotal ?? i.quantity*i.unit_price))] ] as const
 if(shopRole!=='owner')return <div className="page">Reports are available to the owner only.</div>
 const t=data?totals(data,start,end):null
 const breakdown=data&&mode==='year'?Array.from({length:12},(_,i)=>({label:new Date(Date.UTC(year,i,1)).toLocaleString('en',{month:'long',timeZone:'UTC'}),...totals(data,new Date(Date.UTC(year,i,1)).toISOString().slice(0,10),new Date(Date.UTC(year,i+1,1)).toISOString().slice(0,10))})):[]

function printReport() {
  if (!data || !t || error || !valid || !currentGarments) return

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
          ['Outstanding balance', money(t.outstanding)],
        ],
      },
      ...(breakdown.length ? [{
        title: 'Monthly breakdown',
        headers: [
          'Month', 'Bookings', 'Order value',
          'Collected',
          'Outstanding'
        ],
        rows: [
          ...breakdown.map(b => [
            b.label, b.bookings, money(b.value),
            money(b.collected), money(b.outstanding)
          ]),
          [
            'Total', t.bookings, money(t.value),
            money(t.collected), money(t.outstanding)
          ]
        ],
      }] : []),
      ...(currentGarments ? [{title: `Garment performance - ${garmentName} (booked value)`,headers:['Period','Quantity','Stitching value'],rows:garmentRows.map(r=>[r[0],r[1],money(r[2])])}] : []),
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

 function csv(){if(!data||!t||!currentGarments||error)return;const rows=[['Period','Customers','Bookings','Order value','Collected','Outstanding'],[`${start} to before ${end}`,t.customers,t.bookings,t.value,t.collected,t.outstanding],...breakdown.map(b=>[b.label,b.customers,b.bookings,b.value,b.collected,b.outstanding]),[],...(currentGarments?[[`Garment performance - ${garmentName}`],['Period','Quantity','Stitching value'],...garmentRows]:[]),[],['Payment date','Method','Amount'],...data.payments.map(p=>[p.received_at,p.payment_method,p.amount])];const text=rows.map(r=>r.map(v=>'"'+String(v).replace(/^[=+\-@\t\r]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`MM-Reports-${start}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 return <div className="page reports-page"><section className="panel"><div className="report-toolbar"><div><span className="eyebrow">A LOOK BACK</span><h2>Your work, accounted for</h2><p>MM STITCHING ART · Business earnings and payments</p></div><div className="report-controls"><label>Period<select value={mode} onChange={e=>change(()=>setMode(e.target.value))}><option value="month">Monthly</option><option value="year">Yearly</option><option value="custom">Custom period</option></select></label>{mode!=='custom'&&<label>Year<input type="number" min="1900" max="9998" value={year} onChange={e=>{const n=Number(e.target.value);if(n>=1900&&n<=9998)change(()=>setYear(n))}}/></label>}{mode==='month'&&<label>Month<select value={month} onChange={e=>change(()=>setMonth(e.target.value))}>{Array.from({length:12},(_,i)=><option key={i} value={String(i+1).padStart(2,'0')}>{new Date(2000,i,1).toLocaleString('en',{month:'long'})}</option>)}</select></label>}{mode==='custom'&&<><label>From<input type="date" value={customStart} onChange={e=>change(()=>setCustomStart(e.target.value))}/></label><label>To<input type="date" value={customEnd} onChange={e=>change(()=>setCustomEnd(e.target.value))}/></label></>}<button className="secondary" disabled={!t || !!error || !valid || !currentGarments} onClick={printReport}>Earnings PDF</button><button className="secondary" disabled={!t || !!error || !currentGarments} onClick={csv}>CSV backup</button></div></div>{error&&<div className="alert error">{error} <button onClick={()=>change(()=>setRevision(v=>v+1))}>Retry</button></div>}{!valid?<p>Select a valid date range.</p>:!t?<p>Loading report…</p>:<><p>Period: {start} to {new Date(Date.parse(end+'T00:00:00Z')-86400000).toISOString().slice(0,10)}</p><div className="report-grid">{[['Customers',t.customers,'Unique booked customers'],['Bookings',t.bookings,'Non-cancelled orders'],['Collected',money(t.collected),'Payments received in period'],['Order value',money(t.value),'Non-cancelled order totals'],['Outstanding',money(t.outstanding),'Current balance on selected bookings']].map(([label,value,note])=><article key={label} className="report-stat"><span>{label}</span><strong>{value}</strong><small>{note}</small></article>)}</div>{breakdown.length>0&&<div className="report-scroll"><h3>Monthly breakdown</h3><table><thead><tr>{['Month','Bookings','Order value','Collected','Outstanding'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{breakdown.map(b=><tr key={b.label}><td>{b.label}</td><td>{b.bookings}</td>{[b.value,b.collected,b.outstanding].map((v,i)=><td key={i}>{money(v)}</td>)}</tr>)}<tr><th>Total</th><td>{t.bookings}</td>{[t.value,t.collected,t.outstanding].map((v,i)=><td key={i}>{money(v)}</td>)}</tr></tbody></table></div>}</>}</section><section className="panel">
 <div className="report-toolbar"><div><span className="eyebrow">GARMENT ANALYTICS</span><h2>Garment performance</h2><p>Monthly and yearly stitching quantities and booked value</p></div>
 <div className="report-controls">
 <label>Garment<select value={garment} onChange={e=>setGarment(e.target.value)}><option value="">All garments</option>{Array.from(options).sort((a,b)=>a[1].localeCompare(b[1])).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
 <label>Month<select value={gMonth} onChange={e=>setGMonth(e.target.value)}>{Array.from({length:12},(_,i)=><option key={i} value={String(i+1).padStart(2,'0')}>{new Date(2000,i,1).toLocaleString('en',{month:'long'})}</option>)}</select></label>
 <label>Year<select value={gYear} onChange={e=>{setGarmentError('');setGYear(e.target.value)}}>{Array.from({length:101},(_,i)=>String(Number(today.slice(0,4))+1-i)).map(y=><option key={y}>{y}</option>)}</select></label>
 </div></div>
 {garmentError?<div className="alert error">{garmentError} <button onClick={()=>{setGarmentError('');setRevision(v=>v+1)}}>Retry</button></div>:!currentGarments?<p>Loading garment report…</p>:<><h3>{garmentName}</h3><div className="report-grid">{garmentRows.map(([period,quantity,value],i)=><article key={period} className="report-stat"><span>{i===0?new Date(Number(gYear),Number(gMonth)-1,1).toLocaleString('en',{month:'long',year:'numeric'}):`January – December ${gYear}`}</span><strong>{quantity} garments</strong><small>Garments booked</small><strong>{money(value)}</strong><small>{i===0?'Monthly':'Yearly'} stitching value</small></article>)}</div><p>Non-cancelled bookings, based on booking date and recorded item subtotal. Not cash received or profit.</p></>}
 </section></div>
}
