const DIFFICULTIES = ['Easy', 'Medium', 'Hard', 'Expert'];

function shuffle(values) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Select without replacement, biasing the set toward the learner's observed mastery. */
export function buildAdaptiveSet(pool, count, recent = new Set(), mastery = null) {
  const skill = mastery == null ? 55 : Math.max(0, Math.min(100, Number(mastery) || 0));
  const rotation = skill < 45
    ? ['Easy', 'Easy', 'Medium', 'Easy', 'Medium', 'Medium', 'Hard']
    : skill < 70
      ? ['Easy', 'Medium', 'Medium', 'Hard', 'Medium', 'Hard', 'Expert']
      : skill < 85
        ? ['Medium', 'Hard', 'Hard', 'Expert', 'Hard', 'Expert']
        : ['Hard', 'Hard', 'Expert', 'Expert', 'Hard', 'Expert'];

  const buckets = Object.fromEntries(DIFFICULTIES.map((difficulty) => [difficulty, []]));
  for (const question of pool) {
    const difficulty = DIFFICULTIES.includes(question.difficulty) ? question.difficulty : 'Easy';
    buckets[difficulty].push(question);
  }
  for (const difficulty of DIFFICULTIES) {
    const fresh = buckets[difficulty].filter((question) => !recent.has(question.id));
    const seen = buckets[difficulty].filter((question) => recent.has(question.id));
    buckets[difficulty] = shuffle([...fresh, ...seen]);
  }

  const out = [];
  for (let i = 0; out.length < count && i < count * 4; i += 1) {
    const desiredIndex = DIFFICULTIES.indexOf(rotation[i % rotation.length]);
    const order = [...DIFFICULTIES].sort((a, b) =>
      Math.abs(DIFFICULTIES.indexOf(a) - desiredIndex) - Math.abs(DIFFICULTIES.indexOf(b) - desiredIndex)
    );
    const chosen = order.find((difficulty) => buckets[difficulty].length);
    if (chosen) out.push(buckets[chosen].shift());
  }
  return shuffle(out);
}
