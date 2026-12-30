import type { Routine } from './routines'
import type { Exercise } from './exercises'
export type Method = string
export type StudentStatus = 'activo' | 'inactivo' | 'suspendido'
export interface Plan { id: string; name: string; price: number }
export interface Student { id: string; name: string; phone: string; email?: string; birth?: string; joined: string; status: StudentStatus; planId: string; customFee: number | null; notes: string; archived: boolean }
/** Cuota mensual. Hay como máximo una por alumno y período. */
export interface Charge { studentId: string; period: string; planId: string; amount: number }
export interface Payment { id: string; studentId: string; period: string; date: string; amount: number; method: Method; note: string }
export interface Income { id: string; date: string; concept: string; category: string; amount: number; method: Method; note: string; period?: string }
export type Scope = 'Gimnasio' | 'Personal'
export interface Expense { id: string; date: string; category: string; amount: number; description: string; scope: Scope; period?: string }
export interface Settings { gymName: string; address: string; phone: string; teacher: string; logo: string; splitPersonal: boolean; includePersonal: boolean; methods: string[]; expenseCategories: string[]; incomeCategories: string[] }
export interface DB { plans: Plan[]; students: Student[]; charges: Charge[]; payments: Payment[]; incomes: Income[]; expenses: Expense[]; settings: Settings; routines: Routine[]; exercises: Exercise[] }
