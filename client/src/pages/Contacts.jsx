
import { Link } from 'react-router-dom';

export default function Contact() {
  return (
    <div className="contact-page">
      <div className="contact-card">
        <span className="contact-tag">GET IN TOUCH</span>

        <h1>Let's Connect<span>.</span></h1>

        <p className="contact-description">
          Have a question, suggestion, or feedback?
          I'd love to hear from you.
        </p>

        <div className="contact-options">
          <a
            href="mailto:pfldivyanshsingh@gmail.com"
            className="contact-option"
          >
            <div className="contact-icon">✉</div>
            <div>
              <h3>Email</h3>
              <p>pfldivyanshsingh@gmail.com</p>
            </div>
            <span className="contact-arrow">↗</span>
          </a>

          <a
            href="https://linkedin.com/in/pfldivyanshsingh"
            target="_blank"
            rel="noopener noreferrer"
            className="contact-option"
          >
            <div className="contact-icon">in</div>
            <div>
              <h3>LinkedIn</h3>
              <p>Connect with me professionally</p>
            </div>
            <span className="contact-arrow">↗</span>
          </a>
        </div>

        <div className="contact-love">
          Made for love <span>❤️🦎</span>
        </div>

        <Link to="/" className="contact-home">
          ← Back to Home
        </Link>
      </div>
    </div>
  );
}
