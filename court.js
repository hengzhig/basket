(() => {
  "use strict";

  const width = 560;
  const height = 314;
  const bounds = { left: 18, right: 542, top: 33, bottom: 292 };
  const arc = { x: 280, y: 56, radius: 166 };
  const basket = { x: 280, y: 46 };
  const backboard = { left: basket.x - 18, right: basket.x + 18, top: 19, bottom: 39 };
  const netBottom = 51;

  function pixelLine(ctx, x, y, endX, endY) {
    const dx = Math.abs(endX - x);
    const dy = -Math.abs(endY - y);
    const stepX = x < endX ? 1 : -1;
    const stepY = y < endY ? 1 : -1;
    let error = dx + dy;
    for (;;) {
      ctx.fillRect(x, y, 1, 1);
      if (x === endX && y === endY) break;
      const doubledError = 2 * error;
      if (doubledError >= dy) { error += dy; x += stepX; }
      if (doubledError <= dx) { error += dx; y += stepY; }
    }
  }

  function outline(ctx, points) {
    points.forEach(([x, y], index) => {
      pixelLine(ctx, x, y, ...points[(index + 1) % points.length]);
    });
  }

  function curve(ctx, x, y, radius, start, end) {
    const steps = Math.ceil(radius * Math.abs(end - start));
    let previous = [Math.round(x + radius * Math.cos(start)), Math.round(y + radius * Math.sin(start))];
    for (let step = 1; step <= steps; step++) {
      const angle = start + (end - start) * step / steps;
      const point = [Math.round(x + radius * Math.cos(angle)), Math.round(y + radius * Math.sin(angle))];
      pixelLine(ctx, ...previous, ...point);
      previous = point;
    }
  }

  function drawFloor(ctx) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#fff';

    for (const [inset, corner] of [[3, 10], [6, 9], [10, 7]]) {
      const right = width - 1 - inset;
      const bottom = height - 1 - inset;
      outline(ctx, [
        [inset + corner, inset], [right - corner, inset], [right, inset + corner],
        [right, bottom - corner], [right - corner, bottom], [inset + corner, bottom],
        [inset, bottom - corner], [inset, inset + corner],
      ]);
    }

    const { left, right, top, bottom } = bounds;
    outline(ctx, [[left, top], [right, top], [right, bottom], [left, bottom]]);

    const laneLeft = basket.x - 39;
    const laneRight = basket.x + 39;
    const freeThrowLine = 113;
    outline(ctx, [[laneLeft, top], [laneRight, top], [laneRight, freeThrowLine], [laneLeft, freeThrowLine]]);
    curve(ctx, basket.x, freeThrowLine, 28, 0, Math.PI);
    for (const mark of [56, 71, 86, 101]) {
      ctx.fillRect(laneLeft - 4, mark, 4, 1);
      ctx.fillRect(laneRight + 1, mark, 4, 1);
    }

    pixelLine(ctx, arc.x - arc.radius, top, arc.x - arc.radius, arc.y);
    pixelLine(ctx, arc.x + arc.radius, top, arc.x + arc.radius, arc.y);
    curve(ctx, arc.x, arc.y, arc.radius, 0, Math.PI);
  }

  function drawBasket(ctx) {
    const { left, right, top, bottom } = backboard;
    // Keep the white basket outline distinct against a player passing beneath it.
    ctx.fillStyle = '#000';
    ctx.fillRect(left, top, right - left + 1, bottom - top + 1);
    ctx.fillRect(basket.x - 2, bottom + 1, 5, 3);
    ctx.fillRect(basket.x - 5, basket.y - 5, 11, 2);
    ctx.fillRect(basket.x - 7, basket.y - 3, 15, 5);
    ctx.fillRect(basket.x - 5, basket.y + 2, 11, 3);
    ctx.fillRect(basket.x - 3, netBottom, 7, 1);
    ctx.fillStyle = '#fff';
    outline(ctx, [[left, top], [right, top], [right, bottom], [left, bottom]]);
    outline(ctx, [[272, 29], [288, 29], [288, 39], [272, 39]]);
    ctx.fillRect(basket.x - 1, 40, 3, 3);
    outline(ctx, [[274, 44], [276, 42], [284, 42], [286, 44], [284, 48], [276, 48]]);
    pixelLine(ctx, 276, 49, 278, 51);
    pixelLine(ctx, 284, 49, 282, 51);
    ctx.fillRect(basket.x - 2, netBottom, 5, 1);
  }

  const heads = {
    front: [
      '..###..', '.#####.', '#######', '##.#.##', '#######', '.##.##.', '..###..',
    ],
    back: [
      '..###..', '.#...#.', '#.....#', '##...##', '#######', '.#####.', '..###..',
    ],
    side: [
      '..###..', '.#####.', '.####..', '.###.#.', '.######', '..####.', '...##..',
    ],
  };

  const shirts = {
    front: ['.#####.', '#.###.#', '#+++++#', '#+++++#', '#+++++#', '#######'],
    back: ['.#####.', '#+++++#', '#+++++#', '#+++++#', '#+++++#', '#######'],
    side: ['..####.', '.#+++#.', '.#+++#.', '.#+++#.', '.#+++#.', '.#####.'],
  };

  // Arms and legs share the same contact / passing cycle for each direction.
  const poses = {
    front: [
      [[-4, -10, -5, -6], [4, -10, 5, -6], [-2, -5, -2, 0], [2, -5, 2, 0]],
      [[-4, -10, -6, -7], [4, -10, 3, -8], [-2, -5, -3, -2], [2, -5, 3, 0]],
      [[-4, -10, -4, -7], [4, -10, 4, -8], [-2, -5, -2, -1], [2, -5, 1, 0]],
      [[-4, -10, -3, -8], [4, -10, 6, -7], [-2, -5, -3, 0], [2, -5, 3, -2]],
      [[-4, -10, -4, -8], [4, -10, 4, -7], [-2, -5, -1, 0], [2, -5, 2, -1]],
    ],
    back: [
      [[-4, -10, -5, -6], [4, -10, 5, -6], [-2, -5, -2, 0], [2, -5, 2, 0]],
      [[-4, -10, -5, -9], [4, -10, 5, -6], [-2, -5, -3, 0], [2, -5, 3, -2]],
      [[-4, -10, -4, -8], [4, -10, 5, -7], [-2, -5, -1, 0], [2, -5, 2, -1]],
      [[-4, -10, -5, -6], [4, -10, 5, -9], [-2, -5, -3, -2], [2, -5, 3, 0]],
      [[-4, -10, -5, -7], [4, -10, 4, -8], [-2, -5, -2, -1], [2, -5, 1, 0]],
    ],
    side: [
      [[-1, -10, -1, -6], [1, -10, 1, -6], [-1, -5, -1, 0], [1, -5, 2, 0]],
      [[1, -10, 5, -8], [-1, -10, -5, -8], [-1, -5, -5, -1], [1, -5, 5, 0]],
      [[1, -10, 2, -7], [-1, -10, -2, -6], [-1, -5, -3, -2], [1, -5, 1, 0]],
      [[1, -10, -5, -8], [-1, -10, 5, -8], [-1, -5, 5, -1], [1, -5, -5, 0]],
      [[1, -10, -1, -6], [-1, -10, 2, -7], [-1, -5, 0, 0], [1, -5, 3, -3]],
    ],
  };

  function drawPattern(ctx, pattern, left, top, jersey) {
    for (const [y, row] of pattern.entries()) {
      for (const [x, pixel] of [...row].entries()) {
        if (pixel === '.') continue;
        ctx.fillStyle = pixel === '+' ? jersey : '#fff';
        ctx.fillRect(left + x, top + y, 1, 1);
      }
    }
  }

  function drawPlayer(ctx, player) {
    const x = Math.round(player.x);
    const y = Math.round(player.y);
    const isSide = player.facing === 'left' || player.facing === 'right';
    const view = isSide ? 'side' : player.facing;
    const jersey = player.team === 'white' ? '#fff' : '#000';

    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#000';
    ctx.fillRect(-6, -18, 13, 20);
    if (player.facing === 'left') ctx.scale(-1, 1);

    ctx.fillStyle = '#fff';
    for (const limb of poses[view][player.frame]) pixelLine(ctx, ...limb);
    drawPattern(ctx, shirts[view], -3, -11, jersey);
    drawPattern(ctx, heads[view], -3, -18, jersey);
    if (view === 'side' && player.frame !== 0) {
      const [startX, startY, handX, handY] = poses.side[player.frame][0];
      ctx.fillStyle = '#fff';
      pixelLine(ctx, startX, startY + 1, handX, handY);
    }
    ctx.restore();
  }

  function drawSelection(ctx, player) {
    const x = Math.round(player.x);
    const y = Math.round(player.y);
    const above = y - 26;
    const overlapsBasket = x + 4 >= backboard.left && x - 4 <= backboard.right &&
      above <= netBottom && above + 5 >= backboard.top;
    const top = overlapsBasket ? y + 3 : above;
    ctx.fillStyle = '#000';
    ctx.fillRect(x - 4, top, 9, 6);
    ctx.fillStyle = '#fff';
    for (let row = 0; row < 4; row++) {
      const halfWidth = 3 - row;
      ctx.fillRect(x - halfWidth, top + (overlapsBasket ? 4 - row : row + 1), halfWidth * 2 + 1, 1);
    }
  }

  function createRenderer(canvas) {
    const ctx = canvas.getContext('2d');
    const floor = document.createElement('canvas');
    floor.width = width;
    floor.height = height;
    drawFloor(floor.getContext('2d'));

    return (players, controlled) => {
      ctx.drawImage(floor, 0, 0);
      const ordered = [...players].sort((a, b) => a.y - b.y);
      for (const player of ordered) drawPlayer(ctx, player);
      drawBasket(ctx);
      if (controlled) drawSelection(ctx, controlled);
    };
  }

  globalThis.NoBallCourt = { bounds, arc, basket, createRenderer };
})();
