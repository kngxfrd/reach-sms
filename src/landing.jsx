import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, BadgeCheck, Check, ChevronDown, Eye, EyeOff, Loader2, Lock, Menu, MessageSquare, Send, ShieldCheck, Users, WalletCards, X } from 'lucide-react';
import { api, formatGhs, formatNumber, PRICE_PER_CREDIT, SUPPORT_EMAIL, SUPPORT_PHONES } from './lib/api.js';
import { Brand, ReachMark, ThemeToggle, useFocusTrap } from './components/ui.jsx';
import { ColdEmailCrowdHero } from '@/components/ui/cold-email-crowd-hero';

/* Bundles mirror the plans seeded by the server. */
const BUNDLES = [100, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000];
const FEATURED_PLANS = [
  { name: 'Starter', credits: 100, text: 'A quick update to a small customer list.', cta: 'Start with Starter' },
  { name: 'Growth', credits: 500, text: 'Regular campaigns for a growing team.', cta: 'Choose Growth', featured: true },
  { name: 'Scale', credits: 1000, text: 'Launches, flash sales and larger audiences.', cta: 'Choose Scale' },
];
const FAQS = [
  ['How do credits work?', 'One credit covers up to 120 characters for one recipient. A longer message uses one more credit for every additional 120-character segment.'],
  ['What does one SMS cost?', 'Every bundle is priced at GHS 0.04 per credit. There are no monthly fees, setup fees or contracts.'],
  ['Do credits expire?', 'No. Credits land in your workspace wallet as soon as payment is confirmed and stay there until you send.'],
  ['Can I import a contact list?', 'Yes. Import a CSV from the Contacts page, paste numbers straight into a campaign, or pick saved contacts one by one.'],
  ['What is a sender ID?', 'The name recipients see instead of a phone number, up to 11 characters. Submit one from your workspace; approval usually takes 1–3 business days.'],
  ['How do I get help?', `Email ${SUPPORT_EMAIL} or call ${SUPPORT_PHONES.map((phone) => phone.label).join(' or ')}. We reply as quickly as we can.`],
  ['Can I schedule a campaign?', 'Yes. Choose “Schedule” when you compose a message and pick a date and time. Credits are reserved when you queue it.'],
];

