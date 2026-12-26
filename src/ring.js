// Rings the bell behind the counter: `node src/ring.js morning` writes the note, `node src/ring.js key` makes a new staff key.

import { connect } from 'node:net';
import { bellPath } from './config.js';

const socket = connect(bellPath(), () => socket.write(`${process.argv[2] ?? ''}\n`));
socket.setTimeout(90_000, () => socket.destroy(new Error('nobody answered')));
socket.on('error', (error) => {
  console.error(`Nobody behind the counter: ${error.message}`);
  process.exitCode = 1;
});
socket.pipe(process.stdout);
