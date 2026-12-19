// Competition places: 1, 1, 3, 4. Greater score components rank first.
export function rankPlayers(players, score, stat = () => '') {
  const rows = players.map((player, index) => ({ index, key: [score(player, index)].flat(), stat: stat(player, index) }));
  const compare = (a, b) => {
    for (let i = 0; i < a.key.length; i++) {
      if (a.key[i] !== b.key[i]) return b.key[i] - a.key[i];
    }
    return 0;
  };
  rows.sort(compare);
  let place = 0;
  return rows.map((row, i) => {
    if (!i || compare(row, rows[i - 1]) !== 0) place = i + 1;
    return { index: row.index, place, stat: row.stat };
  });
}
