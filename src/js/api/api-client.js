export class DemoApiClient {
  async request(resource, options = {}) {
    await new Promise((resolve) => setTimeout(resolve, 180))
    if (options.fail) throw new Error(`Could not load ${resource}.`)
    return options.data
  }
}

export const apiClient = new DemoApiClient()
