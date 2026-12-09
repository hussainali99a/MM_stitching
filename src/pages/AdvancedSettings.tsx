import { useEffect, useState } from 'react'
import { useApp } from '../context/appContext'
import { useAuth } from '../context/authContext'
import { getSupabaseClient } from '../lib/supabase'

type Category = {
  id: string
  garment_type_id: string
  name: string
  default_charge: number
  measurement_fields: unknown
  is_active: boolean
}

export default function AdvancedSettings() {
  const { shopId, shopRole, refreshVersion } = useApp()
  const { user, updatePassword } = useAuth()

  const [categories, setCategories] = useState<Category[]>([])
  const [editing, setEditing] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [charge, setCharge] = useState('0')
  const [fields, setFields] = useState('')
  const [active, setActive] = useState(true)
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const owner = shopRole === 'owner'

  useEffect(() => {
    if (!shopId || !user || !owner) return

    let cancelled = false
    const client = getSupabaseClient()

    void Promise.all([
      client.from('garment_categories')
        .select('*')
        .eq('shop_id', shopId)
        .order('name'),
      client.from('profiles')
        .select('full_name')
        .eq('id', user.id)
        .maybeSingle()
    ]).then(([garments, profile]) => {
      if (cancelled) return
      if (garments.error) throw garments.error
      if (profile.error) throw profile.error

      setCategories(garments.data ?? [])
      setFullName(profile.data?.full_name ?? '')
    }).catch((err) => {
      if (!cancelled) setError(err.message ?? 'Loading failed.')
    })

    return () => { cancelled = true }
  }, [shopId, user, owner, refreshVersion])

  async function run(action: () => Promise<void>, success: string) {
    if (!owner || busy) return

    setBusy(true)
    setError('')
    setMessage('')

    try {
      await action()
      setMessage(success)
    } catch (err) {
      setError(
        (err as { message?: string })?.message
        ?? 'Operation failed.'
      )
    } finally {
      setBusy(false)
    }
  }

  function edit(category: Category) {
    setEditing(category.id)
    setName(category.name)
    setCharge(String(category.default_charge))
    setFields(
      Array.isArray(category.measurement_fields)
        ? category.measurement_fields.join(', ')
        : ''
    )
    setActive(category.is_active)
  }

  function resetCategory() {
    setEditing(null)
    setName('')
    setCharge('0')
    setFields('')
    setActive(true)
  }

  async function saveCategory() {
    await run(async () => {
      if (!shopId) throw new Error('Shop unavailable.')

      const amount = Number(charge)
      const measurementFields = [...new Set(
        fields.split(',').map(x => x.trim()).filter(Boolean)
      )]

      if (!name.trim()) throw new Error('Enter a garment name.')
      if (!charge.trim() || !Number.isFinite(amount) || amount < 0) {
        throw new Error('Enter a valid stitching charge.')
      }
      if (!measurementFields.length) {
        throw new Error('Enter at least one measurement field.')
      }

      const client = getSupabaseClient()

      const payload = {
        name: name.trim(),
        default_charge: amount,
        measurement_fields: measurementFields,
        is_active: active,
      }

      const result = editing
        ? await client.from('garment_categories')
            .update(payload)
            .eq('shop_id', shopId)
            .eq('id', editing)
            .select()
            .single()
        : await client.from('garment_categories')
            .insert({
              ...payload,
              shop_id: shopId,
              garment_type_id: 'custom-' + crypto.randomUUID(),
            })
            .select()
            .single()

      if (result.error) throw result.error

      setCategories(previous => [
        ...previous.filter(c => c.id !== result.data.id),
        result.data,
      ].sort((a, b) => a.name.localeCompare(b.name)))

      resetCategory()
    }, 'Garment category saved successfully.')
  }

  async function saveProfile() {
    await run(async () => {
      if (!user) throw new Error('Login required.')
      if (!fullName.trim()) throw new Error('Enter your name.')

      const { error } = await getSupabaseClient()
        .from('profiles')
        .upsert({
          id: user.id,
          full_name: fullName.trim(),
        })

      if (error) throw error
    }, 'Administrator profile saved.')
  }

  async function changePassword() {
    await run(async () => {
      if (password.length < 8) {
        throw new Error('Use at least 8 characters.')
      }
      if (password !== confirmPassword) {
        throw new Error('Passwords do not match.')
      }

      await updatePassword(password)
      setPassword('')
      setConfirmPassword('')
    }, 'Password updated successfully.')
  }

  async function exportData() {
    await run(async () => {
      if (!shopId) throw new Error('Shop unavailable.')

      const client = getSupabaseClient()

      const tables = [
        'customers',
        'bookings',
        'booking_items',
        'booking_measurement_snapshots',
        'garment_customizations',
        'invoices',
        'payments',
        'measurement_profiles',
        'measurement_versions',
        'measurement_values',
        'garment_categories',
        'measurement_templates',
      ] as const

      const records: Record<string, unknown[]> = {}

      for (const table of tables) {
        const rows: unknown[] = []
        let offset = 0

        while (true) {
          const { data, error } = await client
            .from(table)
            .select('*')
            .eq('shop_id', shopId)
            .order('id')
            .range(offset, offset + 499)

          if (error) throw error
          if (!data?.length) break

          rows.push(...data)
          offset += data.length
        }

        records[table] = rows
      }

      const backup = {
        application: 'MM STITCHING ART',
        version: 1,
        exportedAt: new Date().toISOString(),
        shopId,
        records,
      }

      const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: 'application/json' }
      )

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = url
      link.download =
        'MM-Stitching-Backup-' +
        new Date().toISOString().slice(0, 10) +
        '.json'

      document.body.appendChild(link)
      link.click()
      link.remove()

      setTimeout(() => URL.revokeObjectURL(url), 10000)
    }, 'Business data export prepared.')
  }

  if (!owner) {
    return (
      <article className="panel">
        <h3>Administrator Settings</h3>
        <p>Only shop owners can manage these settings.</p>
      </article>
    )
  }

  return (
    <>
      <article className="panel">
        <h3>Garment Categories & Charges</h3>
        <p>Manage permanent garment configurations.</p>

        {categories.map(category => (
          <div key={category.id} style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '12px 0',
            borderBottom: '1px solid #ddd'
          }}>
            <div>
              <strong>{category.name}</strong>
              <div>
                Rs. {category.default_charge}
                {' - '}
                {category.is_active ? 'Active' : 'Inactive'}
              </div>
            </div>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => edit(category)}
            >Edit</button>
          </div>
        ))}

        <h3>{editing ? 'Edit Garment' : 'Add Garment'}</h3>

        <label>Garment Name
          <input value={name}
            onChange={e => setName(e.target.value)} />
        </label>

        <label>Default Stitching Charge
          <input type="number" min="0" step="0.01"
            value={charge}
            onChange={e => setCharge(e.target.value)} />
        </label>

        <label>Measurement Fields (comma separated)
          <textarea rows={3} value={fields}
            onChange={e => setFields(e.target.value)} />
        </label>

        <label>Category Status
          <select value={active ? 'active' : 'inactive'}
            onChange={e => setActive(e.target.value === 'active')}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>

        <button className="primary" disabled={busy}
          onClick={() => void saveCategory()}>
          {busy ? 'Please wait...' : 'Save Garment'}
        </button>

        {editing && (
          <button className="secondary" disabled={busy}
            onClick={resetCategory}>Cancel Editing</button>
        )}
      </article>

      <article className="panel">
        <h3>Admin & Backup</h3>

        <h4>Administrator Profile</h4>

        <label>Registered Email
          <input value={user?.email ?? ''} readOnly />
        </label>

        <label>Administrator Name
          <input value={fullName}
            onChange={e => setFullName(e.target.value)} />
        </label>

        <button className="primary" disabled={busy}
          onClick={() => void saveProfile()}>
          Save Profile
        </button>

        <h4>Change Password</h4>

        <label>New Password
          <input type="password"
            autoComplete="new-password"
            value={password}
            onChange={e => setPassword(e.target.value)} />
        </label>

        <label>Confirm Password
          <input type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)} />
        </label>

        <button className="primary" disabled={busy}
          onClick={() => void changePassword()}>
          Change Password
        </button>

        <h4>Business Data Backup</h4>

        <p>Export customer, order, measurement and payment
          records into a JSON file. Keep this file private.</p>

        <button className="secondary" disabled={busy}
          onClick={() => void exportData()}>
          {busy ? 'Please wait...' : 'Export Business Data'}
        </button>

        {message && (
          <div className="alert success" role="status">
            {message}
          </div>
        )}

        {error && (
          <div className="alert error" role="alert">
            {error}
          </div>
        )}
      </article>
    </>
  )
}
