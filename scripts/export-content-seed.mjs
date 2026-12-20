import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('./seed.mjs', import.meta.url), 'utf8');
const start = source.indexOf('const A =');
const end = source.indexOf('const DEMO_STUDENTS =');
if (start < 0 || end < start) throw new Error('Could not locate seed content definitions.');
const context = {};
vm.runInNewContext(`${source.slice(start, end)}\nglobalThis.seedData = { CURRICULUM, ACHIEVEMENTS, MISSIONS };`, context);
const { CURRICULUM, ACHIEVEMENTS, MISSIONS } = context.seedData;
const quote = (value) => `'${String(value).replaceAll("'", "''")}'`;
const json = (value) => `${quote(JSON.stringify(value))}::jsonb`;
const statements = ['-- Math Arena content seed: curriculum and authored content only; no demo accounts or mock stats.'];

const chapters = CURRICULUM.map((chapter, i) => ({ ...chapter, id: i + 1 }));
statements.push(`insert into public.chapters (id,school_class,subject,title,slug,description,icon,sort_order) values\n${chapters.map((c, i) => `(${c.id},9,'Mathematics',${quote(c.title)},${quote(c.slug)},${quote(c.description)},${quote(c.icon)},${i + 1})`).join(',\n')};`);

let topicId = 0;
let lessonId = 0;
let questionId = 0;
const topics = [];
const lessons = [];
const questions = [];
for (const chapter of chapters) {
  chapter.topics.forEach((topic, topicIndex) => {
    topicId += 1;
    topics.push({ id: topicId, chapter_id: chapter.id, title: topic.title, slug: topic.slug, summary: topic.summary, sort_order: topicIndex + 1 });
    lessonId += 1;
    lessons.push({ id: lessonId, topic_id: topicId, chapter_id: chapter.id, title: topic.lesson.title || topic.title, body: topic.lesson, read_minutes: 5, sort_order: topicIndex + 1 });
    for (const q of topic.questions) {
      questionId += 1;
      questions.push({ ...q, id: questionId, chapter_id: chapter.id, topic_id: topicId, status: 'published' });
    }
  });
}
statements.push(`insert into public.topics (id,chapter_id,title,slug,summary,sort_order) values\n${topics.map((t) => `(${t.id},${t.chapter_id},${quote(t.title)},${quote(t.slug)},${quote(t.summary)},${t.sort_order})`).join(',\n')};`);
statements.push(`insert into public.lessons (id,topic_id,chapter_id,title,body,read_minutes,sort_order) values\n${lessons.map((l) => `(${l.id},${l.topic_id},${l.chapter_id},${quote(l.title)},${json(l.body)},${l.read_minutes},${l.sort_order})`).join(',\n')};`);
statements.push(`insert into public.questions (id,chapter_id,topic_id,difficulty,qtype,marks,prompt,notation,options,answer,tolerance,explanation,steps,mistake_tag,status) values\n${questions.map((q) => `(${q.id},${q.chapter_id},${q.topic_id},${quote(q.difficulty)},${quote(q.qtype)},${q.marks},${quote(q.prompt)},${q.notation == null ? 'null' : quote(q.notation)},${q.options == null ? 'null' : json(q.options)},${quote(q.answer)},${Number(q.tolerance) || 0.001},${q.explanation == null ? 'null' : quote(q.explanation)},${q.steps == null ? 'null' : json(q.steps)},${q.mistake_tag == null ? 'null' : quote(q.mistake_tag)},'published')`).join(',\n')};`);
statements.push(`insert into public.achievements (code,name,description,icon,rule) values\n${ACHIEVEMENTS.map((a) => `(${quote(a.code)},${quote(a.name)},${quote(a.description)},${quote(a.icon)},${quote(a.rule)})`).join(',\n')};`);
statements.push(`insert into public.missions (code,title,description,icon,metric,target,xp_reward,sort_order) values\n${MISSIONS.map((m) => `(${quote(m.code)},${quote(m.title)},${quote(m.description)},${quote(m.icon)},${quote(m.metric)},${m.target},${m.xp_reward},${m.sort_order})`).join(',\n')};`);
for (const table of ['chapters', 'topics', 'lessons', 'questions', 'achievements', 'missions']) {
  statements.push(`select setval(pg_get_serial_sequence('public.${table}','id'), coalesce((select max(id) from public.${table}), 1), true);`);
}
process.stdout.write(`${statements.join('\n\n')}\n`);
