import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';

export default function ParticipantAttempt() {
  const { id, attemptId } = useParams();

  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/quizzes/${id}/attempts/${attemptId}`)
      .then(r => setData(r.data))
      .catch(e => setError(e.response?.data?.message || e.message));
  }, [id, attemptId]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading participant answers…</p>;

  const submitted = data.status === 'submitted';

  return (
    <>
      <Link
  to={`/creator/analytics/${id}`}
  className="primary inline back-button"
>
  ← Back to analytics
</Link>

      <h1>Participant attempt</h1>

      <section className="card">
        <h2>{data.participant?.name}</h2>
        <p className="muted">{data.participant?.email}</p>
        <p><strong>Quiz:</strong> {data.quizTitle}</p>
        <p><strong>Status:</strong> {data.status}</p>

        {submitted && (
          <>
            <div className="stats-cards">
              <div className="card">
                <span>Score</span>
                <strong>{data.score}/{data.totalMarks}</strong>
              </div>

              <div className="card">
                <span>Percentage</span>
                <strong>{data.percentage}%</strong>
              </div>

              <div className="card">
                <span>Correct</span>
                <strong>{data.correctCount}</strong>
              </div>

              <div className="card">
                <span>Incorrect</span>
                <strong>{data.incorrectCount}</strong>
              </div>

              <div className="card">
                <span>Unanswered</span>
                <strong>{data.unansweredCount}</strong>
              </div>

              <div className="card">
                <span>Negative marks deducted</span>
                <strong>{data.negativeMarksDeducted}</strong>
              </div>
            </div>
          </>
        )}

        <p>
          <strong>Started:</strong>{' '}
          {new Date(data.startedAt).toLocaleString()}
        </p>

        <p>
          <strong>Submitted:</strong>{' '}
          {data.submittedAt
            ? new Date(data.submittedAt).toLocaleString()
            : 'Not submitted'}
        </p>
      </section>

      <h2>Question-wise answer review</h2>

      {data.review.map(q => (
        <article className="card review" key={q.questionId}>
          <div className="row between">
            <strong>Question {q.questionNumber}</strong>

            {submitted && (
              <strong>
                {q.isCorrect ? 'Correct' : q.isAnswered ? 'Incorrect' : 'Skipped'}
              </strong>
            )}
          </div>

          <h3>{q.question}</h3>

          <p className="muted small">
            Marks: {q.marks} · Negative marks: {q.negativeMarks}
          </p>

          {q.options.map(option => (
            <div
              key={option.id}
              className={`review-option ${
                submitted && option.isCorrect
                  ? 'correct'
                  : option.selected
                    ? 'wrong'
                    : ''
              }`}
            >
              {option.text}

              {option.selected && ' · Participant selected'}

              {submitted && option.isCorrect && ' · Correct answer'}
            </div>
          ))}

          <p>
            <strong>Participant's answer:</strong>{' '}
            {q.selectedOptions.length
              ? q.selectedOptions.join(', ')
              : 'Not answered'}
          </p>

          {submitted && (
            <>
              <p>
                <strong>Marks awarded:</strong> {q.marksAwarded}
              </p>

              <p>
                <strong>Explanation:</strong>{' '}
                {q.explanation || 'No explanation provided.'}
              </p>
            </>
          )}
        </article>
      ))}
    </>
  );
}