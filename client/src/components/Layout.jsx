
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
  const { user, loading, logout } = useAuth();
  const nav = useNavigate();

  const handleLogout = async () => {
    await logout();
    nav('/login');
  };

  return (
    <>
      <header className="topbar">
        <Link className="brand" to="/">
          WayQuiz<span> Flow</span>
          <span className="brand-dot">.</span>
        </Link>

        <nav className="topbar-nav">
          {!loading && (
            user ? (
              <>
                <div className="user-info">
                  <span className="user-name">{user.name}</span>
                  <span className="user-role">
                    {user.role?.toUpperCase()}
                  </span>
                </div>

                <button
                  className="logout-btn"
                  onClick={handleLogout}
                >
                  <span>Log out</span>
                  <span className="logout-arrow">→</span>
                </button>
              </>
            ) : (
              <>
                <Link className="nav-login" to="/login">
                  Login
                </Link>

                <Link className="nav-signup" to="/register">
                  Sign Up
                </Link>
              </>
            )
          )}
        </nav>
      </header>

      <main className="container">
        {loading ? (
          <div className="auth-loading">
            <div className="loading-logo">
              WayQuiz<span> Flow</span>.
            </div>

            <div className="loading-spinner"></div>

            <h3>Getting things ready...</h3>
            <p>Checking your login status</p>
          </div>
        ) : (
          children
        )}
      </main>

      <footer className="site-footer">
        <p>
          Made with <span className="footer-heart">♥</span> by Divyansh Singh🦎
        </p>

        <div className="footer-links">
          <Link to="/contacts">Contact</Link>

          <a
            href="https://linkedin.com/in/pfldivyanshsingh"
            target="_blank"
            rel="noopener noreferrer"
          >
            LinkedIn
          </a>

          <a href="mailto:pfldivyanshsingh@gmail.com">
            Email
          </a>
        </div>
      </footer>
    </>
  );
}
