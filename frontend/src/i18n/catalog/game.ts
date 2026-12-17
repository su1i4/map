/** Общие шахматные слова: итоги партий, цвета, стадии. */
export const game = {
  termination: {
    checkmate: ["мат", "мат", "checkmate"],
    stalemate: ["пат", "пат", "stalemate"],
    threefold: ["троекратное повторение", "үч жолку кайталоо", "threefold repetition"],
    insufficient_material: ["недостаточно материала", "материал жетишсиз", "insufficient material"],
    fifty_moves: ["правило 50 ходов", "50 жүрүш эрежеси", "50-move rule"],
    resignation: ["сдача", "багынуу", "resignation"],
  },
  fen: {
    NO_WHITE_KING: ["Нет белого короля", "Ак падыша жок", "No white king"],
    NO_BLACK_KING: ["Нет чёрного короля", "Кара падыша жок", "No black king"],
    KINGS_COUNT: [
      "У каждой стороны должен быть ровно один король",
      "Ар бир тарапта бир гана падыша болушу керек",
      "Each side must have exactly one king",
    ],
    PAWN_ON_EDGE: [
      "Пешки не могут стоять на 1-й и 8-й горизонтали",
      "Пешкалар 1- жана 8-горизонталда тура албайт",
      "Pawns can't stand on the 1st or 8th rank",
    ],
    CASTLING: [
      "Права на рокировку не совпадают с расстановкой",
      "Рокировка укугу фигуралардын жайгашуусуна дал келбейт",
      "Castling rights don't match the position",
    ],
    EN_PASSANT: ["Неверное поле взятия на проходе", "Өтүп баратканда алуу талаасы туура эмес", "Invalid en passant square"],
    INVALID_FEN: ["Неверная позиция (FEN)", "Позиция туура эмес (FEN)", "Invalid position (FEN)"],
    SIDE_NOT_TO_MOVE_IN_CHECK: [
      "Король стороны, которая не ходит, под шахом — так быть не может",
      "Жүрбөй турган тараптын падышасы шахта — мындай болушу мүмкүн эмес",
      "The side not to move is in check — that's impossible",
    ],
  },
  hide: ["Скрыть", "Жашыруу", "Hide"],
  outcome: {
    win: ["Победа!", "Жеңиш!", "You won!"],
    loss: ["Поражение", "Жеңилүү", "You lost"],
    draw: ["Ничья", "Тең", "Draw"],
  },
} as const;
