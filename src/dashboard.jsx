import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowUpRight, BadgeCheck, Bell, CalendarClock, Check, CheckCircle2, ChevronRight, Circle, FileText, LayoutDashboard, LogOut, Menu, MessageSquare, MoreHorizontal, Pencil, Plus, Search, Send, ShieldCheck, Trash2, Upload, Users, WalletCards, X, XCircle } from 'lucide-react';
import { api, FAILED_STATUSES, formatGhs, formatNumber, isApprovedSender, PRICE_PER_CREDIT, SUPPORT_EMAIL, SUPPORT_PHONES } from './lib/api.js';
import { Avatar, Brand, EmptyState, StatusPill, ThemeToggle, Toast, useConfirm, useDismiss, useFocusTrap } from './components/ui.jsx';
import { CampaignComposer, ContactForm, SenderForm } from './flows.jsx';

const PAGES = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, group: 'Overview', data: ['me', 'campaigns', 'contacts', 'senders'] },
  { label: 'Campaigns', path: '/campaigns', icon: Send, group: 'Messaging', data: ['campaigns'] },
  { label: 'Messages', path: '/messages', icon: MessageSquare, group: 'Messaging', data: ['campaigns'] },
  { label: 'Drafts', path: '/drafts', icon: FileText, group: 'Messaging', data: ['drafts'] },
  { label: 'Contacts', path: '/contacts', icon: Users, group: 'Audience', data: ['contacts'] },
  { label: 'Senders', path: '/senders', icon: BadgeCheck, group: 'Audience', data: ['senders'] },
  { label: 'Usage & billing', path: '/billing', icon: WalletCards, group: 'Account', data: ['me', 'plans', 'campaigns'] },
];
const pageFromLocation = () => PAGES.find((page) => page.path === window.location.pathname)?.label || 'Dashboard';

