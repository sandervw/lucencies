/** Filler for the reader mockup: one Story of reused paragraphs. */

const PARAGRAPHS_A_SCENE = 6;

const OUTLINE = [
  ["The storm", ["The glass sings", "Shutters"]],
  ["A knock at the door", ["Three raps", "The dry coat"]],
  ["The bargain", ["Supper", "One night"]],
  ["The lamp goes out", ["The stair", "Four hours"]],
  ["Low water", ["Footprints", "What the stranger wants"]],
  ["Morning", ["The causeway", "The log"]],
];

const POOL = [
  "The wind came up the cliff before the rain did. Osk heard it in the lamp room first, a low note in the glass, and by the time he had climbed down to latch the shutters the sea had gone the colour of slate. He counted the gulls leaving. When there were none left to count he lit the stove and set the kettle on it, because a storm was only weather and a man still wanted his tea.",
  "Nobody knocks at a lighthouse. Boats signal, gulls shriek, the supply man shouts from the landing; but nobody walks the causeway at high water and raps three times on the oak. Osk stood with the kettle in his hand and listened to the third knock fade. Then he put the kettle down, quite gently, as if the sound of it might give him away.",
  "The stranger was dry. That was the first wrong thing. Rain ran off the lintel in ropes and the step behind him was dark with it, but his coat hung straight and his hair lay flat, and when he smiled he did it slowly, like a man who had read about smiling and wished to get it right.",
  "“You keep a good light,” the stranger said. “I saw it from a long way off.” He did not say from where. Osk found that he did not want to ask. He had kept the light for thirty-one years and in all that time no one had thanked him for it, and the thanks sat in the room between them like a coin on a table.",
  "They ate what there was: bread, a heel of cheese, the last of the smoked fish. The stranger ate carefully and left nothing. Afterwards he turned his chair to face the stair, and his eyes went up it, turn by turn, to where the lamp was burning. “How long does it burn,” he asked, “if nobody tends it?”",
  "Osk had an answer for that, and the answer was four hours, and he did not give it. Instead he talked about oil, and wicks, and the winter the glass cracked, and the stranger nodded at every word as though each one were a small payment on a large debt. Outside the sea hit the rock and drew back and hit it again.",
  "There is a kind of tiredness that comes from being listened to. By midnight Osk had told the stranger about his wife, and the boat, and the morning the boat did not come back, none of which he had meant to tell. The stranger folded his dry hands. “I can give you one night of her,” he said. “One. I only want the dark in trade.”",
  "He should have laughed. He knew that later, on the stair, with the wind pulling at the tower like a hand at a loose tooth. A sensible man laughs, and shows his guest the door, and lets the sea have him. But the kettle was singing on the stove behind him, two cups stood on the table, and one of them was hers.",
  "The lamp room was cold and smelled of brass. Below, the stranger had begun to hum, something with no tune in it. Osk laid his palm flat against the housing and felt the heat that thirty-one years had not once let go out. Somewhere past the reef a ship would be watching for it. There was always a ship.",
  "At low water the causeway showed its back, black and ribbed, with weed on it like wet hair. From the gallery Osk could see the whole length to the shore and the single line of footprints coming out. There were none going back. He looked for a long time, to be sure, and the tide turned while he looked.",
  "“You have not asked what I am,” the stranger said. He was standing in the door of the lamp room and the light went through the edges of him. “No,” said Osk. “Will you?” “No.” The stranger considered this, and seemed, for the first time, a little afraid. It made him look younger. It made him look like something that could be argued with.",
  "Morning came grey and ordinary. The sea had gone down to a long slow breathing and the rock steamed where the sun found it. Osk trimmed the wick, wiped the glass, and wrote in the log, in his square hand, the hour the storm had ended and the hour the light was put out, and after a while he wrote one line more.",
];

/** The filler paragraphs of one scene, a different run for each. */
function paragraphsFor(scene) {
  return Array.from({ length: PARAGRAPHS_A_SCENE }, (_, step) => POOL[(scene * 5 + step) % POOL.length]);
}
