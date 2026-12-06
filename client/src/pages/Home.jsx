
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export default function Home() {
  const { user, loading: authLoading } = useAuth();
  const nav = useNavigate();
  const [searchParams] = useSearchParams();

  const [code, setCode] = useState('');
  const [quiz, setQuiz] = useState(null);
  const [guest, setGuest] = useState({ name: '', email: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Redirect logged-in users to their respective dashboards
  useEffect(() => {
    if (authLoading) return;

    if (user?.role === 'creator') {
      nav('/creator', { replace: true });
    } else if (user?.role === 'answerer') {
      nav('/answerer', { replace: true });
    }
  }, [user, authLoading, nav]);

  async function findQuiz(value) {
    const quizCode = value.trim().toUpperCase();

    if (!quizCode) {
      setError('Please enter a quiz code.');
      return;
    }

    setBusy(true);
    setError('');
    setQuiz(null);

    try {
      const response = await api.get(`/quizzes/code/${quizCode}`);
      setQuiz(response.data.quiz);
      setCode(quizCode);
    } catch (err) {
      if (
        err.message.toLowerCase().includes('log in to join this private quiz')
      ) {
        nav(`/login?redirect=${encodeURIComponent(`/?code=${quizCode}`)}`);
        return;
      }

      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const queryCode = searchParams.get('code');

    if (queryCode && !authLoading && !user) {
      setCode(queryCode.toUpperCase());
      findQuiz(queryCode);
    }
  }, [searchParams, authLoading, user]);

  async function joinQuiz(e) {
    e.preventDefault();
    setError('');

    if (!quiz) {
      setError('Find a quiz first.');
      return;
    }

    if (user?.role === 'creator') {
      setError('Creator accounts cannot participate in quizzes.');
      return;
    }

    if (!user && (!guest.name.trim() || !guest.email.trim())) {
      setError('Please enter your name and email.');
      return;
    }

    setBusy(true);

    try {
      const payload = user
        ? { code: quiz.code }
        : {
            code: quiz.code,
            guestName: guest.name.trim(),
            guestEmail: guest.email.trim()
          };

      const response = await api.post('/attempts/start', payload);
      const data = response.data;
      const attemptId = data.attempt._id;

      sessionStorage.setItem(
        `quizflow_attempt:${attemptId}`,
        JSON.stringify({
          quiz: data.quiz,
          attempt: data.attempt
        })
      );

      if (data.guestAttemptToken) {
        sessionStorage.setItem(
          `guestAttemptToken:${attemptId}`,
          data.guestAttemptToken
        );
      }

      nav(`/attempt/${attemptId}`, { state: data });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Wait for authentication and redirect logged-in users
  if (authLoading || user) {
    return null;
  }

  return (
    <div className="home-page">

      <section className="home-main">

        <div className="home-content">
          <div className="home-badge">
            <span className="home-badge-dot"></span>
            YOUR KNOWLEDGE, YOUR CHALLENGE
          </div>

          <h1>
            Learning becomes
            <br />
            better when you
            <br />
            <span>test yourself.</span>
          </h1>

          <p className="home-description">
            Join a quiz, challenge your knowledge, and track your
            performance. Start with a simple quiz code.
          </p>

          <div className="home-trust">
            <span>✓ Easy to join</span>
            <span>✓ Instant participation</span>
            <span>✓ Performance tracking</span>
          </div>
        </div>

        <div className="home-join-card">

          <div className="home-card-heading">
            <div>
              <span className="home-card-label">GET STARTED</span>
              <h2>Join a quiz</h2>
              <p>Enter the unique code shared by your quiz creator.</p>
            </div>

            <div className="home-card-icon">✦</div>
          </div>

          <form
            onSubmit={e => {
              e.preventDefault();
              findQuiz(code);
            }}
          >
            <label className="home-input-label">
              Quiz code
              <input
                className="home-code-input"
                value={code}
                onChange={e => {
                  setCode(e.target.value.toUpperCase());
                  setQuiz(null);
                  setError('');
                }}
                placeholder="ENTER QUIZ CODE"
                maxLength={8}
                required
              />
            </label>

            <button
              type="submit"
              className="home-find-btn"
              disabled={busy}
            >
              {busy ? 'Checking quiz...' : 'Find Quiz'}
              <span>→</span>
            </button>
          </form>

          {quiz && (
            <div className="home-quiz-preview">

              <div className="home-preview-top">
                <span className="home-preview-label">QUIZ FOUND</span>
                <span className={`home-access ${quiz.access === 'private' ? 'private' : ''}`}>
                  {quiz.access === 'private' ? '🔒 Private' : '🌐 Public'}
                </span>
              </div>

              <h3>{quiz.title}</h3>

              {quiz.description && (
                <p className="home-quiz-description">
                  {quiz.description}
                </p>
              )}

              <div className="home-quiz-meta">
                <span>◷ {quiz.durationMinutes} minutes</span>
                <span>▤ {quiz.questions?.length || 0} questions</span>
              </div>

              {!user && quiz.access === 'public' && (
                <div className="home-guest-fields">
                  <div className="home-field-heading">
                    <h4>Participant details</h4>
                    <span>Guest access</span>
                  </div>

                  <label>
                    Full name
                    <input
                      value={guest.name}
                      onChange={e =>
                        setGuest({ ...guest, name: e.target.value })
                      }
                      placeholder="Enter your name"
                      maxLength={100}
                      required
                    />
                  </label>

                  <label>
                    Email address
                    <input
                      type="email"
                      value={guest.email}
                      onChange={e =>
                        setGuest({ ...guest, email: e.target.value })
                      }
                      placeholder="Enter your email"
                      required
                    />
                  </label>
                </div>
              )}

              <button
                className="home-join-btn"
                onClick={joinQuiz}
                disabled={busy}
              >
                {busy ? 'Starting quiz...' : 'Join Quiz'}
                <span>→</span>
              </button>
            </div>
          )}

          {error && (
            <p className="home-error">{error}</p>
          )}

          {!quiz && !error && (
            <p className="home-card-note">
              <span>🔒</span> Your quiz participation is secure.
            </p>
          )}

        </div>
      </section>

      <section className="home-features-section">
        <div className="home-section-heading">
          <span>WHY WAYQUIZFLOW?</span>
          <h2>Everything you need to test your knowledge.</h2>
        </div>

        <div className="home-features">

          <div className="home-feature">
            <div className="home-feature-icon">⚡</div>
            <h3>Quick Participation</h3>
            <p>
              Join public quizzes using a code. No account is
              required to get started.
            </p>
          </div>

          <div className="home-feature">
            <div className="home-feature-icon">📊</div>
            <h3>Track Performance</h3>
            <p>
              Review your scores, correct answers, and areas
              where you can improve.
            </p>
          </div>

          <div className="home-feature">
            <div className="home-feature-icon">🔐</div>
            <h3>Secure Quizzes</h3>
            <p>
              Private quizzes are restricted to signed-in
              participants.
            </p>
          </div>

        </div>
      </section>

      <section className="home-bottom-cta">
        <div>
          <span>FOR QUIZ CREATORS</span>
          <h2>Ready to create your own quiz?</h2>
          <p>Build quizzes, manage participants, and analyze results.</p>
        </div>

        <button
          onClick={() => nav('/register')}
          className="home-cta-btn"
        >
          Create an account →
        </button>
      </section>

      <footer className="site-footer">
        <p>
          Made with <span className="footer-heart">♥</span> by{' '}
          <strong>Divyansh Singh</strong>
          <span className="footer-lizard"> 🦎</span>
        </p>

        <a
          href="https://www.linkedin.com/in/pfldivyanshsingh"
          target="_blank"
          rel="noopener noreferrer"
          className="footer-linkedin"
        >
          LinkedIn ↗
        </a>
      </footer>

    </div>
  );
}
