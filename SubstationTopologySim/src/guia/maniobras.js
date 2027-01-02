/**
 * Maniobras - SubstationTopologySim
 * La idea de cada topología y la maniobra que la justifica: lo que ella puede hacer y otra más simple no. Cada paso pasa por los enclavamientos
 * de verdad, y al final se comprueba el resultado sobre la red, no sobre el texto.
 */

const abre = (id, texto) => ({ accion: 'abre', id, texto }), cierra = (id, texto) => ({ accion: 'cierra', id, texto });
/** Bloqueo y tarjeta. Un interruptor de celda, además, se extrae. */
const consigna = (id, texto) => ({ accion: 'consigna', id, texto });
/** Un cortocircuito: abren los interruptores que lo ven. */
const falla = (id, texto) => ({ accion: 'falla', id, texto });
/** La red de afuera se corta. */
const pierde = (id, texto) => ({ accion: 'pierde', id, texto });

/**
 * idea: qué la distingue. titulo, intro y pasos: la maniobra. aislar: el equipo que tiene que quedar sin tensión y con corte a la vista.
 * sinServicio: cargas que se pierden aunque todo salga bien. cierre: qué se aprendió.
 */
export const MANIOBRAS = Object.freeze({
  SINGLE_BUS: {
    idea: 'Todo cuelga de una sola barra. Es la más barata y la más fácil de entender, y también la que más deja sin servicio.',
    titulo: 'Mantener el interruptor del trafo 1', intro: 'Hay que revisar un polo de este interruptor. Antes de que alguien lo toque tiene que quedar muerto y aislado.',
    pasos: [abre('CB-OUT1', 'Corta la carga. El interruptor es el único que puede hacerlo.'), abre('DS-OUT1', 'Con el interruptor abierto ya no pasa corriente. Ahora el corte queda a la vista.'), consigna('CB-OUT1', 'Bloquea su mando y ponle la tarjeta, para que nadie lo cierre mientras trabajan en él. Después se verifica que no haya tensión y se ponen tierras portátiles.')],
    aislar: 'CB-OUT1', sinServicio: ['LD-1'],
    cierre: 'El interruptor quedó aislado, pero la carga industrial está sin servicio hasta que termine el trabajo. Esa es la limitación de la barra simple, y la razón de la topología que sigue.'
  },
  MAIN_TRANSFER: {
    idea: 'Agrega una segunda barra y un acoplador. Con ellos, cualquier interruptor sale a mantenimiento sin que su circuito lo note.',
    titulo: 'Sacar el interruptor 1 sin cortar la carga', intro: 'El mismo trabajo que en la barra simple, pero esta vez nadie se queda sin servicio.',
    pasos: [
      cierra('CB-TIE', 'Energiza la barra de transferencia. Si tuviera una falla, este interruptor la despeja y no pasa nada más.'), cierra('DS-BYPASS1', 'Los dos caminos tienen la misma tensión, así que este seccionador se cierra sin arco. La carga queda alimentada por los dos.'),
      abre('CB-OUT1', 'La carga sigue por la barra de transferencia. Ahora la protege el acoplador.'), abre('DS-OUT1', 'Corte a la vista hacia la barra principal.'),
      abre('DS-OUT1-L', 'Y hacia la carga, que sigue viva. Sin este seccionador, el interruptor quedaría con un borne con tensión.'), consigna('CB-OUT1', 'Bloqueo y tarjeta. Se verifica que no haya tensión, se ponen tierras portátiles y recién ahí se trabaja.')
    ],
    aislar: 'CB-OUT1', cierre: 'El interruptor está aislado por los dos lados y las dos cargas siguen con servicio. Lo que esta topología no resuelve es la falla de la barra principal: si cae, cae todo.'
  },
  SECTIONALIZED_BUS: {
    idea: 'Es una barra simple partida en dos por un interruptor. Cada mitad tiene su llegada y sus salidas.',
    titulo: 'Falla en la sección 2', intro: 'Un aislador de la barra se rompe y una fase toca la estructura. Mira qué interruptores abren.',
    pasos: [falla('BB-SEC-2', 'La diferencial de barra ve la falla y abre todo lo que llega a esa sección, incluido el interruptor de sección.'), abre('DS-SEC-B', 'Separa la sección dañada para repararla. La otra sigue trabajando.')],
    sinServicio: ['LD-2'], cierre: 'Se perdió media subestación, no toda. En una barra simple, la misma falla apaga las dos salidas.'
  },
  DOUBLE_BUS_SINGLE_BREAKER: {
    idea: 'Dos barras y un acoplador. Cada circuito elige a cuál se conecta, y puede cambiarse con carga.',
    titulo: 'Vaciar la barra 1 sin cortar nada', intro: 'Hay que lavar los aisladores de la barra 1. Todo lo que cuelga de ella se pasa a la barra 2, en servicio.',
    pasos: [
      cierra('DS-SRC-B2', 'El acoplador está cerrado: las dos barras tienen la misma tensión, y el segundo selector se cierra sin arco.'), abre('DS-SRC-B1', 'La llegada ya está en la barra 2. Este selector quedó sin corriente que cortar.'),
      cierra('DS-OUT1-B2', 'Lo mismo con el trafo 1: primero se cierra el que entra.'), abre('DS-OUT1-B1', 'Y después se abre el que sale. Nunca al revés.'),
      abre('CB-TIE', 'Nada cuelga ya de la barra 1. El acoplador le quita la tensión.'), abre('DS-TIE-1', 'Corte a la vista. La barra queda aislada.')
    ],
    aislar: 'BB-1', cierre: 'La barra 1 está muerta y las dos cargas siguen con servicio. Lo que no resuelve es el interruptor de cada circuito: para mantenerlo todavía hay que cortarlo.'
  },
  DOUBLE_BUS_TRANSFER: {
    idea: 'Junta la doble barra con la de transferencia. Puede salir cualquier barra y cualquier interruptor, con cuatro seccionadores por paño.',
    titulo: 'Sacar el interruptor del trafo 1', intro: 'El acoplador está ocupado uniendo las barras 1 y 2. Para que energice la de transferencia, primero hay que desocuparlo.',
    pasos: [
      cierra('DS-OUT2-B1', 'La línea 2 se pasa a la barra 1, con el acoplador cerrado.'), abre('DS-OUT2-B2', 'La barra 2 queda sin nada que alimentar.'), abre('CB-TIE', 'El acoplador suelta la barra 2.'), abre('DS-TIE-B2', 'Y se separa de ella.'),
      cierra('DS-TIE-T', 'Ahora apunta a la barra de transferencia.'), cierra('CB-TIE', 'La energiza, y la prueba: si tuviera una falla, abriría solo él.'), cierra('DS-OUT1-BYP', 'El trafo 1 queda alimentado por dos caminos.'),
      abre('CB-OUT1', 'La carga sigue por la transferencia.'), abre('DS-OUT1-B1', 'Corte a la vista hacia las barras.'), abre('DS-OUT1-L', 'Y hacia el transformador, que sigue vivo.'), consigna('CB-OUT1', 'Bloqueo y tarjeta.')
    ],
    aislar: 'CB-OUT1', cierre: 'Once maniobras y nadie se quedó sin servicio. Esa es la fuerza de esta topología, y también su riesgo: hay más que equivocarse. Por eso los enclavamientos.'
  },
  RING_BUS: {
    idea: 'No hay barras. Los interruptores forman un anillo y cada circuito entra entre dos de ellos.',
    titulo: 'Sacar un interruptor del anillo', intro: 'Con un interruptor por circuito, esta topología hace lo que la barra de transferencia hace con una barra y un interruptor más.',
    pasos: [abre('CB-RING-1', 'El anillo se abre, pero cada circuito sigue alimentado por su otro interruptor.'), abre('DS-1A', 'Corte a la vista hacia el nodo norte.'), abre('DS-1B', 'Y hacia el nodo oeste.'), consigna('CB-RING-1', 'Bloqueo y tarjeta.')],
    aislar: 'CB-RING-1', cierre: 'Cuatro pasos y las tres cargas siguen con servicio. Mientras dure el trabajo el anillo está abierto: otra falla sí dejaría a alguien sin servicio.'
  },
  RING_BUS_6CB: {
    idea: 'El mismo anillo con seis circuitos. Las dos líneas de llegada entran en nodos opuestos, y no es casualidad.',
    titulo: 'Partir el anillo en dos', intro: 'La peor noche: dos interruptores del anillo quedan abiertos al mismo tiempo.',
    pasos: [abre('CB-R2', 'El primero abre el anillo. Todavía no se nota.'), abre('CB-R5', 'El segundo lo parte en dos mitades que ya no se tocan.')],
    cierre: 'Quedaron dos islas, cada una con una línea y sus cargas. Si las dos líneas estuvieran en nodos vecinos, una de las mitades se habría apagado completa.'
  },
  BREAKER_AND_A_HALF: {
    idea: 'Dos barras unidas por calles de tres interruptores, con dos circuitos por calle. Es la de las subestaciones troncales.',
    titulo: 'Se cae la barra 1 completa', intro: 'En una barra simple, esto apaga todo. Aquí mira cuántos circuitos se pierden.',
    pasos: [falla('BB-1', 'Abren los dos interruptores que llegan a ella, y nada más.'), abre('DS-1A', 'Separa la calle 1 de la barra dañada.'), abre('DS-3A', 'Y la calle 2. Ya se puede reparar.')],
    aislar: 'BB-1', cierre: 'Ninguno. Los circuitos siguen por la barra 2 y por los interruptores centrales, y nadie alcanzó a notarlo.'
  },
  DOUBLE_BUS_DOUBLE_BREAKER: {
    idea: 'Cada circuito tiene dos interruptores propios, uno a cada barra. No hay nada compartido, y se paga.',
    titulo: 'Se cae la barra 1 completa', intro: 'Cada circuito está conectado a las dos barras al mismo tiempo, por interruptores distintos.',
    pasos: [falla('BB-1', 'Abren los tres interruptores de esa barra.'), abre('DS-1A', 'Separa la llegada.'), abre('DS-2A', 'El trafo 1.'), abre('DS-3A', 'Y el trafo 2. La barra queda aislada.')],
    aislar: 'BB-1', cierre: 'No se perdió nada, y no hubo que pasar circuitos de una barra a otra: ya estaban en las dos. Cuesta dos interruptores por circuito, contra uno y medio de la anterior.'
  },
  H_SCHEME_BRIDGE: {
    idea: 'Dos líneas, dos transformadores y un puente entre ellos, con tres interruptores en total. Vista desde arriba es una H.',
    titulo: 'Se corta la línea 1, y hay que repararla', intro: 'Un árbol cae sobre la línea 1. Primero se despeja la falla y después se entrega la línea a la cuadrilla.',
    pasos: [falla('SRC-L1', 'Abre el interruptor de la línea 1. El puente ya estaba cerrado, y la línea 2 toma los dos transformadores.'), abre('DS-L1-L', 'Corte a la vista entre el patio y la línea.'), cierra('ES-L1', 'Se verifica que no haya tensión y la línea queda unida a la malla. Recién ahora alguien puede subir a repararla.')],
    cierre: 'Los dos transformadores siguen en servicio con una sola línea, y la otra quedó lista para trabajar: cortada, separada y a tierra.'
  },
  LINE_BRIDGE: {
    idea: 'El puente va del lado de las líneas, y los interruptores, en los transformadores. Conviene cuando el que más se desconecta es el transformador.',
    titulo: 'Falla el trafo 1', intro: 'Una falla interna empuja el aceite del estanque. El relé Buchholz lo siente y da la orden de abrir.',
    pasos: [falla('TR-1', 'Abre solo el interruptor de ese transformador. Las dos líneas siguen unidas por el puente.'), abre('DS-T1', 'Corte a la vista. El transformador queda listo para revisarlo.')],
    sinServicio: ['LD-1'], cierre: 'Se perdió una salida y las líneas ni se enteraron. En el puente en H, con los interruptores en las líneas, esta falla abre también una de ellas.'
  },
  DUAL_RADIAL: {
    idea: 'Dos redes alimentan dos semibarras separadas. Un enlace abierto espera para unirlas cuando una red falte.',
    titulo: 'Se corta la red del hospital', intro: 'El TP de la llegada 1 avisa que ya no hay tensión. Lo que sigue lo hace la transferencia automática sola.',
    pasos: [pierde('SRC-1', 'La red 1 se corta, y el hospital queda a oscuras.'), abre('CB-SRC1', 'Primero se separa de la red muerta: si no, el enlace la alimentaría de vuelta.'), cierra('CB-ATS', 'Y recién entonces cierra el enlace. La red 2 toma las dos semibarras.')],
    cierre: 'El hospital volvió en segundos. Por eso cada red tiene que poder con las dos cargas, aunque casi siempre lleve una sola.'
  },
  OPEN_RING_DISTRIBUTION: {
    idea: 'Así se distribuye en una ciudad: un cable pasa por todos los centros y vuelve, pero se opera abierto en un punto.',
    titulo: 'Una excavadora corta el cable', intro: 'El cable que viene de la cabecera queda dañado antes del centro 1.',
    pasos: [falla('TC-MAIN', 'Abre la celda de la cabecera, y el centro 1 se queda sin servicio.'), abre('DS-CT1-A', 'Separa el cable dañado del centro. Del otro lado ya abrió la cabecera.'), cierra('DS-OPEN', 'Y se entra por el otro lado. Este sí se cierra con carga: tiene cámara de corte.')],
    cierre: 'Con dos maniobras volvió el servicio, y el cable se repara sin apuro. La interrupción duró lo que se demoró en llegar la cuadrilla, o unos segundos si es telecomandado.'
  },
  GIS_COMPACT: {
    idea: 'Una doble barra dentro de tubos con gas SF6. Ocupa una fracción de un patio al aire y cabe en un subterráneo.',
    titulo: 'Fuga de gas en la barra 1', intro: 'Baja la presión en un compartimento. Hay que vaciar esa barra antes de que pierda aislación.',
    pasos: [
      cierra('DS-SRC1-B2', 'El cable 1 entra a la barra 2. El corte no se ve, pero el indicador enclavado dice en qué posición está.'), abre('DS-SRC1-B1', 'Y sale de la barra 1.'), cierra('DS-OUT1-B2', 'El trafo 1 hace lo mismo.'), abre('DS-OUT1-B1', 'Nada cuelga ya de la barra con fuga.'),
      abre('CB-TIE', 'El acoplador le quita la tensión.'), abre('DS-TIE-1', 'Y queda separada.')
    ],
    aislar: 'BB-GIS-1', cierre: 'La barra quedó sin tensión y las dos cargas siguen con servicio. Encapsulada, la maniobra es la misma que al aire; lo que cambia es que reparar por dentro demora mucho más.'
  },
  SOLAR_PV_COLLECTOR: {
    idea: 'Varios campos solares se juntan en una barra de 23 kV, y un solo transformador los sube a 110.',
    titulo: 'Falla un campo solar', intro: 'Se daña la aislación de un cable en el campo 1, a mediodía.',
    pasos: [falla('PV-1', 'Abre su celda y nada más. Los otros dos siguen inyectando.'), consigna('CB-PV1', 'La celda se extrae: el corte queda a la vista.'), cierra('ES-PV1', 'Se verifica que no haya tensión y el cable queda a tierra. Los paneles la dan mientras haya sol, así que esto no se salta.')],
    cierre: 'El parque perdió un tercio de su potencia, no toda. Su punto débil es otro: hay un solo transformador elevador, y si falla se detiene todo.'
  },
  WIND_FARM_EVACUATION: {
    idea: 'Como la solar, pero en 33 kV y con un STATCOM en la barra, que sostiene la tensión cuando cambia el viento.',
    titulo: 'Falla el STATCOM', intro: 'Un módulo del convertidor se cortocircuita con el parque a plena potencia.',
    pasos: [falla('LD-COMP', 'Abre la celda del STATCOM. El parque sigue entregando energía.'), consigna('CB-COMP', 'Se extrae para revisarlo.')],
    sinServicio: ['LD-COMP'], cierre: 'El parque siguió en línea porque el STATCOM tiene su propio interruptor. Colgado directo de la barra, su falla lo habría detenido completo.'
  },
  HEAVY_INDUSTRIAL: {
    idea: 'Dos líneas con su transformador cada una, y dos barras de 23 kV unidas. El molino y la flotación van en barras distintas.',
    titulo: 'Falla el trafo 1', intro: 'El molino está a plena carga cuando el trafo 1 se daña por dentro.',
    pasos: [falla('TR-1', 'La diferencial abre por los dos lados: el interruptor de 220 y la celda de 23 kV. Sin esa celda, el trafo 2 seguiría alimentando la falla por el enlace.'), consigna('CB-BT1', 'La celda se extrae.'), abre('DS-U1-L', 'Y el paño se separa de la línea.')],
    cierre: 'El trafo 2 tomó las dos barras y la planta no paró. Para eso cada transformador se compra con capacidad para toda la planta.'
  },
  MISSION_CRITICAL_DATA_CENTER: {
    idea: 'Dos sistemas completos que no se tocan. Cada sala se alimenta de los dos al mismo tiempo, y con uno le basta.',
    titulo: 'Se cae el sistema A', intro: 'La peor falla posible: la barra A, con las salas trabajando.',
    pasos: [falla('BB-DC-A', 'Abre la celda de la red A, y esa barra se apaga. No hay transferencia ni espera: las salas ya estaban tomando energía de la B.')],
    cierre: 'Ningún servidor se apagó. Eso es 2N: no se cambia al respaldo, porque el respaldo ya está trabajando.'
  }
});

/** El orden en que conviene recorrerlas: cada una resuelve lo que la anterior dejó pendiente. */
export const RUTA = Object.freeze(Object.keys(MANIOBRAS));
