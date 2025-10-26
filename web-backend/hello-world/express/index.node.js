import express from 'express';

const app = express();
app.get('/', (_, res) => res.end('Hello World'));

app.listen(32000);