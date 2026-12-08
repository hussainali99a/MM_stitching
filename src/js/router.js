export class Router {
  constructor(root, routes) {
    this.root = root
    this.routes = routes
    window.addEventListener('popstate', () => this.render())
    document.addEventListener('click', (event) => {
      const link = event.target.closest('[data-route]')
      if (!link) return
      event.preventDefault()
      this.navigate(link.dataset.route)
    })
  }

  navigate(path) {
    history.pushState({}, '', path)
    this.render()
  }

  render() {
    const path = location.pathname === '/' ? '/dashboard' : location.pathname
    const route = this.routes.find((item) => item.path === path) || this.routes.find((item) => item.path === '/dashboard')
    route.render(this.root)
  }
}
