
import { useEffect, useState } from 'react';
import { useLocation, useParams, Link } from 'react-router-dom';
import api from '../services/api';

export default function Result() {
  const { id } = useParams();
  const { state } = useLocation();

  const [result, setResult] = useState(state?.result || null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!result) {
      api.get(`/attempts/${id}/result`)
        .then(r => setResult(r.data.result))
        .catch(e => setError(e.message));
    }
  }, [id, result]);

  if (error) return <p className="error">{error}</p>;
  if (!result) return <p>Loading result...</p>;

  const totalDeducted = Number(result.negativeMarksDeducted || 0);

  const formatMarks = value =>
    Number(value || 0).toFixed(2).replace(/\.?0+$/, '');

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

      <h2>Answer review</h2>

      {result.review?.map((q, i) => (
        <article className="card review" key={q.questionId || i}>

          <div className="row between">
            <strong>Question {i + 1}</strong>

            <span
              className={`status ${
                q.isCorrect ? 'published' : 'draft'
              }`}
            >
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
              <strong>
                {formatMarks(q.marksAwarded)}
              </strong>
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

      <Link className="primary inline" to="/answerer" >
        Back to dashboard
      </Link>
    </>
  );
}
