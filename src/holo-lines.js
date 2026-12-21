// What the hologram of Reat on the bridge says when clicked: one line at random.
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
];

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

// Caption text uses digits, the voice gets the number as a word.
export function holoText(line, eggs, spoken = false) {
  const n = spoken ? (WORDS[eggs] || String(eggs)) : String(eggs);
  return line.text.replace('{eggs}', n);
}
