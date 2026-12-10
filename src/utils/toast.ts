export type AppToastType = 'success' | 'error'

export function showToast(message: string, type: AppToastType = 'success') {
  window.dispatchEvent(new CustomEvent('mm-stitching-toast', {
    detail: { message, type },
  }))
}
