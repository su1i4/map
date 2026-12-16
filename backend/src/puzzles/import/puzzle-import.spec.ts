import { parseCsvLine, toPuzzleRow } from './puzzle-import';

const GOOD =
  '00sHx,q3k1nr/1pp1nQpp/3p4/1P2p3/4P3/B1PP1b2/B5PP/5K2 b k - 0 17,e8d7 a2e6 d7d8 f7f8,1760,80,83,72,mate mateIn2 middlegame short,https://lichess.org/yyznGmXs/black#34,Italian_Game Italian_Game_Classical_Variation';

describe('импорт задач: разбор CSV', () => {
  it('строка без кавычек и с кавычками', () => {
    expect(parseCsvLine('a,b,c')).toEqual(['a', 'b', 'c']);
    expect(parseCsvLine('a,"b,c","d ""e"""')).toEqual(['a', 'b,c', 'd "e"']);
    expect(parseCsvLine('a,,')).toEqual(['a', '', '']);
  });

  it('настоящая строка из базы Lichess', () => {
    const row = toPuzzleRow(parseCsvLine(GOOD), 'lichess');
    expect(row).toMatchObject({
      id: '00sHx',
      moves: ['e8d7', 'a2e6', 'd7d8', 'f7f8'],
      rating: 1760,
      popularity: 83,
      nbPlays: 72,
      themes: ['mate', 'mateIn2', 'middlegame', 'short'],
      openingTags: ['Italian_Game', 'Italian_Game_Classical_Variation'],
      gameUrl: 'https://lichess.org/yyznGmXs/black#34',
    });
  });

  it.each([
    ['битый FEN', GOOD.replace('q3k1nr', 'q3k1nrX')],
    ['нелегальный ход', GOOD.replace('e8d7 a2e6', 'e8d7 a2a8')],
    [
      'нечётное число ходов',
      GOOD.replace('e8d7 a2e6 d7d8 f7f8', 'e8d7 a2e6 d7d8'),
    ],
    ['мусор в рейтинге', GOOD.replace(',1760,', ',abc,')],
    ['плохой id', GOOD.replace('00sHx', '../../x')],
    ['мало колонок', '00sHx,fen'],
  ])('%s → null', (_name, line) => {
    expect(toPuzzleRow(parseCsvLine(line), 'lichess')).toBeNull();
  });

  it('чужие ссылки и мусорные темы отбрасываются', () => {
    const line = GOOD.replace(
      'https://lichess.org/yyznGmXs/black#34',
      'javascript:alert(1)',
    ).replace('mate mateIn2', 'mate <script>');
    const row = toPuzzleRow(parseCsvLine(line), 'lichess');
    expect(row?.gameUrl).toBeNull();
    expect(row?.themes).toEqual(['mate', 'middlegame', 'short']);
  });
});
