
import { useEffect, useState, useRef } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';

export default function Attempt() {
  const { id } = useParams();
  const { state } = useLocation();
  const nav = useNavigate();

  const storageKey = `quizflow_attempt:${id}`;
  const tokenKey = `guestAttemptToken:${id}`;

let savedAttempt = null;

try {
  const savedData = sessionStorage.getItem(storageKey);
  savedAttempt = savedData ? JSON.parse(savedData) : null;
} catch {
  sessionStorage.removeItem(storageKey);
}

  const [quiz, setQuiz] = useState(state?.quiz || savedAttempt?.quiz);
  const [attempt, setAttempt] = useState(state?.attempt || savedAttempt?.attempt);

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [error, setError] = useState('');
  const [remaining, setRemaining] = useState(0);
  const [busy, setBusy] = useState(false);
  const [timerReady, setTimerReady] = useState(false);

  const submittedRef = useRef(false);

  const guestToken = sessionStorage.getItem(tokenKey);

  const requestConfig = guestToken
    ? { headers: { 'x-guest-token': guestToken } }
    : {};

  useEffect(() => {
    if (!quiz || !attempt) {
      setError('Attempt details are missing. Please return to the homepage and join again.');
      return;
    }

    // Save attempt details for page refresh
    sessionStorage.setItem(
      storageKey,
      JSON.stringify({ quiz, attempt })
    );

    const initial = {};

    attempt.responses?.forEach(r => {
      initial[r.questionId] = r.selectedOptionIds || [];
    });

    setAnswers(initial);

    const elapsed = Math.floor(
      (Date.now() - new Date(attempt.startedAt).getTime()) / 1000
    );

    const timeLeft = Math.max(
      0,
      quiz.durationMinutes * 60 - elapsed
    );

    setRemaining(timeLeft);
    setTimerReady(true);
  }, []);

  // Countdown timer
  useEffect(() => {
    if (!timerReady || !attempt || !quiz || remaining <= 0) {
      return;
    }

    const timer = setInterval(() => {
      setRemaining(v => Math.max(0, v - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [timerReady, attempt, quiz]);

  // Automatically submit when timer expires
  useEffect(() => {
    if (
      !timerReady ||
      !attempt ||
      !quiz ||
      remaining > 0 ||
      busy ||
      submittedRef.current
    ) {
      return;
    }

    submit();
  }, [timerReady, remaining]);

  // Select answer
  async function choose(q, optionId, checked) {
    if (busy || submittedRef.current) return;

    const current = answers[q._id] || [];

    const next =
      q.type === 'multiple'
        ? checked
          ? [...current, optionId]
          : current.filter(x => x !== optionId)
        : [optionId];

    setAnswers(a => ({
      ...a,
      [q._id]: next
    }));

    try {
      await api.put(
        `/attempts/${id}/responses/${q._id}`,
        { selectedOptionIds: next },
        requestConfig
      );
    } catch (e) {
      setError(`${e.message}. Your latest answer may not have saved.`);
    }
  }

  // Submit quiz
  async function submit() {
    if (busy || submittedRef.current || !attempt) return;

    submittedRef.current = true;
    setBusy(true);

    try {
      const r = await api.post(
        `/attempts/${id}/submit`,
        {},
        requestConfig
      );

      nav(`/result/${id}`, {
        state: {
          result: r.data.result,
          guestToken
        }
      });
    } catch (e) {
      setError(e.message);
      setBusy(false);
      submittedRef.current = false;
    }
  }

  if (!quiz || !attempt) {
    return (
      <div className="narrow">
        <p className="error">{error || 'Attempt details are missing.'}</p>
      </div>
    );
  }

  if (!quiz.questions || quiz.questions.length === 0) {
    return <p className="error">This quiz has no questions.</p>;
  }

  const q = quiz.questions[index];

  const answered = Object.values(answers).filter(
    a => a.length > 0
  ).length;

  const fmt = s =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(
      s % 60
    ).toString().padStart(2, '0')}`;

  return (
    <div className="quiz-layout">
      <section className="card quiz-main">

        <div className="row between">
          <span className="muted">{quiz.title}</span>

          <strong className={remaining < 60 ? 'error' : ''}>
            ⏱ {fmt(remaining)}
          </strong>
        </div>

        <div className="progress">
          <span
            style={{
              width: `${(answered / quiz.questions.length) * 100}%`
            }}
          />
        </div>

        <p className="eyebrow">
          QUESTION {index + 1} OF {quiz.questions.length} · {quiz.correctMarks ?? q.marks ?? '—'} MARKS
        </p>

        <h2>{q.text}</h2>

        <p className="muted small">
          {q.type === 'multiple'
            ? 'Select all correct answers'
            : 'Select one answer'}
        </p>

        <div className="answer-options">
          {q.options.map(o => (
            <label
              className={`answer-option ${
                (answers[q._id] || []).includes(o._id)
                  ? 'selected'
                  : ''
              }`}
              key={o._id}
            >
              <input
                type={q.type === 'multiple' ? 'checkbox' : 'radio'}
                name={q._id}
                checked={(answers[q._id] || []).includes(o._id)}
                disabled={busy}
                onChange={e =>
                  choose(q, o._id, e.target.checked)
                }
              />

              {o.text}
            </label>
          ))}
        </div>

        {error && <p className="error">{error}</p>}

        <div className="row between">
          <button
            className="secondary"
            disabled={index === 0 || busy}
            onClick={() => setIndex(i => i - 1)}
          >
            Previous
          </button>

          {index < quiz.questions.length - 1 ? (
            <button
              className="primary"
              disabled={busy}
              onClick={() => setIndex(i => i + 1)}
            >
              Next question
            </button>
          ) : (
            <button
              className="primary"
              disabled={busy}
              onClick={submit}
            >
              {busy ? 'Submitting…' : 'Submit quiz'}
            </button>
          )}
        </div>

      </section>

      <aside className="card question-nav">
        <h3>Questions</h3>

        <div className="number-grid">
          {quiz.questions.map((item, i) => (
            <button
              key={item._id}
              className={`question-number ${
                (answers[item._id] || []).length > 0
                  ? 'question-answered'
                  : 'question-unanswered'
              } ${i === index ? 'current' : ''}`}
              disabled={busy}
              onClick={() => setIndex(i)}
            >
              {i + 1}
            </button>
          ))}
        </div>

        <p className="muted small">
          {answered} of {quiz.questions.length} answered
        </p>

        <button
          className="secondary full"
          disabled={busy}
          onClick={submit}
        >
          Submit all
        </button>
      </aside>
    </div>
  );
}
