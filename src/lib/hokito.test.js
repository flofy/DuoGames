import { describe, expect, it } from 'vitest';
import { createHokitoGame, createHokitoPiece, getAllHokitoMoves, getHokitoLegalMoves, getHokitoScore, playHokitoMove, chooseHokitoBotMove } from './hokito.js';
const emptyGame = (currentPlayer = 'black') => ({ board: Array.from({ length: 6 }, () => Array(6).fill(null)), currentPlayer, gameOver: false, winner: null, turns: 0, vsBot: false });
describe('Hokito setup and scoring', () => {
  it('starts with 18 pieces per side on separate halves, six of each value', () => {
    const game = createHokitoGame({ rng: () => 0.42 });
    expect(game.board.flat()).toHaveLength(36); expect(game.currentPlayer).toBe('black');
    for (const [owner, rows] of [['black', [0,1,2]], ['white', [3,4,5]]]) {
      const pieces = game.board.flatMap((line,row) => line.filter(piece => piece?.owner === owner && rows.includes(row)));
      expect(pieces).toHaveLength(18);
      expect(pieces.map(piece => piece.value).sort()).toEqual([...Array(6).fill(1), ...Array(6).fill(2), ...Array(6).fill(3)]);
    }
    expect(game.board.slice(0,3).flat().every(piece => piece.owner === 'black')).toBe(true);
    expect(game.board.slice(3).flat().every(piece => piece.owner === 'white')).toBe(true);
  });
  it('scores stacks with top value multiplied by stack size', () => { const board = [[{owner:'black',value:3,stackSize:2}]]; expect(getHokitoScore(board,'black')).toBe(6); expect(getHokitoScore(board,'white')).toBe(0); });
});
describe('Hokito legal moves', () => {
  it('counts occupied spaces as jumps and ignores empty spaces', () => {
    const game=emptyGame(); game.board[2][0]=createHokitoPiece('black',2); game.board[2][2]=createHokitoPiece('white',1); game.board[2][4]=createHokitoPiece('black',1);
    expect(getHokitoLegalMoves(game,2,0).map(({row,col})=>[row,col])).toContainEqual([2,4]);
    expect(getHokitoLegalMoves(game,2,0).map(({row,col})=>[row,col])).not.toContainEqual([2,2]);
  });
  it('does not mix single pieces and stacks', () => { const game=emptyGame(); game.board[2][1]=createHokitoPiece('black',1); game.board[2][2]={...createHokitoPiece('white',2),stackSize:2}; expect(getHokitoLegalMoves(game,2,1)).toHaveLength(0); });
  it('allows changing direction only after an occupied space', () => { const game=emptyGame(); game.board[2][1]=createHokitoPiece('black',2); game.board[2][2]=createHokitoPiece('white',1); game.board[1][2]=createHokitoPiece('black',1); expect(getHokitoLegalMoves(game,2,1).map(({row,col})=>[row,col])).toContainEqual([1,2]); });
});
describe('Hokito moves and bot', () => {
  it('transfers control of a captured stack to the moving player', () => { const game=emptyGame(); game.board[2][1]=createHokitoPiece('black',1); game.board[2][2]=createHokitoPiece('white',1); const next=playHokitoMove(game,{from:{row:2,col:1},to:{row:2,col:2}}); expect(next.board[2][1]).toBeNull(); expect(next.board[2][2]).toMatchObject({owner:'black',value:1,stackSize:2}); expect(next.currentPlayer).toBe('white'); });
  it('rejects illegal moves without mutation', () => { const game=emptyGame(); game.board[2][1]=createHokitoPiece('black',1); expect(playHokitoMove(game,{from:{row:2,col:1},to:{row:5,col:5}})).toBe(game); });
  it('returns a legal move for the white bot', () => { const game=createHokitoGame({vsBot:true}); const move=chooseHokitoBotMove(game,'easy',()=>0); expect(move).not.toBeNull(); expect(getAllHokitoMoves({...game,currentPlayer:'white'},'white')).toContainEqual(move); });
});