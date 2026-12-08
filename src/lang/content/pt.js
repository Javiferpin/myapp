// Contenido de portugués de Brasil (nivel A2-B1). Escrito para MyApp.
export default {
  code: 'pt', name: 'Portugués (Brasil)', flag: '🇧🇷', tts: 'pt-BR', rec: 'pt-BR',
  podcasts: [
    {
      id: 'pt-p1', title: 'No restaurante', topic: 'Comida', icon: '🍽️',
      speakers: { A: 'Garçom', B: 'Lucas' },
      lines: [
        ['A', 'Boa noite! Mesa para quantas pessoas?'],
        ['B', 'Boa noite. Para duas, por favor. Minha namorada já está chegando.'],
        ['A', 'Claro, podem sentar aqui perto da janela. Vocês querem beber alguma coisa?'],
        ['B', 'Eu quero um suco de maracujá, e ela vai querer uma água com gás.'],
        ['A', 'Perfeito. Hoje o prato do dia é feijoada. Está muito boa!'],
        ['B', 'Que legal! Eu nunca comi feijoada de verdade. É muito pesada?'],
        ['A', 'Um pouco, mas vale a pena. Vem com arroz, couve, farofa e laranja.'],
        ['B', 'Então vou pedir uma feijoada para dividir. E de sobremesa, o que vocês têm?'],
        ['A', 'Temos pudim de leite e brigadeiro. O pudim é caseiro.'],
        ['B', 'Ótimo. Depois a gente pede o pudim. Obrigado!']
      ],
      vocab: [['garçom', 'camarero'], ['namorada', 'novia'], ['suco', 'zumo'], ['que legal!', '¡qué guay!'], ['vale a pena', 'merece la pena'], ['a gente', 'nosotros (coloquial)']],
      questions: [
        { q: 'O que Lucas pede para beber?', options: ['Uma cerveja', 'Um suco de maracujá', 'Um café', 'Água sem gás'], a: 1 },
        { q: 'Qual é o prato do dia?', options: ['Pizza', 'Feijoada', 'Peixe', 'Salada'], a: 1 },
        { q: 'Que sobremesa é caseira?', options: ['O brigadeiro', 'O sorvete', 'O pudim', 'O bolo'], a: 2 }
      ]
    },
    {
      id: 'pt-p2', title: 'Minha rotina', topic: 'Día a día', icon: '⏰',
      speakers: { A: 'Narrador' },
      lines: [
        ['A', 'Oi, meu nome é Rafael e eu moro em São Paulo. Vou contar como é o meu dia.'],
        ['A', 'Eu acordo às seis e meia, porque o trânsito aqui é muito ruim. Tomo um café rápido e pego o metrô para o trabalho.'],
        ['A', 'Eu trabalho numa empresa de tecnologia. A gente começa às oito e meia e almoça ao meio-dia. Normalmente eu como arroz, feijão, salada e um pouco de carne.'],
        ['A', 'Depois do trabalho, três vezes por semana, eu vou para a academia. Gosto de treinar perna e costas.'],
        ['A', 'À noite, eu janto com minha namorada e às vezes a gente assiste a uma série. Eu durmo por volta das onze.'],
        ['A', 'No fim de semana é diferente: eu acordo tarde, vejo os amigos e, se faz sol, vamos para o parque Ibirapuera.']
      ],
      vocab: [['acordar', 'despertarse'], ['trânsito', 'tráfico'], ['pegar o metrô', 'coger el metro'], ['academia', 'gimnasio'], ['assistir a', 'ver (una serie, una película)'], ['por volta de', 'alrededor de']],
      questions: [
        { q: 'Por que Rafael acorda cedo?', options: ['Porque gosta', 'Por causa do trânsito', 'Porque vai correr', 'Porque tem um cachorro'], a: 1 },
        { q: 'Quantas vezes por semana ele vai para a academia?', options: ['Uma', 'Duas', 'Três', 'Todos os dias'], a: 2 },
        { q: 'O que ele faz no fim de semana se faz sol?', options: ['Vai ao parque', 'Fica em casa', 'Trabalha', 'Vai à praia'], a: 0 }
      ]
    },
    {
      id: 'pt-p3', title: 'Na academia', topic: 'Gimnasio', icon: '🏋️',
      speakers: { A: 'Bruno', B: 'Carla' },
      lines: [
        ['A', 'E aí, Carla! Tudo bem? Faz tempo que não te vejo aqui.'],
        ['B', 'Oi, Bruno! Tudo ótimo. Eu estava viajando, voltei semana passada.'],
        ['A', 'Que bom! O que você vai treinar hoje?'],
        ['B', 'Hoje é dia de perna. Agachamento, leg press e cadeira extensora. E você?'],
        ['A', 'Peito e tríceps. Mas estou meio cansado, dormi mal.'],
        ['B', 'Então vai mais leve hoje. Não adianta forçar e se machucar.'],
        ['A', 'Verdade. Ei, depois do treino, quer tomar um açaí?'],
        ['B', 'Bora! Te encontro na saída daqui a uma hora.']
      ],
      vocab: [['E aí?', '¿Qué tal? (informal)'], ['faz tempo', 'hace tiempo'], ['agachamento', 'sentadilla'], ['meio cansado', 'un poco cansado'], ['não adianta', 'no sirve de nada'], ['bora!', '¡vamos! (coloquial)']],
      questions: [
        { q: 'Por que Carla não estava na academia?', options: ['Estava doente', 'Estava viajando', 'Mudou de academia', 'Estava trabalhando muito'], a: 1 },
        { q: 'O que Bruno vai treinar?', options: ['Perna', 'Costas', 'Peito e tríceps', 'Ombro'], a: 2 },
        { q: 'O que eles vão fazer depois?', options: ['Correr', 'Tomar um açaí', 'Jantar', 'Ir ao cinema'], a: 1 }
      ]
    },
    {
      id: 'pt-p4', title: 'Uma viagem ao Rio', topic: 'Viajes', icon: '🏖️',
      speakers: { A: 'Narradora' },
      lines: [
        ['A', 'No ano passado eu fiz minha primeira viagem ao Rio de Janeiro, e foi incrível.'],
        ['A', 'Eu fiquei num hotel em Copacabana, bem perto da praia. Todos os dias eu acordava cedo para correr no calçadão.'],
        ['A', 'No segundo dia, subimos o Pão de Açúcar de bondinho. A vista lá de cima é maravilhosa, dá para ver a cidade inteira.'],
        ['A', 'Também fomos ao Cristo Redentor, mas estava cheio de turistas e um pouco nublado. Mesmo assim, valeu a pena.'],
        ['A', 'O que eu mais gostei foram as pessoas. Os cariocas são muito simpáticos e sempre querem conversar.'],
        ['A', 'Eu quero voltar no Carnaval. Dizem que é uma experiência única!']
      ],
      vocab: [['calçadão', 'paseo marítimo'], ['bondinho', 'teleférico'], ['dá para ver', 'se puede ver'], ['nublado', 'nublado'], ['mesmo assim', 'aun así'], ['carioca', 'de Río de Janeiro']],
      questions: [
        { q: 'Onde ela ficou?', options: ['Em Ipanema', 'Em Copacabana', 'No centro', 'Na casa de amigos'], a: 1 },
        { q: 'Como estava o tempo no Cristo Redentor?', options: ['Muito sol', 'Chovendo', 'Um pouco nublado', 'Muito frio'], a: 2 },
        { q: 'Quando ela quer voltar?', options: ['No Natal', 'No Carnaval', 'No inverno', 'Nunca'], a: 1 }
      ]
    },
    {
      id: 'pt-p5', title: 'Procurando apartamento', topic: 'Casa', icon: '🏠',
      speakers: { A: 'Corretora', B: 'Diego' },
      lines: [
        ['A', 'Bom dia! Você é o Diego? Vamos ver o apartamento?'],
        ['B', 'Bom dia! Sou eu, sim. Quantos quartos ele tem?'],
        ['A', 'Dois quartos, uma sala, cozinha e um banheiro. E tem uma varanda pequena.'],
        ['B', 'Legal. E quanto é o aluguel?'],
        ['A', 'Dois mil e quinhentos reais por mês, mais o condomínio.'],
        ['B', 'Hmm, é um pouco caro para mim. O condomínio inclui o quê?'],
        ['A', 'Inclui água, portaria vinte e quatro horas e uma academia no prédio.'],
        ['B', 'Uma academia no prédio? Isso muda tudo! Posso pensar e te ligar amanhã?'],
        ['A', 'Claro, sem problema. Mas tem outras pessoas interessadas, então não demora muito!']
      ],
      vocab: [['corretora', 'agente inmobiliaria'], ['quarto', 'habitación, dormitorio'], ['aluguel', 'alquiler'], ['condomínio', 'gastos de comunidad'], ['prédio', 'edificio'], ['ligar', 'llamar por teléfono']],
      questions: [
        { q: 'Quantos quartos tem o apartamento?', options: ['Um', 'Dois', 'Três', 'Quatro'], a: 1 },
        { q: 'O que o condomínio inclui?', options: ['Internet', 'Água, portaria e academia', 'Luz e gás', 'Garagem'], a: 1 },
        { q: 'O que Diego vai fazer?', options: ['Alugar na hora', 'Pensar e ligar amanhã', 'Procurar outro', 'Comprar o apartamento'], a: 1 }
      ]
    },
    {
      id: 'pt-p6', title: 'Planos para o sábado', topic: 'Amigos', icon: '🎉',
      speakers: { A: 'Ana', B: 'Pedro' },
      lines: [
        ['A', 'Pedro, você está livre no sábado?'],
        ['B', 'Acho que sim. Por quê?'],
        ['A', 'A gente está pensando em fazer um churrasco na casa da Júlia. Você topa?'],
        ['B', 'Topo, claro! A que horas?'],
        ['A', 'Lá pelas duas da tarde. Cada um leva alguma coisa.'],
        ['B', 'Beleza. Eu posso levar a carne, conheço um açougue muito bom aqui perto.'],
        ['A', 'Perfeito! E se chover, a gente fica dentro de casa e assiste ao jogo.'],
        ['B', 'Fechado. Até sábado!']
      ],
      vocab: [['churrasco', 'barbacoa'], ['você topa?', '¿te apuntas?'], ['lá pelas', 'sobre las (hora aproximada)'], ['beleza', 'vale, guay'], ['açougue', 'carnicería'], ['fechado', 'trato hecho']],
      questions: [
        { q: 'Onde vai ser o churrasco?', options: ['Na casa da Ana', 'Na casa da Júlia', 'No parque', 'Na praia'], a: 1 },
        { q: 'O que Pedro vai levar?', options: ['Bebidas', 'Sobremesa', 'A carne', 'Nada'], a: 2 },
        { q: 'O que eles fazem se chover?', options: ['Cancelam', 'Vão ao cinema', 'Ficam em casa e assistem ao jogo', 'Vão a um restaurante'], a: 2 }
      ]
    }
  ],
  exercises: [
    // Traducir
    { type: 'tr', es: 'Me llamo Javier y tengo veinticinco años.', answers: ['meu nome é javier e eu tenho vinte e cinco anos', 'me chamo javier e tenho vinte e cinco anos', 'meu nome é javier e tenho vinte e cinco anos', 'eu me chamo javier e tenho vinte e cinco anos'] },
    { type: 'tr', es: 'Voy al gimnasio tres veces por semana.', answers: ['eu vou para a academia três vezes por semana', 'vou à academia três vezes por semana', 'vou para a academia três vezes por semana', 'eu vou à academia três vezes por semana'] },
    { type: 'tr', es: '¿Cuánto cuesta?', answers: ['quanto custa', 'quanto é'] },
    { type: 'tr', es: 'Nosotros vamos a la playa mañana.', answers: ['a gente vai para a praia amanhã', 'nós vamos à praia amanhã', 'nós vamos para a praia amanhã', 'a gente vai à praia amanhã'] },
    { type: 'tr', es: 'Me gusta mucho la comida brasileña.', answers: ['eu gosto muito da comida brasileira', 'gosto muito da comida brasileira', 'eu gosto muito de comida brasileira', 'gosto muito de comida brasileira'] },
    { type: 'tr', es: 'No entiendo, ¿puedes repetir?', answers: ['não entendi, pode repetir', 'eu não entendo, pode repetir', 'não entendo, você pode repetir', 'não entendi, você pode repetir'] },
    { type: 'tr', es: 'Estoy cansado porque dormí poco.', answers: ['estou cansado porque dormi pouco', 'eu estou cansado porque dormi pouco'] },
    { type: 'tr', es: 'Mi novia trabaja en un hospital.', answers: ['minha namorada trabalha num hospital', 'minha namorada trabalha em um hospital'] },
    // Completar
    { type: 'cloze', text: 'Eu ___ brasileiro, mas moro na Espanha.', options: ['não sou', 'não estou', 'não tenho', 'não fico'], a: 0 },
    { type: 'cloze', text: 'Hoje eu ___ muito cansado.', options: ['estou', 'sou', 'tenho', 'faço'], a: 0 },
    { type: 'cloze', text: 'Você gosta ___ futebol?', options: ['de', 'do', 'da', 'em'], a: 1 },
    { type: 'cloze', text: 'Ontem eu ___ ao cinema com meus amigos.', options: ['fui', 'vou', 'ia', 'foi'], a: 0 },
    { type: 'cloze', text: 'A gente ___ pizza no sábado.', options: ['comeu', 'comemos', 'comeram', 'come'], a: 0 },
    { type: 'cloze', text: 'Eu moro ___ São Paulo.', options: ['em', 'no', 'na', 'a'], a: 0 },
    { type: 'cloze', text: 'Faz dois anos ___ eu estudo português.', options: ['que', 'quando', 'desde', 'por'], a: 0 },
    { type: 'cloze', text: 'Amanhã eu ___ trabalhar cedo.', options: ['vou', 'fui', 'ia', 'vai'], a: 0 },
    { type: 'cloze', text: 'Eu ___ fome. Vamos comer?', options: ['estou com', 'sou', 'faço', 'fico de'], a: 0 },
    // Ordenar
    { type: 'order', t: 'Eu gosto muito de viajar' },
    { type: 'order', t: 'Onde fica a estação de metrô' },
    { type: 'order', t: 'A gente vai sair hoje à noite' },
    { type: 'order', t: 'Eu nunca fui ao Brasil' },
    { type: 'order', t: 'Você quer tomar um café comigo' },
    // Errores típicos de hispanohablantes / falsos amigos
    { type: 'mc', q: '"Esquisito" significa…', options: ['Exquisito', 'Raro, extraño', 'Caro'], a: 1, why: 'Exquisito = delicioso / gostoso.' },
    { type: 'mc', q: '"Polvo" significa…', options: ['Polvo (suciedad)', 'Pulpo', 'Pólvora'], a: 1, why: 'Polvo (suciedad) = poeira.' },
    { type: 'mc', q: '"Exquisito" (comida muy rica) en portugués:', options: ['Esquisito', 'Gostoso / delicioso', 'Rico'], a: 1, why: '"Esquisito" es raro. Cuidado.' },
    { type: 'mc', q: '"Borracha" significa…', options: ['Borracha (ebria)', 'Goma de borrar', 'Botella'], a: 1, why: 'Borracho = bêbado.' },
    { type: 'mc', q: '"Oficina" significa…', options: ['Oficina', 'Taller (mecánico)', 'Despacho'], a: 1, why: 'Oficina (lugar de trabajo) = escritório.' },
    { type: 'mc', q: '"Pelado" significa…', options: ['Calvo', 'Desnudo', 'Pelado (fruta)'], a: 1, why: 'Calvo = careca.' },
    { type: 'mc', q: '¿Cómo dices "me gusta el café"?', options: ['Me gusta o café', 'Eu gosto do café / de café', 'Eu gosto o café'], a: 1, why: '"Gostar" siempre lleva "de": gosto de, gosto do, gosto da.' },
    { type: 'mc', q: '"Ninguém" significa…', options: ['Ninguno', 'Nadie', 'Nunca'], a: 1, why: 'Ninguno = nenhum.' },
    { type: 'mc', q: '"Cena" significa…', options: ['Cena (comida)', 'Escena', 'Cesta'], a: 1, why: 'Cena (comida) = jantar.' },
    { type: 'mc', q: 'En Brasil, "nosotros vamos" en conversación normal se dice sobre todo…', options: ['Nós vamos / a gente vai', 'Vós ides', 'Nos vamos'], a: 0, why: '"A gente vai" es muy común en el habla del día a día.' },
    // Dictado
    { type: 'dict', t: 'Eu moro perto da praia.' },
    { type: 'dict', t: 'Você quer ir ao cinema hoje?' },
    { type: 'dict', t: 'A gente se vê amanhã.' },
    { type: 'dict', t: 'Quanto custa esse tênis?' },
    // Decir en voz alta
    { type: 'say', t: 'Oi, tudo bem? Meu nome é Javier.' },
    { type: 'say', t: 'Eu vou para a academia depois do trabalho.' },
    { type: 'say', t: 'Você pode falar mais devagar, por favor?' },
    { type: 'say', t: 'Eu gosto muito de viajar e conhecer pessoas.' },
    { type: 'say', t: 'Que legal! Vamos marcar alguma coisa?' }
  ],
  conversations: [
    { id: 'pt-c1', title: 'Apresente-se', icon: '🙋', intro: 'Preséntate: nombre, edad, trabajo, gustos.', questions: ['Qual é o seu nome?', 'De onde você é?', 'Com o que você trabalha?', 'O que você gosta de fazer no tempo livre?', 'Por que você está aprendendo português?'], phrases: ['Meu nome é…', 'Eu sou de…', 'Eu trabalho com…', 'Eu gosto de…', 'Eu quero…'] },
    { id: 'pt-c2', title: 'Sua rotina', icon: '⏰', intro: 'Describe tu día normal.', questions: ['A que horas você acorda?', 'Como você vai para o trabalho?', 'O que você come no almoço?', 'O que você faz depois do trabalho?', 'A que horas você dorme?'], phrases: ['Eu acordo às…', 'Normalmente…', 'Depois do trabalho…', 'Às vezes…', 'Por volta das…'] },
    { id: 'pt-c3', title: 'No restaurante', icon: '🍽️', intro: 'Pide comida y bebida en un restaurante.', questions: ['Boa noite! Mesa para quantos?', 'O que vocês vão beber?', 'Já escolheram o prato?', 'Está tudo bem com a comida?', 'Vão querer sobremesa?'], phrases: ['Eu quero…', 'Para mim, um/uma…', 'O que você recomenda?', 'A conta, por favor', 'Estava ótimo, obrigado'] },
    { id: 'pt-c4', title: 'Seu fim de semana', icon: '🎉', intro: 'Cuenta tu fin de semana (pasado).', questions: ['O que você fez no fim de semana?', 'Com quem você saiu?', 'Você foi a algum lugar legal?', 'O que você comeu?', 'O que você vai fazer no próximo fim de semana?'], phrases: ['Eu fui…', 'A gente…', 'Foi muito legal', 'Eu comi…', 'Eu vou…'] },
    { id: 'pt-c5', title: 'Viagens', icon: '✈️', intro: 'Habla de viajes pasados y futuros.', questions: ['Você já foi ao Brasil?', 'Qual foi a sua melhor viagem?', 'Você prefere praia ou cidade?', 'Para onde você quer viajar?', 'O que você sempre leva na mala?'], phrases: ['Eu já fui…', 'Eu nunca fui…', 'Eu prefiro…', 'Eu quero conhecer…', 'Eu sempre levo…'] },
    { id: 'pt-c6', title: 'Esporte e academia', icon: '🏋️', intro: 'Habla de deporte y gimnasio.', questions: ['Você pratica algum esporte?', 'Quantas vezes por semana você treina?', 'Qual é o seu exercício favorito?', 'Você gosta de correr?', 'Qual é o seu objetivo?'], phrases: ['Eu treino… vezes por semana', 'Eu gosto de…', 'Meu exercício favorito é…', 'Eu corro…', 'Meu objetivo é…'] }
  ]
};
