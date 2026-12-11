// Explicación y normas de la votación (versión adaptada al nuevo sistema automático).

export const rules: { title: string; icon: string; paragraphs: string[]; list?: string[] }[] = [
  {
    title: 'Funcionamiento',
    icon: '🗳️',
    paragraphs: [
      'En cada categoría ordenas a tus favoritos de la posición 1 a la 4: en primer lugar tu favorito, en segundo tu segundo favorito, y así hasta 4 (aunque en la primera fase haya 8 nominados).',
      'Cada posición da puntos: el 1º recibe 4 puntos, el 2º 3 puntos, el 3º 2 puntos y el 4º 1 punto. Al final se suman los puntos de todos los votantes.',
      'Ya no hay que hacer capturas de pantalla: al terminar, revisas tu papeleta y la envías. Tus votos se guardan al instante y de forma segura.',
      'Si en alguna categoría de verdad no conoces a los nominados, puedes abstenerte en ella. Pero úsalo solo cuando haga falta.',
    ],
  },
  {
    title: 'Fases',
    icon: '🏁',
    paragraphs: [
      'La votación tiene 2 fases. En la primera hay hasta 8 nominados por categoría y los 4 que más puntos sumen pasan a la fase final.',
      'Algunas categorías pueden ir directamente a la fase final si no hay suficientes nominados.',
      'En la fase final se vota igual, y el que más puntos consiga gana la categoría.',
      'Si hay un empate que impida decidir quién pasa (o quién gana), se abrirá un desempate en la web y recibirás un aviso para votarlo. Se acabó desempatar por WhatsApp.',
    ],
  },
  {
    title: 'Normas',
    icon: '📜',
    paragraphs: [
      'Cualquier intento de saltarse estas normas o de buscar «vacíos legales», por mínimo que sea, tendrá consecuencias (siempre se puede revisar el caso, pero no debería pasar).',
    ],
    list: [
      'Un solo voto por persona en cada fase. Para votar necesitas tu código personal e intransferible, que te dará la organización. No se lo pases a nadie: con él se vota en tu nombre.',
      'Votación seria y relativamente objetiva. Es una votación de gustos, pero tu voto tiene que ser lo que de verdad piensas, no «es mi amigo» ni «me voto a mí mismo y gano». Votarse a uno mismo solo vale si de verdad crees que lo mereces. Si algo es descarado habrá un toque de atención: al final el objetivo es pasarlo bien.',
      'Confidencialidad. Desde que empieza la votación hasta el final de la gala tus votos son secretos, para no desvelar ganadores antes de tiempo.',
      'No influir en el voto de nadie. Cada voto es personal y lo decide cada uno.',
    ],
  },
  {
    title: 'Términos y condiciones',
    icon: '🤝',
    paragraphs: [
      'La única condición es colaborar en todo lo posible para sacar adelante la gala. Es totalmente gratuito y lo hacemos para pasar un buen rato recordando el año.',
      'Si encuentras algún fallo, tienes una sugerencia o quieres ayudar, cuéntanoslo por cualquier vía. ¡Siempre se agradece!',
    ],
  },
];
