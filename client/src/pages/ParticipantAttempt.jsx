
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';

export default function ParticipantAttempt() {
  const { id, attemptId } = useParams();

  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');

  const [printFilters, setPrintFilters] = useState({
    all: true,
    correct: false,
    wrong: false,
    unattempted: false
  });

  useEffect(() => {
    api.get(`/quizzes/${id}/attempts/${attemptId}`)
      .then(r => setData(r.data))
      .catch(e => setError(e.response?.data?.message || e.message));
  }, [id, attemptId]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading participant answers…</p>;

  const submitted = data.status === 'submitted';
  const review = data.review || [];

  const isAnswered = q =>
    q.isAnswered ?? (
      q.selectedOptions?.length > 0 ||
      q.options?.some(option => option.selected)
    );

  const correctCount = review.filter(q => q.isCorrect === true).length;

  const wrongCount = review.filter(
    q => isAnswered(q) && q.isCorrect === false
  ).length;

  const unansweredCount = review.filter(
    q => !isAnswered(q)
  ).length;

  const filteredReview = review.filter(q => {
    if (filter === 'correct') return q.isCorrect === true;
    if (filter === 'wrong') return isAnswered(q) && q.isCorrect === false;
    if (filter === 'unattempted') return !isAnswered(q);
    return true;
  });

  const handlePrintFilter = (key, checked) => {
    if (key === 'all') {
      setPrintFilters({
        all: checked,
        correct: false,
        wrong: false,
        unattempted: false
      });
      return;
    }

    setPrintFilters(prev => {
      const next = {
        ...prev,
        all: false,
        [key]: checked
      };

      if (next.correct && next.wrong && next.unattempted) {
        return {
          all: true,
          correct: false,
          wrong: false,
          unattempted: false
        };
      }

      return next;
    });
  };

  const printReview = review.filter(q => {
    if (printFilters.all) return true;

    if (printFilters.correct && q.isCorrect === true) return true;

    if (printFilters.wrong && isAnswered(q) && q.isCorrect === false) {
      return true;
    }

    if (printFilters.unattempted && !isAnswered(q)) return true;

    return false;
  });

  const handlePrint = () => {
    if (printReview.length === 0) {
      alert('Please select at least one question category to print.');
      return;
    }

    window.print();
  };

  const participantName =
    data.participant?.name || data.guestName || 'Participant';

  const participantEmail =
    data.participant?.email || data.guestEmail || 'Not available';

  const formatDate = value =>
    value ? new Date(value).toLocaleString() : 'Not available';

  const getQuestionStatus = q =>
    q.isCorrect
      ? 'Correct'
      : isAnswered(q)
        ? 'Incorrect'
        : 'Unanswered';

  const QuestionCard = ({ q, index }) => (
    <article className="card review" key={q.questionId}>
      <div className="row between">
        <strong>Question {q.questionNumber ?? index + 1}</strong>

        {submitted && (
          <strong>{getQuestionStatus(q)}</strong>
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
        {q.selectedOptions?.length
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
  );

  return (
    <>
      <style>{`
        .attempt-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
          margin: 18px 0;
        }

        .attempt-filters {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 20px;
        }

        .attempt-filter {
          padding: 9px 15px;
          border: 2px solid transparent;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 700;
          transition: 0.2s ease;
        }

        .attempt-filter:hover {
          opacity: 0.85;
          transform: translateY(-1px);
        }

        .attempt-filter.active {
          outline: 3px solid #272b3b !important;
          outline-offset: 2px;
        }

        .attempt-filter[data-filter="all"] {
          background: #64748b !important;
          color: white !important;
          border-color: #64748b !important;
        }

        .attempt-filter[data-filter="correct"] {
          background: #16a34a !important;
          color: white !important;
          border-color: #16a34a !important;
        }

        .attempt-filter[data-filter="wrong"] {
          background: #dc2626 !important;
          color: white !important;
          border-color: #dc2626 !important;
        }

        .attempt-filter[data-filter="unattempted"] {
          background: #facc15 !important;
          color: #422006 !important;
          border-color: #facc15 !important;
        }

        .attempt-print {
          padding: 10px 18px;
          border: none;
          border-radius: 8px;
          background: #272b3b;
          color: white;
          font-weight: 600;
          cursor: pointer;
        }

        .attempt-empty {
          padding: 20px;
          text-align: center;
        }

        .print-selection {
          background: #f8fafc;
          border: 1px solid #dbe1ea;
          border-radius: 10px;
          padding: 16px;
          margin: 20px 0;
        }

        .print-selection h3 {
          margin: 0 0 12px;
        }

        .print-checkboxes {
          display: flex;
          flex-wrap: wrap;
          gap: 16px;
        }

        .print-checkboxes label {
          display: flex;
          align-items: center;
          gap: 7px;
          cursor: pointer;
          font-weight: 600;
        }

        .print-checkboxes input {
          width: 16px;
          height: 16px;
          cursor: pointer;
        }

        .print-selection p {
          margin-bottom: 0;
        }

        .print-report {
          display: none;
        }

        @media print {
          @page {
            size: A4;
            margin: 14mm 13mm;
          }

          html, body {
            background: white !important;
            color: #111827 !important;
            font-size: 10pt !important;
          }

          body {
            margin: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .no-print {
            display: none !important;
          }

          .print-report {
            display: block !important;
            font-family: Arial, sans-serif;
            color: #111827;
          }

          .print-header {
            border-bottom: 2px solid #272b3b;
            padding-bottom: 14px;
            margin-bottom: 18px;
          }

          .print-brand {
            font-size: 10pt;
            font-weight: bold;
            letter-spacing: 1.5px;
            color: #4b5563;
            text-transform: uppercase;
            margin-bottom: 8px;
          }

          .print-header h1 {
            font-size: 23pt !important;
            margin: 0 0 7px !important;
            color: #111827 !important;
          }

          .print-subtitle {
            color: #4b5563;
            font-size: 10pt;
            margin: 0;
          }

          .print-section {
            margin: 16px 0;
          }

          .print-section h2,
          .print-questions > h2 {
            font-size: 13pt !important;
            color: #111827 !important;
            border-bottom: 1px solid #d1d5db;
            padding-bottom: 7px;
            margin-bottom: 10px;
          }

          .print-details {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 9px 20px;
            margin-bottom: 14px;
          }

          .print-detail {
            border-bottom: 1px solid #e5e7eb;
            padding: 5px 0;
            overflow-wrap: anywhere;
          }

          .print-detail strong {
            display: block;
            color: #6b7280;
            font-size: 8pt;
            margin-bottom: 3px;
            text-transform: uppercase;
          }

          .print-stats {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
            margin: 14px 0;
          }

          .print-stat {
            border: 1px solid #d1d5db;
            border-radius: 6px;
            padding: 10px;
            break-inside: avoid;
          }

          .print-stat span {
            display: block;
            color: #6b7280;
            font-size: 8pt;
            margin-bottom: 5px;
          }

          .print-stat strong {
            font-size: 15pt;
            color: #111827;
          }

          .print-questions {
            margin-top: 22px;
          }

          .print-question {
            border: 1px solid #d1d5db;
            border-radius: 6px;
            padding: 12px;
            margin-bottom: 12px;
            break-inside: avoid;
            page-break-inside: avoid;
          }

          .print-question h3 {
            font-size: 11pt !important;
            margin: 10px 0 !important;
            color: #111827 !important;
            overflow-wrap: anywhere;
          }

          .print-question p {
            font-size: 9pt;
            line-height: 1.45;
            margin: 7px 0;
            overflow-wrap: anywhere;
          }

          .print-question-heading {
            display: flex;
            justify-content: space-between;
            gap: 10px;
            border-bottom: 1px solid #e5e7eb;
            padding-bottom: 7px;
          }

          .print-option {
            padding: 7px 9px;
            border: 1px solid #e5e7eb;
            border-radius: 4px;
            margin: 5px 0;
            font-size: 9pt;
            overflow-wrap: anywhere;
          }

          .print-option.correct {
            background: #dcfce7 !important;
            border-color: #86efac !important;
          }

          .print-option.wrong {
            background: #fee2e2 !important;
            border-color: #fca5a5 !important;
          }

          .print-status {
            font-size: 8pt;
            font-weight: bold;
          }

          .print-footer {
            border-top: 1px solid #d1d5db;
            margin-top: 20px;
            padding-top: 8px;
            font-size: 8pt;
            color: #6b7280;
            text-align: center;
          }

          .card {
            box-shadow: none !important;
          }
        }
      `}</style>

      <div className="no-print">
        <Link
          to={`/creator/analytics/${id}`}
          className="primary inline back-button"
        >
          ← Back to analytics
        </Link>
      </div>

      <h1 className="no-print">Participant attempt</h1>

      <section className="card no-print">
        <h2>{participantName}</h2>

        <p className="muted">{participantEmail}</p>

        <p><strong>Quiz:</strong> {data.quizTitle}</p>
        <p><strong>Status:</strong> {data.status}</p>

        {submitted && (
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
        )}

        <p>
          <strong>Started:</strong> {formatDate(data.startedAt)}
        </p>

        <p>
          <strong>Submitted:</strong>{' '}
          {data.submittedAt
            ? formatDate(data.submittedAt)
            : 'Not submitted'}
        </p>
      </section>

      {/* Print-only PDF report */}
      <section className="print-report">
        <header className="print-header">
          <div className="print-brand">WayQuiz Flow</div>
          <h1>Participant Attempt Report</h1>
          <p className="print-subtitle">
            Quiz performance and question-wise answer review
          </p>
        </header>

        <section className="print-section">
          <h2>Participant Details</h2>

          <div className="print-details">
            <div className="print-detail">
              <strong>Participant</strong>
              {participantName}
            </div>

            <div className="print-detail">
              <strong>Email</strong>
              {participantEmail}
            </div>

            <div className="print-detail">
              <strong>Quiz</strong>
              {data.quizTitle}
            </div>

            <div className="print-detail">
              <strong>Status</strong>
              {data.status}
            </div>

            <div className="print-detail">
              <strong>Started</strong>
              {formatDate(data.startedAt)}
            </div>

            <div className="print-detail">
              <strong>Submitted</strong>
              {formatDate(data.submittedAt)}
            </div>
          </div>
        </section>

        {submitted && (
          <section className="print-section">
            <h2>Performance Summary</h2>

            <div className="print-stats">
              <div className="print-stat">
                <span>Score</span>
                <strong>{data.score}/{data.totalMarks}</strong>
              </div>

              <div className="print-stat">
                <span>Percentage</span>
                <strong>{data.percentage}%</strong>
              </div>

              <div className="print-stat">
                <span>Correct</span>
                <strong>{data.correctCount}</strong>
              </div>

              <div className="print-stat">
                <span>Incorrect</span>
                <strong>{data.incorrectCount}</strong>
              </div>

              <div className="print-stat">
                <span>Unanswered</span>
                <strong>{data.unansweredCount}</strong>
              </div>

              <div className="print-stat">
                <span>Negative Marks Deducted</span>
                <strong>{data.negativeMarksDeducted}</strong>
              </div>
            </div>
          </section>
        )}

        <section className="print-questions">
          <h2>
            Question-wise Answer Review ({printReview.length} questions)
          </h2>

          {printReview.map((q, index) => (
            <article className="print-question" key={q.questionId}>
              <div className="print-question-heading">
                <strong>
                  Question {q.questionNumber ?? review.indexOf(q) + 1}
                </strong>

                {submitted && (
                  <span className="print-status">
                    {getQuestionStatus(q)}
                  </span>
                )}
              </div>

              <h3>{q.question}</h3>

              <p>
                <strong>Marks:</strong> {q.marks}
                {' · '}
                <strong>Negative marks:</strong> {q.negativeMarks}
              </p>

              {q.options.map(option => (
                <div
                  key={option.id}
                  className={`print-option ${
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
                {q.selectedOptions?.length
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
        </section>

        <footer className="print-footer">
          Generated by WayQuiz Flow · Participant Attempt Report
        </footer>
      </section>

      <div className="attempt-toolbar no-print">
        <div>
          <h2>Question-wise answer review</h2>
          <p className="muted small">
            Showing {filteredReview.length} of {review.length} questions
          </p>
        </div>
      </div>

      <div className="attempt-filters no-print">
        {[
          { key: 'all', label: `All (${review.length})` },
          { key: 'correct', label: `Correct (${correctCount})` },
          { key: 'wrong', label: `Wrong (${wrongCount})` },
          { key: 'unattempted', label: `Unattempted (${unansweredCount})` }
        ].map(item => (
          <button
            key={item.key}
            type="button"
            data-filter={item.key}
            className={`attempt-filter ${
              filter === item.key ? 'active' : ''
            }`}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="no-print">
        {filteredReview.length === 0 ? (
          <div className="card attempt-empty">
            No questions found in this category.
          </div>
        ) : (
          filteredReview.map(q => (
            <QuestionCard
              key={q.questionId}
              q={q}
              index={review.indexOf(q)}
            />
          ))
        )}
      </div>

      <div className="print-selection no-print">
        <h3>Select questions to print</h3>

        <div className="print-checkboxes">
          <label>
            <input
              type="checkbox"
              checked={printFilters.all}
              onChange={e => handlePrintFilter('all', e.target.checked)}
            />
            Print All ({review.length})
          </label>

          <label>
            <input
              type="checkbox"
              checked={printFilters.correct}
              onChange={e => handlePrintFilter('correct', e.target.checked)}
            />
            Correct ({correctCount})
          </label>

          <label>
            <input
              type="checkbox"
              checked={printFilters.wrong}
              onChange={e => handlePrintFilter('wrong', e.target.checked)}
            />
            Incorrect ({wrongCount})
          </label>

          <label>
            <input
              type="checkbox"
              checked={printFilters.unattempted}
              onChange={e => handlePrintFilter('unattempted', e.target.checked)}
            />
            Unanswered ({unansweredCount})
          </label>
        </div>

        <p className="muted small">
          {printFilters.all
            ? `All ${review.length} questions selected`
            : `${printReview.length} questions selected for printing`}
        </p>

        <button
          type="button"
          className="attempt-print"
          onClick={handlePrint}
        >
          Print / Download PDF ({printReview.length})
        </button>
      </div>
    </>
  );
}
