import { useEffect, useState } from 'react'
import { getSupabaseClient } from '../lib/supabase'
import { useApp } from '../context/appContext'
import type { GarmentType } from '../types'

export function useGarmentCategories() {
  const { shopId, refreshVersion } = useApp()

  const [garments, setGarments] = useState<GarmentType[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    setGarments([])
    setLoading(true)
    setError('')

    if (!shopId) return

    async function load() {
      try {
        const { data, error } = await getSupabaseClient()
          .from('garment_categories')
          .select(
            'garment_type_id,name'
          )
          .eq('shop_id', shopId!)
          .eq('is_active', true)
          .order('name')

        if (error) throw error

        const categories: GarmentType[] = (data ?? []).map(row => ({
          id: row.garment_type_id,
          name: row.name,
        }))

        if (!cancelled) setGarments(categories)

      } catch (err) {
        if (!cancelled) {
          setError(
            (err as { message?: string })?.message
            ?? 'Unable to load garment categories.'
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()

    return () => { cancelled = true }
  }, [shopId, refreshVersion])

  return { garments, loading, error }
}
