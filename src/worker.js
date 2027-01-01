import { Engine, pickMove, analyze } from './engine.js';
const e = new Engine();
onmessage = ({ data: d }) => {
  let r;
  if (d.type === 'pick') r = pickMove(e, d.moves, d.level, d.ms);
  else if (d.type === 'analyze') r = analyze(e, d.moves, d.ms, (p) => postMessage({ id: d.id, progress: p }));
  postMessage({ id: d.id, result: r });
};
