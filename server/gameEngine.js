function normalizeAnswer(text) {
  return String(text || '').trim().toLowerCase();
}

function getFirstQuestion(game) {
  return game.questions?.[0] || null;
}

function getQuestionById(game, questionId) {
  return game.questions.find(q => q.id === questionId) || null;
}

function formatQuestion(game, question) {
  const questionIndex = game.questions.findIndex(q => q.id === question.id) + 1;
  const total = game.questions.length;
  const options = question.options
    .map((opt, index) => `${index + 1}. ${opt.label}`)
    .join('\n');

  return `🎮 ${game.name}\n\nQ${questionIndex}/${total}\n\n${question.text}\n\n${options}\n\nResponde con el número de tu opción.`;
}

function evaluateAnswer(game, question, userText) {
  const answer = normalizeAnswer(userText);
  const selectedIndex = Number(answer) - 1;

  if (Number.isNaN(selectedIndex) || selectedIndex < 0 || selectedIndex >= question.options.length) {
    return { valid: false, message: 'No entendí tu respuesta. Responde con un número válido.' };
  }

  const selected = question.options[selectedIndex];
  const nextQuestion = selected.next ? getQuestionById(game, selected.next) : null;

  return {
    valid: true,
    selected,
    nextQuestion,
    isFinished: !nextQuestion
  };
}

module.exports = { getFirstQuestion, getQuestionById, formatQuestion, evaluateAnswer };
