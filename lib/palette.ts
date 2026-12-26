const COLOURS = ["#ff8266", "#ffc53d", "#74c3ff", "#ff9fce", "#b9dc5a", "#bda7ff", "#58dcc5", "#efc795"];

export const colourOf = (player: { colour: number }) => COLOURS[player.colour % COLOURS.length]!;
