// The games of OmeriLand, in the order they appear on the home screen.
//
// To add a game: build its screens as states in S (see main.js), then add it here with
// `start` = the state that opens when it is chosen. The camera, body detection, on-screen
// character, hand cursor, players (the 'menu' lobby), sounds and TV settings are shared by all games.
export const PLATFORM = 'OmeriLand';

export const GAMES = [
  { id: 'runner', name: 'Runner', icon: '🏃', color: '#ff7a00', about: 'ריצה, קפיצות, התכופפות ותנוחות', start: 'menu' },
  { id: 'garden', name: 'הגן הקסום', icon: '🌳', color: '#3a9d6e', about: 'נשימה, שקט וגן שצומח – לאחד או לשניים', start: 'menu' },
  { id: 'giant', name: 'הענק הישן', icon: '🗿', color: '#5a55c9', about: 'צעדים בשקט, ופתאום – פסל! לאחד או לשניים', start: 'menu' },
  { id: 'moon', name: 'מגיני הירח', icon: '🌙', color: '#b8437f', about: 'בועות, מטאורים וחרב אור – לאחד או לשניים', start: 'menu' },
  { id: 'wings', name: 'כנפיים', icon: '🕊️', color: '#1f8fc4', about: 'נפנוף ותעופה בין איים – לאחד או לשניים', start: 'menu' },
];
