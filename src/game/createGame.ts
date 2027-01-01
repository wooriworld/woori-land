import { AUTO, Core, Game, Scale } from 'phaser';
import { HomeScene, VIEW_HEIGHT, VIEW_WIDTH } from './home/HomeScene';

export function createGame(parent: HTMLElement) {
  const game = new Game({
    type: AUTO,
    parent,
    backgroundColor: '#000000',
    pixelArt: true,
    banner: false,
    scale: {
      mode: Scale.FIT,
      autoCenter: Scale.CENTER_BOTH,
      width: VIEW_WIDTH,
      height: VIEW_HEIGHT,
    },
    scene: HomeScene,
  });

  // pixelArt 는 캔버스 CSS 축소까지 최근접 방식으로 바꿔 도트 크기가 들쭉날쭉해지므로 되돌린다
  game.events.once(Core.Events.READY, () => {
    game.canvas.style.imageRendering = 'auto';
  });

  return game;
}
