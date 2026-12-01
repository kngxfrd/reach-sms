import { useState } from 'react';
import { AlertTriangle, ArrowLeft, BadgeCheck, CalendarClock, Check, FileText, Hash, Megaphone, Receipt, Save, Search, Send, Upload, Users, WalletCards } from 'lucide-react';
import { formatGhs, formatNumber, isApprovedSender, PRICE_PER_CREDIT, SEGMENT_LENGTH, segmentsFor } from './lib/api.js';
import { Avatar } from './components/ui.jsx';

const MAX_SEGMENTS = 6;
const toLocalInput = (date) => { const d = new Date(date); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

function FlowHeader({ eyebrow, title, text, onBack }) {
  return (
    <div className="flow-header">
      <button className="btn btn-ghost btn-sm flow-back" type="button" onClick={onBack}><ArrowLeft size={16} /> Back</button>
      <p className="flow-eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {text && <p className="flow-text">{text}</p>}
    </div>
  );
}

export function CampaignComposer({ wallet, contacts, senders = [], draft, onClose, onSaveDraft, onSend, onRegisterSender, onBuyCredits }) {
  const savedContacts = contacts.filter((contact) => contact.consent);
  const approvedSenders = senders.filter(isApprovedSender);
  const [message, setMessage] = useState(draft?.message || '');
  const [name, setName] = useState(draft?.name || '');
  const [mode, setMode] = useState(draft?.audience === 'Manual recipients' || !savedContacts.length ? 'numbers' : 'contacts');
  const [numbers, setNumbers] = useState(draft?.recipientNumbers?.join('\n') || '');
  const [selectedContactIds, setSelectedContactIds] = useState(() => savedContacts.filter((contact) => draft?.recipientNumbers?.includes(contact.phone)).map((contact) => contact.id));
  const [contactSearch, setContactSearch] = useState('');
  const [csvLabel, setCsvLabel] = useState('');
  const [selectedSender, setSelectedSender] = useState(draft?.senderId ? String(draft.senderId) : approvedSenders.length === 1 ? String(approvedSenders[0].id) : '');
  const [sendMode, setSendMode] = useState(draft?.scheduledFor ? 'schedule' : 'now');
  const [scheduledFor, setScheduledFor] = useState(draft?.scheduledFor ? toLocalInput(draft.scheduledFor) : '');
  const [busy, setBusy] = useState(null);

  const manualNumbers = numbers.split(/[\n,;]+/).map((value) => value.trim()).filter(Boolean);
  const selectedNumbers = savedContacts.filter((contact) => selectedContactIds.includes(contact.id)).map((contact) => contact.phone);
  const recipientNumbers = mode === 'contacts' ? selectedNumbers : manualNumbers;
  const recipients = recipientNumbers.length;
  const segmentCount = segmentsFor(message);
  const creditsRequired = recipients * segmentCount;
  const cost = creditsRequired * PRICE_PER_CREDIT;
  const shortfall = recipients > 0 && wallet.credits < creditsRequired;
  const senderName = approvedSenders.find((sender) => String(sender.id) === selectedSender)?.name || 'Your sender ID';
  const visibleContacts = savedContacts.filter((contact) => `${contact.firstName} ${contact.lastName} ${contact.phone}`.toLowerCase().includes(contactSearch.toLowerCase()));
  const allVisibleSelected = visibleContacts.length > 0 && visibleContacts.every((contact) => selectedContactIds.includes(contact.id));
  const segmentFill = message.length ? ((message.length - (segmentCount - 1) * SEGMENT_LENGTH) / SEGMENT_LENGTH) * 100 : 0;

  const blockers = [
    !selectedSender && (approvedSenders.length ? 'Choose a sender ID' : 'Register a sender ID'),
    !recipients && 'Add at least one recipient',
    !message.trim() && 'Write your message',
    shortfall && 'Top up your credits',
    sendMode === 'schedule' && !scheduledFor && 'Pick a send time',
  ].filter(Boolean);

  const readCsv = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = String(reader.result).split(/[\n,;]+/).map((value) => value.trim()).filter((value) => /\+?\d[\d\s()-]{6,}/.test(value));
      setNumbers(parsed.join('\n')); setCsvLabel(`${file.name} · ${parsed.length} numbers`); setMode('numbers');
    };
    reader.readAsText(file);
    event.target.value = '';
  };
  const toggleAllVisible = () => setSelectedContactIds((ids) => (allVisibleSelected ? ids.filter((id) => !visibleContacts.some((contact) => contact.id === id)) : [...new Set([...ids, ...visibleContacts.map((contact) => contact.id)])]));
  const draftPayload = { id: draft?.id, name: name || 'Untitled campaign', audience: mode === 'contacts' ? 'Saved contacts' : 'Manual recipients', message, recipientNumbers, senderId: selectedSender ? Number(selectedSender) : null, scheduledFor: sendMode === 'schedule' && scheduledFor ? new Date(scheduledFor).toISOString() : null };
  const withBusy = (key, fn) => async () => { setBusy(key); try { await fn(); } finally { setBusy(null); } };

  return (
    <div className="flow">
      <FlowHeader eyebrow={draft ? 'Edit draft' : 'New campaign'} title={sendMode === 'schedule' ? 'Schedule an SMS' : 'Send an SMS'} text="Choose recipients, write your message, and send when you are ready." onBack={onClose} />
      <div className="composer">
        <div className="composer-main">
          <section className="form-card">
            <div className="form-card-head"><span className="form-step">1</span><div><h2>Sender and name</h2><p>Who it is from and what you will call it.</p></div></div>
            {approvedSenders.length ? (
              <label className="field"><span>Sender ID</span>
                <select value={selectedSender} onChange={(event) => setSelectedSender(event.target.value)}><option value="">Select an approved sender ID</option>{approvedSenders.map((sender) => <option value={sender.id} key={sender.id}>{sender.name}</option>)}</select>
              </label>
            ) : (
              <div className="alert alert-warning"><AlertTriangle size={17} /><div><strong>You need an approved sender ID to send.</strong><span>You can still write and save this campaign as a draft while you wait.</span></div><button type="button" className="btn btn-secondary btn-xs" onClick={onRegisterSender}>Register</button></div>
            )}
            <label className="field"><span>Campaign name</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. December offer" /></label>
          </section>

          <section className="form-card">
            <div className="form-card-head"><span className="form-step">2</span><div><h2>Recipients</h2><p>Pick saved contacts, paste numbers, or upload a CSV.</p></div></div>
            <div className="segmented segmented-lg" role="tablist">
              <button type="button" role="tab" aria-selected={mode === 'contacts'} disabled={!savedContacts.length} className={mode === 'contacts' ? 'is-active' : ''} onClick={() => setMode('contacts')}><Users size={15} /> Saved contacts <em>{savedContacts.length}</em></button>
              <button type="button" role="tab" aria-selected={mode === 'numbers'} className={mode === 'numbers' ? 'is-active' : ''} onClick={() => setMode('numbers')}><Hash size={15} /> Phone numbers</button>
            </div>
            {mode === 'contacts' ? (
              <div className="picker">
                <div className="picker-bar">
                  <label className="search search-sm"><Search size={15} /><input value={contactSearch} onChange={(event) => setContactSearch(event.target.value)} placeholder="Search contacts" aria-label="Search saved contacts" /></label>
                  <button type="button" className="btn btn-ghost btn-xs" onClick={toggleAllVisible}>{allVisibleSelected ? 'Clear' : 'Select all'}</button>
                </div>
                <div className="picker-list">
                  {visibleContacts.map((contact) => {
                    const checked = selectedContactIds.includes(contact.id);
                    const fullName = `${contact.firstName} ${contact.lastName}`.trim();
                    return (
                      <label className={checked ? 'picker-row is-checked' : 'picker-row'} key={contact.id}>
                        <input type="checkbox" checked={checked} onChange={() => setSelectedContactIds((ids) => (ids.includes(contact.id) ? ids.filter((id) => id !== contact.id) : [...ids, contact.id]))} />
                        <span className="checkbox" aria-hidden="true"><Check size={12} /></span>
                        <Avatar name={fullName} size={30} />
                        <span className="picker-name"><strong>{fullName}</strong><small>{contact.phone}</small></span>
                      </label>
                    );
                  })}
                  {!visibleContacts.length && <p className="picker-empty">No contacts match “{contactSearch}”.</p>}
                </div>
                <p className="field-hint">{selectedNumbers.length} of {savedContacts.length} opted-in contacts selected.</p>
              </div>
            ) : (
              <>
                <label className="field"><span>To</span>
                  <textarea className="numbers-input" value={numbers} onChange={(event) => { setNumbers(event.target.value); setCsvLabel(''); }} placeholder={'+233240000000\n+233550000000'} rows={3} />
                  <small className="field-hint">Separate numbers with commas or new lines. {manualNumbers.length > 0 && <strong>{manualNumbers.length} number{manualNumbers.length === 1 ? '' : 's'} added.</strong>}</small>
                </label>
                <label className="dropzone"><Upload size={18} /><span><strong>{csvLabel || 'Upload a CSV of phone numbers'}</strong><small>Any column of numbers works.</small></span><input type="file" accept=".csv,text/csv" onChange={readCsv} /></label>
              </>
            )}
          </section>

          <section className="form-card">
            <div className="form-card-head"><span className="form-step">3</span><div><h2>Message</h2><p>Keep it short and clear. Every 120 characters is one credit per recipient.</p></div></div>
            <label className="field"><span className="sr-only">Message</span>
              <textarea className="message-input" value={message} maxLength={SEGMENT_LENGTH * MAX_SEGMENTS} onChange={(event) => setMessage(event.target.value)} placeholder="WEEKEND SALE: 20% off everything at our Osu branch this Saturday only. Show this SMS at checkout." rows={6} />
            </label>
            <div className="counter">
              <div className="counter-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, segmentFill)}%` }} /></div>
              <span>{message.length} characters</span>
              <span className={segmentCount > 1 ? 'counter-seg is-multi' : 'counter-seg'}>{segmentCount} segment{segmentCount === 1 ? '' : 's'} of {MAX_SEGMENTS}</span>
            </div>
          </section>

          <section className="form-card">
            <div className="form-card-head"><span className="form-step">4</span><div><h2>Delivery</h2><p>Send right away or pick a time.</p></div></div>
            <div className="choice-grid">
              <button type="button" className={sendMode === 'now' ? 'choice is-active' : 'choice'} onClick={() => setSendMode('now')} aria-pressed={sendMode === 'now'}><Send size={18} /><strong>Send now</strong><span>Queued immediately</span></button>
              <button type="button" className={sendMode === 'schedule' ? 'choice is-active' : 'choice'} onClick={() => setSendMode('schedule')} aria-pressed={sendMode === 'schedule'}><CalendarClock size={18} /><strong>Schedule</strong><span>Pick a date and time</span></button>
            </div>
            {sendMode === 'schedule' && <label className="field"><span>Send date and time</span><input type="datetime-local" min={toLocalInput(Date.now() + 60000)} value={scheduledFor} onChange={(event) => setScheduledFor(event.target.value)} required /></label>}
          </section>
        </div>

        <aside className="composer-aside">
          <div className="sms-preview" aria-label="Message preview">
            <div className="sms-preview-head"><Avatar name={senderName} size={34} /><div><strong>{senderName}</strong><span>Text message</span></div></div>
            <div className="sms-thread">
              <div className={message ? 'sms-bubble' : 'sms-bubble is-placeholder'}>{message || 'Your message preview will appear here as you type.'}</div>
              <span className="sms-time">{sendMode === 'schedule' && scheduledFor ? new Date(scheduledFor).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Now'}</span>
            </div>
          </div>
          <div className="summary-card">
            <h2><Receipt size={17} /> Summary</h2>
            <dl>
              <div><dt>Recipients</dt><dd>{formatNumber(recipients)}</dd></div>
              <div><dt>Segments each</dt><dd>{segmentCount}</dd></div>
              <div><dt>Credits needed</dt><dd>{formatNumber(creditsRequired)}</dd></div>
              <div><dt>Your balance</dt><dd className={shortfall ? 'is-danger' : ''}>{formatNumber(wallet.credits)}</dd></div>
              <div className="summary-total"><dt>Estimated cost</dt><dd>{formatGhs(cost)}</dd></div>
            </dl>
            {shortfall && <div className="alert alert-danger compact"><WalletCards size={16} /><span>You need {formatNumber(creditsRequired - wallet.credits)} more credits.</span><button type="button" className="btn btn-secondary btn-xs" onClick={onBuyCredits}>Top up</button></div>}
            <button className="btn btn-primary btn-lg btn-block" type="button" disabled={blockers.length > 0 || busy !== null} onClick={withBusy('send', () => onSend({ ...draftPayload, recipients, creditsRequired }))}>
              {sendMode === 'schedule' ? <CalendarClock size={17} /> : <Send size={17} />} {busy === 'send' ? 'Working…' : sendMode === 'schedule' ? 'Schedule campaign' : 'Send campaign'}
            </button>
            {blockers.length > 0 && <p className="summary-hint">{blockers[0]} to continue.</p>}
            <button className="btn btn-secondary btn-block" type="button" disabled={busy !== null} onClick={withBusy('draft', () => onSaveDraft(draftPayload))}><Save size={16} /> {busy === 'draft' ? 'Saving…' : 'Save as draft'}</button>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function ContactForm({ contact, onClose, onSave }) {
  const [form, setForm] = useState(contact ? { firstName: contact.firstName, lastName: contact.lastName, phone: contact.phone, consent: contact.consent } : { firstName: '', lastName: '', phone: '', consent: true });
  const [busy, setBusy] = useState(false);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event) => { event.preventDefault(); setBusy(true); try { await onSave(form); } finally { setBusy(false); } };
  return (
    <div className="flow flow-narrow">
      <FlowHeader eyebrow="Contacts" title={contact ? 'Edit contact' : 'Add a contact'} text="Keep recipient details ready for your next campaign." onBack={onClose} />
      <form className="form-card" onSubmit={submit}>
        <div className="field-row">
          <label className="field"><span>First name</span><input required autoFocus autoComplete="off" value={form.firstName} onChange={(event) => update('firstName', event.target.value)} placeholder="Ama" /></label>
          <label className="field"><span>Last name <em>Optional</em></span><input autoComplete="off" value={form.lastName} onChange={(event) => update('lastName', event.target.value)} placeholder="Owusu" /></label>
        </div>
        <label className="field"><span>Phone number</span><input required type="tel" inputMode="tel" placeholder="+233 24 000 0000" value={form.phone} onChange={(event) => update('phone', event.target.value)} /><small className="field-hint">Include the country code, for example +233.</small></label>
        <label className="switch-field">
          <input type="checkbox" checked={form.consent} onChange={(event) => update('consent', event.target.checked)} />
          <span className="switch" aria-hidden="true"><span /></span>
          <span className="switch-copy"><strong>Messaging consent</strong><small>This person has agreed to receive SMS from us.</small></span>
        </label>
        <div className="form-actions">
          <button className="btn btn-secondary" type="button" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" type="submit" disabled={busy}><Check size={16} /> {busy ? 'Saving…' : contact ? 'Save changes' : 'Save contact'}</button>
        </div>
      </form>
    </div>
  );
}

export function SenderForm({ onClose, onSave }) {
  const [form, setForm] = useState({ name: '', useCase: '', sampleMessage: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const validName = /^(?=.{3,11}$)[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/.test(form.name);
  const submit = async (event) => { event.preventDefault(); setBusy(true); try { await onSave(form); } finally { setBusy(false); } };
  const useCases = [
    { value: 'transactional', icon: FileText, title: 'Transactional', text: 'Reminders, receipts, codes and account updates.' },
    { value: 'promotional', icon: Megaphone, title: 'Promotional', text: 'Offers, launches, events and newsletters.' },
  ];
  return (
    <div className="flow flow-narrow">
      <FlowHeader eyebrow="Senders" title="Register a sender ID" text="This is the name recipients see instead of a number. Approval typically takes 1–3 business days." onBack={onClose} />
      <form className="form-card" onSubmit={submit}>
        <label className="field"><span>Sender name <em>{form.name.length}/11</em></span>
          <input required maxLength={11} value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="e.g. AdjoaBakes" aria-invalid={form.name.length > 0 && !validName} />
          <small className={form.name.length > 0 && !validName ? 'field-hint is-error' : 'field-hint'}>3–11 letters or numbers. Single spaces are allowed.</small>
        </label>
        <fieldset className="field">
          <legend>Use case</legend>
          <div className="choice-grid">
            {useCases.map(({ value, icon: Icon, title, text }) => (
              <label key={value} className={form.useCase === value ? 'choice is-active' : 'choice'}>
                <input type="radio" name="useCase" value={value} checked={form.useCase === value} onChange={() => update('useCase', value)} className="sr-only" />
                <Icon size={18} /><strong>{title}</strong><span>{text}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="field"><span>Sample message</span><textarea required rows={4} maxLength={500} value={form.sampleMessage} onChange={(event) => update('sampleMessage', event.target.value)} placeholder="e.g. AdjoaBakes: Buy any 2 meat pies, get 1 free today only at our Osu shop." /><small className="field-hint">A real example of what you will send helps approval go faster.</small></label>
        <label className="field"><span>Notes <em>Optional</em></span><textarea rows={3} maxLength={500} value={form.notes} onChange={(event) => update('notes', event.target.value)} placeholder="Anything else the reviewer should know" /></label>
        <div className="form-actions">
          <button className="btn btn-secondary" type="button" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" type="submit" disabled={busy || !validName || !form.useCase || !form.sampleMessage.trim()}><BadgeCheck size={16} /> {busy ? 'Submitting…' : 'Submit for review'}</button>
        </div>
      </form>
    </div>
  );
}


