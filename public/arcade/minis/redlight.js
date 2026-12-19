import { rankPlayers } from './session.js';
import { character, clock, oval, circle } from './graphics.js';

const duration = 55;
const START = 168, FINISH = 1078, GRACE = 0.24;
const signals = {
  go: { title: 'RUN!', detail: 'The host is looking away', color: '#185b49', light: '#9af3b7' },
  warn: { title: 'TURNING…', detail: 'Get ready to stop', color: '#765018', light: '#ffdd88' },
  stop: { title: 'FREEZE!', detail: 'The host is watching', color: '#872f45', light: '#ffc0c8' },
};
const laneY = (i, count) => 590 - (count - 1 - i) * (count === 2 ? 166 : 88);
const screenX = (p) => START + p.progress * (FINISH - START);

function turn(s, phase, seconds, type) {
  s.phase = phase;
  s.phaseLeft = seconds;
  s.phaseAge = 0;
  s.events.push({ type });
}

function drawHost(g, s) {
  const light = signals[s.phase].light;
  g.box(1113, 150, 64, 98, 9, '#0e0b20', light, 4);
  circle(g.ctx, 1145, 184, 21, light);
  g.text(s.phase === 'stop' ? 'STOP' : s.phase === 'warn' ? 'WAIT' : 'GO', 1145, 226, {color:light, size:20});
}

