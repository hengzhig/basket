(() => {
  "use strict";

  const { bounds, arc, basket, createRenderer } = globalThis.NoBallCourt;
  const court = document.querySelector('#court');
  const clock = document.querySelector('#clock');
  const restart = document.querySelector('#restart');
  const teamMenu = document.querySelector('#team-menu');
  const result = document.querySelector('#result');
  const playAgain = document.querySelector('#play-again');
  const teamButtons = [...teamMenu.querySelectorAll('[data-team]')];
  const render = createRenderer(court);

  const duration = 300_000;
  const faceoffTime = 650;
  const attackCycle = 8_400;
  const defenseCycle = 2_400;
  const cutOrder = [1, 0, 2];
  const angles = [Math.PI * .82, Math.PI / 2, Math.PI * .18];
  const directions = new Map([
    ['KeyA', [-1, 0]], ['ArrowLeft', [-1, 0]],
    ['KeyD', [1, 0]], ['ArrowRight', [1, 0]],
    ['KeyW', [0, -1]], ['ArrowUp', [0, -1]],
    ['KeyS', [0, 1]], ['ArrowDown', [0, 1]],
  ]);
  const held = new Set();

  let players;
  let controlled;
  let phase;
  let started;
  let movementStarted;
  let previousFrame;
  let animation;
  let clockSeconds;

  function arcPoint(angle, distance) {
    return { x: arc.x + Math.cos(angle) * distance, y: arc.y + Math.sin(angle) * distance };
  }

  function face(player, dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) {
      player.facing = dx < 0 ? 'left' : 'right';
    } else {
      player.facing = dy < 0 ? 'back' : 'front';
    }
  }

  function lineup() {
    const roster = ['black', 'white'].flatMap(team => angles.map((angle, lane) => ({
      ...arcPoint(angle, arc.radius + (team === 'black' ? 18 : -16)),
      team,
      lane,
      angle,
      facing: 'front',
      frame: 0,
      stride: 0,
      velocityX: 0,
      velocityY: 0,
    })));
    for (const [index, player] of roster.entries()) {
      const opponent = roster[(index + 3) % roster.length];
      face(player, opponent.x - player.x, opponent.y - player.y);
    }
    return roster;
  }

  function updateClock(elapsed) {
    const seconds = Math.ceil(Math.max(0, duration - elapsed) / 1000);
    if (seconds === clockSeconds) return;
    clockSeconds = seconds;
    const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
    const remainder = String(seconds % 60).padStart(2, '0');
    clock.textContent = `${minutes}:${remainder}`;
    clock.dateTime = `PT${seconds}S`;
  }

  function reset(focusMenu = false) {
    cancelAnimationFrame(animation);
    held.clear();
    phase = 'selecting';
    players = lineup();
    controlled = null;
    result.hidden = true;
    teamMenu.hidden = false;
    updateClock(0);
    render(players, controlled);
    if (focusMenu) teamButtons[0].focus();
  }

  function start(team) {
    phase = 'playing';
    controlled = players.find(player => player.team === team && player.lane === 1);
    teamMenu.hidden = true;
    court.focus({ preventScroll: true });
    render(players, controlled);
    previousFrame = performance.now();
    started = previousFrame;
    movementStarted = started + faceoffTime;
    animation = requestAnimationFrame(tick);
  }

  function insideArc(point, inset) {
    const dx = point.x - arc.x;
    const dy = Math.max(point.y - arc.y, inset + 3);
    const scale = Math.min(1, (arc.radius - inset) / Math.hypot(dx, dy));
    return { x: arc.x + dx * scale, y: arc.y + dy * scale };
  }

  function attackTarget(player, elapsed) {
    // Stagger the inward cuts. Off-ball players relocate along the arc as they circle back out.
    const turn = cutOrder.indexOf(player.lane) / cutOrder.length;
    const phase = 2 * Math.PI * (elapsed / attackCycle - turn);
    const position = arcPoint(player.angle, arc.radius - 57 - 47 * Math.sin(phase));
    const lateral = 30 * Math.cos(phase);
    return {
      x: position.x - Math.sin(player.angle) * lateral,
      y: position.y + Math.cos(player.angle) * lateral,
    };
  }

  function defenseTarget(player, opponent, elapsed) {
    const closeMark = opponent === controlled;
    const chasing = closeMark && opponent.frame !== 0;
    const lead = chasing ? .11 : 0;
    const x = opponent.x + opponent.velocityX * lead;
    const y = opponent.y + opponent.velocityY * lead;
    const dx = basket.x - x;
    const dy = basket.y - y;
    const distance = Math.max(Math.hypot(dx, dy), 1);
    const towardX = dx / distance;
    const towardY = dy / distance;
    const gap = Math.min(27, distance * .65);
    const goalSide = { x: x + towardX * gap, y: y + towardY * gap };

    // Stay on the drive line even when a controlled attacker pulls the matchup outside the arc.
    if (chasing) return goalSide;

    const center = closeMark ? goalSide : insideArc(goalSide, 25);
    const phase = 2 * Math.PI * (elapsed / defenseCycle + player.lane / angles.length);
    const shuffle = closeMark ? .7 : 1;
    const lateral = 18 * shuffle * Math.sin(phase);
    const depth = 10 * shuffle * Math.cos(phase);
    return {
      x: center.x + towardX * depth - towardY * lateral,
      y: center.y + towardY * depth + towardX * lateral,
    };
  }

  function drive(player, dx, dy, dt) {
    const x = Math.max(bounds.left + 7, Math.min(bounds.right - 7, player.x + dx * dt));
    const y = Math.max(bounds.top + 17, Math.min(bounds.bottom - 4, player.y + dy * dt));
    const movedX = x - player.x;
    const movedY = y - player.y;
    const distance = Math.hypot(movedX, movedY);
    if (distance > dt * 4) {
      face(player, movedX, movedY);
      player.stride = (player.stride + distance) % 28;
      player.frame = Math.floor(player.stride / 7) + 1;
    } else {
      player.frame = 0;
      player.stride = 0;
    }
    player.x = x;
    player.y = y;
    player.velocityX = movedX / (dt || 1);
    player.velocityY = movedY / (dt || 1);
  }

  function moveControlled(dt) {
    let dx = 0;
    let dy = 0;
    for (const key of held) {
      const [x, y] = directions.get(key);
      dx += x;
      dy += y;
    }
    dx = Math.sign(dx);
    dy = Math.sign(dy);
    const speed = 108 / (Math.hypot(dx, dy) || 1);
    drive(controlled, dx * speed, dy * speed, dt);
  }

  function moveAI(player, elapsed, dt) {
    const attacking = player.team === 'black';
    const opponent = attacking ? null : players[player.lane];
    const closeMark = opponent === controlled;
    const target = attacking ? attackTarget(player, elapsed) : defenseTarget(player, opponent, elapsed);
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const distance = Math.hypot(dx, dy);
    const speedLimit = attacking ? 74 : closeMark ? 130 : 85;
    const speed = Math.min(speedLimit, distance * (closeMark ? 10 : 5));
    let velocityX = dx * speed / Math.max(distance, 1);
    let velocityY = dy * speed / Math.max(distance, 1);

    for (const other of players) {
      if (other === player) continue;
      const offsetX = player.x - other.x;
      const offsetY = player.y - other.y;
      const gap = Math.hypot(offsetX, offsetY);
      if (gap > 0 && gap < 18) {
        const push = (18 - gap) * 6 / gap;
        velocityX += offsetX * push;
        velocityY += offsetY * push;
      }
    }

    drive(player, velocityX, velocityY, dt);
    if (player.frame === 0) {
      const focus = opponent || basket;
      face(player, focus.x - player.x, focus.y - player.y);
    }
  }

  function tick(now) {
    const elapsed = now - started;
    const dt = Math.min(.05, Math.max(0, (now - previousFrame) / 1000));
    previousFrame = now;
    updateClock(elapsed);
    if (elapsed >= duration) {
      phase = 'finished';
      held.clear();
      for (const player of players) player.frame = 0;
      render(players, null);
      result.hidden = false;
      playAgain.focus({ preventScroll: true });
      return;
    }

    moveControlled(dt);
    if (controlled.frame !== 0) movementStarted = Math.min(movementStarted, now);
    if (now >= movementStarted) {
      const movementTime = now - movementStarted;
      for (const player of players) {
        if (player !== controlled) moveAI(player, movementTime, dt);
      }
    }
    render(players, controlled);
    animation = requestAnimationFrame(tick);
  }

  court.addEventListener('keydown', event => {
    if (phase !== 'playing' || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.code === 'Tab' && !event.shiftKey) {
      event.preventDefault();
      if (!event.repeat) {
        const nextLane = (controlled.lane + 1) % angles.length;
        controlled = players.find(player => player.team === controlled.team && player.lane === nextLane);
      }
    }
    if (directions.has(event.code)) {
      event.preventDefault();
      held.add(event.code);
    }
  });

  window.addEventListener('keyup', event => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  court.addEventListener('blur', () => held.clear());
  for (const button of teamButtons) button.addEventListener('click', () => start(button.dataset.team));
  restart.addEventListener('click', () => reset(true));
  playAgain.addEventListener('click', () => reset(true));

  reset();
})();