export function Landing({ onAuth }) {
  const [auth, setAuth] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    document.body.classList.toggle('scroll-locked', Boolean(menuOpen || auth));
    return () => document.body.classList.remove('scroll-locked');
  }, [menuOpen, auth]);

  const openAuth = (mode) => { setMenuOpen(false); setError(''); setAuth(mode); };
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      const data = await api(`/api/auth/${auth}`, { method: 'POST', body: JSON.stringify(Object.fromEntries(form)) });
      onAuth(data.token);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const signInWithGoogle = async (credential) => {
    setError('');
    setBusy(true);
    try {
      const data = await api('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential }) });
      onAuth(data.token);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="landing" id="top">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className={scrolled || menuOpen ? 'site-nav site-nav-overlay is-scrolled' : 'site-nav site-nav-overlay'}>
        <div className="site-nav-inner">
          <a href="#top" className="brand-link" aria-label="reach home"><Brand /></a>
          <nav className="site-links" aria-label="Primary">
            <a href="#how">How it works</a>
            <a href="#product">Product</a>
            <a href="#pricing">Pricing</a>
            <a href="#security">Security</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className="site-actions">
            <button className="btn btn-ghost hide-sm" onClick={() => openAuth('signin')}>Sign in</button>
            <button className="btn btn-primary btn-sm" onClick={() => openAuth('signup')}>Get started</button>
            <ThemeToggle />
            <button className="icon-btn site-menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
          </div>
        </div>
        {menuOpen && (
          <div className="site-sheet">
            <nav aria-label="Mobile">
              {[['#how', 'How it works'], ['#product', 'Product'], ['#pricing', 'Pricing'], ['#security', 'Security'], ['#faq', 'FAQ']].map(([href, label]) => <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}<ArrowRight size={16} /></a>)}
            </nav>
            <div className="site-sheet-actions">
              <button className="btn btn-secondary btn-lg btn-block" onClick={() => openAuth('signin')}>Sign in</button>
              <button className="btn btn-primary btn-lg btn-block" onClick={() => openAuth('signup')}>Create a free workspace</button>
            </div>
          </div>
        )}
      </header>

      <main id="main">
        <ColdEmailCrowdHero
          brand="reach"
          nav={null}
          kicker="Bulk SMS marketing for Ghana"
          titleStart="Reach thousands"
          titleMid="of customers with just"
          titleEnd="one click."
          lead="Send promotions, campaigns and business announcements to your whole customer list at once. Import contacts, pay GHS 0.04 per SMS, and send from your own sender name."
          primaryLabel={<>Start for free <ArrowRight size={17} /></>}
          secondaryLabel="See pricing"
          secondaryHref="#pricing"
          onPrimary={() => openAuth('signup')}
        />

        <section className="facts" aria-label="Reach at a glance">
          <div className="container facts-grid">
            <div><strong>GHS 0.04</strong><span>per SMS segment, on every bundle</span></div>
            <div><strong>120</strong><span>characters per credit</span></div>
            <div><strong>No</strong><span>monthly fees or contracts</span></div>
            <div><strong>11</strong><span>characters for your own sender ID</span></div>
          </div>
        </section>

        <section className="section" id="how">
          <div className="container">
            <SectionHeading title="From contact list to delivered message in minutes." text="Reach keeps the whole job in one place, so your team can move quickly without losing track of recipients, credits or history." />
            <ol className="steps">
              <li className="step"><span className="step-index">1</span><span className="step-icon"><Users size={20} /></span><h3>Bring your contacts</h3><p>Add a number by hand, import a CSV, or keep a reusable list ready for the next campaign.</p></li>
              <li className="step"><span className="step-index">2</span><span className="step-icon"><WalletCards size={20} /></span><h3>Load only what you need</h3><p>Buy credits in simple bundles through Paystack. They never expire and never renew on their own.</p></li>
              <li className="step"><span className="step-index">3</span><span className="step-icon"><Send size={20} /></span><h3>Send with your name on it</h3><p>Pick your approved sender ID, write the message, then send now or schedule it for later.</p></li>
            </ol>
          </div>
        </section>

        <section className="section section-tint" id="product">
          <div className="container product-grid">
            <div className="product-intro">
              <SectionHeading align="left" title="Know the cost before you press send." text="Every message shows its recipients, segments and credits as you write. Try it with your own numbers." />
              <ul className="check-list">
                <li><Check size={16} />One workspace for contacts, campaigns and drafts</li>
                <li><Check size={16} />Live character and segment counter</li>
                <li><Check size={16} />Credits reserved only when a campaign is queued</li>
              </ul>
            </div>
            <CostCalculator onStart={() => openAuth('signup')} />
          </div>
        </section>

        <section className="section">
          <div className="container">
            <SectionHeading title="Small details. Smoother sends." text="A focused foundation for reliable, responsible messaging, without a pile of disconnected tools." />
            <div className="feature-grid">
              <article className="feature feature-wide">
                <div className="feature-copy"><span className="step-icon"><MessageSquare size={20} /></span><h3>A composer that thinks about segments</h3><p>Write once, preview it the way your customer will see it, and save unfinished campaigns as drafts to pick up later.</p></div>
                <div className="composer-mock" aria-hidden="true">
                  <div className="composer-mock-head"><span>To: 2,400 contacts</span><span className="pill pill-success"><i />AdjoaStyles</span></div>
                  <p>WEEKEND SALE: 20% off all shoes at Adjoa Styles, Osu. Show this SMS at checkout.</p>
                  <div className="composer-mock-foot"><span>80 / 120 characters</span><strong>2,400 credits · {formatGhs(2400 * PRICE_PER_CREDIT)}</strong></div>
                </div>
              </article>
              <article className="feature"><span className="step-icon"><BadgeCheck size={20} /></span><h3>Your brand as the sender</h3><p>Register a sender ID and stay recognisable the moment a message lands.</p></article>
              <article className="feature"><span className="step-icon"><Users size={20} /></span><h3>Contacts with consent built in</h3><p>Every contact carries an opt-in status, so campaigns go only to people who said yes.</p></article>
              <article className="feature"><span className="step-icon"><Send size={20} /></span><h3>Status you can act on</h3><p>See what was queued, scheduled, delivered or needs attention, right from your dashboard.</p></article>
              <article className="feature"><span className="step-icon"><WalletCards size={20} /></span><h3>Pay as you send</h3><p>Top up from {formatGhs(BUNDLES[0] * PRICE_PER_CREDIT)}. Credits are added to your wallet the moment Paystack confirms payment.</p></article>
            </div>
          </div>
        </section>

        <section className="section section-tint" id="pricing">
          <div className="container">
            <SectionHeading title="Simple credit pricing." text="One recipient uses one credit. Buy once, use when you are ready, and pay GHS 0.04 per SMS on every bundle." />
            <div className="pricing-grid">
              {FEATURED_PLANS.map((plan) => (
                <article key={plan.name} className={plan.featured ? 'price-card is-featured' : 'price-card'}>
                  {plan.featured && <span className="price-badge">Most popular</span>}
                  <h3>{plan.name}</h3>
                  <p className="price-amount"><span>GHS</span>{formatNumber(Math.round(plan.credits * PRICE_PER_CREDIT * 100) / 100)}</p>
                  <p className="price-credits"><strong>{formatNumber(plan.credits)}</strong> SMS credits</p>
                  <p className="price-text">{plan.text}</p>
                  <ul className="check-list compact">
                    <li><Check size={15} />Credits never expire</li>
                    <li><Check size={15} />Send now or schedule</li>
                    <li><Check size={15} />CSV contact import</li>
                  </ul>
                  <button className={plan.featured ? 'btn btn-primary btn-block' : 'btn btn-secondary btn-block'} onClick={() => openAuth('signup')}>{plan.cta}</button>
                </article>
              ))}
            </div>
            <p className="pricing-note">Sending more? Bundles go all the way up to 1,000,000 credits at the same rate, right inside your workspace.</p>
          </div>
        </section>

        <section className="section" id="security">
          <div className="container security">
            <div>
              <SectionHeading align="left" title="Consent belongs in the workflow." text="Responsible sending is not a checkbox at the end. Reach builds it into every step, so your list stays healthy and your sender name stays trusted." />
            </div>
            <ul className="security-list">
              <li><span className="step-icon"><ShieldCheck size={18} /></span><div><h3>Opt-in on every contact</h3><p>Contacts carry a consent status, and saved-contact campaigns use only opted-in recipients.</p></div></li>
              <li><span className="step-icon"><Lock size={18} /></span><div><h3>Scoped to your workspace</h3><p>Accounts, contacts, credits and campaigns are kept private to the signed-in workspace.</p></div></li>
              <li><span className="step-icon"><WalletCards size={18} /></span><div><h3>Verified payments</h3><p>Every Paystack payment is verified on the server before credits reach your wallet.</p></div></li>
            </ul>
          </div>
        </section>

        <section className="section section-tint" id="faq">
          <div className="container faq">
            <SectionHeading align="left" title="Questions, answered." text="Everything you need before your first send. Still unsure? Create a free workspace and look around." />
            <div className="faq-list">
              {FAQS.map(([question, answer], index) => (
                <details key={question} open={index === 0}>
                  <summary>{question}<ChevronDown size={18} aria-hidden="true" /></summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="cta-panel">
              <ReachMark size={44} />
              <h2>Make your next message count.</h2>
              <p>Start with a free workspace and add credits only when you are ready to send.</p>
              <button className="btn btn-light btn-lg" onClick={() => openAuth('signup')}>Create your workspace <ArrowRight size={18} /></button>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Brand />
            <p>Simple, honest SMS campaigns for teams reaching customers across Ghana.</p>
          </div>
          <nav className="footer-col" aria-label="Product">
            <h2>Product</h2>
            <a href="#how">How it works</a>
            <a href="#product">Cost calculator</a>
            <a href="#pricing">Pricing</a>
          </nav>
          <nav className="footer-col" aria-label="Company">
            <h2>Trust</h2>
            <a href="#security">Security</a>
            <a href="#faq">FAQ</a>
            <a href="#top">Privacy</a>
            <a href="#top">Terms</a>
          </nav>
          <div className="footer-col">
            <h2>Get started</h2>
            <button onClick={() => openAuth('signin')}>Sign in</button>
            <button onClick={() => openAuth('signup')}>Create account</button>
          </div>
          <address className="footer-col">
            <h2>Support</h2>
            <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL.split('@')[0]}@<wbr />{SUPPORT_EMAIL.split('@')[1]}</a>
            {SUPPORT_PHONES.map((phone) => <a key={phone.tel} href={`tel:${phone.tel}`}>{phone.label}</a>)}
          </address>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} Reach. All rights reserved.</span>
          <span>SMS credits priced at GHS 0.04 per recipient.</span>
        </div>
      </footer>

      {auth && <AuthScreen mode={auth} error={error} busy={busy} onClose={() => { setAuth(null); setError(''); }} onSwitch={(nextMode) => { setError(''); setAuth(nextMode); }} onSubmit={submit} onGoogle={signInWithGoogle} onError={setError} />}
    </div>
  );
}

function SectionHeading({ title, text, align = 'center' }) {
  return <div className={`section-heading align-${align}`}><h2>{title}</h2>{text && <p>{text}</p>}</div>;
}

function CostCalculator({ onStart }) {
  const [recipients, setRecipients] = useState(500);
  const [segments, setSegments] = useState(1);
  const credits = recipients * segments;
  const cost = credits * PRICE_PER_CREDIT;
  const bundle = useMemo(() => BUNDLES.find((size) => size >= credits) || BUNDLES[BUNDLES.length - 1], [credits]);
  const sliderPct = ((Math.log10(recipients) - 1) / 3) * 100;
  return (
    <div className="calculator">
      <div className="calc-field">
        <div className="calc-label"><label htmlFor="calc-recipients">Recipients</label><input type="number" min="1" max="100000" value={recipients} onChange={(event) => setRecipients(Math.max(1, Math.min(100000, Number(event.target.value) || 1)))} aria-label="Number of recipients" /></div>
        <input id="calc-recipients" type="range" min="1" max="4" step="0.01" value={Math.min(4, Math.max(1, Math.log10(recipients)))} onChange={(event) => setRecipients(Math.round(10 ** Number(event.target.value) / (recipients > 1000 ? 50 : 10)) * (recipients > 1000 ? 50 : 10) || 10)} style={{ '--pct': `${Math.min(100, Math.max(0, sliderPct))}%` }} />
        <div className="calc-scale" aria-hidden="true"><span>10</span><span>100</span><span>1,000</span><span>10,000</span></div>
      </div>
      <div className="calc-field">
        <span className="calc-label"><span>Message length</span></span>
        <div className="segmented" role="radiogroup" aria-label="Message length">
          {[1, 2, 3].map((value) => <button key={value} type="button" role="radio" aria-checked={segments === value} className={segments === value ? 'is-active' : ''} onClick={() => setSegments(value)}>{value * 120} chars</button>)}
        </div>
      </div>
      <div className="calc-result">
        <div><span>Credits needed</span><strong>{formatNumber(credits)}</strong></div>
        <div><span>Campaign cost</span><strong>{formatGhs(cost)}</strong></div>
      </div>
      <p className="calc-hint">The {formatNumber(bundle)}-credit bundle ({formatGhs(bundle * PRICE_PER_CREDIT)}) covers this send{bundle > credits ? `, with ${formatNumber(bundle - credits)} credits left over` : ''}.</p>
      <button className="btn btn-primary btn-block" onClick={onStart}>Create a free workspace <ArrowRight size={16} /></button>
    </div>
  );
}

/* Sign in with Google (Google Identity Services). The client id comes from the server at runtime, so the button only
   appears once GOOGLE_CLIENT_ID is set, and changing it needs no rebuild. */
let googleScript;
const loadGoogleScript = () => {
  if (window.google?.accounts?.id) return Promise.resolve();
  googleScript ||= new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = 'https://accounts.google.com/gsi/client';
    tag.async = true;
    tag.onload = () => resolve();
    tag.onerror = () => { googleScript = null; reject(new Error('Google sign-in could not load. Check your connection and try again.')); };
    document.head.appendChild(tag);
  });
  return googleScript;
};
let googleConfig;
const loadGoogleClientId = () => (googleConfig ||= api('/api/config', { silent: true }).then((data) => data.googleClientId || '').catch(() => { googleConfig = null; return ''; }));

