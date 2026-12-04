import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import api from '../services/api';

export default function Analytics() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/quizzes/${id}/analytics`)
      .then(r => setData(r.data))
      .catch(e => setError(e.response?.data?.message || e.message));
  }, [id]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading analytics…</p>;

  return (
    <>
      <Link to="/creator"   className="primary inline back-button" >← Back to quizzes</Link>

      <h1>Quiz analytics</h1>

      <div className="stats-cards">
        <div className="card">
          <span>Participants</span>
          <strong>{data.totalParticipants}</strong>
        </div>

        <div className="card">
          <span>Average score</span>
          <strong>{data.averageScore}</strong>
        </div>

        <div className="card">
          <span>Highest score</span>
          <strong>{data.highestScore}</strong>
        </div>
      </div>

      <section className="card">
        <h3>Question accuracy</h3>

        <div style={{ width: '100%', height: 300 }}>
          <ResponsiveContainer>
            <BarChart data={data.questions}>
              <XAxis dataKey="questionId" hide />
              <YAxis domain={[0, 100]} />
              <Tooltip />
              <Bar
                dataKey="accuracy"
                name="Accuracy %"
                fill="#8b3a32"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {data.questions.map((q, i) => (
          <p key={q.questionId}>
            <strong>Q{i + 1}.</strong> {q.text} — {q.accuracy}% accuracy
            ({q.correct}/{q.answered} answered correctly)
          </p>
        ))}
      </section>

      <section className="card">
        <h3>Participant attempts</h3>

        {data.attempts.length === 0 ? (
          <p className="muted">No participants have submitted this quiz yet.</p>
        ) : (
          data.attempts.map((a, i) => (
            <div className="participant-row" key={a.attemptId}>
              <div>
                <strong>{a.participant?.name || `Participant ${i + 1}`}</strong>
                <p className="muted small">
                  {a.participant?.email}
                </p>
                <p className="muted small">
                  Submitted: {a.submittedAt
                    ? new Date(a.submittedAt).toLocaleString()
                    : 'Not submitted'}
                </p>
              </div>

              <div className="participant-score">
                <strong>{a.score}/{a.totalMarks}</strong>
                <Link
                  className="primary inline"
                  to={`/creator/analytics/${id}/attempt/${a.attemptId}`}
                >
                  View Answers
                </Link>
              </div>
            </div>
          ))
        )}
      </section>
    </>
  );
}