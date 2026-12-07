export type CuttingTaskState = 'Overdue' | 'Today' | 'Upcoming' | 'Completed'

export interface PrioritizedCuttingTask {
  state: CuttingTaskState
  cuttingDate: string
  bookingDate: string
  slipNumber: string
}

export function cuttingTaskState(cuttingDate: string, cuttingStatus: 'Pending' | 'Completed', today: string): CuttingTaskState {
  if (cuttingStatus === 'Completed') return 'Completed'
  if (cuttingDate < today) return 'Overdue'
  if (cuttingDate === today) return 'Today'
  return 'Upcoming'
}

export function compareCuttingPriority(a: PrioritizedCuttingTask, b: PrioritizedCuttingTask): number {
  const priority: Record<CuttingTaskState, number> = { Overdue: 0, Today: 1, Upcoming: 2, Completed: 3 }
  return priority[a.state] - priority[b.state]
    || a.cuttingDate.localeCompare(b.cuttingDate)
    || a.bookingDate.localeCompare(b.bookingDate)
    || a.slipNumber.localeCompare(b.slipNumber)
}
