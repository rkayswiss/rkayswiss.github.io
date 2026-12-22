// What the hologram of Reat on the bridge says when clicked: a tip first,
// then every line once in random order before any comes back.
// The voice clips are made by tools/holo-voice.mjs; run it again after changing a line.
// {eggs} is filled with the live easter egg count (EGGS.length in eggs.js).

export const HOLO_LINES = [
  { id: 'own-machine', text: 'If it runs on your own machine, nobody can switch it off.' },
  { id: 'keep-playing', text: 'Never stop playing with things. That is where the good ideas hide.' },
  { id: 'build-the-tool', text: 'Build the tool you wish existed, then use it until it stops annoying you.' },
  { id: 'ten-years', text: 'The best feature is the one that still works in ten years.' },
  { id: 'music-first', text: 'Make the music first. The pictures will follow.' },
  { id: 'eggs', text: 'There are {eggs} easter eggs to find in this solar system, and beyond.' },
  { id: 'piddy', text: 'Thanks for the friendship, Piddy.' },
  // tips: what there is to do around here
  { id: 'tip-discover', tip: true, text: 'There\'s a lot to discover here. Take your time, and click on everything.' },
  { id: 'tip-experiments', tip: true, text: 'Check out the experiments terminal. What could possibly go wrong?' },
  { id: 'tip-gate', tip: true, text: 'The gate on deck five is not just for show. Dial it, and step through.' },
  { id: 'tip-planets', tip: true, text: 'Every planet out there tells a part of my story. Go and visit them.' },
  { id: 'tip-lift', tip: true, text: 'Take the lift. No two decks are alike.' },
  { id: 'tip-walk', tip: true, text: 'You can walk around up here. The best view is right at the window.' },
  { id: 'tip-red', tip: true, text: 'I would never tell you to press the red button. I am just saying that it works.' },
];

// What it says in the dark after the supernova experiment. Never picked at random;
// the first one only if the visitor had pressed the red button before.
export const NOVA_LINES = [
  { id: 'nova-red', text: 'So, the red button wasn\'t enough, you had to really destroy a whole star and its planets?' },
  { id: 'nova-plain', text: 'So, you really had to destroy a whole star and its planets?' },
  { id: 'nova-rewind', text: 'Let\'s rewind time.' },
];

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

// Caption text uses digits, the voice gets the number as a word.
export function holoText(line, eggs, spoken = false) {
  const n = spoken ? (WORDS[eggs] || String(eggs)) : String(eggs);
  return line.text.replace('{eggs}', n);
}
