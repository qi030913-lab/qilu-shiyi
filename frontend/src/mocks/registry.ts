// 轻量 mock 路由：模板 '/entries/:id' 编译为正则，模拟 Ninja 端点评名风格
export interface MockContext {
  params: Record<string, string>
  query: URLSearchParams
  body: unknown
  headers: Record<string, string>
}

type MockHandler = (ctx: MockContext) => unknown | Promise<unknown>

interface MockRoute {
  method: string
  regex: RegExp
  keys: string[]
  handler: MockHandler
}

const routes: MockRoute[] = []

function compile(template: string): { regex: RegExp; keys: string[] } {
  const keys: string[] = []
  const pattern = template.replace(/:([a-zA-Z]+)/g, (_, key: string) => {
    keys.push(key)
    return '([^/]+)'
  })
  return { regex: new RegExp(`^${pattern}$`), keys }
}

export function mockRoute(method: string, template: string, handler: MockHandler): void {
  const { regex, keys } = compile(template)
  routes.push({ method: method.toUpperCase(), regex, keys, handler })
}

export function matchRoute(method: string, pathname: string): MockRoute | undefined {
  return routes.find((r) => r.method === method.toUpperCase() && r.regex.test(pathname))
}

export function buildContext(
  route: MockRoute,
  pathname: string,
  url: string,
  body: unknown,
  headers: Record<string, string> = {},
): MockContext {
  const match = route.regex.exec(pathname)
  const params: Record<string, string> = {}
  route.keys.forEach((key, i) => {
    params[key] = decodeURIComponent(match?.[i + 1] ?? '')
  })
  return { params, query: new URL(url, 'http://mock.local').searchParams, body, headers }
}
