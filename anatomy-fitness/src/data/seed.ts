import type { DB, Student, Charge, Payment, Income, Expense, Scope } from './types'
import { seedRoutines } from './routines'
import { shiftPeriod } from '../lib/format'

// Datos 100 % ficticios y reproducibles (generador con semilla fija).
let s = 20261228
const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]
const pad = (n: number) => String(n).padStart(2, '0')

const FIRST = ['Lucía','Martina','Sofía','Camila','Valentina','Julieta','Florencia','Agustina','Micaela','Carla','Paula','Rocío','Daniela','Belén','Melina','Antonella','Gabriela','Mariana','Noelia','Victoria','Joaquín','Matías','Nicolás','Franco','Tomás','Bruno','Ezequiel','Lautaro']
const LAST = ['Acosta','Benítez','Cabrera','Domínguez','Escobar','Ferreyra','Giménez','Herrera','Ibáñez','Juárez','Ledesma','Maidana','Navarro','Ojeda','Peralta','Quiroga','Ramírez','Sosa','Toledo','Urquiza','Vera','Zalazar','Molina','Paz','Ríos','Villalba']

const PRICE_STEPS: [string, number[]][] = [
  ['2025-01', [29000, 32000, 32000, 35000]], ['2025-07', [35000, 38000, 38500, 42000]],
  ['2026-01', [39000, 42000, 42900, 46200]], ['2026-02', [42000, 45000, 46200, 49500]],
  ['2026-05', [45000, 50000, 49500, 55000]], ['2026-08', [50000, 56000, 55000, 61600]],
  ['2026-11', [56000, 62000, 62000, 69000]],
]
const PLAN_IDS = ['3v', 'libre', '3vr', 'plr']
const priceAt = (planId: string, p: string) => [...PRICE_STEPS].reverse().find(([from]) => from <= p)![1][PLAN_IDS.indexOf(planId)]