function GoogleSignInButton({ mode, onCredential, onError }) {
  const slot = useRef(null);
  const handlers = useRef({ onCredential, onError });
  handlers.current = { onCredential, onError };
  const [clientId, setClientId] = useState(null);
  useEffect(() => { let live = true; loadGoogleClientId().then((id) => { if (live) setClientId(id); }); return () => { live = false; }; }, []);
  useEffect(() => {
    if (!clientId || !slot.current) return undefined;
    let live = true;
    loadGoogleScript().then(() => {
      if (!live || !slot.current) return;
      window.google.accounts.id.initialize({ client_id: clientId, callback: (response) => handlers.current.onCredential(response.credential), ux_mode: 'popup', context: mode === 'signup' ? 'signup' : 'signin' });
      slot.current.replaceChildren();
      const dark = document.documentElement.dataset.theme === 'dark';
      window.google.accounts.id.renderButton(slot.current, { type: 'standard', theme: dark ? 'filled_black' : 'outline', size: 'large', shape: 'rectangular', text: mode === 'signup' ? 'signup_with' : 'signin_with', logo_alignment: 'center', width: Math.min(400, Math.max(200, Math.round(slot.current.getBoundingClientRect().width))) });
    }).catch((error) => handlers.current.onError(error.message));
    return () => { live = false; };
  }, [clientId, mode]);
  if (!clientId) return null;
  return (
    <>
      <div className="google-signin" ref={slot} />
      <div className="auth-divider" role="separator"><span>or use your email</span></div>
    </>
  );
}

