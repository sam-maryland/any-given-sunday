import { describe, expect, it } from "vitest";
import { BracketGame, liveBracket } from "./playoffBracket";

const game = (round: string, a: string, b: string, aPts: number, bPts: number): BracketGame => ({ round, a, b, aPts, bPts });

describe("liveBracket", () => {
  // Six teams: seeds 1 and 2 sit out the quarterfinals.
  const quarters = [game("quarterfinal", "s3", "s6", 120, 100), game("quarterfinal", "s4", "s5", 90, 110)];

  it("moves bye teams and winners into the next round after round one", () => {
    const bracket = liveBracket(6, ["s1", "s2"], quarters);

    expect(bracket.roundsComplete).toBe(1);
    expect(bracket.rounds.map((r) => [r.key, r.fromFinal])).toEqual([
      ["quarterfinal", 2],
      ["semifinal", 1],
      ["final", 0],
    ]);
    expect(bracket.rounds[0]!.played).toEqual(quarters);
    expect(bracket.rounds[0]!.upcoming).toEqual([]);
    expect(bracket.rounds[1]!.upcoming).toEqual([
      ["s1", "s3"],
      ["s2", "s5"],
    ]);
    expect(bracket.rounds[2]!.upcoming).toEqual([[null, null]]);
  });

  it("reseeds the round after byes when seeds are given: best bye plays the worst winner", () => {
    // s3 and s5 won, so s1 plays s5 (the worst seed left) and s2 plays s3.
    const games = [game("quarterfinal", "s3", "s6", 120, 100), game("quarterfinal", "s5", "s4", 110, 90)];
    const seedOf = (id: string) => Number(id.slice(1));
    const bracket = liveBracket(6, ["s1", "s2"], games, seedOf);

    expect(bracket.rounds[1]!.upcoming).toEqual([
      ["s1", "s5"],
      ["s2", "s3"],
    ]);
  });

  it("fills the final from the semifinal winners", () => {
    const semis = [game("semifinal", "s1", "s5", 100, 130), game("semifinal", "s2", "s3", 140, 101)];
    const bracket = liveBracket(6, ["s1", "s2"], [...quarters, ...semis]);

    expect(bracket.roundsComplete).toBe(2);
    expect(bracket.rounds[1]!.upcoming).toEqual([]);
    expect(bracket.rounds[2]!.upcoming).toEqual([["s5", "s2"]]);
  });

  it("counts the final once it is played", () => {
    const bracket = liveBracket(4, [], [
      game("semifinal", "a", "d", 1, 0),
      game("semifinal", "b", "c", 1, 0),
      game("final", "a", "b", 0, 1),
      game("third_place", "c", "d", 1, 0),
    ]);

    expect(bracket.roundsComplete).toBe(bracket.rounds.length);
    expect(bracket.rounds[1]!.played.map((g) => g.round)).toEqual(["final"]);
  });

  it("counts no round as complete until all its games are in", () => {
    const bracket = liveBracket(8, [], [game("quarterfinal", "a", "h", 1, 0)]);

    expect(bracket.roundsComplete).toBe(0);
    expect(bracket.rounds[0]!.upcoming).toHaveLength(3);
    expect(bracket.rounds[1]!.upcoming).toEqual([
      ["a", null],
      [null, null],
    ]);
  });

  it("leaves slots open for byes still to come when only some semifinals are played", () => {
    const bracket = liveBracket(6, ["s1", "s2"], [...quarters, game("semifinal", "s1", "s5", 100, 130)]);

    expect(bracket.roundsComplete).toBe(1);
    expect(bracket.rounds[1]!.upcoming).toEqual([["s2", "s3"]]);
    expect(bracket.rounds[2]!.upcoming).toEqual([["s5", null]]);
  });
});
