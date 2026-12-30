import { EXERCISES } from './exercises'
export interface RoutineItem { exerciseId: string; sets: number; reps: string; rest: string; note: string }
export interface Routine { id: string; name: string; goal: string; level: string; notes: string; days: { name: string; items: RoutineItem[] }[]; studentIds: string[] }

const id = (name: string) => { const e = EXERCISES.find((x) => x.name === name); if (!e) throw new Error('Ejercicio inexistente: ' + name); return e.id }
const day = (name: string, list: [string, number, string, string][]) => ({ name, items: list.map(([n, sets, reps, rest]) => ({ exerciseId: id(n), sets, reps, rest, note: '' })) })

export const seedRoutines = (): Routine[] => [
  { id: 'r1', name: 'Cuerpo completo inicial', goal: 'Adaptación', level: 'Inicial', notes: 'Empezá con 5 minutos de movilidad. Priorizá la técnica antes que el peso.', studentIds: ['a1', 'a2', 'a5'], days: [
    day('Día A', [['Bicicleta fija', 1, '8 min', '-'], ['Sentadilla goblet', 3, '12', '60 s'], ['Press en máquina', 3, '12', '60 s'], ['Jalón al pecho', 3, '12', '60 s'], ['Puente de glúteos', 3, '15', '45 s'], ['Plancha frontal', 3, '30 s', '45 s']]),
    day('Día B', [['Elíptico', 1, '8 min', '-'], ['Prensa de piernas', 3, '12', '60 s'], ['Remo en polea baja', 3, '12', '60 s'], ['Press de hombros con mancuernas', 3, '10', '60 s'], ['Curl femoral sentado', 3, '12', '60 s'], ['Dead bug', 3, '10 por lado', '45 s']])] },
  { id: 'r2', name: 'Glúteos y piernas', goal: 'Tonificación', level: 'Intermedio', notes: '', studentIds: ['a7'], days: [
    day('Día 1 · Glúteos', [['Hip thrust con barra', 4, '10', '90 s'], ['Peso muerto rumano', 4, '10', '90 s'], ['Sentadilla búlgara', 3, '10 por pierna', '60 s'], ['Patada de glúteo en polea', 3, '15', '45 s'], ['Abducción en máquina', 3, '20', '45 s']]),
    day('Día 2 · Cuádriceps', [['Sentadilla con barra', 4, '8', '120 s'], ['Prensa de piernas', 3, '12', '90 s'], ['Zancadas caminando', 3, '20 pasos', '60 s'], ['Extensión de cuádriceps', 3, '15', '45 s'], ['Elevación de talones de pie', 4, '15', '45 s']])] },
  { id: 'r3', name: 'Empuje, tirón y piernas', goal: 'Hipertrofia', level: 'Avanzado', notes: 'Dejá una o dos repeticiones en reserva.', studentIds: [], days: [
    day('Empuje', [['Press de banca plano', 4, '6-8', '120 s'], ['Press inclinado con mancuernas', 3, '10', '90 s'], ['Press militar con barra', 3, '8', '90 s'], ['Elevaciones laterales', 4, '15', '45 s'], ['Extensión en polea con soga', 3, '12', '60 s']]),
    day('Tirón', [['Dominadas pronas', 4, 'máx.', '120 s'], ['Remo con barra', 4, '8', '90 s'], ['Face pull', 3, '15', '45 s'], ['Curl con barra W', 3, '10', '60 s'], ['Curl martillo', 3, '12', '60 s']]),
    day('Piernas', [['Sentadilla con barra', 4, '6-8', '150 s'], ['Peso muerto rumano', 3, '10', '90 s'], ['Curl femoral acostado', 3, '12', '60 s'], ['Gemelos en prensa', 4, '15', '45 s'], ['Rueda abdominal', 3, '10', '60 s']])] },
  { id: 'r4', name: 'Circuito funcional', goal: 'Resistencia', level: 'Intermedio', notes: '40 segundos de trabajo y 20 de pausa. Cuatro vueltas.', studentIds: [], days: [
    day('Circuito', [['Swing con pesa rusa', 4, '40 s', '20 s'], ['Wall ball', 4, '40 s', '20 s'], ['Mountain climbers', 4, '40 s', '20 s'], ['Remo en TRX', 4, '40 s', '20 s'], ['Battle rope', 4, '40 s', '20 s'], ['Burpees', 4, '40 s', '60 s']])] },
]
