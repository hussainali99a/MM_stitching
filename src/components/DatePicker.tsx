import { createPortal } from 'react-dom'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { formatDate, kolkataToday } from '../utils/dates'

interface DatePickerProps {
  label: string
  value: string
  onChange: (value: string) => void
  minDate?: string
}

function parseDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function toDateString(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function DatePicker({ label, value, onChange, minDate }: DatePickerProps) {
  const [open, setOpen] = useState(false)
  const [displayedMonth, setDisplayedMonth] = useState(() => parseDate(value || kolkataToday()))
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const [popoverPosition, setPopoverPosition] = useState<{ top: number; left: number } | null>(null)
  const labelId = useId()
  const dateId = useId()
  const today = kolkataToday()

  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth(), 1)
    const gridStart = new Date(
      firstOfMonth.getFullYear(),
      firstOfMonth.getMonth(),
      1 - firstOfMonth.getDay(),
    )
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index)
      return { date, value: toDateString(date) }
    })
  }, [displayedMonth])

  useEffect(() => {
    if (!open) return

    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node
        && !rootRef.current?.contains(event.target)
        && !popoverRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  useLayoutEffect(() => {
    if (!open) {
      setPopoverPosition(null)
      return
    }

    function placePopover() {
      const trigger = triggerRef.current
      const popover = popoverRef.current
      if (!trigger || !popover) return

      const margin = 12
      const triggerRect = trigger.getBoundingClientRect()
      const popoverWidth = Math.min(popover.offsetWidth, window.innerWidth - margin * 2)
      const popoverHeight = Math.min(popover.offsetHeight, window.innerHeight - margin * 2)
      const left = Math.max(margin, Math.min(triggerRect.left, window.innerWidth - popoverWidth - margin))
      const below = triggerRect.bottom + 8
      const top = below + popoverHeight <= window.innerHeight - margin
        ? below
        : Math.max(margin, triggerRect.top - popoverHeight - 8)

      setPopoverPosition({ top, left })
    }

    placePopover()
    window.addEventListener('resize', placePopover)
    window.addEventListener('scroll', placePopover, true)
    return () => {
      window.removeEventListener('resize', placePopover)
      window.removeEventListener('scroll', placePopover, true)
    }
  }, [open, displayedMonth])

  function showMonth(offset: number) {
    setDisplayedMonth(current => new Date(current.getFullYear(), current.getMonth() + offset, 1))
  }

  function chooseDate(date: string) {
    if (minDate && date < minDate) return
    onChange(date)
    setOpen(false)
  }

  const firstAllowedDate = minDate ? parseDate(minDate) : null
  const previousMonthDisabled = firstAllowedDate
    ? new Date(displayedMonth.getFullYear(), displayedMonth.getMonth(), 0) < firstAllowedDate
    : false
  const todayDisabled = Boolean(minDate && today < minDate)

  return (
    <div className="date-picker-field">
      <span className="date-picker-label" id={labelId}>{label}</span>
      <div className="date-picker" ref={rootRef}>
        <button
          ref={triggerRef}
          className="date-picker-trigger"
          type="button"
          aria-labelledby={`${labelId} ${dateId}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            if (!open) setDisplayedMonth(parseDate(value || today))
            setOpen(current => !current)
          }}
        >
          <span id={dateId}>{value ? formatDate(value) : 'Select date'}</span>
          <CalendarDays size={17} aria-hidden="true" />
        </button>
        {open && createPortal(
          <div
            ref={popoverRef}
            className="date-picker-popover date-picker-popover-portal"
            role="dialog"
            aria-label={`${label} calendar`}
            style={{
              top: popoverPosition?.top ?? 12,
              left: popoverPosition?.left ?? 12,
              right: 'auto',
              visibility: popoverPosition ? 'visible' : 'hidden',
            }}
          >
            <div className="date-picker-header">
              <button
                type="button"
                className="date-picker-nav"
                aria-label="Previous month"
                disabled={previousMonthDisabled}
                onClick={() => showMonth(-1)}
              >
                <ChevronLeft size={17} />
              </button>
              <strong>
                {displayedMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
              </strong>
              <button
                type="button"
                className="date-picker-nav"
                aria-label="Next month"
                onClick={() => showMonth(1)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
            <div className="date-picker-grid" aria-label="Calendar dates">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
                <span className="date-picker-weekday" key={day}>{day}</span>
              ))}
              {calendarDays.map(({ date, value: dateValue }) => {
                const disabled = Boolean(minDate && dateValue < minDate)
                const outsideMonth = date.getMonth() !== displayedMonth.getMonth()
                const selected = dateValue === value
                const isToday = dateValue === today
                return (
                  <button
                    className={[
                      'date-picker-day',
                      outsideMonth ? 'outside-month' : '',
                      selected ? 'selected' : '',
                      isToday ? 'today' : '',
                    ].filter(Boolean).join(' ')}
                    key={dateValue}
                    type="button"
                    aria-label={date.toLocaleDateString('en-IN', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                    aria-pressed={selected}
                    aria-current={isToday ? 'date' : undefined}
                    disabled={disabled}
                    onClick={() => chooseDate(dateValue)}
                  >
                    {date.getDate()}
                  </button>
                )
              })}
            </div>
            <div className="date-picker-footer">
              <span>{value ? formatDate(value) : 'Choose a date'}</span>
              <button type="button" disabled={todayDisabled} onClick={() => chooseDate(today)}>
                Today
              </button>
            </div>
          </div>,
          document.body,
        )}
      </div>
    </div>
  )
}
