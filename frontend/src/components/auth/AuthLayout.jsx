export default function AuthLayout({ title, subtitle, children, footer, mode = "login", toggle }) {
  const isSignup = mode === "signup";

  return (
    <main className="auth-page">
      <section className={`auth-shell ${isSignup ? "signup-mode" : "login-mode"}`}>
        <div className="auth-panel">
          <div className="auth-panel-card">
            <div className="eyebrow">Realtime Chat Atelier</div>
            <h1>{title}</h1>
            <p>{subtitle}</p>
            {children}
            {footer && <div className="auth-footer">{footer}</div>}
          </div>
        </div>

        <aside className="auth-aside">
          <div className="auth-overlay" />

          {!isSignup ? (
            <div className="auth-poster-layout">
              <div className="auth-poster-topline">
                <span className="poster-rule" />
                <span className="poster-caption">EDITORIAL ENTRY POSTER</span>
              </div>

              <div className="auth-poster-copy">
                <div className="poster-row">
                  <div className="poster-word wel">W E L</div>
                 
                </div>
                 <div className="poster-word com">C O M</div>
                <div className="poster-word">N E W</div>
                
              </div>
              <div>
                <div className="poster-word com"> C H A T.</div>
              </div>

              <div className="auth-aside-card poster-card">
                <h2>Poster energy, real sign in.</h2>
                <p>Keep the login flow exactly as it works now, but present it like a bold landing page.</p>
                {toggle && (
                  <button className="auth-toggle-button" type="button" onClick={toggle}>
                    Create an Account
                  </button>
                )}
              </div>
            </div>
          ) : (
            
            <div className="auth-aside-card">
              
                     <div className="auth-poster-copy">
                <div className="poster-row">
                  <div className="poster-word wel">WILL</div>
                </div>
                 <div className="poster-word com">YOU</div>
                <div className="poster-word">JOIN</div>
                
              </div>
              <div>
                <div className="poster-word com">US ?</div>
              </div>

             
              <h2>Build your profile and step inside.</h2>
              <p>
                Keep your credentials simple, bring your social accounts if you want, and move into
                chat without friction.
              </p>
            
              {toggle && (
                <button className="auth-toggle-button" type="button" onClick={toggle}>
                  Back to Login
                </button>
              )}
            </div>
          )}
        </aside>
      </section>
    </main>
  );
}