export default {
  id: 'redlight',
  name: 'Beat the Light',
  host: null,
  blurb: 'Race for the finish and freeze when the host looks.',
  howTo: [
    'Run right while the host looks away. Hold Sprint for a burst of speed.',
    'When the host turns, let go! If they catch you, you lose ground in time-out.',
  ],
  controls: { move: 'Right to run', a: 'Hold to sprint' },
  layout: 'ffa',
  minPlayers: 2,
  maxPlayers: 4,
  duration,

  create({ participants, rng }) {
    return {
      t: 0, rng, phase: 'go', phaseLeft: 2.8, phaseAge: 0, turns: 0,
      players: participants.map((p) => ({
        ...p, progress: 0, caught: 0, timeout: 0, finishTime: null, sprint: 1, moving: false,
        reaction: (1 - p.skill) * 0.44, burstAt: rng() * 0.45, startsAfter: rng() * (1 - p.skill) * 0.7,
      })),
      events: [], finished: false, ranking: null,
    };
  },

  step(s, inputs, dt) {
    s.t += dt;
    s.phaseLeft -= dt;
    s.phaseAge += dt;
    if (s.phaseLeft <= 0) {
      if (s.phase === 'go') turn(s, 'warn', 0.53, 'turn');
      else if (s.phase === 'warn') {
        s.turns++;
        turn(s, 'stop', 1.35 + s.rng() * 1.35, 'stop');
        for (const p of s.players) p.reaction = 0.04 + (1 - p.skill) * (0.22 + s.rng() * 0.47);
      } else {
        turn(s, 'go', 1.35 + Math.max(0, 1.1 - s.turns * 0.09) + s.rng() * 1.25, 'go');
        for (const p of s.players) p.startsAfter = 0.04 + s.rng() * (1 - p.skill) * 0.65;
      }
    }

    s.players.forEach((p, i) => {
      p.moving = false;
      if (p.finishTime !== null) return;
      const input = inputs[i], move = input.mx > 0.24 || Math.abs(input.my) > 0.24 || input.mx < -0.24;
      p.timeout = Math.max(0, p.timeout - dt);
      if (s.phase === 'stop' && s.phaseAge > GRACE && p.timeout === 0 && move) {
        p.timeout = 1.55;
        p.caught++;
        p.progress = Math.max(0, p.progress - 0.115);
        s.events.push({ type: 'caught', x: screenX(p), y: laneY(i, s.players.length) - 28 });
      }
      const running = p.timeout === 0 && input.mx > 0.24 && s.phase !== 'stop';
      const boost = running && input.aHeld && p.sprint > 0;
      p.sprint = Math.min(1, Math.max(0, p.sprint + (boost ? -0.66 : running && input.aHeld ? 0 : 0.33) * dt));
      if (!running) return;
      p.moving = true;
      p.progress = Math.min(1, p.progress + (boost ? 0.086 : 0.048) * Math.min(1, input.mx) * dt);
      if (p.progress < 1) return;
      p.finishTime = s.t;
      s.events.push({ type: 'raceFinish', x: FINISH, y: laneY(i, s.players.length) - 25 });
    });
    if (s.players.every((p) => p.finishTime !== null) || s.t >= duration - 1e-8) {
      s.finished = true;
      s.ranking = rankPlayers(s.players, (p) => p.finishTime === null ? [0, p.progress] : [1, -p.finishTime],
        (p) => p.finishTime === null ? `${Math.floor(p.progress * 100)}% of the course` : `Finished in ${p.finishTime.toFixed(1)}s`);
    }
  },

  bot(s, i) {
    const p = s.players[i];
    if (p.timeout > 0 || p.finishTime !== null) return {};
    const run = (s.phase === 'go' && s.phaseAge > p.startsAfter) ||
      (s.phase === 'warn' && s.phaseLeft > 0.18 + p.skill * 0.13) ||
      (s.phase === 'stop' && s.phaseAge < p.reaction && p.reaction > GRACE);
    return {
      mx: run ? 0.85 + p.skill * 0.15 : 0,
      aHeld: run && (p.sprint > 0.13 || p.moving && p.sprint > 0.035) && s.phaseAge > p.burstAt,
    };
  },

  onEvents(g, events) {
    for (const { type, x, y } of events) {
      if (type === 'caught') g.puff(x, y, 11, { colors: ['#ffb2c4', '#e4788e'], size: 4.2, speed: 150 });
      if (type === 'raceFinish') g.puff(x, y, 24, { colors: ['#ffd780', '#ffffff'], shape: 'star', size: 5, speed: 175 });
    }
  },

  draw(g, s, dt) {
    const { ctx, teams } = g, signal = signals[s.phase];
    g.background('mg_redlight_bg', '#cedae9');
    g.box(27, 18, 292, 42, 12, '#262d42', '#f6daa7');
    g.text('Beat the Light', 45, 39, { align: 'left', color: '#fff0d5', size: 22 });
    clock(g, duration - s.t);
    g.box(419, 87, 442, 103, 22, signal.color, signal.light, 3);
    circle(ctx, 467, 139, 22, '#101e2f6b');
    circle(ctx, 467, 139, 15, signal.light);
    g.text(signal.title, 644, 125, { color: signal.light, size: 40 });
    g.text(signal.detail, 644, 161, { color: '#fff6e7', size: 19 });
    drawHost(g, s);

    const top = 259, bottom = 627;
    g.box(60, top, 1160, bottom - top, 24, '#e4f0fb79', '#faffffd0', 3);
    const height = s.players.length === 2 ? 114 : 80;
    s.players.forEach((_, i) => {
      const y = laneY(i, s.players.length);
      g.box(79, y + 15 - height, 1122, height, 13, i % 2 ? '#e6f2faa8' : '#f6fbffa8', '#faffffb8', 1.4);
    });
    for (let x = START + 1; x < FINISH; x += (FINISH - START) / 5) {
      ctx.fillStyle = '#7493a23e';
      ctx.fillRect(x, top + 17, 2, bottom - top - 34);
    }
    for (let y = top + 11, row = 0; y < bottom - 10; y += 11, row++) {
      ctx.fillStyle = row % 2 ? '#f7fbff' : '#4f6880';
      ctx.fillRect(FINISH - 8, y, 8, 11);
      ctx.fillStyle = row % 2 ? '#4f6880' : '#f7fbff';
      ctx.fillRect(FINISH, y, 8, 11);
    }
    g.text('START', START - 28, 646, { size: 14, color: '#fff1df', stroke:'#0c0916' });
    g.text('FINISH', FINISH, 646, { size: 14, color: '#fff1df', stroke:'#0c0916' });

    s.players.forEach((p, i) => {
      const x = screenX(p), y = laneY(i, s.players.length), team = teams[p.team];
      const ch = character(p.character);
      g.box(81, y - 6, 1112, 13, 6, '#9dbbd24f');
      g.box(START, y - 6, Math.max(1, x - START), 13, 6, team.color + '95');
      oval(ctx, x, y + 4, 31, 8, team.dark + '48');
      const pose = p.finishTime !== null ? 'cheer' : p.timeout > 0 ? 'hit' :
        p.moving ? (Math.floor(s.t * 11) % 2 ? 'walk1' : 'walk2') : 'idle';
      g.character(x, y + 1, p.character, p.team, { scale: s.players.length === 2 ? 1.24 : 1.03, pose, bob: p.moving ? Math.abs(Math.sin(s.t * 27)) * 5 : 0 });
      const nameX = Math.min(1135, x + 46);
      g.box(nameX - 11, y - 34, 110, 24, 10, team.dark);
      g.text(ch.name, nameX + 44, y - 22, { size: 16, color: '#fff' });
      g.box(nameX - 3, y - 6, 94, 5, 2, '#91a8b8');
      g.box(nameX - 3, y - 6, p.sprint * 94, 5, 2, '#2c7e7a');
      if (p.timeout > 0) {
        g.box(nameX - 11, y - 67, 110, 27, 11, '#872f45');
        g.text('TIME-OUT', nameX + 44, y - 53, { size: 14, color: '#fff0e1' });
      }
    });
    g.effects(dt);
  },
};
