import { request } from './client'

export interface HealthOut {
  status: string
  service: string
  time: string
}

export const getHealth = () => request<HealthOut>('GET', '/health')
export const getVersion = () => request<{ version: string; phase?: string }>('GET', '/version')
