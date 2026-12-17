// Every line of the game. The Portuguese is transcribed word for word from the
// 2019 dialogue images (legacy/imagens/geral/dialogos), with one typo fixed
// ("a sua chaves"). Lines marked NEW did not exist in 2019.

import { settings } from '../state';

export type Speaker = 'singer' | 'waiter' | 'virgilio' | 'receptionist' | 'fan';

export interface Text {
  pt: string;
  en: string;
}

export interface Line extends Text {
  who: Speaker;
}

const l = (who: Speaker, pt: string, en: string): Line => ({ who, pt, en });

export const LINES = {
  // Van (index.html)
  'van.hungry': l('singer', 'Hmm, já se comia qualquer coisa...', 'Hmm, I could eat something...'),
  'van.diner': l('singer', 'Acho que vi um restaurante pelo caminho.', 'I think I saw a diner on the way.'),
  'van.crate': l('singer', 'Hmmm, tenho de arrumar esta carrinha...', 'Hmmm, I need to tidy up this van...'),
  'van.bed': l('singer', 'Este colchão é horrível...', 'This mattress is awful...'),

  // Street by the diner, after eating (parque2.html)
  'street.back': l(
    'singer',
    'Amanhã é o concerto e o meu colchão anda-me a matar as costas...',
    "The gig is tomorrow and my mattress is killing my back...",
  ),
  'street.motel': l('singer', 'Acho que vou dormir naquele motel.', "I think I'll sleep at that motel."),

  // Diner (restaurante.html)
  'diner.ask': l('singer', 'Boa noite, servem jantar?', 'Good evening, are you serving dinner?'),
  'diner.sandwiches': l(
    'waiter',
    'Boa noite, só servimos refeições aos fins-de-semana, no entanto temos sandes.',
    'Good evening, we only do meals at the weekend, but we have sandwiches.',
  ),
  'diner.order': l(
    'singer',
    'Era uma sandes de queijo e fiambre então, se faz favor.',
    'A ham and cheese sandwich then, please.',
  ),
  'diner.drink': l('waiter', 'E para beber?', 'And to drink?'),
  'diner.thanks': l('singer', 'Obrigado!', 'Thanks!'),

  // Motel lobby (motel.html)
  'motel.virgilio': l('virgilio', 'Boa noite, queria um quarto para dormir.', "Good evening, I'd like a room for the night."),
  'motel.sorry': l('virgilio', 'Peço desculpa, chefe.', 'Sorry, boss.'),
  'motel.key': l('receptionist', 'Aqui está a sua chave, o quarto é o 12.', "Here's your key, you're in room 12."),

  // Corridor (corredor.html)
  'corridor.rough': l(
    'fan',
    'Ei meu, tás com um arzinho lastimável, deixa que te diga...',
    'Hey man, you look pretty rough, if you don’t mind me saying...',
  ),
  'corridor.van': l('singer', 'É o que dá dormir numa carrinha...', 'That’s what sleeping in a van does...'),
  'corridor.hmm': l('fan', 'Hmmmm...', 'Hmmmm...'),
  'corridor.singer': l('fan', 'Tu não és o vocalista daquela banda?!', 'Aren’t you the singer from that band?!'),
  'corridor.cigarette': l('fan', 'Queres um cigarro?', 'Want a cigarette?'),
  'corridor.bye': l('fan', 'Ok, bom concerto mano!', 'Ok, have a good gig, bro!'),

  // Room 12 (quarto.html)
  'room.hot': l('singer', 'Ui, estou cheio de calor!', 'Phew, I’m boiling!'),
  'room.ac': l('singer', 'Vou ligar o ar condicionado!', 'I’ll turn the air con on!'),

  // NEW: say why a door won't open, instead of silently refusing
  'gate.eatFirst': l('singer', 'Primeiro tenho de comer alguma coisa.', 'I need to eat something first.'),
  'gate.noKey': l('singer', 'Ainda não tenho a chave do quarto.', 'I don’t have a room key yet.'),
  'gate.tooHot': l('singer', 'Está demasiado calor para dormir.', 'It’s too hot to sleep.'),
} satisfies Record<string, Line>;

export type LineKey = keyof typeof LINES;

/** The choices, with how much each one moves the voice meter. */
export interface Option extends Text {
  id: string;
  voice: number;
}

const o = (id: string, voice: number, pt: string, en: string): Option => ({ id, voice, pt, en });

export const CHOICES = {
  drink: [
    o('whiskey', -10, 'Whiskey', 'Whiskey'),
    o('water', +5, 'Água', 'Water'),
    o('wine', -5, 'Vinho', 'Wine'),
    o('licorice', +10, 'Chá de alcaçuz', 'Licorice tea'),
  ],
  queue: [
    o('polite', +10, '"Com licença, acho que estava primeiro."', '"Excuse me, I think I was first."'),
    o('shout', -10, '"Mas tu és cego?! Não me viste na fila?!" (gritar)', '"Are you blind?! Didn’t you see the queue?!" (shout)'),
  ],
  cigarette: [
    o('no', +10, 'Não obrigado, não fumo.', 'No thanks, I don’t smoke.'),
    // 2019 gave +5 for shouting here, against -10 at the motel. Shouting hurts the voice.
    o('shout', -5, 'Sai-me da frente!!! (gritar)', 'Get out of my way!!! (shout)'),
    o('one', -5, 'Ya, dá cá um!', 'Yeah, give me one!'),
    o('pack', -10, 'Sim, dá-me um maço.', 'Sure, give me a pack.'),
  ],
  ac: [
    o('5', -10, '5 graus', '5 degrees'),
    o('10', -5, '10 graus', '10 degrees'),
    o('15', +5, '15 graus', '15 degrees'),
    o('20', +10, '20 graus', '20 degrees'),
  ],
} satisfies Record<string, Option[]>;

export type ChoiceKey = keyof typeof CHOICES;

/** Words on menus and screens. */
export const UI = {
  chooseName: { pt: 'Escolhe o teu\nnome', en: 'Choose your\nname' },
  go: { pt: 'Vamos', en: 'Go' },
  continue: { pt: 'Continuar', en: 'Continue' },
  newNight: { pt: 'Nova noite', en: 'New night' },
  skip: { pt: 'Saltar', en: 'Skip' },
  start: { pt: 'Começar', en: 'Start' },
  controls: { pt: 'Comandos', en: 'Controls' },
  move: { pt: 'Andar', en: 'Move' },
  interact: { pt: 'Interagir', en: 'Use' },
  hud: { pt: 'Mostrar ou esconder a voz', en: 'Show or hide the voice' },
  moveTouch: { pt: 'Arrasta o círculo para andar', en: 'Drag the circle to walk' },
  interactTouch: { pt: 'Toca no botão ou nas coisas', en: 'Tap the button or things' },
  toBeContinued: { pt: 'Continua...', en: 'To be continued...' },
  voice: { pt: 'Voz', en: 'Voice' },
} satisfies Record<string, Text>;

export function tr(text: Text): string {
  return text[settings.lang];
}