export function AuthScreen({ mode, error, busy, onClose, onSwitch, onSubmit, onGoogle, onError }) {
  const [showPassword, setShowPassword] = useState(false);
  const signup = mode === 'signup';
  const trapRef = useFocusTrap(true);
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div ref={trapRef} className="auth-screen" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <div className="auth-form-side">
        <header className="auth-header">
          <button className="brand-link" onClick={onClose} aria-label="Back to reach home"><Brand /></button>
          <div className="auth-header-actions"><ThemeToggle /><button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16} /> Close</button></div>
        </header>
        <div className="auth-body">
          <h1 id="auth-title">{signup ? 'Create your reach account' : 'Welcome back'}</h1>
          <p className="auth-subtitle">{signup ? 'Start sending better SMS in a few minutes. No card needed.' : 'Sign in to manage your contacts and campaigns.'}</p>
          <GoogleSignInButton mode={mode} onCredential={onGoogle} onError={onError} />
          <form onSubmit={onSubmit} className="form-stack" key={mode}>
            {signup && <label className="field"><span>Your name</span><input name="name" autoComplete="name" placeholder="Jordan Mensah" required autoFocus /></label>}
            <label className="field"><span>Email address</span><input name="email" type="email" autoComplete="email" placeholder="you@company.com" required autoFocus={!signup} /></label>
            <label className="field"><span>Password</span>
              <span className="input-affix">
                <input name="password" type={showPassword ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} minLength="6" placeholder="At least 6 characters" required />
                <button type="button" className="icon-btn icon-btn-sm" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button>
              </span>
            </label>
            {error && <div className="alert alert-danger" role="alert">{error}</div>}
            <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>{busy ? <><Loader2 size={17} className="spin" /> Please wait</> : <>{signup ? 'Create account' : 'Sign in'} <ArrowRight size={17} /></>}</button>
          </form>
          <p className="auth-switch">{signup ? 'Already have an account?' : 'New to reach?'} <button type="button" onClick={() => onSwitch(signup ? 'signin' : 'signup')}>{signup ? 'Sign in' : 'Create an account'}</button></p>
        </div>
        <p className="auth-legal">Protected by encrypted passwords and workspace-scoped data.</p>
      </div>
      <aside className="auth-showcase" aria-hidden="true">
        <div className="auth-showcase-inner">
          <p className="auth-quote">One credit. One recipient. <span>GHS 0.04.</span></p>
          <ul className="check-list">
            <li><Check size={16} />Import contacts from CSV in seconds</li>
            <li><Check size={16} />Send from your own approved sender ID</li>
            <li><Check size={16} />Top up securely with Paystack</li>
          </ul>
          <div className="phone-note static">
            <span className="phone-note-icon"><MessageSquare size={14} /></span>
            <div><div className="phone-note-head"><strong>AdjoaBakes</strong><span>now</span></div><p>Fresh meat pies and sobolo today only. 10% off every order before noon.</p></div>
          </div>
        </div>
      </aside>
    </div>
  );
}

