import { useEffect, useRef, useState, type FormEvent } from 'react';

const categories = ['Road damage', 'Garbage', 'Water leakage', 'Streetlights', 'Drainage', 'Other'];

function HomePage() {
  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="CivicFix home">
          <span className="brand-mark" aria-hidden="true">C</span>
          CivicFix
        </a>
        <nav className="header-links" aria-label="Main navigation">
          <a className="nav-track" href="/track">Track a complaint</a>
          <a className="nav-track" href="/admin/login">Admin</a>
          <a className="nav-report" href="/report">Report an issue <span aria-hidden="true">↗</span></a>
        </nav>
      </header>
      <section className="hero" aria-labelledby="welcome-title">
        <p className="eyebrow">A better way to improve our neighborhoods</p>
        <h1 id="welcome-title">Your community.<br />Your voice. <span>Real change.</span></h1>
        <p className="intro">
          See something that needs fixing? Tell us what happened and where. Your report helps make our
          neighborhoods safer, cleaner, and better for everyone.
        </p>
        <a className="primary-link" href="/report">Submit a complaint <span aria-hidden="true">→</span></a>
        <a className="hero-track-link" href="/track">Already reported an issue? Track its progress <span aria-hidden="true">→</span></a>
        <p className="hero-note"><span className="check-icon" aria-hidden="true">✓</span> It only takes a few minutes to report an issue.</p>
      </section>
      <footer>Built for communities, one fix at a time.</footer>
    </main>
  );
}

function ComplaintPage() {
  const formRef = useRef<HTMLFormElement>(null);
  const [imageName, setImageName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [complaintId, setComplaintId] = useState('');

  async function submitComplaint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const selectedImage = formData.get('image');
    if (selectedImage instanceof File && selectedImage.size === 0) formData.delete('image');

    try {
      const response = await fetch('/api/complaints', { method: 'POST', body: formData });
      const result = await response.json().catch(() => ({})) as { complaintId?: string; error?: string };
      if (!response.ok) throw new Error(result.error || 'Your complaint could not be submitted. Please try again.');
      setComplaintId(result.complaintId || '');
      formRef.current?.reset();
      setImageName('');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'A network error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="CivicFix home">
          <span className="brand-mark" aria-hidden="true">C</span>
          CivicFix
        </a>
        <nav className="header-links" aria-label="Main navigation">
          <a className="nav-track" href="/track">Track a complaint</a>
          <a className="back-link" href="/">← <span>Back to home</span></a>
        </nav>
      </header>

      <section className="report-layout" aria-labelledby="report-title">
        <div className="report-intro">
          <p className="eyebrow">Help us make a difference</p>
          <h1 id="report-title">Report an <span>issue.</span></h1>
          <p className="intro">Share a few details about what needs attention. Our team will use your report to understand and address the problem.</p>
          <div className="privacy-note">
            <span className="privacy-icon" aria-hidden="true">✓</span>
            <p><strong>No account needed</strong><br />Your report is saved securely so it can be reviewed.</p>
          </div>
        </div>

        <div className="form-card">
          {complaintId ? (
            <div className="success-panel" role="status" aria-live="polite">
              <span className="success-icon" aria-hidden="true">✓</span>
              <p className="eyebrow">Report received</p>
              <h2>Thank you for speaking up.</h2>
              <p>Your complaint has been submitted. Keep this reference number for your records:</p>
              <strong className="reference-number">{complaintId}</strong>
              <p className="status-label"><span className="status-dot" /> Status: Submitted</p>
              <a className="primary-link success-track-link" href={`/track?reference=${encodeURIComponent(complaintId)}`}>Track this complaint <span aria-hidden="true">→</span></a>
              <button className="secondary-button" type="button" onClick={() => setComplaintId('')}>Submit another report</button>
            </div>
          ) : (
            <form ref={formRef} className="complaint-form" onSubmit={submitComplaint}>
              <div className="form-heading">
                <div><p className="eyebrow">Complaint details</p><h2>What needs fixing?</h2></div>
                <span className="required-note">* Required</span>
              </div>

              {errorMessage && <p className="form-alert" role="alert">{errorMessage}</p>}

              <label className="field-label" htmlFor="title">Complaint title <span>*</span></label>
              <input id="title" name="title" type="text" placeholder="e.g. Large pothole on Oak Street" maxLength={160} required />

              <label className="field-label" htmlFor="category">Issue category <span>*</span></label>
              <select id="category" name="category" defaultValue="" required>
                <option value="" disabled>Select a category</option>
                {categories.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>

              <label className="field-label" htmlFor="description">Detailed description <span>*</span></label>
              <textarea id="description" name="description" placeholder="Describe the issue, when you noticed it, and any details that could help." rows={5} maxLength={5000} required />
              <p className="field-hint">Include details that will help us understand the problem.</p>

              <label className="field-label" htmlFor="address">Location / address <span>*</span></label>
              <input id="address" name="address" type="text" placeholder="Street, nearby landmark, or area" maxLength={500} required />

              <label className="field-label" htmlFor="image">Add a photo <span className="optional-label">Optional</span></label>
              <label className="upload-box" htmlFor="image">
                <span className="upload-icon" aria-hidden="true">＋</span>
                <span><strong>{imageName || 'Choose an image to upload'}</strong><small>JPEG, PNG, or WebP · up to 5 MB</small></span>
                <input id="image" name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setImageName(event.target.files?.[0]?.name ?? '')} />
              </label>

              <button className="submit-button" type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Submitting report…' : 'Submit complaint'} <span aria-hidden="true">→</span>
              </button>
              <p className="form-footnote">Fields marked with * are required.</p>
            </form>
          )}
        </div>
      </section>
      <footer>Built for communities, one fix at a time.</footer>
    </main>
  );
}

interface ComplaintTrackingResult {
  reference: string;
  title: string;
  category: string;
  location: string;
  submittedAt: string;
  currentStatus: string;
  timeline: Array<{
    stage: string;
    label: string;
    reached: boolean;
    current: boolean;
    reachedAt: string | null;
  }>;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric', month: 'long', day: 'numeric',
  }).format(new Date(value));
}

