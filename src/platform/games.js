// The games of OmeriLand, in the order they appear on the home screen.
//
// To add a game: build its screens as states in S (see main.js), then add it here with
// `start` = the state that opens when it is chosen. The camera, body detection, on-screen
// character, hand cursor, players, sounds and TV settings are shared by all games.
export const PLATFORM = 'OmeriLand';

export const GAMES = [
  { id: 'runner', name: 'Runner', icon: '🏃', color: '#ff7a00', about: 'רצים, קופצים, מתכופפים ומעתיקים תנוחות', start: 'menu' },
  { id: 'soon-1', soon: true, icon: '🎁', name: 'בקרוב' },
  { id: 'soon-2', soon: true, icon: '🎁', name: 'בקרוב' },
];