export function seed(): DB {
  s = 20261228
  const months = Array.from({ length: 24 }, (_, i) => shiftPeriod('2025-01', i))
  const names = new Set<string>()
  const students: Student[] = []
  const span: Record<string, [string, string]> = {}
  const add = (joinedMonth: string, until: string) => {
    let name = ''
    do name = `${pick(FIRST)} ${pick(LAST)}`; while (names.has(name))
    names.add(name)
    const id = `a${students.length + 1}`
    const r = rnd()
    students.push({
      id, name, phone: `342 ${400 + Math.floor(rnd() * 199)}-${1000 + Math.floor(rnd() * 8999)}`,
      birth: rnd() > 0.35 ? `${1968 + Math.floor(rnd() * 38)}-${pad(1 + Math.floor(rnd() * 12))}-${pad(1 + Math.floor(rnd() * 28))}` : undefined,
      joined: `${joinedMonth}-${pad(1 + Math.floor(rnd() * 20))}`, status: 'activo',
      planId: r < 0.72 ? '3v' : r < 0.92 ? 'libre' : '3vr', customFee: null,
      notes: rnd() > 0.85 ? pick(['Prefiere turno mañana.', 'Suele pagar en dos partes.', 'Avisa por WhatsApp cuando transfiere.']) : '', archived: false,
    })
    span[id] = [joinedMonth, until]
  }
  for (let i = 0; i < 40; i++) add('2025-01', '2099-12')
  months.slice(1).forEach((m) => { const n = rnd() < 0.55 ? 2 : 1; for (let i = 0; i < n; i++) add(m, rnd() < 0.4 ? shiftPeriod(m, 2 + Math.floor(rnd() * 9)) : '2099-12') })
  for (let i = 0; i < 12; i++) span[`a${3 + i * 3}`][1] = pick(months.slice(8, 22))
  students.forEach((st, i) => { if (span[st.id][1] <= '2026-12') st.status = i % 7 === 0 ? 'suspendido' : 'inactivo' })

  const charges: Charge[] = [], payments: Payment[] = []
  months.forEach((p) => {
    students.forEach((st) => {
      const [from, to] = span[st.id]
      if (p < from || p >= to) return
      const amount = priceAt(st.planId, p)
      charges.push({ studentId: st.id, period: p, planId: st.planId, amount })
      const current = p === '2026-12'
      const r = rnd()
      const pay = (value: number, maxDay: number) => payments.push({
        id: `p${payments.length + 1}`, studentId: st.id, period: p, amount: value,
        date: `${p}-${pad(1 + Math.floor(rnd() * maxDay))}`, method: rnd() < 0.72 ? 'Transferencia' : 'Efectivo', note: '',
      })
      if (r < (current ? 0.74 : 0.92)) pay(amount, 16)
      else if (r < (current ? 0.84 : 0.96)) { pay(Math.round(amount * 0.5 / 1000) * 1000, 14); if (!current && rnd() > 0.6) pay(amount - payments[payments.length - 1].amount, 27) }
    })
  })

  const expenses: Expense[] = [], incomes: Income[] = []
  months.forEach((p, i) => {
    const k = 0.62 + i * 0.018
    const exp = (day: number, category: string, base: number, scope: Scope, description = '') => expenses.push({
      id: `e${expenses.length + 1}`, date: `${p}-${pad(day)}`, category, scope, description,
      amount: Math.round(base * k * (0.92 + rnd() * 0.16) / 100) * 100,
    })
    exp(7, 'Alquiler de máquinas', 175000, 'Gimnasio'); exp(5, 'Monotributo', 68000, 'Gimnasio'); exp(10, 'Luz/gas', 185000, 'Gimnasio')
    exp(3, 'Agua (dispenser)', 20000, 'Gimnasio'); exp(9, 'Mutual', 120000, 'Personal'); exp(7, 'Celular', 19000, 'Personal')
    exp(12, 'Redes', 45000, 'Gimnasio', 'Publicidad y diseño'); exp(15, 'Cuotas de crédito', 160000, 'Personal')
    if (rnd() > 0.4) exp(18 + Math.floor(rnd() * 9), 'Otros gastos', 75000, 'Gimnasio', pick(['Artículos de limpieza', 'Reparación de polea', 'Colchonetas nuevas', 'Botiquín']))
    const n = 1 + Math.floor(rnd() * 3)
    for (let j = 0; j < n; j++) {
      const [concept, category, amount] = pick<[string, string, number]>([['Clase suelta', 'Clases sueltas', 12000], ['Pack 2 clases', 'Clases sueltas', 22000], ['Venta de bebidas', 'Ventas', 18000], ['Venta de remeras', 'Ventas', 36000]])
      incomes.push({ id: `i${incomes.length + 1}`, date: `${p}-${pad(2 + Math.floor(rnd() * 25))}`, concept, category, amount: Math.round(amount * k / 500) * 500, method: rnd() < 0.5 ? 'Efectivo' : 'Transferencia', note: '' })
    }
  })

  return {
    plans: [{ id: 'libre', name: 'Pase libre', price: 62000 }, { id: '3v', name: 'Hasta 3 veces', price: 56000 }, { id: '3vr', name: '3V recargo', price: 62000 }, { id: 'plr', name: 'PL recargo', price: 69000 }],
    students, charges, payments, incomes, expenses, routines: seedRoutines(), exercises: [],
    settings: {
      gymName: 'Anatomy Fitness', address: 'Dirección del gimnasio', phone: '342 000-0000', teacher: 'Profesora', logo: '', splitPersonal: true, includePersonal: true,
      methods: ['Efectivo', 'Transferencia'],
      expenseCategories: ['Alquiler de máquinas', 'Monotributo', 'Luz/gas', 'Agua (dispenser)', 'Mutual', 'Celular', 'Redes', 'Cuotas de crédito', 'Otros gastos'],
      incomeCategories: ['Clases sueltas', 'Ventas', 'Otros ingresos'],
    },
  }
}
