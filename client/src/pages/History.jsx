
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

export default function History() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    api.get('/attempts/my')
      .then(r => setItems(r.data.attempts || []))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const submitted = items.filter(a => a.status === 'submitted');
  const inProgress = items.filter(a => a.status === 'in_progress');

  const getPercentage = a => {
    if (!a.totalMarks) return 0;
    return (Number(a.score || 0) / Number(a.totalMarks)) * 100;
  };

  const averageScore = submitted.length
    ? submitted.reduce((sum, a) => sum + getPercentage(a), 0) / submitted.length
    : 0;

  const bestScore = submitted.length
    ? Math.max(...submitted.map(getPercentage))
    : 0;

  const filteredItems = useMemo(() => {
    return items.filter(a => {
      const title = a.quiz?.title || 'Quiz';
      const matchesSearch = title.toLowerCase().includes(search.toLowerCase());

      const matchesFilter =
        filter === 'all' ||
        a.status === filter;

      return matchesSearch && matchesFilter;
    });
  }, [items, search, filter]);

  const formatDate = date => {
    return new Date(date).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatPercentage = value => `${value.toFixed(1)}%`;

  if (loading) {
    return (
      <div className="history-loading">
        <div className="history-spinner"></div>
        <p>Loading your attempts...</p>
      </div>
    );
  }

  return (
    <div className="history-page">

      {/* Page heading */}
      <div className="history-heading">
        <div>
          <p className="eyebrow">PARTICIPANT WORKSPACE</p>
          <h1>Attempt History</h1>
          <p className="muted">
            Track your performance and review your previous quizzes.
          </p>
        </div>

        <Link to="/answerer" className="history-back-btn">
          ← Dashboard
        </Link>
      </div>

      {error && <p className="error">{error}</p>}

      {/* Statistics */}
      <div className="history-stats">

        <div className="history-stat-card">
          <div className="history-stat-icon">📚</div>
          <div>
            <p>Total attempts</p>
            <h2>{items.length}</h2>
            <span>All your quizzes</span>
          </div>
        </div>

        <div className="history-stat-card">
          <div className="history-stat-icon">✓</div>
          <div>
            <p>Completed</p>
            <h2>{submitted.length}</h2>
            <span>Submitted attempts</span>
          </div>
        </div>

        <div className="history-stat-card">
          <div className="history-stat-icon">◷</div>
          <div>
            <p>In progress</p>
            <h2>{inProgress.length}</h2>
            <span>Pending attempts</span>
          </div>
        </div>

        <div className="history-stat-card">
          <div className="history-stat-icon">★</div>
          <div>
            <p>Average score</p>
            <h2>{formatPercentage(averageScore)}</h2>
            <span>Across completed attempts</span>
          </div>
        </div>

      </div>

      {/* Performance section */}
      <div className="history-performance card">
        <div>
          <p className="eyebrow">YOUR PERFORMANCE</p>
          <h2>Keep improving!</h2>
          <p className="muted">
            Your best percentage across completed attempts.
          </p>
        </div>

        <div className="best-score">
          <strong>{formatPercentage(bestScore)}</strong>
          <span>Best score</span>
        </div>
      </div>

      {/* History list */}
      <div className="history-list-section">

        <div className="history-list-heading">
          <div>
            <h2>Your quizzes</h2>
            <p className="muted small">
              {filteredItems.length} attempts found
            </p>
          </div>
        </div>

        {/* Search and filters */}
        <div className="history-controls">
          <div className="history-search">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Search quizzes..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <div className="history-filters">
  {[
    { value: 'all', label: 'All' },
    { value: 'submitted', label: 'Completed' },
    { value: 'in_progress', label: 'In progress' }
  ].map(option => (
    <button
      key={option.value}
      className={`history-filter ${
        filter === option.value ? 'active' : ''
      } ${
        option.value === 'submitted'
          ? 'completed-filter'
          : option.value === 'in_progress'
            ? 'progress-filter'
            : ''
      }`}
      onClick={() => setFilter(option.value)}
    >
      {option.label}
    </button>
  ))}
</div>
        </div>

        {/* Attempt cards */}
        {filteredItems.length === 0 ? (
          <div className="history-empty card">
            <div className="history-empty-icon">📋</div>
            <h3>No attempts found</h3>
            <p className="muted">
              {items.length === 0
                ? 'You have not attempted any quizzes yet.'
                : 'Try changing your search or filter.'}
            </p>

            {items.length === 0 && (
              <Link to="/answerer" className="history-back-btn">
                Explore quizzes
              </Link>
            )}
          </div>
        ) : (
          <div className="history-cards">
            {filteredItems.map((a, index) => {
              const percentage = getPercentage(a);
              const completed = a.status === 'submitted';

              const progressWidth = Math.min(
                100,
                Math.max(0, percentage)
              );

              return (
                <article
                  className="history-card card"
                  key={a._id}
                  style={{ animationDelay: `${index * 0.06}s` }}
                >

                  <div className="history-card-top">
                    <div className="history-quiz-icon">
                      {a.quiz?.title?.charAt(0)?.toUpperCase() || 'Q'}
                    </div>

                    <div className="history-quiz-info">
                      <h3>{a.quiz?.title || 'Quiz'}</h3>
                      <p>
                        Attempted on {formatDate(a.createdAt)}
                      </p>
                    </div>

                    <span className={`history-status ${
                      completed ? 'completed' : 'pending'
                    }`}>
                      {completed ? '✓ Completed' : '◷ In progress'}
                    </span>
                  </div>

                  <div className="history-card-divider"></div>

                  {completed ? (
                    <>
                      <div className="history-score-row">
                        <div>
                          <span className="history-label">Your score</span>
                          <strong className="history-score">
                            {Number(a.score || 0).toFixed(2)}
                            <span> / {a.totalMarks}</span>
                          </strong>
                        </div>

                        <div className="history-percentage">
                          {formatPercentage(percentage)}
                        </div>
                      </div>

                      <div className="history-progress">
                        <div
                          style={{ width: `${progressWidth}%` }}
                        ></div>
                      </div>

                      <div className="history-card-bottom">
                        <span>
                          {percentage >= 75
                            ? 'Great performance!'
                            : percentage >= 40
                              ? 'Keep it up!'
                              : 'Keep practising!'}
                        </span>

                        <Link
                          to={`/result/${a._id}`}
                          className="history-view-btn"
                        >
                          View result →
                        </Link>
                      </div>
                    </>
                  ) : (
                    <div className="history-card-bottom">
                      <span className="muted">
                        Your attempt has not been submitted yet.
                      </span>
                      <span className="history-pending-text">
                        Pending
                      </span>
                    </div>
                  )}

                </article>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
}