export function Dashboard({ token, onSignOut }) {
  const [active, setActive] = useState(pageFromLocation);
  const [navOpen, setNavOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [readNotificationKey, setReadNotificationKey] = useState(() => localStorage.getItem('reach_read_notifications') || '');
  const [user, setUser] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [pageLoading, setPageLoading] = useState(false);
  const [wallet, setWallet] = useState({ credits: 0 });
  const [campaigns, setCampaigns] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [plans, setPlans] = useState([]);
  const [senders, setSenders] = useState([]);
  const [editingContact, setEditingContact] = useState(null);
  const [editingDraft, setEditingDraft] = useState(null);
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState(null);
  const [buyingPlan, setBuyingPlan] = useState(null);
  const [confirm, confirmDialog] = useConfirm();
  const drawerRef = useFocusTrap(navOpen);

  const notify = useCallback((text, tone = 'success') => setNotice({ text, tone, id: Date.now() }), []);
  const closeNotice = useCallback(() => setNotice(null), []);
  const authHeaders = { Authorization: `Bearer ${token}` };

  const fetchers = {
    me: () => api('/api/me', { headers: authHeaders }).then((data) => { setUser(data.user); setWallet(data.wallet); }),
    campaigns: () => api('/api/campaigns', { headers: authHeaders }).then((data) => setCampaigns(data.campaigns)),
    drafts: () => api('/api/drafts', { headers: authHeaders }).then((data) => setDrafts(data.drafts)),
    contacts: () => api('/api/contacts', { headers: authHeaders }).then((data) => setContacts(data.contacts)),
    plans: () => api('/api/plans').then((data) => setPlans(data.plans)),
    senders: () => api('/api/senders', { headers: authHeaders }).then((data) => setSenders(data.senders)),
  };
  const refresh = (keys) => Promise.all(keys.map((key) => fetchers[key]()));
  const load = () => refresh(Object.keys(fetchers)).then(() => setLoaded(true)).catch(() => onSignOut());

  useEffect(() => {
    if (window.location.pathname === '/') window.history.replaceState({}, '', '/dashboard');
    const onPopState = () => { setActive(pageFromLocation()); setModal(null); };
    window.addEventListener('popstate', onPopState);
    load();
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  // Refresh the data a page needs whenever someone opens it. The first page is covered by load().
  const skipFirstRefresh = useRef(true);
  useEffect(() => {
    if (skipFirstRefresh.current) { skipFirstRefresh.current = false; return undefined; }
    let current = true;
    setPageLoading(true);
    refresh(PAGES.find((page) => page.label === active)?.data || [])
      .catch((err) => { if (current) notify(err.message, 'error'); })
      .finally(() => { if (current) setPageLoading(false); });
    return () => { current = false; };
  }, [active]);
  const showPageSkeleton = useDelayedFlag(pageLoading);
  useEffect(() => {
    const timer = window.setInterval(() => { api('/api/senders', { headers: authHeaders, silent: true }).then((data) => setSenders(data.senders)).catch(() => {}); }, 5000);
    return () => window.clearInterval(timer);
  }, [token]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get('reference') || params.get('trxref');
    if (window.location.pathname !== '/payment/callback' || !reference) return;
    api('/api/payments/verify', { method: 'POST', headers: authHeaders, body: JSON.stringify({ reference }) })
      .then((data) => { setWallet(data.wallet); notify(`${data.purchase.credits} credits added to your wallet.`); })
      .catch((err) => notify(`Payment could not be confirmed: ${err.message}`, 'error'))
      .finally(() => window.history.replaceState({}, '', '/dashboard'));
  }, []);
  useEffect(() => {
    document.body.classList.toggle('scroll-locked', navOpen);
    if (!navOpen) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') setNavOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('scroll-locked'); };
  }, [navOpen]);
  useEffect(() => { document.title = `${modal ? 'New' : active} · reach`; }, [active, modal]);

  const notifications = useMemo(() => {
    const items = [];
    campaigns.slice(0, 8).forEach((campaign) => {
      if (FAILED_STATUSES.includes(campaign.status)) items.push({ id: `campaign-failed-${campaign.id}`, tone: 'danger', title: 'Campaign needs attention', text: `${campaign.name} was not delivered.` });
      else if (campaign.status === 'Queued' || campaign.status === 'Scheduled') items.push({ id: `campaign-${campaign.id}`, tone: 'info', title: campaign.status === 'Scheduled' ? 'Campaign scheduled' : 'Campaign queued', text: `${campaign.name} is ready for sending.` });
      else if (campaign.status === 'Delivered') items.push({ id: `campaign-delivered-${campaign.id}`, tone: 'success', title: 'Campaign delivered', text: `${campaign.name} was delivered successfully.` });
    });
    senders.slice(0, 8).forEach((sender) => {
      if (isApprovedSender(sender)) items.push({ id: `sender-approved-${sender.id}`, tone: 'success', title: 'Sender ID approved', text: `${sender.name} is ready to use.` });
      else if (sender.status === 'pending') items.push({ id: `sender-pending-${sender.id}`, tone: 'info', title: 'Sender ID under review', text: `${sender.name} is awaiting approval.` });
      else if (sender.status === 'rejected') items.push({ id: `sender-rejected-${sender.id}`, tone: 'danger', title: 'Sender ID rejected', text: `${sender.name} needs an update.` });
    });
    if (wallet.credits > 0 && wallet.credits < 10) items.push({ id: 'low-credits', tone: 'warning', title: 'Credits running low', text: `Only ${wallet.credits} credits remain.` });
    return items.slice(0, 12);
  }, [campaigns, senders, wallet.credits]);
  const notificationKey = notifications.map((item) => item.id).join('|');
  const hasUnread = notifications.length > 0 && notificationKey !== readNotificationKey;
  useEffect(() => {
    if (!notificationsOpen || !notificationKey) return;
    localStorage.setItem('reach_read_notifications', notificationKey);
    setReadNotificationKey(notificationKey);
  }, [notificationsOpen, notificationKey]);

  const run = (fn) => async (...args) => { try { await fn(...args); } catch (err) { notify(err.message, 'error'); } };
  const sendCampaign = run(async (payload) => { const data = await api('/api/campaigns', { method: 'POST', headers: authHeaders, body: JSON.stringify(payload) }); setWallet(data.wallet); setCampaigns((items) => [data.campaign, ...items]); setModal(null); notify(data.campaign.status === 'Scheduled' ? 'Campaign scheduled and credits reserved.' : 'Campaign queued and credits reserved.'); });
  const saveDraft = run(async (payload) => { const data = await api('/api/drafts', { method: 'POST', headers: authHeaders, body: JSON.stringify(payload) }); setDrafts((items) => [data.draft, ...items.filter((item) => item.id !== data.draft.id)]); setEditingDraft(null); setModal(null); notify('Draft saved.'); });
  const deleteDraft = run(async (draft) => { if (!(await confirm({ title: `Delete “${draft.name}”?`, text: 'This draft will be removed permanently.', confirmLabel: 'Delete draft' }))) return; await api(`/api/drafts/${draft.id}`, { method: 'DELETE', headers: authHeaders }); setDrafts((items) => items.filter((item) => item.id !== draft.id)); notify('Draft deleted.'); });
  const registerSender = run(async (payload) => { const data = await api('/api/senders', { method: 'POST', headers: authHeaders, body: JSON.stringify(payload) }); setSenders((items) => [data.sender, ...items]); setModal(null); notify('Sender ID submitted for review.'); });
  const addContact = run(async (payload) => { const data = await api('/api/contacts', { method: 'POST', headers: authHeaders, body: JSON.stringify(payload) }); setContacts((items) => [data.contact, ...items]); setModal(null); notify('Contact saved.'); });
  const updateContact = run(async (payload) => { const data = await api(`/api/contacts/${editingContact.id}`, { method: 'PUT', headers: authHeaders, body: JSON.stringify(payload) }); setContacts((items) => items.map((item) => (item.id === data.contact.id ? data.contact : item))); setEditingContact(null); setModal(null); notify('Contact updated.'); });
  const deleteContact = run(async (contact) => { const name = `${contact.firstName} ${contact.lastName}`.trim(); if (!(await confirm({ title: `Delete ${name}?`, text: 'They will be removed from your saved contacts. Past campaigns are not affected.', confirmLabel: 'Delete contact' }))) return; await api(`/api/contacts/${contact.id}`, { method: 'DELETE', headers: authHeaders }); setContacts((items) => items.filter((item) => item.id !== contact.id)); notify('Contact deleted.'); });
  const importContacts = run(async (file) => {
    const rows = (await file.text()).split(/\r?\n/).map((row) => row.trim()).filter(Boolean);
    if (!rows.length) throw new Error('The CSV file is empty.');
    const hasHeader = /phone|number/i.test(rows[0]);
    const columns = hasHeader ? rows.shift().split(',').map((column) => column.trim().toLowerCase()) : ['phone'];
    const find = (pattern) => columns.findIndex((column) => pattern.test(column));
    const phoneIndex = Math.max(0, find(/phone|number/)); const firstNameIndex = find(/first.?name/); const lastNameIndex = find(/last.?name/); const consentIndex = find(/consent|opt.?in/);
    const payloads = rows.map((row) => {
      const values = row.split(',').map((value) => value.trim().replace(/^"|"$/g, ''));
      return { firstName: firstNameIndex >= 0 ? values[firstNameIndex] || 'Contact' : 'Contact', lastName: lastNameIndex >= 0 ? values[lastNameIndex] || '' : '', phone: values[phoneIndex], consent: consentIndex < 0 ? true : /^(true|yes|1|opted)/i.test(values[consentIndex]) };
    }).filter((contact) => contact.phone);
    if (!payloads.length) throw new Error('No phone numbers were found in the CSV.');
    const created = await Promise.all(payloads.map((payload) => api('/api/contacts', { method: 'POST', headers: authHeaders, body: JSON.stringify(payload) })));
    setContacts((items) => [...created.map((item) => item.contact), ...items]);
    notify(`${created.length} contacts imported.`);
  });
  const buy = async (planId) => {
    setBuyingPlan(planId);
    try { const data = await api('/api/payments/initialize', { method: 'POST', headers: authHeaders, body: JSON.stringify({ planId }) }); window.location.assign(data.authorizationUrl); }
    catch (err) { notify(err.message, 'error'); setBuyingPlan(null); }
  };

  const selectPage = (label) => {
    const nextPath = PAGES.find((page) => page.label === label)?.path || '/dashboard';
    if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath);
    setActive(label); setNavOpen(false); setModal(null); setEditingContact(null); setEditingDraft(null);
    window.scrollTo({ top: 0 });
  };
  const openModal = (name) => { setModal(name); setNavOpen(false); window.scrollTo({ top: 0 }); };
  const openComposer = (draft = null) => { setEditingDraft(draft); openModal('campaign'); };
  const closeModal = () => { setModal(null); setEditingContact(null); setEditingDraft(null); };

  const firstName = (user?.name || '').trim().split(/\s+/)[0];
  const groups = PAGES.reduce((acc, page) => { (acc[page.group] ||= []).push(page); return acc; }, {});
  const pageTitle = modal === 'campaign' ? (editingDraft ? 'Edit draft' : 'New campaign') : modal === 'contact' ? (editingContact ? 'Edit contact' : 'New contact') : modal === 'sender' ? 'Register sender ID' : active;

  return (
    <div className="app">
      <a className="skip-link" href="#app-main">Skip to content</a>
      {navOpen && <div className="scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />}
      <aside ref={drawerRef} className={navOpen ? 'sidebar is-open' : 'sidebar'} aria-label="Workspace navigation">
        <div className="sidebar-head">
          <Brand />
          <button className="icon-btn sidebar-close" onClick={() => setNavOpen(false)} aria-label="Close navigation"><X size={18} /></button>
        </div>
        <nav className="sidebar-nav">
          {Object.entries(groups).map(([group, pages]) => (
            <div className="nav-group" key={group}>
              <span className="nav-group-label">{group}</span>
              {pages.map(({ label, icon: Icon }) => (
                <button key={label} className={active === label && !modal ? 'nav-item is-active' : 'nav-item'} aria-current={active === label ? 'page' : undefined} onClick={() => selectPage(label)}>
                  <Icon size={18} /><span>{label}</span>
                  {label === 'Drafts' && drafts.length > 0 && <em className="nav-count">{drafts.length}</em>}
                  {label === 'Contacts' && contacts.length > 0 && <em className="nav-count">{contacts.length}</em>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-wallet">
          <div className="sidebar-wallet-top"><span>Wallet balance</span><WalletCards size={16} /></div>
          <strong>{formatNumber(wallet.credits)} <small>credits</small></strong>
          <span className="sidebar-wallet-sub">≈ {formatGhs(wallet.credits * PRICE_PER_CREDIT)} of sending</span>
          <button className="btn btn-secondary btn-sm btn-block" onClick={() => selectPage('Usage & billing')}><Plus size={15} /> Buy credits</button>
        </div>
        <a className="sidebar-help" href={`mailto:${SUPPORT_EMAIL}`}>Help &amp; support</a>
        <div className="sidebar-account">
          <Avatar name={user?.name || 'W'} size={36} />
          <div><strong>{user?.name || 'Workspace'}</strong><span>{user?.email || ''}</span></div>
          <button className="icon-btn" onClick={onSignOut} aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button className="icon-btn topbar-menu" aria-label="Open navigation" aria-expanded={navOpen} onClick={() => setNavOpen(true)}><Menu size={20} /></button>
          <span className="topbar-brand"><Brand /></span>
          <div className="topbar-title">
            <span className="topbar-crumb">{user?.name || 'Workspace'}</span>
            <ChevronRight size={14} className="topbar-sep" aria-hidden="true" />
            <strong>{pageTitle}</strong>
          </div>
          <div className="topbar-actions">
            <button className={wallet.credits < 10 ? 'credit-chip is-low' : 'credit-chip'} onClick={() => selectPage('Usage & billing')} title="Wallet balance">
              <WalletCards size={15} /><span>{formatNumber(wallet.credits)}<em> credits</em></span>
            </button>
            <button className="btn btn-primary btn-sm topbar-buy" onClick={() => selectPage('Usage & billing')}><Plus size={15} /> Buy credits</button>
            <ThemeToggle />
            <NotificationMenu open={notificationsOpen} setOpen={setNotificationsOpen} notifications={notifications} hasUnread={hasUnread} onSelect={(item) => { setNotificationsOpen(false); notify(item.text, item.tone === 'danger' ? 'error' : 'info'); }} />
          </div>
        </header>

        <main className="page" id="app-main">
          {!loaded ? <PageSkeleton page={active} /> : modal ? (
            <>
              {modal === 'campaign' && <CampaignComposer wallet={wallet} contacts={contacts} senders={senders} draft={editingDraft} onClose={closeModal} onSaveDraft={saveDraft} onSend={sendCampaign} onRegisterSender={() => openModal('sender')} onBuyCredits={() => selectPage('Usage & billing')} />}
              {modal === 'contact' && <ContactForm contact={editingContact} onClose={closeModal} onSave={editingContact ? updateContact : addContact} />}
              {modal === 'sender' && <SenderForm onClose={closeModal} onSave={registerSender} />}
            </>
          ) : showPageSkeleton ? <PageSkeleton page={active} /> : (
            <>
              {active === 'Dashboard' && <HomePage firstName={firstName} campaigns={campaigns} contacts={contacts} senders={senders} wallet={wallet} onCompose={() => openComposer()} onGo={selectPage} onRegisterSender={() => openModal('sender')} onAddContact={() => openModal('contact')} />}
              {active === 'Campaigns' && <CampaignsPage campaigns={campaigns} onCreate={() => openComposer()} />}
              {active === 'Messages' && <MessagesPage campaigns={campaigns} onSend={() => openComposer()} />}
              {active === 'Drafts' && <DraftsPage drafts={drafts} onCreate={() => openComposer()} onEdit={openComposer} onDelete={deleteDraft} />}
              {active === 'Contacts' && <ContactsPage contacts={contacts} onAdd={() => { setEditingContact(null); openModal('contact'); }} onImport={importContacts} onEdit={(contact) => { setEditingContact(contact); openModal('contact'); }} onDelete={deleteContact} />}
              {active === 'Senders' && <SendersPage senders={senders} onRegister={() => openModal('sender')} />}
              {active === 'Usage & billing' && <BillingPage plans={plans} wallet={wallet} campaigns={campaigns} onBuy={buy} buyingPlan={buyingPlan} />}
            </>
          )}
        </main>
      </div>

      <Toast notice={notice} onClose={closeNotice} key={notice?.id} />
      {confirmDialog}
    </div>
  );
}


function NotificationMenu({ open, setOpen, notifications, hasUnread, onSelect }) {
  const ref = useDismiss(open, useCallback(() => setOpen(false), [setOpen]));
  const icons = { success: CheckCircle2, info: Bell, warning: AlertTriangle, danger: XCircle };
  return (
    <div className="notif" ref={ref}>
      <button className="icon-btn notif-trigger" onClick={() => setOpen((value) => !value)} aria-label={hasUnread ? 'Notifications (unread)' : 'Notifications'} aria-expanded={open}>
        <Bell size={19} />{hasUnread && !open && <span className="notif-dot" />}
      </button>
      {open && (
        <div className="popover notif-panel" role="menu">
          <div className="notif-head"><strong>Notifications</strong><span>{notifications.length ? `${notifications.length} updates` : 'All clear'}</span></div>
          {notifications.length ? (
            <div className="notif-list">
              {notifications.map((item) => { const Icon = icons[item.tone] || Bell; return (
                <button className="notif-item" key={item.id} role="menuitem" onClick={() => onSelect(item)}>
                  <span className={`notif-icon tone-${item.tone}`}><Icon size={15} /></span>
                  <span><strong>{item.title}</strong><small>{item.text}</small></span>
                </button>
              ); })}
            </div>
          ) : <div className="notif-empty"><CheckCircle2 size={22} /><span>You are all caught up.</span></div>}
        </div>
      )}
    </div>
  );
}

/** Turns on only after `delay` ms of loading, then stays up at least `minimum` ms so fast loads never flicker. */
function useDelayedFlag(loading, delay = 120, minimum = 400) {
  const [show, setShow] = useState(false);
  const shownAt = useRef(0);
  useEffect(() => {
    if (loading) {
      if (show) return undefined;
      const timer = window.setTimeout(() => { shownAt.current = Date.now(); setShow(true); }, delay);
      return () => window.clearTimeout(timer);
    }
    if (!show) return undefined;
    const timer = window.setTimeout(() => setShow(false), Math.max(0, minimum - (Date.now() - shownAt.current)));
    return () => window.clearTimeout(timer);
  }, [loading, show, delay, minimum]);
  return show;
}

const Sk = ({ w = '100%', h = 12, r, circle }) => <span className="skeleton" style={{ width: w, height: h, borderRadius: circle ? '50%' : r }} />;
const repeat = (count, render) => Array.from({ length: count }, (_, index) => render(index));

function SkeletonHeader({ actions = 1 }) {
  return (
    <div className="page-header">
      <div className="sk-stack"><Sk w={220} h={32} /><Sk w={320} h={14} /></div>
      {actions > 0 && <div className="page-actions">{repeat(actions, (i) => <Sk key={i} w={150} h={40} r="var(--r-sm)" />)}</div>}
    </div>
  );
}

function SkeletonRows({ rows = 6 }) {
  return (
    <div className="sk-rows">
      {repeat(rows, (i) => (
        <div className="sk-row" key={i}>
          <Sk w={30} h={30} r="8px" />
          <div className="sk-stack sk-grow"><Sk w={`${55 - (i % 3) * 10}%`} h={13} /><Sk w="30%" h={11} /></div>
          <Sk w={60} h={13} />
          <Sk w={76} h={22} r="99px" />
        </div>
      ))}
    </div>
  );
}

function SkeletonToolbar({ select = true }) {
  return <div className="toolbar"><span className="skeleton sk-search" />{select && <Sk w={160} h={38} r="var(--r-sm)" />}</div>;
}

function PageSkeleton({ page }) {
  let body;
  if (page === 'Dashboard') {
    body = (
      <>
        <SkeletonHeader />
        <div className="stat-grid">{repeat(4, (i) => <div className="stat" key={i}><div className="stat-top"><Sk w={80} h={13} /><Sk w={28} h={28} r="8px" /></div><Sk w="55%" h={26} /><Sk w="70%" h={11} /></div>)}</div>
        <div className="home-grid">
          <section className="panel"><div className="panel-head"><div className="sk-stack"><Sk w={150} h={15} /><Sk w={190} h={12} /></div></div><SkeletonRows /></section>
          <section className="panel sk-stack sk-gap-lg"><Sk w={110} h={15} /><Sk h={5} r="5px" />{repeat(4, (i) => <div className="sk-row sk-row-plain" key={i}><Sk w={22} h={22} circle /><div className="sk-stack sk-grow"><Sk w="70%" h={13} /><Sk w="90%" h={11} /></div></div>)}</section>
        </div>
      </>
    );
  } else if (page === 'Drafts') {
    body = <><SkeletonHeader /><div className="card-grid">{repeat(6, (i) => <div className="draft-card" key={i}><div className="sk-row sk-row-plain"><Sk w={30} h={30} r="8px" /><Sk w="50%" h={15} /></div><Sk h={12} /><Sk w="80%" h={12} /><div className="sk-row sk-row-plain sk-between"><Sk w={90} h={11} /><Sk w={110} h={11} /></div></div>)}</div></>;
  } else if (page === 'Contacts') {
    body = <><SkeletonHeader actions={2} /><SkeletonToolbar select={false} /><div className="contact-grid">{repeat(9, (i) => <div className="contact-card" key={i}><Sk w={42} h={42} circle /><div className="sk-stack sk-grow"><Sk w="60%" h={13} /><Sk w="45%" h={11} /></div><Sk w={70} h={22} r="99px" /></div>)}</div></>;
  } else if (page === 'Usage & billing') {
    body = (
      <>
        <SkeletonHeader actions={0} />
        <div className="billing-overview">{repeat(3, (i) => <div className="mini-stat" key={i}><Sk w={100} h={12} /><Sk w="50%" h={26} /><Sk w="70%" h={11} /></div>)}</div>
        <div className="section-row sk-stack"><Sk w={200} h={17} /><Sk w={360} h={13} /></div>
        <div className="plan-grid">{repeat(4, (i) => <div className="plan-card" key={i}><Sk w={70} h={13} /><Sk w="60%" h={24} /><Sk w={80} h={13} /><Sk h={38} r="var(--r-sm)" /></div>)}</div>
      </>
    );
  } else {
    body = (
      <>
        <SkeletonHeader />
        {page === 'Messages' && <SkeletonToolbar />}
        {page === 'Senders' && <div className="callout"><Sk w={36} h={36} r="10px" /><div className="sk-stack sk-grow"><Sk w={170} h={15} /><Sk h={12} /><Sk w="60%" h={12} /></div></div>}
        <section className="panel"><SkeletonRows rows={page === 'Senders' ? 3 : 7} /></section>
      </>
    );
  }
  return <div className="skeleton-page" role="status" aria-busy="true"><span className="sr-only">Loading {page}…</span>{body}</div>;
}

function PageHeader({ title, text, children }) {
  return <div className="page-header"><div><h1>{title}</h1>{text && <p>{text}</p>}</div>{children && <div className="page-actions">{children}</div>}</div>;
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

function HomePage({ firstName, campaigns, contacts, senders, wallet, onCompose, onGo, onRegisterSender, onAddContact }) {
  const totalSent = campaigns.reduce((sum, item) => sum + (item.recipients || 0), 0);
  const delivered = campaigns.filter((item) => item.status === 'Delivered').reduce((sum, item) => sum + (item.recipients || 0), 0);
  const failed = campaigns.filter((item) => FAILED_STATUSES.includes(item.status)).reduce((sum, item) => sum + (item.recipients || 0), 0);
  const optedIn = contacts.filter((contact) => contact.consent).length;
  const pct = (value) => (totalSent ? `${((value / totalSent) * 100).toFixed(1)}%` : '0%');
  const steps = [
    { done: senders.some(isApprovedSender), pending: senders.length > 0, title: 'Register a sender ID', text: senders.length && !senders.some(isApprovedSender) ? 'Submitted and awaiting approval.' : 'The name your customers will see.', action: 'Register', onClick: onRegisterSender },
    { done: contacts.length > 0, title: 'Add your contacts', text: 'Add one by hand or import a CSV.', action: 'Add contact', onClick: onAddContact },
    { done: wallet.credits > 0 || campaigns.length > 0, title: 'Buy SMS credits', text: `Bundles from ${formatGhs(100 * PRICE_PER_CREDIT)}. Credits never expire.`, action: 'Buy credits', onClick: () => onGo('Usage & billing') },
    { done: campaigns.length > 0, title: 'Send your first campaign', text: 'Send now or schedule for later.', action: 'Compose', onClick: onCompose },
  ];
  const completed = steps.filter((step) => step.done).length;
  return (
    <>
      <PageHeader title={firstName ? `${greeting()}, ${firstName}` : 'Dashboard'} text="Here is what is happening with your messages.">
        <button className="btn btn-primary" onClick={onCompose}><Send size={16} /> Send a message</button>
      </PageHeader>
      <div className="stat-grid">
        <Stat icon={Send} label="Total sent" value={formatNumber(totalSent)} detail={`Across ${campaigns.length} campaign${campaigns.length === 1 ? '' : 's'}`} />
        <Stat icon={CheckCircle2} tone="success" label="Delivered" value={formatNumber(delivered)} detail={`${pct(delivered)} delivery rate`} />
        <Stat icon={XCircle} tone="danger" label="Failed" value={formatNumber(failed)} detail={`${pct(failed)} failure rate`} />
        <Stat icon={Users} tone="gold" label="Contacts" value={formatNumber(contacts.length)} detail={`${formatNumber(optedIn)} opted in`} />
      </div>
      <div className="home-grid">
        <section className="panel">
          <div className="panel-head">
            <div><h2>Recent campaigns</h2><p>Your latest SMS activity.</p></div>
            {campaigns.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => onGo('Campaigns')}>View all <ArrowUpRight size={15} /></button>}
          </div>
          {campaigns.length ? <CampaignTable campaigns={campaigns.slice(0, 6)} /> : <EmptyState icon={MessageSquare} title="No campaigns yet" text="Send your first SMS campaign to start seeing delivery activity here." action="Send your first message" actionIcon={Send} onClick={onCompose} />}
        </section>
        <div className="home-side">
          {completed < steps.length && (
            <section className="panel onboarding">
              <div className="panel-head"><div><h2>Get set up</h2><p>{completed} of {steps.length} complete</p></div></div>
              <div className="progress" aria-hidden="true"><span style={{ width: `${(completed / steps.length) * 100}%` }} /></div>
              <ol className="onboarding-list">
                {steps.map((step) => (
                  <li key={step.title} className={step.done ? 'is-done' : step.pending ? 'is-pending' : ''}>
                    <span className="onboarding-check">{step.done ? <Check size={14} /> : step.pending ? <CalendarClock size={14} /> : <Circle size={14} />}</span>
                    <div><strong>{step.title}</strong><span>{step.text}</span></div>
                    {!step.done && !step.pending && <button className="btn btn-secondary btn-xs" onClick={step.onClick}>{step.action}</button>}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

function Stat({ icon: Icon, label, value, detail, tone = 'violet' }) {
  return <div className="stat"><div className="stat-top"><span>{label}</span><span className={`stat-icon tone-${tone}`}><Icon size={16} /></span></div><strong>{value}</strong><small>{detail}</small></div>;
}

function CampaignTable({ campaigns }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>Campaign</th><th className="num">Recipients</th><th className="num">Credits</th><th>Status</th><th>Date</th></tr></thead>
        <tbody>
          {campaigns.map((item) => (
            <tr key={item.id || item.name}>
              <td data-label="Campaign"><div className="cell-main"><span className="cell-icon"><Send size={14} /></span><div><strong>{item.name}</strong><small>{item.audience}</small></div></div></td>
              <td data-label="Recipients" className="num">{formatNumber(item.recipients)}</td>
              <td data-label="Credits" className="num">{formatNumber(item.creditsUsed || item.recipients)}</td>
              <td data-label="Status"><StatusPill status={item.status} /></td>
              <td data-label="Date" className="muted">{item.scheduledFor ? `For ${new Date(item.scheduledFor).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}` : item.createdAt ? new Date(item.createdAt).toLocaleDateString([], { dateStyle: 'medium' }) : 'Just now'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CampaignsPage({ campaigns, onCreate }) {
  return (
    <>
      <PageHeader title="Campaigns" text="Every campaign you have queued, scheduled or sent."><button className="btn btn-primary" onClick={onCreate}><Send size={16} /> New campaign</button></PageHeader>
      <section className="panel">{campaigns.length ? <CampaignTable campaigns={campaigns} /> : <EmptyState icon={Send} title="No campaigns yet" text="Create your first campaign and send a message to your contacts." action="New campaign" actionIcon={Plus} onClick={onCreate} />}</section>
    </>
  );
}

function MessagesPage({ campaigns, onSend }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const statuses = useMemo(() => [...new Set(campaigns.map((item) => item.status).filter(Boolean))], [campaigns]);
  const filtered = campaigns.filter((item) => item.name.toLowerCase().includes(query.toLowerCase()) && (status === 'all' || item.status === status));
  return (
    <>
      <PageHeader title="Messages" text="Your SMS history and delivery status."><button className="btn btn-primary" onClick={onSend}><Send size={16} /> Send message</button></PageHeader>
      <div className="toolbar">
        <label className="search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search messages" aria-label="Search messages" />{query && <button className="icon-btn icon-btn-sm" onClick={() => setQuery('')} aria-label="Clear search"><X size={14} /></button>}</label>
        <select className="select" value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status"><option value="all">All statuses</option>{statuses.map((value) => <option key={value} value={value}>{value}</option>)}</select>
      </div>
      <section className="panel">
        {filtered.length ? <CampaignTable campaigns={filtered} /> : campaigns.length ? <EmptyState icon={Search} title="No matching messages" text="Try a different search or status filter." /> : <EmptyState icon={MessageSquare} title="No messages yet" text="Every SMS you send will appear here with its delivery status." action="Send a message" actionIcon={Send} onClick={onSend} />}
      </section>
    </>
  );
}

function DraftsPage({ drafts = [], onCreate, onEdit, onDelete }) {
  return (
    <>
      <PageHeader title="Drafts" text="Pick up unfinished campaigns whenever you are ready."><button className="btn btn-primary" onClick={onCreate}><Plus size={16} /> New draft</button></PageHeader>
      {drafts.length ? (
        <div className="card-grid">
          {drafts.map((draft) => (
            <article className="draft-card" key={draft.id}>
              <div className="draft-card-head"><span className="cell-icon"><FileText size={15} /></span><h2>{draft.name}</h2></div>
              <p className={draft.message ? 'draft-message' : 'draft-message is-empty'}>{draft.message || 'No message written yet.'}</p>
              <div className="draft-meta"><span><Users size={13} /> {draft.recipientNumbers?.length || 0} recipients</span><span>Updated {draft.updatedAt ? new Date(draft.updatedAt).toLocaleDateString([], { dateStyle: 'medium' }) : 'recently'}</span></div>
              <div className="draft-actions">
                <button className="btn btn-ghost btn-sm danger-text" onClick={() => onDelete(draft)}><Trash2 size={15} /> Delete</button>
                <button className="btn btn-secondary btn-sm" onClick={() => onEdit(draft)}><Pencil size={15} /> Continue</button>
              </div>
            </article>
          ))}
        </div>
      ) : <section className="panel"><EmptyState icon={FileText} title="No drafts yet" text="Save an unfinished campaign and it will wait for you here." action="Create a draft" actionIcon={Plus} onClick={onCreate} /></section>}
    </>
  );
}

function SendersPage({ senders = [], onRegister }) {
  return (
    <>
      <PageHeader title="Senders" text="The names your SMS messages come from."><button className="btn btn-primary" onClick={onRegister}><Plus size={16} /> Register sender ID</button></PageHeader>
      <section className="callout">
        <span className="callout-icon"><BadgeCheck size={20} /></span>
        <div>
          <h2>What is a sender ID?</h2>
          <p>A custom name of up to 11 letters or numbers that appears instead of a phone number when your message arrives. Approval typically takes 1–3 business days.</p>
          <a href="https://www.sailup.io/docs/sender-ids" target="_blank" rel="noreferrer">Read the sender ID rules <ArrowUpRight size={14} /></a>
        </div>
      </section>
      <section className="panel">
        {senders.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Sender name</th><th>Use case</th><th>Status</th><th>Registered</th></tr></thead>
              <tbody>
                {senders.map((sender) => {
                  const approved = isApprovedSender(sender);
                  const status = approved ? 'active' : sender.status === 'rejected' ? 'rejected' : 'pending';
                  return (
                    <tr key={sender.id}>
                      <td data-label="Sender"><div className="cell-main"><span className="cell-icon"><BadgeCheck size={14} /></span><strong className="sender-name">{sender.name}</strong></div></td>
                      <td data-label="Use case" className="muted capitalize">{sender.useCase || '—'}</td>
                      <td data-label="Status"><StatusPill status={status} label={approved ? 'Approved' : status === 'pending' ? 'In review' : 'Rejected'} /></td>
                      <td data-label="Registered" className="muted">{sender.createdAt ? new Date(sender.createdAt).toLocaleDateString([], { dateStyle: 'medium' }) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon={BadgeCheck} title="No sender IDs yet" text="Register the name your customers will see. You need one approved sender ID before you can send." action="Register sender ID" actionIcon={Plus} onClick={onRegister} />}
      </section>
    </>
  );
}

function ContactsPage({ contacts, onAdd, onImport, onEdit, onDelete }) {
  const [search, setSearch] = useState('');
  const filtered = contacts.filter((contact) => `${contact.firstName} ${contact.lastName} ${contact.phone}`.toLowerCase().includes(search.toLowerCase()));
  const optedIn = contacts.filter((contact) => contact.consent).length;
  return (
    <>
      <PageHeader title="Contacts" text="The people you want to reach, with their consent status.">
        <label className="btn btn-secondary file-btn"><Upload size={16} /> Import CSV<input type="file" accept=".csv,text/csv" onChange={(event) => { const file = event.target.files?.[0]; if (file) onImport(file); event.target.value = ''; }} /></label>
        <button className="btn btn-primary" onClick={onAdd}><Plus size={16} /> Add contact</button>
      </PageHeader>
      {contacts.length > 0 && (
        <div className="toolbar">
          <label className="search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name or phone" aria-label="Search contacts" />{search && <button className="icon-btn icon-btn-sm" onClick={() => setSearch('')} aria-label="Clear search"><X size={14} /></button>}</label>
          <div className="toolbar-meta"><span><strong>{formatNumber(contacts.length)}</strong> total</span><span><strong>{formatNumber(optedIn)}</strong> opted in</span></div>
        </div>
      )}
      {filtered.length ? (
        <div className="contact-grid">{filtered.map((contact) => <ContactCard key={contact.id} contact={contact} onEdit={onEdit} onDelete={onDelete} />)}</div>
      ) : (
        <section className="panel">
          {contacts.length ? <EmptyState icon={Search} title="No matching contacts" text="Try a different name or number." /> : <EmptyState icon={Users} title="No contacts yet" text="Add your first recipient, or import a CSV with a phone column. First name, last name and consent columns are picked up too." action="Add contact" actionIcon={Plus} onClick={onAdd} />}
        </section>
      )}
    </>
  );
}

function ContactCard({ contact, onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, useCallback(() => setOpen(false), []));
  const name = `${contact.firstName} ${contact.lastName}`.trim();
  return (
    <div className="contact-card">
      <Avatar name={name} size={42} />
      <div className="contact-info"><strong>{name}</strong><small>{contact.phone}</small></div>
      <span className={contact.consent ? 'pill pill-success' : 'pill pill-warning'}><i />{contact.consent ? 'Opted in' : 'Review'}</span>
      <div className="menu" ref={ref}>
        <button className="icon-btn icon-btn-sm" onClick={() => setOpen((value) => !value)} aria-label={`Actions for ${name}`} aria-expanded={open}><MoreHorizontal size={18} /></button>
        {open && (
          <div className="popover menu-list" role="menu">
            <button role="menuitem" onClick={() => { setOpen(false); onEdit(contact); }}><Pencil size={15} /> Edit</button>
            <button role="menuitem" className="danger-text" onClick={() => { setOpen(false); onDelete(contact); }}><Trash2 size={15} /> Delete</button>
          </div>
        )}
      </div>
    </div>
  );
}

function BillingPage({ plans, wallet, campaigns, onBuy, buyingPlan }) {
  const used = campaigns.filter((item) => !FAILED_STATUSES.includes(item.status)).reduce((sum, item) => sum + (item.creditsUsed || item.recipients || 0), 0);
  return (
    <>
      <PageHeader title="Usage & billing" text="Top up your SMS credits and keep an eye on what you have used." />
      <div className="billing-overview">
        <section className="wallet-card wallet-card-lg">
          <div className="wallet-card-top"><span>Available credits</span><WalletCards size={18} /></div>
          <strong>{formatNumber(wallet.credits)}</strong>
          <p>1 credit sends 1 SMS segment (up to 120 characters) to 1 recipient.</p>
        </section>
        <div className="mini-stat"><span>Credits used</span><strong>{formatNumber(used)}</strong><small>Across all campaigns</small></div>
        <div className="mini-stat"><span>SMS rate</span><strong>GHS 0.04</strong><small>Per credit, on every bundle</small></div>
      </div>
      <p className="support-note">Questions about a payment or your credits? Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> or call {SUPPORT_PHONES.map((phone, index) => <span key={phone.tel}>{index ? ' or ' : ''}<a href={`tel:${phone.tel}`}>{phone.label}</a></span>)}.</p>
      <div className="section-row"><div><h2>Choose a credit bundle</h2><p>Credits never expire and are ready to use the moment payment is confirmed.</p></div></div>
      <div className="plan-grid">
        {plans.map((plan, index) => (
          <article className={index === 1 ? 'plan-card is-featured' : 'plan-card'} key={plan.id}>
            <div className="plan-card-top"><span>{plan.name}</span>{index === 1 && <em>Popular</em>}</div>
            <strong>{formatNumber(plan.credits)}<small> credits</small></strong>
            <p className="plan-price">{formatGhs(plan.priceGhs)}</p>
            <button className={index === 1 ? 'btn btn-primary btn-block' : 'btn btn-secondary btn-block'} disabled={buyingPlan !== null} onClick={() => onBuy(plan.id)}>{buyingPlan === plan.id ? 'Opening checkout…' : 'Buy credits'}</button>
          </article>
        ))}
      </div>
      <p className="fine-print"><ShieldCheck size={15} /> Secure checkout powered by Paystack. You will return here once payment is complete.</p>
    </>
  );
}
