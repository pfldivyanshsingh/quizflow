
import * as XLSX from 'xlsx';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { generateQuizPDF } from '../utils/generateQuizPDF';

const blankQ = () => ({
  text: '',
  type: 'single',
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
  correctMarks: '',
  negativeMarks: '',
  questions: [blankQ()]
});

export default function Creator() {
  const [quizzes, setQuizzes] = useState([]);
  const [error, setError] = useState('');
  const [importPreview, setImportPreview] = useState([]);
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

  async function toggleActive(quiz) {
    const nextStatus = quiz.isActive === false;

    const confirmed = window.confirm(
      nextStatus
        ? `Reactivate "${quiz.title}"? Participants will be able to start new attempts.`
        : `Deactivate "${quiz.title}"? Participants will no longer be able to start new attempts.`
    );

    if (!confirmed) return;

    try {
      await api.patch(`/quizzes/${quiz._id}/active`, {
        isActive: nextStatus
      });

      await load();
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    }
  }

  function downloadQuestionPaper(quiz) {
    generateQuizPDF(quiz, false);
  }

  function downloadAnswerKey(quiz) {
    generateQuizPDF(quiz, true);
  }

  function openCreate() {
    setEditingId(null);
    setForm(blankForm());
    setImportPreview([]);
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
        correctMarks: quiz.correctMarks ?? '',
        negativeMarks: quiz.negativeMarks ?? '',

        questions: (quiz.questions || []).map(q => ({
          _id: q._id,
          text: q.text || '',
          type: q.type || 'single',
          explanation: q.explanation || '',

          options: (q.options || []).map(o => ({
            _id: o._id,
            text: o.text || '',
            isCorrect: !!o.isCorrect
          }))
        }))
      });

      setImportPreview([]);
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

    if (
      form.correctMarks === '' ||
      !Number.isFinite(Number(form.correctMarks)) ||
      Number(form.correctMarks) <= 0
    ) {
      setError('Enter valid marks for each correct answer. Marks must be greater than zero.');
      return;
    }

    if (
      form.negativeMarks === '' ||
      !Number.isFinite(Number(form.negativeMarks)) ||
      Number(form.negativeMarks) < 0
    ) {
      setError('Enter valid negative marks. You can enter 0 if there is no negative marking.');
      return;
    }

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

      if (q.options.some(o => !o.text.trim())) {
        setError(`Fill in all options for question ${i + 1}.`);
        return;
      }

      if (!q.options.some(o => o.isCorrect)) {
        setError(`Select at least one correct answer for question ${i + 1}.`);
        return;
      }

      if (
        q.type !== 'multiple' &&
        q.options.filter(o => o.isCorrect).length !== 1
      ) {
        setError(`Question ${i + 1} must have exactly one correct answer.`);
        return;
      }
    }

    const payload = {
      ...form,
      correctMarks: Number(form.correctMarks),
      negativeMarks: Number(form.negativeMarks),
      durationMinutes: Number(form.durationMinutes),
      maxAttempts: Number(form.maxAttempts),
      questions: form.questions.map(q => ({
        ...q,
        options: q.options.map(o => ({ ...o }))
      }))
    };

    setSaving(true);

    try {
      if (editingId) {
        await api.put(`/quizzes/${editingId}`, payload);
      } else {
        await api.post('/quizzes', payload);
      }

      setShow(false);
      setEditingId(null);
      setForm(blankForm());
      setImportPreview([]);

      await load();

    } catch (e) {
      setError(e.response?.data?.message || e.message);
    } finally {
      setSaving(false);
    }
  }

  function handleExcelUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setImportPreview([]);

    const reader = new FileReader();

    reader.onload = event => {
      try {
        const workbook = XLSX.read(event.target.result, {
          type: 'array'
        });

        const sheet = workbook.Sheets[workbook.SheetNames[0]];

        const rows = XLSX.utils.sheet_to_json(sheet, {
          defval: '',
          raw: false
        });

        if (!rows.length) {
          setError('The Excel file has no question rows.');
          return;
        }

        const requiredHeaders = [
          'Question',
          'Type',
          'Option A',
          'Option B',
          'Option C',
          'Option D',
          'Correct Answer',
          'Explanation'
        ];

        const headers = Object.keys(rows[0]);
        const missing = requiredHeaders.filter(
          h => !headers.includes(h)
        );

        if (missing.length) {
          setError(`Missing Excel columns: ${missing.join(', ')}`);
          return;
        }

        const existingQuestions = new Set(
          form.questions
            .map(q => q.text.trim().toLowerCase())
            .filter(Boolean)
        );

        const importedQuestions = new Set();

        const preview = rows.map((row, index) => {
          const text = String(row.Question || '').trim();
          const type = String(row.Type || '').trim().toLowerCase();
          const explanation = String(row.Explanation || '').trim();

          const optionValues = [
            row['Option A'],
            row['Option B'],
            row['Option C'],
            row['Option D']
          ].map(value => String(value || '').trim());

          const answer = String(row['Correct Answer'] || '')
            .trim()
            .toUpperCase();

          const letters = answer
            .split(',')
            .map(value => value.trim())
            .filter(Boolean);

          let reason = '';

          if (!text) {
            reason = 'Question text is required.';
          } else if (!['single', 'multiple', 'true_false'].includes(type)) {
            reason = 'Invalid type. Use single, multiple, or true_false.';
          } else if (
            existingQuestions.has(text.toLowerCase()) ||
            importedQuestions.has(text.toLowerCase())
          ) {
            reason = 'Duplicate question.';
          }

          const usedOptions = optionValues
            .map((value, i) => ({
              text: value,
              letter: String.fromCharCode(65 + i)
            }))
            .filter(option => option.text);

          if (!reason && usedOptions.length < 2) {
            reason = 'At least two options are required.';
          }

          if (
            !reason &&
            optionValues.some((value, i) =>
              value && optionValues.slice(0, i).some(v => !v)
            )
          ) {
            reason = 'Options must be filled in order without gaps.';
          }

          if (
            !reason &&
            type === 'true_false' &&
            (
              optionValues[0].toLowerCase() !== 'true' ||
              optionValues[1].toLowerCase() !== 'false' ||
              optionValues[2] ||
              optionValues[3]
            )
          ) {
            reason = 'True/False questions must use Option A = True and Option B = False.';
          }

          if (
            !reason &&
            (
              !letters.length ||
              letters.some(letter => !['A', 'B', 'C', 'D'].includes(letter)) ||
              new Set(letters).size !== letters.length
            )
          ) {
            reason = 'Correct Answer must contain valid option letters, e.g. A or A,C.';
          }

          if (
            !reason &&
            letters.some(letter =>
              !usedOptions.some(option => option.letter === letter)
            )
          ) {
            reason = 'Correct Answer refers to an empty option.';
          }

          if (!reason && type === 'single' && letters.length !== 1) {
            reason = 'Single questions must have exactly one correct answer.';
          }

          if (
            !reason &&
            type === 'true_false' &&
            (
              letters.length !== 1 ||
              !['A', 'B'].includes(letters[0])
            )
          ) {
            reason = 'True/False questions must have A or B as the correct answer.';
          }

          if (!reason && type === 'multiple' && letters.length < 1) {
            reason = 'Multiple questions must have at least one correct answer.';
          }

          if (!reason) {
            importedQuestions.add(text.toLowerCase());

            return {
              row: index + 2,
              valid: true,
              question: {
                text,
                type,
                explanation,
                options: usedOptions.map(option => ({
                  text: option.text,
                  isCorrect: letters.includes(option.letter)
                }))
              }
            };
          }

          return {
            row: index + 2,
            valid: false,
            text,
            reason
          };
        });

        setImportPreview(preview);

      } catch (err) {
        setError('Unable to read this Excel file. Please use the provided template.');
      }
    };

    reader.readAsArrayBuffer(file);
    e.target.value = '';
  }

  function addImportedQuestions() {
    const validQuestions = importPreview
      .filter(item => item.valid)
      .map(item => item.question);

    if (!validQuestions.length) {
      setError('There are no valid questions to import.');
      return;
    }

    setForm(f => ({
      ...f,
      questions: [...f.questions, ...validQuestions]
    }));

    setImportPreview([]);
    setError('');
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
    setImportPreview([]);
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

          <div className="marking-settings">
            <h3>Quiz marking scheme</h3>
            <p className="muted small">
              These marks will apply equally to every question in this quiz.
            </p>

            <div className="grid2">
              <label>
                Marks for each correct answer
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  placeholder="Enter correct marks"
                  value={form.correctMarks}
                  onChange={e =>
                    setForm({
                      ...form,
                      correctMarks: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Negative marks for each wrong answer
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  placeholder="Enter negative marks"
                  value={form.negativeMarks}
                  onChange={e =>
                    setForm({
                      ...form,
                      negativeMarks: e.target.value
                    })
                  }
                />
              </label>
            </div>

            <p className="muted small">
              Unanswered questions receive 0 marks. Enter 0 for negative
              marks if you don't want negative marking.
            </p>
          </div>

          <div className="marking-settings">
            <h3>Bulk import questions</h3>

            <p className="muted small">
              Upload your completed Excel template to add multiple questions
              at once. Existing questions will be preserved.
            </p>

            <label>
              Upload Excel file (.xlsx)
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleExcelUpload}
              />
            </label>

            {importPreview.length > 0 && (
              <div>
                <div className="row between">
                  <strong>Import preview</strong>
                  <span className="muted small">
                    {importPreview.filter(q => q.valid).length} valid ·{' '}
                    {importPreview.filter(q => !q.valid).length} invalid
                  </span>
                </div>

                {importPreview.map(item => (
                  <div className="question-editor" key={item.row}>
                    <div className="row between">
                      <strong>Excel row {item.row}</strong>
                      <span className={item.valid ? 'status published' : 'status'}>
                        {item.valid ? 'Valid' : 'Invalid'}
                      </span>
                    </div>

                    <p>{item.text || item.question?.text || 'Empty question'}</p>

                    {!item.valid && (
                      <p className="error">{item.reason}</p>
                    )}
                  </div>
                ))}

                <button
                  type="button"
                  className="primary"
                  onClick={addImportedQuestions}
                  disabled={!importPreview.some(item => item.valid)}
                >
                  Add {importPreview.filter(item => item.valid).length} valid questions
                </button>
              </div>
            )}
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

      <div>
        <h2>Active quizzes</h2>

        <div className="cards">
          {quizzes
            .filter(q => q.status === 'published' && q.isActive !== false)
            .map(q => (
              <article className="card" key={q._id}>
                <div className="row between">
                  <span className="status published">Active</span>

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

                <div className="quiz-card-actions">
                  <div className="quiz-main-actions">
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => openEdit(q._id)}
                    >
                      Edit quiz
                    </button>

                    <button
                      type="button"
                      className="secondary"
                      onClick={() => toggleActive(q)}
                    >
                      Deactivate
                    </button>

                    <Link
                      to={`/creator/analytics/${q._id}`}
                      className="primary inline back-button"
                    >
                      View analytics →
                    </Link>
                  </div>

                  <div className="quiz-pdf-actions">
                    <button
                      type="button"
                      onClick={() => downloadQuestionPaper(q)}
                    >
                      <span>↓</span> Question Paper PDF
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadAnswerKey(q)}
                    >
                      <span>↓</span> Answer Key PDF
                    </button>
                  </div>
                </div>
              </article>
            ))}
        </div>

        <h2>Inactive quizzes</h2>

        <div className="cards">
          {quizzes
            .filter(q => q.status === 'published' && q.isActive === false)
            .map(q => (
              <article className="card" key={q._id}>
                <div className="row between">
                  <span className="status archived">Inactive</span>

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

                <div className="quiz-card-actions">
                  <div className="quiz-main-actions">
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => openEdit(q._id)}
                    >
                      Edit quiz
                    </button>

                    <button
                      type="button"
                      className="primary"
                      onClick={() => toggleActive(q)}
                    >
                      Reactivate
                    </button>

                    <Link
                      to={`/creator/analytics/${q._id}`}
                      className="primary inline back-button"
                    >
                      View analytics →
                    </Link>
                  </div>

                  <div className="quiz-pdf-actions">
                    <button
                      type="button"
                      onClick={() => downloadQuestionPaper(q)}
                    >
                      <span>↓</span> Question Paper PDF
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadAnswerKey(q)}
                    >
                      <span>↓</span> Answer Key PDF
                    </button>
                  </div>
                </div>
              </article>
            ))}
        </div>

        <h2>Draft quizzes</h2>

        <div className="cards">
          {quizzes
            .filter(q => q.status === 'draft')
            .map(q => (
              <article className="card" key={q._id}>
                <div className="row between">
                  <span className="status draft">Draft</span>

                  <span className="muted small">
                    {q.questions?.length || 0} questions
                  </span>
                </div>

                <h3>{q.title}</h3>

                <p className="muted">
                  {q.durationMinutes} min
                </p>

                <div className="row">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => openEdit(q._id)}
                  >
                    Edit quiz
                  </button>

                  <button
                    type="button"
                    className="primary"
                    onClick={() => publish(q._id)}
                  >
                    Publish
                  </button>
                </div>
              </article>
            ))}
        </div>
      </div>
    </>
  );
}
