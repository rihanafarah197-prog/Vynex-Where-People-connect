import { SparklesIcon } from './Icons.jsx';

export default function BrandPanel() {
  return (
    <aside className="brand-panel">
      <div className="brand-glow" aria-hidden="true" />

      <div className="brand-top">
        <div className="brand-identity">
          <div className="brand-icon-card">
            <img src="/assets/vynex-icon.png" alt="VYNEX logo" />
          </div>
          <div className="brand-text">
            <span className="brand-name">VYNEX</span>
            <span className="brand-tagline">Where work connects</span>
          </div>
        </div>

        <div className="workspace-pill">
          <span className="workspace-dot" />
          <span>Organization workspace</span>
        </div>
      </div>

      <div className="visual-stage" aria-label="Illustration of connected teammates">
        <div className="visual-stage-inner">
          <div className="orbit orbit-outer" aria-hidden="true" />
          <div className="orbit orbit-inner" aria-hidden="true" />
          <div className="core-halo" aria-hidden="true" />

          <div className="core-logo-card">
            <img src="/assets/vynex-icon.png" alt="VYNEX" />
          </div>

          <div className="orbit-avatar avatar-mc" aria-hidden="true">MC</div>
          <div className="orbit-avatar avatar-pn" aria-hidden="true">PN</div>
          <div className="orbit-avatar avatar-as" aria-hidden="true">AS</div>
          <div className="orbit-avatar avatar-jl" aria-hidden="true">JL</div>

          <div className="stage-toast toast-launch">
            <span className="live-dot" />
            <span className="toast-copy">
              <strong>Product launch</strong> is live · 6 in room
            </span>
          </div>

          <div className="stage-toast toast-ai">
            <span className="toast-ai-badge">
              <SparklesIcon size={14} />
            </span>
            <span className="toast-copy">
              AI caught you up on <strong>14 replies</strong>
            </span>
          </div>
        </div>
      </div>

      <div className="brand-bottom">
        <div className="brand-copy">
          <h1>
            Work better,
            <br />
            together.
          </h1>
          <p>
            One secure place for your teams, channels, video meetings and shared
            projects.
          </p>
        </div>
      </div>
    </aside>
  );
}
