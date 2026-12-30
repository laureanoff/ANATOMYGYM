export type Muscle = 'Pecho' | 'Espalda' | 'Hombros' | 'Bíceps' | 'Tríceps' | 'Cuádriceps' | 'Isquios' | 'Glúteos' | 'Gemelos' | 'Core' | 'Cardio' | 'Funcional' | 'Movilidad'
export type Level = 'Inicial' | 'Intermedio' | 'Avanzado'
export interface Exercise { id: string; name: string; muscle: Muscle; equipment: string; level: Level; cue: string; custom?: boolean }

// nombre | equipamiento | nivel (1-3) | indicación técnica
const RAW: Record<Muscle, string> = {
Pecho: `Press de banca plano|Barra|2|Escápulas juntas y pies firmes.
Press inclinado con barra|Barra|2|Banco a 30°, bajá a la parte alta del pecho.
Press declinado|Barra|2|Controlá la bajada sin rebotar.
Press plano con mancuernas|Mancuernas|1|Codos a 45° del torso.
Press inclinado con mancuernas|Mancuernas|1|Juntá arriba sin chocar las mancuernas.
Aperturas planas|Mancuernas|2|Codos levemente flexionados.
Aperturas inclinadas|Mancuernas|2|Abrí hasta sentir estiramiento, sin dolor.
Cruces en polea|Polea|2|Cerrá con el pecho, no con los brazos.
Peck deck|Máquina|1|Espalda apoyada todo el recorrido.
Press en máquina|Máquina|1|Ajustá el asiento a la altura del pecho.
Flexiones de brazos|Peso corporal|2|Cuerpo en línea recta.
Flexiones con rodillas|Peso corporal|1|Cadera alineada con los hombros.
Fondos en paralelas para pecho|Paralelas|3|Inclinate hacia adelante.
Pullover con mancuerna|Mancuernas|2|Brazos casi extendidos.`,
Espalda: `Dominadas pronas|Barra fija|3|Llevá el pecho a la barra.
Dominadas supinas|Barra fija|3|Codos hacia las costillas.
Dominadas asistidas|Máquina|1|Bajá completo y controlado.
Jalón al pecho|Polea|1|Sin balancear el torso.
Jalón agarre cerrado|Polea|1|Codos pegados al cuerpo.
Jalón brazos rectos|Polea|2|Mové desde el hombro.
Remo con barra|Barra|2|Espalda neutra, torso inclinado.
Remo Pendlay|Barra|3|La barra descansa en el piso cada repetición.
Remo con mancuerna a una mano|Mancuernas|1|Llevá el codo hacia la cadera.
Remo en polea baja|Polea|1|Pecho alto, juntá escápulas.
Remo en máquina|Máquina|1|Pecho apoyado.
Remo en T|Barra|2|No redondees la zona lumbar.
Remo invertido|Barra baja|1|Cuerpo rígido como una tabla.
Peso muerto convencional|Barra|3|La barra sube pegada a las piernas.
Hiperextensiones lumbares|Banco romano|1|Subí hasta quedar en línea.
Face pull|Polea|1|Tirá hacia la frente abriendo codos.`,
Hombros: `Press militar con barra|Barra|2|Glúteos y abdomen firmes.
Press de hombros con mancuernas|Mancuernas|1|No arquees la espalda.
Press Arnold|Mancuernas|2|Rotá las muñecas al subir.
Press de hombros en máquina|Máquina|1|Codos debajo de las muñecas.
Elevaciones laterales|Mancuernas|1|Subí hasta la altura del hombro.
Elevaciones laterales en polea|Polea|2|Movimiento lento y continuo.
Elevaciones frontales|Mancuernas|1|Sin impulso.
Vuelos posteriores|Mancuernas|2|Torso inclinado, mirada al piso.
Peck deck inverso|Máquina|1|Abrí con la parte posterior del hombro.
Remo al mentón|Barra|2|Codos por encima de las muñecas.
Encogimientos de hombros|Mancuernas|1|Subí recto, sin rotar.
Push press|Barra|3|Impulsá con las piernas.
Rotación externa con banda|Banda|1|Codo pegado al costado.`,
'Bíceps': `Curl con barra|Barra|1|Codos fijos al costado.
Curl con barra W|Barra W|1|Más cómodo para las muñecas.
Curl alterno con mancuernas|Mancuernas|1|Supiná al subir.
Curl martillo|Mancuernas|1|Palmas enfrentadas.
Curl concentrado|Mancuernas|1|Codo apoyado en el muslo.
Curl inclinado|Mancuernas|2|Brazos colgando atrás del torso.
Curl en banco Scott|Barra W|2|No extiendas de golpe.
Curl en polea baja|Polea|1|Tensión constante.
Curl araña|Mancuernas|2|Pecho apoyado en banco inclinado.
Curl con banda|Banda|1|Controlá la vuelta.`,
'Tríceps': `Extensión en polea con barra|Polea|1|Codos quietos.
Extensión en polea con soga|Polea|1|Abrí la soga al final.
Press francés|Barra W|2|Bajá hacia la frente con control.
Extensión sobre la cabeza|Mancuernas|1|Codos apuntando al techo.
Patada de tríceps|Mancuernas|1|Brazo paralelo al piso.
Press cerrado|Barra|2|Manos al ancho de hombros.
Fondos en banco|Banco|1|Espalda cerca del banco.
Fondos en paralelas|Paralelas|3|Torso vertical.
Flexiones diamante|Peso corporal|3|Manos juntas bajo el pecho.
Extensión a una mano en polea|Polea|2|Extendé completo.`,
'Cuádriceps': `Sentadilla con barra|Barra|2|Rodillas siguen la punta de los pies.
Sentadilla frontal|Barra|3|Codos altos.
Sentadilla goblet|Pesa rusa|1|Peso contra el pecho.
Sentadilla en Smith|Multipower|1|Pies apenas adelantados.
Sentadilla libre sin peso|Peso corporal|1|Talones apoyados.
Sentadilla búlgara|Mancuernas|3|La mayor carga en la pierna de adelante.
Sentadilla hack|Máquina|2|Espalda bien apoyada.
Prensa de piernas|Máquina|1|No bloquees las rodillas.
Extensión de cuádriceps|Máquina|1|Pausa arriba.
Zancadas caminando|Mancuernas|2|Paso largo, torso erguido.
Estocadas fijas|Mancuernas|1|Bajá vertical.
Estocada inversa|Peso corporal|1|Paso hacia atrás controlado.
Subidas al cajón|Cajón|1|Empujá con la pierna de arriba.
Sentadilla isométrica en pared|Peso corporal|1|Muslos paralelos al piso.`,
Isquios: `Peso muerto rumano|Barra|2|Cadera atrás, rodillas semiflexionadas.
Peso muerto rumano con mancuernas|Mancuernas|1|Espalda neutra.
Peso muerto a una pierna|Mancuernas|3|Cadera nivelada.
Curl femoral acostado|Máquina|1|Cadera pegada al banco.
Curl femoral sentado|Máquina|1|Recorrido completo.
Curl femoral de pie|Máquina|1|Sin balanceo.
Curl nórdico|Peso corporal|3|Bajá lo más lento posible.
Buenos días|Barra|3|Carga liviana, espalda firme.
Curl femoral con fitball|Fitball|2|Mantené la cadera elevada.`,
'Glúteos': `Hip thrust con barra|Barra|2|Mentón al pecho, costillas abajo.
Puente de glúteos|Peso corporal|1|Apretá arriba dos segundos.
Puente a una pierna|Peso corporal|2|Sin rotar la cadera.
Patada de glúteo en polea|Polea|1|No arquees la espalda.
Patada en cuadrupedia|Tobillera|1|Abdomen activo.
Abducción en máquina|Máquina|1|Abrí controlado.
Abducción con banda|Banda|1|Pies paralelos.
Sentadilla sumo|Mancuernas|1|Puntas hacia afuera.
Peso muerto sumo|Barra|2|Empujá el piso con las piernas.
Caminata lateral con banda|Banda|1|Siempre con tensión en la banda.
Pull through|Polea|1|El movimiento sale de la cadera.`,
Gemelos: `Elevación de talones de pie|Máquina|1|Recorrido completo.
Elevación de talones sentado|Máquina|1|Pausa abajo.
Gemelos en prensa|Máquina|1|Rodillas casi extendidas.
Elevación de talones a una pierna|Peso corporal|2|Apoyate para el equilibrio.
Saltos a la soga|Soga|1|Rebote corto y suave.`,
Core: `Plancha frontal|Peso corporal|1|No dejes caer la cadera.
Plancha lateral|Peso corporal|1|Hombro sobre el codo.
Crunch abdominal|Peso corporal|1|No tires del cuello.
Crunch en polea|Polea|2|Flexioná la columna, no la cadera.
Elevación de piernas acostado|Peso corporal|2|Zona lumbar pegada al piso.
Elevación de piernas colgado|Barra fija|3|Sin balanceo.
Bicicleta abdominal|Peso corporal|1|Rotá desde el torso.
Giro ruso|Disco|2|Espalda recta.
Dead bug|Peso corporal|1|Lumbar apoyada todo el tiempo.
Bird dog|Peso corporal|1|Extendé sin mover la cadera.
Rueda abdominal|Rueda|3|Glúteos apretados.
Mountain climbers|Peso corporal|2|Hombros sobre las manos.
Press Pallof|Polea|1|Resistí la rotación.
Hollow hold|Peso corporal|3|Lumbar contra el piso.`,
Cardio: `Cinta: caminata inclinada|Cinta|1|Sin agarrarte de las barandas.
Cinta: trote|Cinta|1|Pisada suave.
Cinta: intervalos|Cinta|2|Alterná fuerte y suave.
Bicicleta fija|Bicicleta|1|Ajustá la altura del asiento.
Spinning por intervalos|Bicicleta|2|Cadencia controlada.
Elíptico|Elíptico|1|Torso erguido.
Remo ergómetro|Remo|2|Piernas, cadera y recién brazos.
Escalador|Máquina|2|Pisá con todo el pie.
Jumping jacks|Peso corporal|1|Aterrizá suave.
Skipping|Peso corporal|1|Rodillas a la cadera.`,
Funcional: `Burpees|Peso corporal|3|Mantené el abdomen firme al caer.
Swing con pesa rusa|Pesa rusa|2|El impulso sale de la cadera.
Thruster|Mancuernas|3|Sentadilla y press en un gesto.
Clean con mancuernas|Mancuernas|3|Recibí con las rodillas flexionadas.
Wall ball|Balón medicinal|2|Sentadilla completa y lanzá.
Slam ball|Balón medicinal|2|Usá todo el cuerpo.
Salto al cajón|Cajón|2|Bajá caminando.
Caminata del granjero|Mancuernas|1|Hombros atrás.
Battle rope|Sogas|2|Rodillas semiflexionadas.
Turkish get-up|Pesa rusa|3|Mirá la pesa en todo momento.
Sentadilla con press en TRX|TRX|1|Cuerpo tenso.
Remo en TRX|TRX|1|Cuerpo en línea.`,
Movilidad: `Movilidad de cadera 90/90|Peso corporal|1|Respirá en cada cambio.
Gato y camello|Peso corporal|1|Mové vértebra por vértebra.
Rotación torácica|Peso corporal|1|La cadera no se mueve.
Estiramiento de isquios|Banda|1|Sin rebotes.
Estiramiento de cuádriceps|Peso corporal|1|Rodillas juntas.
Estiramiento de flexores de cadera|Peso corporal|1|Pelvis hacia adelante.
Postura del niño|Peso corporal|1|Relajá la espalda.
Dislocaciones con banda|Banda|1|Brazos extendidos, sin forzar.
Movilidad de tobillo en pared|Peso corporal|1|Talón apoyado.
Foam roller en espalda|Rodillo|1|Lento, sin pasar por la zona lumbar.`,
}
const LEVELS: Level[] = ['Inicial', 'Intermedio', 'Avanzado']
export const MUSCLES = Object.keys(RAW) as Muscle[]
export const EXERCISES: Exercise[] = MUSCLES.flatMap((muscle) => RAW[muscle].split('\n').map((line) => {
  const [name, equipment, level, cue] = line.split('|')
  return { id: name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, muscle, equipment, level: LEVELS[+level - 1], cue }
}))
