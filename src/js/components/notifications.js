export function notify(message, type = 'success') {
  let region = document.querySelector('.toast-region')
  if (!region) {
    region = document.createElement('div')
    region.className = 'toast-region'
    document.body.append(region)
  }
  const toast = document.createElement('div')
  toast.className = `toast ${type}`
  toast.textContent = message
  region.append(toast)
  setTimeout(() => toast.remove(), 3200)
}
