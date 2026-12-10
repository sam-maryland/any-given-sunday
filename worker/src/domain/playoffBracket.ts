// A bracket still being played: the games so far, and who is known to be in
// each later round. Pure, so the standings page (via public/app.js) and its
// tests share it.

import { roundFromFinal } from "./sleeperMatchups";
import { PlayoffRound } from "./types";

/** One played playoff game, as the standings page reads it from the rows. */
export interface BracketGame {
  round: string;
  a: string;
  b: string;
  aPts: number;
  bPts: number;
}

export interface LiveRound {
  /** The playoff_round key, e.g. "quarterfinal". */
  key: string;
  /** Rounds left after this one: 0 for the final. */
  fromFinal: number;
  played: BracketGame[];
  /** Games not yet played: the teams known so far, null where still TBD. */
  upcoming: [string | null, string | null][];
}

export interface LiveBracket {
  /**
   * The latest round with every game played, counting the bracket's first
   * round as 1; 0 when none is. Equals `rounds.length` once the final is in.
   */
  roundsComplete: number;
  rounds: LiveRound[];
}

/**
 * Lays out a bracket in progress. `byeTeams` are the user ids of the teams
 * sitting out round one, best seed first. Teams who have won their way on fill
 * the next round's open slots in the order their games are listed: the data
 * doesn't say who plays whom, so no pairing is assumed beyond that.
 *
 * With `seedOf`, the round after a bye round is paired by reseeding, as Sleeper
 * does: the best bye seed plays the worst seed to have won through, the next
 * best plays the next worst, and so on.
 */
export function liveBracket(
  playoffTeams: number,
  byeTeams: string[],
  games: BracketGame[],
  seedOf?: (userId: string) => number,
): LiveBracket {
  let size = 1;
  while (size < playoffTeams) size *= 2;
  const roundCount = Math.round(Math.log2(size));

  const rounds: LiveRound[] = [];
  let roundsComplete = 0;
  let advancing: string[] = [];
  for (let r = 1; r <= roundCount; r++) {
    const fromFinal = roundCount - r;
    const key = roundFromFinal(fromFinal) ?? PlayoffRound.FirstRound;
    const expected = r === 1 ? playoffTeams - size / 2 : 2 ** fromFinal;
    const played = games.filter((g) => g.round === key);

    // Teams through to this round who haven't played in it yet.
    const inRound = new Set(played.flatMap((g) => [g.a, g.b]));
    const known = (r === 2 ? [...byeTeams, ...advancing] : advancing).filter((id) => !inRound.has(id));
    const upcoming = Array.from({ length: Math.max(0, expected - played.length) }, () => [null, null] as [string | null, string | null]);
    // Bye teams take the first games' top slots; everyone else fills in order.
    const byes = r === 2 ? known.filter((id) => byeTeams.includes(id)) : [];
    let rest = known.filter((id) => !byes.includes(id));
    if (seedOf && r === 2) rest = [...rest].sort((a, b) => seedOf(b) - seedOf(a));
    byes.forEach((id, i) => {
      if (!upcoming[i]) return;
      upcoming[i][0] = id;
      // Reseeded: this bye team's opponent is the worst seed still waiting.
      if (seedOf && rest.length) upcoming[i][1] = rest.shift()!;
    });
    for (const slot of upcoming) {
      for (const side of [0, 1] as const) {
        if (slot[side] === null && rest.length) slot[side] = rest.shift()!;
      }
    }

    rounds.push({ key, fromFinal, played, upcoming });
    if (played.length >= expected && roundsComplete === r - 1) roundsComplete = r;
    advancing = played.map((g) => (g.aPts >= g.bPts ? g.a : g.b));
  }
  return { roundsComplete, rounds };
}
