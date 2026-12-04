
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

const blankQ = () => ({
  text: '',
  type: 'single',
  marks: 1,
  negativeMarks: 0,
  explanation: '',
  options: [
    { text: '', isCorrect: true },
    { text: '', isCorrect: false },
    { text: '', isCorrect: false },
    { text: '', isCorrect: false }
  ]
});

const blankForm = () => ({
  title: '',
  description: '',
  durationMinutes: 20,
  access: 'public',
  maxAttempts: 1,
  resultsMode: 'immediate',
  questions: [blankQ()]
});

export default function Creator() {
  const [quizzes, setQuizzes] = useState([]);
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(blankForm());

  async function load() {
    try {
      const res = await api.get('/quizzes/my');
      setQuizzes(res.data.quizzes || []);
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openCreate() {
    setEditingId(null);
    setForm(blankForm());
    setError('');
    setShow(true);
  }

  async function openEdit(id) {
    setError('');

    try {
        const res = await api.get(`/quizzes/${id}/edit`);
      const quiz = res.data.quiz || res.data;

      setEditingId(id);

      setForm({
        title: quiz.title || '',
        description: quiz.description || '',
        durationMinutes: quiz.durationMinutes || 20,
        access: quiz.access || 'public',
        maxAttempts: quiz.maxAttempts || 1,
        resultsMode: quiz.resultsMode || 'immediate',

        questions: (quiz.questions || []).map(q => ({
          _id: q._id,
          text: q.text || '',
          type: q.type || 'single',
          marks: q.marks ?? 1,
          negativeMarks: q.negativeMarks ?? 0,
          explanation: q.explanation || '',

          options: (q.options || []).map(o => ({
            _id: o._id,
            text: o.text || '',
            isCorrect: !!o.isCorrect
          }))
        }))
      });

      setShow(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });

    } catch (e) {
      setError(e.response?.data?.message || e.message);
    }
  }

  const setQ = (i, key, val) => {
    setForm(f => ({
      ...f,
      questions: f.questions.map((q, j) =>
        j === i ? { ...q, [key]: val } : q
      )
    }));
  };

  const setOpt = (i, j, key, val) => {
    setForm(f => ({
      ...f,
      questions: f.questions.map((q, k) => {
        if (k !== i) return q;

        return {
          ...q,
          options: q.options.map((o, n) => {
            if (key === 'text') {
              return n === j ? { ...o, text: val } : o;
            }

            if (key === 'isCorrect') {
              if (q.type === 'multiple') {
                return n === j ? { ...o, isCorrect: val } : o;
              }

              return {
                ...o,
                isCorrect: n === j ? val : false
              };
            }

            return o;
          })
        };
      })
    }));
  };

  function changeQuestionType(i, type) {
    setForm(f => ({
      ...f,
      questions: f.questions.map((q, j) => {
        if (j !== i) return q;

        return {
          ...q,
          type,
          options: type === 'true_false'
            ? [
                { text: 'True', isCorrect: true },
                { text: 'False', isCorrect: false }
              ]
            : q.options.map((o, index) => ({
                ...o,
                isCorrect: type === 'multiple'
                  ? o.isCorrect
                  : index === 0
              }))
        };
      })
    }));
  }

  async function saveQuiz(e) {
    e.preventDefault();
    setError('');

    if (!form.questions.length) {
      setError('Add at least one question.');
      return;
    }

    for (let i = 0; i < form.questions.length; i++) {
      const q = form.questions[i];

      if (q.options.length < 2) {
        setError(`Question ${i + 1} must have at least two options.`);
        return;
      }

      if (!q.options.some(o => o.isCorrect)) {
        setError(`Select at least one correct answer for question ${i + 1}.`);
        return;
      }

      if (q.type !== 'multiple' &&
          q.options.filter(o => o.isCorrect).length !== 1) {
        setError(`Question ${i + 1} must have exactly one correct answer.`);
        return;
      }
    }

    setSaving(true);

    try {
      if (editingId) {
        await api.put(`/quizzes/${editingId}`, form);
      } else {
        await api.post('/quizzes', form);
      }

      setShow(false);
      setEditingId(null);
      setForm(blankForm());

      await load();

    } catch (e) {
      setError(e.response?.data?.message || e.message);
    } finally {
      setSaving(false);
    }
  }

  async function publish(id) {
    try {
      await api.post(`/quizzes/${id}/publish`);
      await load();
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    }
  }

  function closeForm() {
    setShow(false);
    setEditingId(null);
    setForm(blankForm());
    setError('');
  }

  return (
    <>
      <div className="pagehead">
        <div>
          <p className="eyebrow">CREATOR WORKSPACE</p>
          <h1>Your quizzes</h1>
          <p className="muted">
            Create, edit, publish and analyse assessments.
          </p>
        </div>

        <button
          className="primary"
          onClick={show ? closeForm : openCreate}
        >
          {show ? 'Close' : '＋ Create quiz'}
        </button>
      </div>

      {error && <p className="error">{error}</p>}

      {show && (
        <form className="card builder" onSubmit={saveQuiz}>
          <h2>{editingId ? 'Edit quiz' : 'New quiz'}</h2>

          <div className="grid2">
            <label>
              Quiz title
              <input
                required
                value={form.title}
                onChange={e =>
                  setForm({ ...form, title: e.target.value })
                }
              />
            </label>

            <label>
              Duration (minutes)
              <input
                type="number"
                min="1"
                required
                value={form.durationMinutes}
                onChange={e =>
                  setForm({
                    ...form,
                    durationMinutes: Number(e.target.value)
                  })
                }
              />
            </label>
          </div>

          <label>
            Description
            <textarea
              value={form.description}
              onChange={e =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </label>

          <div className="grid2">
            <label>
              Access
              <select
                value={form.access}
                onChange={e =>
                  setForm({ ...form, access: e.target.value })
                }
              >
                <option value="public">Public with code</option>
                <option value="private">Private</option>
              </select>
            </label>

            <label>
              Maximum attempts
              <input
                type="number"
                min="1"
                required
                value={form.maxAttempts}
                onChange={e =>
                  setForm({
                    ...form,
                    maxAttempts: Number(e.target.value)
                  })
                }
              />
            </label>

            <label>
              Results visibility
              <select
                value={form.resultsMode}
                onChange={e =>
                  setForm({ ...form, resultsMode: e.target.value })
                }
              >
                <option value="immediate">Immediate</option>
                <option value="manual">After creator review</option>
              </select>
            </label>
          </div>

          <h3>Questions</h3>

          {form.questions.map((q, i) => (
            <div className="question-editor" key={q._id || `new-${i}`}>
              <div className="row between">
                <strong>Question {i + 1}</strong>

                <button
                  type="button"
                  className="textbtn"
                  onClick={() =>
                    setForm(f => ({
                      ...f,
                      questions: f.questions.filter((_, j) => j !== i)
                    }))
                  }
                >
                  Remove
                </button>
              </div>

              <label>
                Question text
                <textarea
                  required
                  value={q.text}
                  onChange={e => setQ(i, 'text', e.target.value)}
                />
              </label>

              <div className="grid2">
                <label>
                  Question type
                  <select
                    value={q.type}
                    onChange={e =>
                      changeQuestionType(i, e.target.value)
                    }
                  >
                    <option value="single">Single correct</option>
                    <option value="multiple">Multiple correct</option>
                    <option value="true_false">True / False</option>
                  </select>
                </label>

                <label>
                  Marks for correct answer
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={q.marks}
                    onChange={e =>
                      setQ(i, 'marks', Number(e.target.value))
                    }
                  />
                </label>

                <label>
                  Negative marks for wrong answer
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    value={q.negativeMarks}
                    onChange={e =>
                      setQ(i, 'negativeMarks', Number(e.target.value))
                    }
                  />
                </label>
              </div>

              <label>
                Explanation
                <textarea
                  value={q.explanation}
                  onChange={e =>
                    setQ(i, 'explanation', e.target.value)
                  }
                />
              </label>

              <p className="muted small">
                Options · tick the correct answer(s)
              </p>

              {q.options.map((o, j) => (
                <div
                  className="option-edit"
                  key={o._id || `${i}-${j}`}
                >
                  <input
                    value={o.text}
                    placeholder={`Option ${j + 1}`}
                    required
                    onChange={e =>
                      setOpt(i, j, 'text', e.target.value)
                    }
                  />

                  <label className="check">
                    <input
                      type="checkbox"
                      checked={o.isCorrect}
                      onChange={e =>
                        setOpt(i, j, 'isCorrect', e.target.checked)
                      }
                    />
                    Correct
                  </label>

                  <button
                    type="button"
                    className="textbtn"
                    onClick={() =>
                      setQ(
                        i,
                        'options',
                        q.options.filter((_, k) => k !== j)
                      )
                    }
                  >
                    ×
                  </button>
                </div>
              ))}

              {q.type !== 'true_false' && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() =>
                    setQ(i, 'options', [
                      ...q.options,
                      { text: '', isCorrect: false }
                    ])
                  }
                >
                  ＋ Add option
                </button>
              )}
            </div>
          ))}

          <div className="row">
            <button
              type="button"
              className="secondary"
              onClick={() =>
                setForm(f => ({
                  ...f,
                  questions: [...f.questions, blankQ()]
                }))
              }
            >
              ＋ Add question
            </button>

            <button className="primary" disabled={saving}>
              {saving
                ? 'Saving...'
                : editingId
                  ? 'Update quiz'
                  : 'Save as draft'}
            </button>

            <button
              type="button"
              className="secondary"
              onClick={closeForm}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="cards">
        {quizzes.map(q => (
          <article className="card" key={q._id}>
            <div className="row between">
              <span className={`status ${q.status}`}>
                {q.status}
              </span>

              <span className="muted small">
                {q.participantCount || 0} submissions
              </span>
            </div>

            <h3>{q.title}</h3>

            <p className="muted">
              {q.questions?.length || 0} questions · {q.durationMinutes} min
            </p>

            <p>
              Join code: <strong>{q.code}</strong>
            </p>

            <div className="row">
              <button
                className="secondary"
                onClick={() => openEdit(q._id)}
              >
                Edit quiz
              </button>

              <button
                className="secondary"
                onClick={() => publish(q._id)}
                disabled={q.status === 'published'}
              >
                Publish
              </button>

              {q.status === 'published' && (
                <Link to={`/creator/analytics/${q._id}`}className="primary inline back-button">
                  View analytics →
                </Link>
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