function TrackingPage() {
  const [reference, setReference] = useState(() => new URLSearchParams(window.location.search).get('reference') ?? '');
  const [complaint, setComplaint] = useState<ComplaintTrackingResult | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  async function trackComplaint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setComplaint(null);
    setErrorMessage('');
    setIsLoading(true);

    try {
      const response = await fetch(`/api/complaints/${encodeURIComponent(reference.trim().toUpperCase())}`);
      const result = await response.json().catch(() => ({})) as ComplaintTrackingResult & { error?: string };
      if (!response.ok) throw new Error(result.error || 'We couldn’t find that complaint. Check your reference number and try again.');
      setComplaint(result);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'We couldn’t check your complaint. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="CivicFix home">
          <span className="brand-mark" aria-hidden="true">C</span>
          CivicFix
        </a>
        <nav className="header-links" aria-label="Main navigation">
          <a className="nav-report" href="/report">Report an issue <span aria-hidden="true">↗</span></a>
          <a className="back-link" href="/">← <span>Back to home</span></a>
        </nav>
      </header>

      <section className="tracking-layout" aria-labelledby="tracking-title">
        <div className="tracking-heading">
          <p className="eyebrow">We’ll keep you updated</p>
          <h1 id="tracking-title">Track your <span>complaint.</span></h1>
          <p className="intro">Enter the reference number you received when you reported the issue to see its latest status.</p>
        </div>

        <form className="tracking-search" onSubmit={trackComplaint}>
          <label className="field-label" htmlFor="reference">Complaint reference number</label>
          <div className="tracking-search-row">
            <input
              id="reference"
              name="reference"
              type="text"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              placeholder="e.g. CF-2026-A1B2C3D4"
              maxLength={32}
              autoCapitalize="characters"
              autoComplete="off"
              required
            />
            <button className="submit-button" type="submit" disabled={isLoading}>
              {isLoading ? 'Checking…' : 'Track complaint'} <span aria-hidden="true">→</span>
            </button>
          </div>
          <p className="tracking-hint">Your reference number starts with CF- and is printed on your submission confirmation.</p>
        </form>

        {errorMessage && <p className="tracking-alert" role="alert">{errorMessage}</p>}
        {isLoading && <p className="tracking-loading" role="status"><span className="loading-spinner" /> Looking up your complaint…</p>}

        {complaint && (
          <section className="tracking-result" aria-labelledby="tracking-result-title" aria-live="polite">
            <div className="tracking-result-header">
              <div><p className="eyebrow">Complaint details</p><h2 id="tracking-result-title">{complaint.title}</h2></div>
              <span className="current-status-badge"><span className="status-dot" />{complaint.currentStatus}</span>
            </div>
            <p className="tracking-reference">Reference <strong>{complaint.reference}</strong></p>

            <dl className="complaint-facts">
              <div><dt>Issue category</dt><dd>{complaint.category}</dd></div>
              <div><dt>Location</dt><dd>{complaint.location}</dd></div>
              <div><dt>Submitted on</dt><dd>{formatDate(complaint.submittedAt)}</dd></div>
            </dl>

            <div className="timeline-section">
              <div className="timeline-heading"><div><p className="eyebrow">Progress</p><h3>Status timeline</h3></div><span>{complaint.currentStatus}</span></div>
              <ol className="status-timeline">
                {complaint.timeline.map((milestone) => (
                  <li className={`timeline-step${milestone.reached ? ' is-reached' : ''}${milestone.current ? ' is-current' : ''}`} key={milestone.stage}>
                    <span className="timeline-marker" aria-hidden="true">{milestone.reached && !milestone.current ? '✓' : ''}</span>
                    <div className="timeline-step-copy">
                      <strong>{milestone.label}</strong>
                      {milestone.current && <span className="timeline-now">Current status</span>}
                    </div>
                    {milestone.reachedAt && <time dateTime={milestone.reachedAt}>{formatDate(milestone.reachedAt)}</time>}
                  </li>
                ))}
              </ol>
            </div>
            <p className="privacy-footnote"><span aria-hidden="true">🔒</span> For your privacy, complaint details are only shown with the correct reference number.</p>
          </section>
        )}
      </section>
      <footer>Built for communities, one fix at a time.</footer>
    </main>
  );
}

interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  role: 'administrator';
}

interface AdminSummary {
  totals: { total: number; submitted: number; inProgress: number; resolved: number };
  statuses: Array<{ status: string; count: number }>;
  categories: Array<{ category: string; count: number }>;
}

interface AdminComplaint {
  reference: string;
  title: string;
  category: string;
  location: string;
  submittedAt: string;
  currentStatus: string;
  departmentId: string | null;
  departmentName: string | null;
}

interface AdminDepartment {
  id: string;
  name: string;
}

interface AdminComplaintDetail extends AdminComplaint {
  description: string;
  imageName: string | null;
  imageUrl: string | null;
  timeline: Array<{
    id: string;
    actorName: string;
    previousStatus: string | null;
    newStatus: string | null;
    note: string;
    createdAt: string;
  }>;
}

function displayStatus(status: string): string {
  return status.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function adminRequest<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: {
      'X-CivicFix-Request': '1',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new Error(result.error || 'The administrator request could not be completed.');
  return result;
}

function AdminPage() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [complaints, setComplaints] = useState<AdminComplaint[]>([]);
  const [departments, setDepartments] = useState<AdminDepartment[]>([]);
  const [selectedComplaint, setSelectedComplaint] = useState<AdminComplaintDetail | null>(null);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedDepartmentId, setSelectedDepartmentId] = useState('');
  const [nextStatus, setNextStatus] = useState('submitted');
  const [resolutionNote, setResolutionNote] = useState('');
  const [assignmentMessage, setAssignmentMessage] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [isActionSubmitting, setIsActionSubmitting] = useState(false);

  async function refreshAdminData() {
    const [dashboard, complaintResult, departmentResult] = await Promise.all([
      adminRequest<AdminSummary>('/api/admin/summary'),
      adminRequest<{ complaints: AdminComplaint[] }>('/api/admin/complaints'),
      adminRequest<{ departments: AdminDepartment[] }>('/api/admin/departments'),
    ]);
    setSummary(dashboard);
    setComplaints(complaintResult.complaints);
    setDepartments(departmentResult.departments);
  }

  async function loadAdminDashboard() {
    setErrorMessage('');
    setIsLoading(true);
    try {
      const session = await adminRequest<{ user: AdminUser }>('/api/auth/me');
      setUser(session.user);
      await refreshAdminData();
    } catch (error) {
      if (error instanceof Error && error.message.includes('administrator account')) {
        setUser(null);
        setSummary(null);
        setComplaints([]);
        setDepartments([]);
        return;
      }
      if (error instanceof Error) {
        setErrorMessage(error.message);
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function refreshDashboardFromButton() {
    setErrorMessage('');
    try {
      await refreshAdminData();
      if (selectedComplaint) await openComplaint(selectedComplaint.reference);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Dashboard data could not be refreshed.');
    }
  }

  useEffect(() => {
    void loadAdminDashboard();
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);
    try {
      const result = await adminRequest<{ user: AdminUser }>('/api/auth/login', 'POST', { email, password });
      setUser(result.user);
      setPassword('');
      await refreshAdminData();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Sign-in failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function signOut() {
    setErrorMessage('');
    try {
      await adminRequest<void>('/api/auth/logout', 'POST', {});
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Sign-out failed.');
    } finally {
      setUser(null);
      setSummary(null);
      setComplaints([]);
      setDepartments([]);
      setSelectedComplaint(null);
    }
  }

  async function openComplaint(reference: string) {
    setErrorMessage('');
    setAssignmentMessage('');
    setSelectedComplaint(null);
    setIsDetailLoading(true);
    try {
      const result = await adminRequest<{ complaint: AdminComplaintDetail }>(
        `/api/admin/complaints/${encodeURIComponent(reference)}`,
      );
      setSelectedComplaint(result.complaint);
      setSelectedDepartmentId(result.complaint.departmentId ?? '');
      setNextStatus(result.complaint.currentStatus);
      setResolutionNote('');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Complaint details could not be loaded.');
    } finally {
      setIsDetailLoading(false);
    }
  }

  async function assignComplaint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedComplaint || !selectedDepartmentId) {
      setErrorMessage('Choose a department before saving the assignment.');
      return;
    }
    setErrorMessage('');
    setAssignmentMessage('');
    setIsActionSubmitting(true);
    const reference = selectedComplaint.reference;
    const departmentName = departments.find(({ id }) => id === selectedDepartmentId)?.name ?? 'the selected department';
    try {
      await adminRequest(`/api/admin/complaints/${encodeURIComponent(reference)}/assignment`, 'PUT', {
        departmentId: selectedDepartmentId,
      });
      setAssignmentMessage(`Assignment saved. This complaint is now routed to ${departmentName}.`);

      try {
        const [detailResult] = await Promise.all([
          adminRequest<{ complaint: AdminComplaintDetail }>(`/api/admin/complaints/${encodeURIComponent(reference)}`),
          refreshAdminData(),
        ]);
        setSelectedComplaint(detailResult.complaint);
        setSelectedDepartmentId(detailResult.complaint.departmentId ?? '');
      } catch {
        setErrorMessage('The assignment was saved, but the refreshed complaint details could not be loaded. Use Refresh data to reload.');
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'The complaint could not be assigned.');
    } finally {
      setIsActionSubmitting(false);
    }
  }

  async function updateComplaintStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedComplaint) return;
    setErrorMessage('');
    setIsActionSubmitting(true);
    try {
      await adminRequest(`/api/admin/complaints/${encodeURIComponent(selectedComplaint.reference)}/status`, 'PUT', {
        status: nextStatus,
        note: resolutionNote,
      });
      await Promise.all([openComplaint(selectedComplaint.reference), refreshAdminData()]);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'The complaint status could not be updated.');
    } finally {
      setIsActionSubmitting(false);
    }
  }

  const visibleComplaints = complaints.filter((complaint) => {
    const matchesStatus = statusFilter === 'all' || complaint.currentStatus === statusFilter;
    const search = searchText.trim().toLowerCase();
    const matchesSearch = !search || [complaint.reference, complaint.title, complaint.category, complaint.location]
      .some((value) => value.toLowerCase().includes(search));
    return matchesStatus && matchesSearch;
  });

  return (
    <main className="page-shell admin-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="CivicFix home">
          <span className="brand-mark" aria-hidden="true">C</span>
          CivicFix <span className="admin-brand-label">Admin</span>
        </a>
        <nav className="header-links" aria-label="Admin navigation">
          <a className="nav-track" href="/">Public site</a>
          {user && <button className="text-button" type="button" onClick={signOut}>Sign out</button>}
        </nav>
      </header>

      <section className="admin-content" aria-labelledby="admin-title">
        {isLoading ? (
          <p className="tracking-loading" role="status"><span className="loading-spinner" /> Checking administrator session…</p>
        ) : user ? (
          <>
            <div className="admin-heading-row">
              <div><p className="eyebrow">CivicFix operations</p><h1 id="admin-title">Admin <span>dashboard.</span></h1><p className="intro">Welcome back, {user.fullName}. Here’s a summary of community reports.</p></div>
              <button className="secondary-button" type="button" onClick={() => void refreshDashboardFromButton()}>Refresh data</button>
            </div>
            {errorMessage && <p className="tracking-alert" role="alert">{errorMessage}</p>}
            {summary && (
              <>
                <div className="admin-stat-grid">
                  <article className="admin-stat-card"><span>Total complaints</span><strong>{summary.totals.total}</strong><small>All reports received</small></article>
                  <article className="admin-stat-card"><span>New submissions</span><strong>{summary.totals.submitted}</strong><small>Awaiting review</small></article>
                  <article className="admin-stat-card"><span>In progress</span><strong>{summary.totals.inProgress}</strong><small>Assigned or being addressed</small></article>
                  <article className="admin-stat-card"><span>Resolved</span><strong>{summary.totals.resolved}</strong><small>Successfully completed</small></article>
                </div>
                <div className="admin-breakdown-grid">
                  <section className="admin-panel" aria-labelledby="status-breakdown-title"><p className="eyebrow">Overview</p><h2 id="status-breakdown-title">By status</h2><ul className="admin-breakdown-list">{summary.statuses.map(({ status, count }) => <li key={status}><span>{status.replaceAll('_', ' ')}</span><strong>{count}</strong></li>)}</ul></section>
                  <section className="admin-panel" aria-labelledby="category-breakdown-title"><p className="eyebrow">Community issues</p><h2 id="category-breakdown-title">By category</h2><ul className="admin-breakdown-list">{summary.categories.map(({ category, count }) => <li key={category}><span>{category}</span><strong>{count}</strong></li>)}</ul></section>
                </div>
                <section className="admin-management" aria-labelledby="complaint-management-title">
                  <div className="admin-section-heading">
                    <div><p className="eyebrow">Review and action</p><h2 id="complaint-management-title">Complaint management</h2><p>Review incoming reports, assign a department, and keep residents informed.</p></div>
                    <span className="admin-result-count">{visibleComplaints.length} shown</span>
                  </div>
                  <div className="admin-list-tools">
                    <label className="sr-only" htmlFor="complaint-search">Search complaints</label>
                    <input id="complaint-search" type="search" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search reference, title, category or location" />
                    <label className="sr-only" htmlFor="complaint-status-filter">Filter by status</label>
                    <select id="complaint-status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                      <option value="all">All statuses</option>
                      <option value="submitted">Submitted</option>
                      <option value="in_progress">In progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="rejected">Rejected</option>
                      <option value="pending">Pending (legacy)</option>
                      <option value="assigned">Assigned (legacy)</option>
                    </select>
                  </div>
                  <div className="admin-table-wrap">
                    <table className="admin-complaint-table">
                      <thead><tr><th>Reference</th><th>Complaint</th><th>Category</th><th>Location</th><th>Submitted</th><th>Status</th><th>Department</th><th><span className="sr-only">Review action</span></th></tr></thead>
                      <tbody>
                        {visibleComplaints.map((complaint) => (
                          <tr key={complaint.reference}>
                            <td data-label="Reference"><strong>{complaint.reference}</strong></td>
                            <td data-label="Complaint">{complaint.title}</td>
                            <td data-label="Category">{complaint.category}</td>
                            <td data-label="Location">{complaint.location}</td>
                            <td data-label="Submitted">{formatDate(complaint.submittedAt)}</td>
                            <td data-label="Status"><span className={`admin-status-pill status-${complaint.currentStatus}`}>{displayStatus(complaint.currentStatus)}</span></td>
                            <td data-label="Department">{complaint.departmentName ?? 'Not assigned'}</td>
                            <td><button className="admin-review-button" type="button" onClick={() => void openComplaint(complaint.reference)}>Review</button></td>
                          </tr>
                        ))}
                        {visibleComplaints.length === 0 && <tr><td className="admin-empty-state" colSpan={8}>No complaints match these filters.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                  <p className="admin-list-footnote">Showing up to 200 most recent complaints. Search and status filters apply to this list.</p>
                </section>
                {isDetailLoading && <p className="tracking-loading" role="status"><span className="loading-spinner" /> Loading complaint details…</p>}
                {selectedComplaint && !isDetailLoading && (
                  <section className="admin-detail-panel" aria-labelledby="complaint-detail-title">
                    <div className="admin-detail-heading"><div><p className="eyebrow">Complaint review</p><h2 id="complaint-detail-title">{selectedComplaint.title}</h2><p className="tracking-reference">Reference <strong>{selectedComplaint.reference}</strong></p></div><button className="text-button" type="button" onClick={() => setSelectedComplaint(null)}>Close details</button></div>
                    <dl className="complaint-facts admin-detail-facts">
                      <div><dt>Category</dt><dd>{selectedComplaint.category}</dd></div>
                      <div><dt>Location</dt><dd>{selectedComplaint.location}</dd></div>
                      <div><dt>Submitted</dt><dd>{formatDate(selectedComplaint.submittedAt)}</dd></div>
                      <div><dt>Current status</dt><dd>{displayStatus(selectedComplaint.currentStatus)}</dd></div>
                      <div><dt>Assigned department</dt><dd>{selectedComplaint.departmentName ?? 'Not assigned'}</dd></div>
                    </dl>
                    <div className="admin-description"><h3>Description</h3><p>{selectedComplaint.description}</p></div>
                    {selectedComplaint.imageUrl && <figure className="admin-complaint-image"><img src={selectedComplaint.imageUrl} alt={`Uploaded evidence for ${selectedComplaint.reference}`} /><figcaption>{selectedComplaint.imageName}</figcaption></figure>}
                    <div className="admin-action-grid">
                      <form className="admin-action-card" onSubmit={assignComplaint}>
                        <p className="eyebrow">Routing</p><h3>Assign department</h3>
                        <label className="field-label" htmlFor="complaint-department">Department</label>
                        <select id="complaint-department" value={selectedDepartmentId} onChange={(event) => { setSelectedDepartmentId(event.target.value); setAssignmentMessage(''); }} required>
                          <option value="">Choose a department</option>
                          {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
                        </select>
                        {departments.length === 0 && <p className="field-hint">No active departments are available to assign.</p>}
                        <button className="secondary-button" type="submit" disabled={isActionSubmitting || !departments.length}>{isActionSubmitting ? 'Saving…' : 'Save assignment'}</button>
                        {assignmentMessage && <p className="field-hint" role="status">{assignmentMessage}</p>}
                      </form>
                      <form className="admin-action-card" onSubmit={updateComplaintStatus}>
                        <p className="eyebrow">Progress</p><h3>Update status</h3>
                        <label className="field-label" htmlFor="complaint-next-status">New status</label>
                        <select id="complaint-next-status" value={nextStatus} onChange={(event) => setNextStatus(event.target.value)} required>
                          <option value="submitted">Submitted</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="rejected">Rejected</option>
                        </select>
                        <label className="field-label" htmlFor="complaint-resolution-note">Update note <span className="optional-label">(optional)</span></label>
                        <textarea id="complaint-resolution-note" value={resolutionNote} onChange={(event) => setResolutionNote(event.target.value)} maxLength={2_000} placeholder="Share a resolution or review note…" />
                        <button className="submit-button" type="submit" disabled={isActionSubmitting}>{isActionSubmitting ? 'Saving…' : 'Save status update'} <span aria-hidden="true">→</span></button>
                      </form>
                    </div>
                    <div className="admin-history"><p className="eyebrow">Audit trail</p><h3>Complaint timeline</h3>
                      {selectedComplaint.timeline.length ? <ol className="admin-history-list">{selectedComplaint.timeline.map((update) => <li key={update.id}><div className="admin-history-meta"><strong>{update.newStatus ? `Status: ${displayStatus(update.newStatus)}` : 'Note added'}</strong><time dateTime={update.createdAt}>{formatDate(update.createdAt)}</time></div>{update.previousStatus && <p className="admin-history-transition">Changed from {displayStatus(update.previousStatus)}</p>}{update.note && <p className="admin-history-note">{update.note}</p>}<small>Recorded by {update.actorName}</small></li>)}</ol> : <p className="admin-empty-state">No administrator updates have been recorded yet.</p>}
                    </div>
                  </section>
                )}
              </>
            )}
          </>
        ) : (
          <div className="admin-login-card">
            <div className="admin-login-intro"><span className="privacy-icon" aria-hidden="true">✓</span><p className="eyebrow">Authorized access only</p><h1 id="admin-title">Administrator <span>sign in.</span></h1><p>Sign in using the administrator account created for CivicFix.</p></div>
            {errorMessage && <p className="form-alert" role="alert">{errorMessage}</p>}
            <form className="admin-login-form" onSubmit={signIn}>
              <label className="field-label" htmlFor="admin-email">Email address</label>
              <input id="admin-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" maxLength={254} required />
              <label className="field-label" htmlFor="admin-password">Password</label>
              <input id="admin-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" maxLength={1024} required />
              <button className="submit-button" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Signing in…' : 'Sign in securely'} <span aria-hidden="true">→</span></button>
            </form>
            <p className="admin-login-footnote">Administrator accounts are created by the server operator, not through public registration.</p>
          </div>
        )}
      </section>
      <footer>Built for communities, one fix at a time.</footer>
    </main>
  );
}

function App() {
  if (window.location.pathname === '/report') return <ComplaintPage />;
  if (window.location.pathname === '/track') return <TrackingPage />;
  if (window.location.pathname === '/admin' || window.location.pathname === '/admin/login') return <AdminPage />;
  return <HomePage />;
}

export default App;
