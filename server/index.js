require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const twilio = require('twilio');
const { nanoid } = require('nanoid');
const { readDb, writeDb } = require('./storage');
const { getFirstQuestion, getQuestionById, formatQuestion, evaluateAnswer } = require('./gameEngine');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(express.static('public'));

const client = process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN
  ? twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
  : null;

async function sendWhatsApp(to, body) {
  if (!client) {
    console.log('\n--- WhatsApp mock send ---');
    console.log('To:', to);
    console.log(body);
    return;
  }

  await client.messages.create({
    from: process.env.TWILIO_WHATSAPP_FROM,
    to,
    body
  });
}

app.get('/api/games', (req, res) => {
  const db = readDb();
  res.json(Object.values(db.games));
});

app.get('/api/sessions', (req, res) => {
  const db = readDb();
  res.json(Object.values(db.sessions));
});

app.post('/api/games', (req, res) => {
  const db = readDb();
  let id = req.body.id || nanoid(8);
  id = id.toLowerCase();
  
  if (db.games[id]) {
    return res.status(400).json({ error: 'El ID del juego ya existe. Elige otro.' });
  }

  const game = {
    id,
    name: req.body.name || 'Untitled Game',
    status: 'active',
    startMessage: req.body.startMessage || 'Welcome!',
    questions: req.body.questions || [],
    createdAt: new Date().toISOString()
  };
  db.games[id] = game;
  writeDb(db);
  res.status(201).json(game);
});

app.put('/api/games/:id', (req, res) => {
  const db = readDb();
  const existing = db.games[req.params.id];
  if (!existing) return res.status(404).json({ error: 'Game not found' });

  db.games[req.params.id] = { ...existing, ...req.body, updatedAt: new Date().toISOString() };
  writeDb(db);
  res.json(db.games[req.params.id]);
});

app.delete('/api/games/:id', (req, res) => {
  const db = readDb();
  if (!db.games[req.params.id]) return res.status(404).json({ error: 'Game not found' });

  delete db.games[req.params.id];
  writeDb(db);
  res.json({ message: 'Game deleted' });
});

app.post('/api/games/:id/activate', (req, res) => {
  const db = readDb();
  const game = db.games[req.params.id];
  if (!game) return res.status(404).json({ error: 'Game not found' });
  game.status = 'active';
  writeDb(db);

  const startCode = `start_${game.id}`;
  const phone = req.query.phone || '1234567890';
  const link = `https://wa.me/${phone}?text=${encodeURIComponent(startCode)}`;
  res.json({ startCode, link });
});

app.post('/webhook/whatsapp', async (req, res) => {
  const from = req.body.From; // example: whatsapp:+13055551234
  const body = String(req.body.Body || '').trim();
  const db = readDb();

  try {
    const lowBody = body.toLowerCase();
    if (lowBody.startsWith('start_')) {
      const gameId = lowBody.replace('start_', '');
      const game = db.games[gameId];
      if (!game || game.status !== 'active') {
        await sendWhatsApp(from, 'Este juego no existe o no está activo.');
        return res.sendStatus(200);
      }

      const firstQuestion = getFirstQuestion(game);
      if (!firstQuestion) {
        await sendWhatsApp(from, 'Este juego todavía no tiene preguntas.');
        return res.sendStatus(200);
      }

      // Create unique session ID
      const sessionId = nanoid(10);
      db.activeSessions = db.activeSessions || {};
      db.activeSessions[from] = sessionId;

      db.sessions[sessionId] = {
        id: sessionId,
        phone: from,
        gameId,
        currentQuestion: firstQuestion.id,
        answers: [],
        startedAt: new Date().toISOString()
      };
      writeDb(db);
      await sendWhatsApp(from, formatQuestion(game, firstQuestion));
      return res.sendStatus(200);
    }

    db.activeSessions = db.activeSessions || {};
    const sessionId = db.activeSessions[from];
    const session = sessionId ? db.sessions[sessionId] : null;

    if (!session || session.finishedAt) {
      await sendWhatsApp(from, 'Hola 👋 Para empezar, usa el link del juego.');
      return res.sendStatus(200);
    }

    const game = db.games[session.gameId];
    const question = getQuestionById(game, session.currentQuestion);
    const result = evaluateAnswer(game, question, body);

    if (!result.valid) {
      await sendWhatsApp(from, `${result.message}\n\n${formatQuestion(game, question)}`);
      return res.sendStatus(200);
    }

    session.answers.push({
      questionId: question.id,
      answerId: result.selected.id,
      label: result.selected.label,
      answeredAt: new Date().toISOString()
    });

    if (result.isFinished) {
      session.finishedAt = new Date().toISOString();
      delete db.activeSessions[from]; // Clear active session
      await sendWhatsApp(from, `✅ Gracias por participar en ${game.name}.\n\nTus respuestas fueron registradas.`);
      writeDb(db);
      return res.sendStatus(200);
    }

    session.currentQuestion = result.nextQuestion.id;
    writeDb(db);
    await sendWhatsApp(from, formatQuestion(game, result.nextQuestion));
    return res.sendStatus(200);
  } catch (error) {
    console.error(error);
    await sendWhatsApp(from, 'Ocurrió un error procesando tu respuesta. Intenta otra vez.');
    return res.sendStatus(200);
  }
});

app.get('/', (req, res) => {
  res.send('WhatsApp Game Builder MVP is running.');
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Server running on http://localhost:${port}`));
