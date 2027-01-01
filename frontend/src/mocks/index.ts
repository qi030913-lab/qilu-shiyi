// mock 总入口：接收与 fetch 近似的请求描述，分派到注册的处理器
import './handlers'
import { buildContext, matchRoute } from './registry'
import { MockHttpError } from './handlers'

const API_PREFIX = '/api/v1'
const NETWORK_DELAY = 280 // ms，模拟真实网络节奏，便于观察骨架屏

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export interface MockRequestInit {
  method?: string
  body?: unknown
  headers?: Record<string, string>
}

export async function mockRequest<T>(input: string, init: MockRequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase()
  const url = input.startsWith('http') ? new URL(input).pathname + new URL(input).search : input
  const pathname = url.split('?')[0].replace(API_PREFIX, '') || '/'

  await delay(NETWORK_DELAY)

  const route = matchRoute(method, pathname)
  if (!route) {
    throw new MockHttpError(404, `Mock 接口未注册：${method} ${pathname}`, 'mock_route_missing')
  }
  return route.handler(buildContext(route, pathname, url, init.body, init.headers)) as T
}

export { MockHttpError }
