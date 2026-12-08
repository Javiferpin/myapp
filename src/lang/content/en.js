// Contenido de inglés (nivel B1-B2). Escrito para MyApp.
export default {
  code: 'en', name: 'Inglés', flag: '🇺🇸', tts: 'en-US', rec: 'en-US',
  podcasts: [
    {
      id: 'en-p1', title: 'The Job Interview', topic: 'Trabajo', icon: '💼',
      speakers: { A: 'Interviewer', B: 'Daniel' },
      lines: [
        ['A', "Good morning, Daniel. Thanks for coming in today. Could you start by telling me a bit about yourself?"],
        ['B', "Sure. I'm twenty-five, I studied business, and for the last two years I've been working in a logistics company. I'm in charge of planning deliveries and dealing with suppliers."],
        ['A', "That sounds interesting. Why are you looking for a new job?"],
        ['B', "Honestly, I've learned a lot, but I feel I've reached a ceiling. I'd like to work somewhere international, where I can use my English every day and take on more responsibility."],
        ['A', "What would you say is your biggest strength?"],
        ['B', "I think I'm very organised and I stay calm under pressure. Last year we had a huge problem with a supplier just before Christmas, and I managed to find an alternative in less than a day."],
        ['A', "Impressive. And a weakness?"],
        ['B', "Sometimes I find it hard to delegate. I like to check everything myself. I'm working on it, though. I've started trusting my team more, and it's actually made us faster."],
        ['A', "Great. Do you have any questions for us?"],
        ['B', "Yes, actually. What does a typical day look like in this role, and how do you measure success in the first six months?"]
      ],
      vocab: [['to be in charge of', 'estar a cargo de'], ['supplier', 'proveedor'], ['to reach a ceiling', 'tocar techo'], ['under pressure', 'bajo presión'], ['to delegate', 'delegar'], ['though', 'aunque / de todas formas (al final de frase)']],
      questions: [
        { q: 'Why does Daniel want to change jobs?', options: ['He was fired', 'He wants an international role with more responsibility', 'He wants to earn less', 'He hates logistics'], a: 1 },
        { q: 'What happened before Christmas?', options: ['He went on holiday', 'There was a problem with a supplier', 'He changed teams', 'He got promoted'], a: 1 },
        { q: 'What weakness does he mention?', options: ['He is often late', 'He finds it hard to delegate', 'He gets nervous easily', 'He speaks too fast'], a: 1 }
      ]
    },
    {
      id: 'en-p2', title: 'Hitting a Plateau', topic: 'Gimnasio', icon: '🏋️',
      speakers: { A: 'Mark', B: 'Lucy' },
      lines: [
        ['A', "I don't get it. I've been stuck at eighty kilos on the bench press for almost two months."],
        ['B', "Two months? How often are you training chest?"],
        ['A', "Twice a week, same routine every time. Four sets of eight."],
        ['B', "Well, there's your problem. Your body has got used to it. Have you tried changing the rep range? Maybe do heavier sets of five for a few weeks."],
        ['A', "I could give it a go. But I'm also not sleeping much lately. Work has been crazy."],
        ['B', "That makes a huge difference. If you're sleeping five hours a night, you can't expect to recover properly. And what about food? Are you eating enough protein?"],
        ['A', "Probably not. I usually skip breakfast and have a sandwich for lunch."],
        ['B', "Okay, so it's not just the bench. Sort out your sleep, add some protein, change the reps, and I bet you'll be lifting eighty-five by the end of next month."],
        ['A', "Deal. If I do, dinner's on me."]
      ],
      vocab: [['to be stuck', 'estar estancado'], ['to get used to', 'acostumbrarse a'], ['to give it a go', 'intentarlo, probarlo'], ['to skip', 'saltarse'], ['to sort out', 'arreglar, solucionar'], ["dinner's on me", 'la cena la pago yo']],
      questions: [
        { q: 'How long has Mark been stuck?', options: ['Two weeks', 'Almost two months', 'A year', 'Since Christmas'], a: 1 },
        { q: 'What does Lucy suggest first?', options: ['Stop training', 'Change the rep range', 'Train every day', 'Buy supplements'], a: 1 },
        { q: 'What will Mark do if he reaches 85 kg?', options: ['Pay for dinner', 'Run a marathon', 'Change gyms', 'Take a holiday'], a: 0 }
      ]
    },
    {
      id: 'en-p3', title: 'Saving Money in Your Twenties', topic: 'Dinero', icon: '💰',
      speakers: { A: 'Host' },
      lines: [
        ['A', "Welcome back to Money Matters. Today we're talking about something most people put off: saving in your twenties."],
        ['A', "Here's the thing. When you're twenty-five, retirement feels like a lifetime away. But that's exactly why it matters. The earlier you start, the more time your money has to grow."],
        ['A', "Let me give you an example. If you invest two hundred euros a month from twenty-five to thirty-five, and then stop completely, you could end up with more than someone who starts at thirty-five and invests the same amount for thirty years. That's the power of compound interest."],
        ['A', "Now, I'm not saying you should live like a monk. Go out, travel, enjoy yourself. The trick is to pay yourself first. As soon as your salary comes in, move a fixed amount to savings, before you have the chance to spend it."],
        ['A', "And one more tip: keep an emergency fund. Three to six months of expenses in an account you can access easily. It's not exciting, but it'll save you a lot of stress when something goes wrong."],
        ['A', "That's all for today. See you next week."]
      ],
      vocab: [['to put off', 'posponer, dejar para luego'], ['retirement', 'jubilación'], ['to end up with', 'acabar teniendo'], ['compound interest', 'interés compuesto'], ['to pay yourself first', 'pagarte a ti primero (ahorrar antes de gastar)'], ['emergency fund', 'fondo de emergencia']],
      questions: [
        { q: 'Why does saving early matter, according to the host?', options: ['Salaries go down', 'Money has more time to grow', 'Banks prefer young people', 'Taxes are lower'], a: 1 },
        { q: "What does 'pay yourself first' mean?", options: ['Buy yourself a gift', 'Save as soon as your salary arrives', 'Ask for a raise', 'Pay your debts first'], a: 1 },
        { q: 'How big should an emergency fund be?', options: ['One week of expenses', 'Three to six months of expenses', 'Two years of salary', 'It is not necessary'], a: 1 }
      ]
    },
    {
      id: 'en-p4', title: 'A Weekend Away', topic: 'Viajes', icon: '✈️',
      speakers: { A: 'Emma', B: 'Jake' },
      lines: [
        ['A', "So, how was Lisbon? I saw your photos, it looked amazing."],
        ['B', "It was brilliant. We got really lucky with the weather, twenty degrees in November."],
        ['A', "No way! What did you get up to?"],
        ['B', "On Saturday we walked around Alfama, the old neighbourhood. It's full of narrow streets and tiny restaurants. We ended up having dinner in a place with live fado music."],
        ['A', "That sounds so nice. Was it expensive?"],
        ['B', "Not at all, cheaper than here, to be honest. The only thing that was a pain was the hills. My legs were killing me by the end of the day."],
        ['A', "Ha, good training for the gym. Would you go back?"],
        ['B', "Definitely. Next time I'd like to rent a car and drive down the coast. Apparently the beaches in the south are stunning."]
      ],
      vocab: [['brilliant', 'genial (inglés británico)'], ['No way!', '¡No me digas! / ¡Qué dices!'], ['to get up to', 'hacer (planes, actividades)'], ['a pain', 'un rollo, un incordio'], ['to be killing me', 'me estaba matando (dolor)'], ['stunning', 'impresionante, precioso']],
      questions: [
        { q: 'What was the weather like?', options: ['Rainy and cold', 'Twenty degrees', 'Snowing', 'Very windy'], a: 1 },
        { q: 'What was difficult for Jake?', options: ['The food', 'The hills', 'The language', 'The prices'], a: 1 },
        { q: 'What would he like to do next time?', options: ['Stay in a hotel all day', 'Rent a car and drive down the coast', 'Go in winter', 'Visit only museums'], a: 1 }
      ]
    },
    {
      id: 'en-p5', title: 'Remote or Office?', topic: 'Opinión', icon: '🏠',
      speakers: { A: 'Sara', B: 'Tom' },
      lines: [
        ['A', "My company wants everyone back in the office four days a week. I'm not happy about it."],
        ['B', "Really? I actually prefer the office. When I work from home I end up on the sofa in my pyjamas all day."],
        ['A', "I get that, but I lose almost two hours commuting. At home I'm more productive, and I can go to the gym at lunchtime."],
        ['B', "That's fair. But don't you miss your colleagues? I find it much easier to solve problems face to face."],
        ['A', "Sometimes, yes. I think the ideal would be something in between. Two or three days in the office for meetings and teamwork, and the rest at home for focused work."],
        ['B', "Yeah, a hybrid model makes sense. Maybe you could suggest that to your manager?"],
        ['A', "I might. Worst case scenario, they say no."]
      ],
      vocab: [['to commute', 'desplazarse al trabajo'], ["That's fair", 'es razonable, tienes razón'], ['to miss', 'echar de menos'], ['face to face', 'cara a cara'], ['in between', 'término medio'], ['worst case scenario', 'en el peor de los casos']],
      questions: [
        { q: 'How many days does the company want people in the office?', options: ['Two', 'Three', 'Four', 'Five'], a: 2 },
        { q: 'Why does Tom prefer the office?', options: ['It is closer', 'He is less productive at home', 'The coffee is better', 'He has a bigger screen'], a: 1 },
        { q: 'What do they agree is ideal?', options: ['Always at home', 'Always in the office', 'A hybrid model', 'Changing jobs'], a: 2 }
      ]
    },
    {
      id: 'en-p6', title: 'My First Half Marathon', topic: 'Correr', icon: '🏃',
      speakers: { A: 'Narrator' },
      lines: [
        ['A', "A year ago I couldn't run more than five kilometres without stopping. Last Sunday I finished my first half marathon."],
        ['A', "The secret wasn't talent. It was consistency. I ran three times a week, no matter what. Two easy runs and one long run that got a little longer every weekend."],
        ['A', "The hardest part wasn't my legs, it was my head. Around kilometre sixteen, everything hurt and I seriously considered walking. Then I remembered all those cold mornings I had gone out anyway, and I kept going."],
        ['A', "When I crossed the finish line, I didn't care about my time. I just felt incredibly proud."],
        ['A', "If you're thinking about doing something similar, my advice is simple: start slowly, be patient, and don't compare yourself to anyone else. The only person you're racing against is the person you were yesterday."]
      ],
      vocab: [['consistency', 'constancia'], ['no matter what', 'pase lo que pase'], ['to consider + -ing', 'plantearse (hacer algo)'], ['anyway', 'de todas formas'], ['to keep going', 'seguir adelante'], ['finish line', 'línea de meta']],
      questions: [
        { q: 'What was the secret of the narrator?', options: ['Talent', 'Consistency', 'Expensive shoes', 'A personal trainer'], a: 1 },
        { q: 'What was the hardest part?', options: ['The heat', 'The head / motivation', 'The shoes', 'The start'], a: 1 },
        { q: 'Who should you race against, according to the narrator?', options: ['Your friends', 'Professional runners', 'The person you were yesterday', 'Nobody'], a: 2 }
      ]
    }
  ],
  exercises: [
    // Traducir (ES → EN)
    { type: 'tr', es: 'Llevo dos años trabajando aquí.', answers: ["i've been working here for two years", 'i have been working here for two years'] },
    { type: 'tr', es: '¿Te importa si abro la ventana?', answers: ['do you mind if i open the window', 'would you mind if i opened the window'] },
    { type: 'tr', es: 'Deberías haberme llamado.', answers: ['you should have called me'] },
    { type: 'tr', es: 'Estoy deseando verte.', answers: ["i'm looking forward to seeing you", 'i am looking forward to seeing you', "i can't wait to see you"] },
    { type: 'tr', es: 'Si tuviera más tiempo, aprendería a tocar la guitarra.', answers: ['if i had more time i would learn to play the guitar', "if i had more time, i'd learn to play the guitar", 'if i had more time i would learn to play guitar'] },
    { type: 'tr', es: 'No estoy acostumbrado a levantarme tan temprano.', answers: ["i'm not used to getting up so early", 'i am not used to getting up so early', "i'm not used to waking up so early"] },
    { type: 'tr', es: 'Hace mucho que no nos vemos.', answers: ["we haven't seen each other for a long time", "it's been a long time since we saw each other", 'long time no see', "it's been ages"] },
    { type: 'tr', es: 'Me hizo esperar media hora.', answers: ['he made me wait half an hour', 'she made me wait half an hour', 'he made me wait for half an hour', 'she made me wait for half an hour'] },
    { type: 'tr', es: 'Ojalá hubiera estudiado más.', answers: ['i wish i had studied more', "i wish i'd studied more"] },
    { type: 'tr', es: 'Depende de ti.', answers: ["it's up to you", 'it is up to you', 'it depends on you'] },
    // Completar huecos
    { type: 'cloze', text: "I've been living in Madrid ___ 2019.", options: ['since', 'for', 'from', 'during'], a: 0 },
    { type: 'cloze', text: "If I ___ you, I'd take the job.", options: ['were', 'am', 'will be', 'would be'], a: 0 },
    { type: 'cloze', text: "She's really good ___ explaining things.", options: ['at', 'in', 'on', 'for'], a: 0 },
    { type: 'cloze', text: "I'm looking forward to ___ from you.", options: ['hearing', 'hear', 'heard', 'have heard'], a: 0 },
    { type: 'cloze', text: 'By the time we arrived, the film ___ already started.', options: ['had', 'has', 'was', 'have'], a: 0 },
    { type: 'cloze', text: "You ___ have told me! I would have helped.", options: ['should', 'must', 'can', 'will'], a: 0 },
    { type: 'cloze', text: 'I need to ___ up on my Portuguese before the trip.', options: ['brush', 'clean', 'wash', 'paint'], a: 0 },
    { type: 'cloze', text: 'Can you ___ me up at the station?', options: ['pick', 'take', 'bring', 'get'], a: 0 },
    { type: 'cloze', text: "It's not worth ___ about it.", options: ['worrying', 'to worry', 'worry', 'worried'], a: 0 },
    { type: 'cloze', text: 'I ran ___ milk, so I had black coffee.', options: ['out of', 'off', 'away from', 'over'], a: 0 },
    // Ordenar
    { type: 'order', t: "I haven't decided what to do yet" },
    { type: 'order', t: 'Could you tell me where the station is' },
    { type: 'order', t: 'I wish I had more free time' },
    { type: 'order', t: "It's the best decision I've ever made" },
    { type: 'order', t: 'She asked me if I wanted to come' },
    { type: 'order', t: 'I used to play football when I was a kid' },
    // Errores típicos de hispanohablantes
    { type: 'mc', q: 'How do you say "estoy embarazado/a de vergüenza"? (Quiero decir: me da vergüenza)', options: ["I'm embarrassed", "I'm embarrassing", "I'm pregnant"], a: 0, why: '"Embarrassed" = avergonzado. "Pregnant" = embarazada. Falso amigo clásico.' },
    { type: 'mc', q: '"Actually" significa…', options: ['En realidad', 'Actualmente', 'Activamente'], a: 0, why: '"Actualmente" se dice "currently" o "nowadays".' },
    { type: 'mc', q: '¿Cuál es correcta?', options: ['I have 25 years', 'I am 25 years old', 'I have 25 years old'], a: 1, why: 'La edad en inglés va con "to be".' },
    { type: 'mc', q: '¿Cuál es correcta?', options: ['People is nice here', 'People are nice here', 'The people is nice here'], a: 1, why: '"People" es plural en inglés.' },
    { type: 'mc', q: '"Assist" significa…', options: ['Asistir (ir a un evento)', 'Ayudar', 'Mirar'], a: 1, why: 'Ir a un evento es "to attend".' },
    { type: 'mc', q: '¿Cuál es correcta?', options: ['I want that you come', 'I want you to come', 'I want you come'], a: 1, why: 'want + persona + to + verbo.' },
    { type: 'mc', q: '"Library" es…', options: ['Librería', 'Biblioteca', 'Libro'], a: 1, why: 'Librería (tienda) = bookshop / bookstore.' },
    { type: 'mc', q: '¿Cuál es correcta?', options: ["It depends of the weather", 'It depends on the weather', 'It depends from the weather'], a: 1, why: '"Depend on", nunca "depend of".' },
    { type: 'mc', q: '¿Cómo dices "tengo razón"?', options: ['I have reason', "I'm right", 'I have right'], a: 1, why: '"To be right". "Reason" es motivo.' },
    { type: 'mc', q: '¿Cuál suena más natural?', options: ['I go to the gym three times for week', 'I go to the gym three times a week', 'I go to the gym three times in the week'], a: 1, why: 'Frecuencia: "three times a week".' },
    // Dictado
    { type: 'dict', t: "I'd rather stay at home tonight." },
    { type: 'dict', t: 'Could you speak a bit more slowly, please?' },
    { type: 'dict', t: "We should have left earlier, there's so much traffic." },
    { type: 'dict', t: "I've been meaning to call you all week." },
    { type: 'dict', t: 'It took me ages to find a parking space.' },
    // Decir en voz alta
    { type: 'say', t: "I'm really looking forward to the weekend." },
    { type: 'say', t: 'Could you tell me how to get to the city centre?' },
    { type: 'say', t: "I've been working out three times a week." },
    { type: 'say', t: 'If I had known, I would have come earlier.' },
    { type: 'say', t: "It's not about the money, it's about the experience." },
    { type: 'say', t: 'I thought it through and I think it\'s worth it.' }
  ],
  conversations: [
    { id: 'en-c1', title: 'Talk about yourself', icon: '🙋', intro: 'Preséntate como en una primera conversación con alguien nuevo.', questions: ['Tell me a bit about yourself.', 'What do you do for a living?', 'What do you like doing in your free time?', 'Where would you like to live in the future?', 'What is something people usually don\'t know about you?'], phrases: ['To be honest…', 'I\'m really into…', 'In my free time I tend to…', 'What I enjoy most is…', 'I\'ve always wanted to…'] },
    { id: 'en-c2', title: 'Job interview', icon: '💼', intro: 'Una entrevista de trabajo en inglés.', questions: ['Why do you want this job?', 'What is your biggest strength?', 'Tell me about a problem you solved at work.', 'Where do you see yourself in five years?', 'Why should we hire you?'], phrases: ['I\'m responsible for…', 'I managed to…', 'One of my strengths is…', 'I\'m looking for a role where…', 'I\'d bring…'] },
    { id: 'en-c3', title: 'Your weekend', icon: '🎉', intro: 'Cuenta qué hiciste el fin de semana, en pasado.', questions: ['What did you do last weekend?', 'Did you go out or stay at home?', 'What was the best part?', 'Did anything funny or unexpected happen?', 'What are your plans for next weekend?'], phrases: ['We ended up…', 'It turned out to be…', 'The best part was…', 'I didn\'t expect…', 'I\'m planning to…'] },
    { id: 'en-c4', title: 'Give your opinion', icon: '🗣️', intro: 'Da tu opinión y justifícala. Ideal para soltarse.', questions: ['Is it better to work from home or in an office? Why?', 'Should young people invest their money or just save it?', 'Do social media make us happier or less happy?', 'Is it worth going to university nowadays?', 'What would you change about your city?'], phrases: ['In my opinion…', 'On the one hand… on the other hand…', 'I see your point, but…', 'It depends on…', 'At the end of the day…'] },
    { id: 'en-c5', title: 'At the restaurant', icon: '🍽️', intro: 'Pide en un restaurante, haz preguntas y resuelve un problema.', questions: ['Good evening! Do you have a reservation?', 'What would you like to drink?', 'Are you ready to order?', 'How is everything with your meal?', 'Would you like to see the dessert menu?'], phrases: ['Could I have…?', 'What would you recommend?', 'I\'m allergic to…', 'Excuse me, I think there\'s a mistake…', 'Could we get the bill, please?'] },
    { id: 'en-c6', title: 'Fitness & health', icon: '🏋️', intro: 'Habla de tu entrenamiento y hábitos.', questions: ['How often do you work out?', 'What is your current training routine?', 'What fitness goal are you working towards?', 'How do you stay motivated?', 'What would you tell someone who wants to start going to the gym?'], phrases: ['I work out… times a week', 'I\'m trying to…', 'I\'ve noticed that…', 'The key is…', 'I\'d recommend…'] },
    { id: 'en-c7', title: 'Travel stories', icon: '✈️', intro: 'Cuenta un viaje y planea el siguiente.', questions: ['What is the best trip you have ever taken?', 'What went wrong on a trip?', 'Do you prefer beach or city holidays? Why?', 'Where would you like to go next?', 'What do you always pack?'], phrases: ['The most amazing thing was…', 'Unfortunately…', 'I\'d love to visit…', 'I can\'t travel without…', 'It\'s on my bucket list'] },
    { id: 'en-c8', title: 'Making plans', icon: '📅', intro: 'Queda con alguien, propone planes y negocia.', questions: ['Are you free this Saturday?', 'What do you feel like doing?', 'What time suits you?', 'Where should we meet?', 'What if it rains?'], phrases: ['How about…?', 'I\'m up for…', 'That works for me', 'Shall we…?', 'Let\'s play it by ear'] }
  ]
};