export function PaymentCallback({ token, reference, onSignIn }) {
  const [status, setStatus] = useState(token ? 'checking' : 'signin');
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!token) return;
    api('/api/payments/verify', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ reference }) })
      .then((data) => { setStatus('success'); setMessage(`${data.purchase.credits.toLocaleString()} credits have been added to your wallet.`); })
      .catch((error) => { setStatus('error'); setMessage(error.message); });
  }, [token, reference]);
  const goToDashboard = () => { window.history.replaceState({}, '', '/'); window.location.reload(); };
  const content = {
    checking: { title: 'Confirming your payment', text: 'We are verifying the transaction and updating your credits.' },
    success: { title: 'Your credits are ready', text: message, action: 'Go to dashboard', onClick: goToDashboard },
    error: { title: 'We could not confirm this payment', text: message, action: 'Return to dashboard', onClick: goToDashboard },
    signin: { title: 'Sign in to finish', text: 'Sign in to the Reach workspace that started this payment so we can add the credits to the correct wallet.', action: 'Go to sign in', onClick: onSignIn },
  }[status];
  return (
    <div className="callback-page">
      <section className="callback-card">
        <Brand />
        <div className={`callback-state is-${status}`}>
          {status === 'checking' ? <Loader2 size={26} className="spin" /> : status === 'success' ? <Check size={26} /> : status === 'error' ? <X size={26} /> : <Lock size={24} />}
        </div>
        <h1>{content.title}</h1>
        <p>{content.text}</p>
        {content.action && <button className="btn btn-primary btn-lg btn-block" onClick={content.onClick}>{content.action} <ArrowUpRight size={16} /></button>}
      </section>
    </div>
  );
}
