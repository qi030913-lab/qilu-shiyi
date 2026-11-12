import { request } from './client'
import type { Category } from '@/types'

export const getCategories = () => request<Category[]>('GET', '/categories')
