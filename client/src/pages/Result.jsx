
import { useEffect, useState } from 'react';
import { useLocation, useParams, Link } from 'react-router-dom';
import api from '../services/api';
import { generateAttemptPDF } from '../utils/generateAttemptPDF';
export default function Result() {
  const { id } = useParams();
  const { state } = useLocation();

  const [result, setResult] = useState(state?.result || null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const guestToken =
    state?.guestToken ||
    sessionStorage.getItem(`guestAttemptToken:${id}`);

  useEffect(() => {
    if (result) return;

    let cancelled = false;

    const config = guestToken
      ? { headers: { 'x-guest-token': guestToken } }
      : {};

    async function fetchResult() {
      try {
        const response = await api.get(
          `/attempts/${id}/result`,
          config
        );

        if (!cancelled) {
          setResult(response.data.result);
          setPending(false);
        }
      } catch (e) {
        if (cancelled) return;

        const message = e.message.toLowerCase();

        if (
          message.includes('not been released') ||
          message.includes('not released') ||
          message.includes('manual')
        ) {
          setPending(true);
        } else {
          setError(e.message);
        }
      }
    }

    fetchResult();

    return () => {
      cancelled = true;
    };
  }, [id, guestToken, result]);

  if (pending) {
    return (
      <section className="card result-hero">
        <p className="eyebrow">QUIZ SUBMITTED</p>
        <h1>Results are pending</h1>
        <p className="muted">
          Your answers have been submitted successfully.
          The quiz creator has not released the results yet.
        </p>

        <Link className="primary inline" to="/">
          Back to homepage
        </Link>
      </section>
    );
  }

  if (error) {
    return (
      <section className="card">
        <p className="error">{error}</p>
        <Link className="primary inline" to="/">
          Back to homepage
        </Link>
      </section>
    );
  }

  if (!result) return <p>Loading result...</p>;

  const totalDeducted = Number(result.negativeMarksDeducted || 0);

  const formatMarks = value =>
    Number(value || 0).toFixed(2).replace(/\.?0+$/, '');

  const isGuest = Boolean(guestToken);
const downloadReport = type => {
  generateAttemptPDF(result, type);
};
  return (
    <>
      <div className="result-hero card">
        <p className="eyebrow">QUIZ COMPLETED</p>

        <h1>{result.quizTitle}</h1>

        <div className="score">
          {formatMarks(result.score)}
          <span> / {formatMarks(result.totalMarks)}</span>
        </div>

        <h2>{formatMarks(result.percentage)}%</h2>

        <div className="stats">
          <div>
            <strong>{result.correctCount}</strong>
            <span>Correct</span>
          </div>

          <div>
            <strong>{result.incorrectCount}</strong>
            <span>Incorrect</span>
          </div>

          <div>
            <strong>{result.unansweredCount}</strong>
            <span>Skipped</span>
          </div>
        </div>

        <div className="card negative-summary">
          <div className="row between">
            <span>Total negative marks deducted</span>
            <strong className="error">
              -{formatMarks(totalDeducted)}
            </strong>
          </div>

          <div className="row between">
            <span>Final score after deduction</span>
            <strong>{formatMarks(result.score)}</strong>
          </div>
        </div>
      </div>
<div className="card attempt-downloads">
  <h3>Download your answers</h3>
  <p className="muted">
    Download questions and review your performance in PDF format.
  </p>

  <div className="attempt-download-grid">
    <button onClick={() => downloadReport('all')}>
      All Questions
    </button>

    <button onClick={() => downloadReport('correct')}>
      Correct Answers
    </button>

    <button onClick={() => downloadReport('wrong')}>
      Wrong Answers
    </button>

    <button onClick={() => downloadReport('unanswered')}>
      Unanswered
    </button>

    <button
      className="complete-report-btn"
      onClick={() => downloadReport('complete')}
    >
      Download Complete Report
    </button>
  </div>
</div>
      <h2>Answer review</h2>

      {result.review?.map((q, i) => (
        <article className="card review" key={q.questionId || i}>
          <div className="row between">
            <strong>Question {i + 1}</strong>

            <span className={`status ${q.isCorrect ? 'published' : 'draft'}`}>
              {q.isCorrect
                ? 'Correct'
                : q.selected
                  ? 'Incorrect'
                  : 'Skipped'}
            </span>
          </div>

          <h3>{q.question}</h3>

          <div className="answer-options">
            {q.options?.map(o => (
              <div
                className={`review-option ${
                  o.isCorrect
                    ? 'correct'
                    : o.selected
                      ? 'wrong'
                      : ''
                }`}
                key={o.id}
              >
                {o.text}
                {o.isCorrect && ' · Correct answer'}
                {o.selected && !o.isCorrect && ' · Your answer'}
              </div>
            ))}
          </div>

          <p>
            <strong>Explanation:</strong>{' '}
            {q.explanation || 'No explanation provided.'}
          </p>

          <div className="question-marks">
            <div className="row between">
              <span>Marks awarded</span>
              <strong>{formatMarks(q.marksAwarded)}</strong>
            </div>

            <div className="row between">
              <span>Negative marks deducted</span>
              <strong className="error">
                -{formatMarks(q.marksDeducted)}
              </strong>
            </div>

            <div className="row between">
              <span>Net marks</span>
              <strong>
                {formatMarks(
                  Number(q.marksAwarded || 0) -
                  Number(q.marksDeducted || 0)
                )}
              </strong>
            </div>
          </div>
        </article>
      ))}

      {isGuest ? (
        <Link className="primary inline" to="/">
          Back to homepage
        </Link>
      ) : (
        <Link className="primary inline" to="/answerer">
          Back to dashboard
        </Link>
      )}
    </>
  );
}
