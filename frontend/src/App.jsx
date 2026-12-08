import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  HeartPulse,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  SkipForward,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import api from './api';

const fmt = (value) =>
  value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
const statusLabel = (s) =>
  ({ waiting: 'Waiting', serving: 'Now serving', completed: 'Completed', skipped: 'Skipped' })[s] ||
  s;
function App() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('cqs_user'));
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(localStorage.getItem('cqs_token'));
  const [page, setPage] = useState('Overview');
  const [stats, setStats] = useState({ total: 0, waiting: 0, serving: 0, completed: 0 });
  const [patients, setPatients] = useState([]);
  const [current, setCurrent] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [login, setLogin] = useState({ username: 'admin', password: '' });
  const [patientForm, setPatientForm] = useState({
    fullname: '',
    contact: '',
    age: '',
    address: '',
    weight: '',
    bpRate: '',
  });
  const [showForm, setShowForm] = useState(false);
  const [showEmergencyForm, setShowEmergencyForm] = useState(false);
  const [emergencyForm, setEmergencyForm] = useState({
    identityUnknown: true,
    fullname: '',
    age: '',
    contact: '',
    arrivalMode: 'Ambulance',
    companionStatus: 'No companion available',
    reportedCondition: 'Severe injury',
    priority: '',
    triageNotes: '',
  });
  const [mobileNav, setMobileNav] = useState(false);
  const [monitor, setMonitor] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      // Load patients first: this request clears earlier days from the queue.
      const list = await api.get('/patients');
      const [dash, serving] = await Promise.all([
        api.get('/dashboard'),
        api.get('/queue/current'),
      ]);
      setStats(dash.data.stats);
      setPatients(list.data.patients);
      setCurrent(serving.data.patient);
    } catch (e) {
      if (e.response?.status === 401) logout();
      else setNotice(e.response?.data?.message || 'Could not load clinic data.');
    }
  }, [token]);
  useEffect(() => {
    if (token) load();
  }, [token, load]);
  useEffect(() => {
    if (!token) return;
    const id = setInterval(load, 10000);
    return () => clearInterval(id);
  }, [token, load]);

  function logout() {
    localStorage.removeItem('cqs_token');
    localStorage.removeItem('cqs_user');
    setToken(null);
    setUser(null);
  }
  async function doLogin(e) {
    e.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const { data } = await api.post('/auth/login', login);
      localStorage.setItem('cqs_token', data.token);
      localStorage.setItem('cqs_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
    } catch (e) {
      setNotice(e.response?.data?.message || 'Login failed. Is the backend running?');
    } finally {
      setBusy(false);
    }
  }
  async function addPatient(e) {
    e.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const { data } = await api.post('/patients', {
        ...patientForm,
        age: Number(patientForm.age),
        weight: Number(patientForm.weight || 0),
      });
      setNotice(data.message);
      setPatientForm({ fullname: '', contact: '', age: '', address: '', weight: '', bpRate: '' });
      setShowForm(false);
      setPage('Patients');
      await load();
    } catch (e) {
      setNotice(e.response?.data?.message || 'Unable to add patient.');
    } finally {
      setBusy(false);
    }
  }
  async function addEmergencyPatient(e) {
    e.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const payload = {
        ...emergencyForm,
        fullname: emergencyForm.identityUnknown ? '' : emergencyForm.fullname.trim(),
        age: emergencyForm.age === '' ? null : Number(emergencyForm.age),
        contact: emergencyForm.contact.trim(),
      };
      const { data } = await api.post('/patients/emergency', payload);
      setNotice(data.message);
      setEmergencyForm({
        identityUnknown: true,
        fullname: '',
        age: '',
        contact: '',
        arrivalMode: 'Ambulance',
        companionStatus: 'No companion available',
        reportedCondition: 'Severe injury',
        priority: '',
        triageNotes: '',
      });
      setShowEmergencyForm(false);
      setPage('Patients');
      await load();
    } catch (e) {
      setNotice(e.response?.data?.message || 'Unable to create emergency record.');
    } finally {
      setBusy(false);
    }
  }
  async function queueNext() {
    setBusy(true);
    setNotice('');
    try {
      const { data } = await api.post('/queue/next');
      setNotice(data.message);
      await load();
    } catch (e) {
      setNotice(e.response?.data?.message || 'Queue action failed.');
    } finally {
      setBusy(false);
    }
  }
  async function patientAction(id, action) {
    try {
      const { data } = await api.post(`/queue/${id}/${action}`);
      setNotice(data.message);
      await load();
    } catch (e) {
      setNotice(e.response?.data?.message || 'Action failed.');
    }
  }
  async function deletePatient(id) {
    if (!window.confirm('Delete this patient record?')) return;
    try {
      const { data } = await api.delete(`/patients/${id}`);
      setNotice(data.message);
      await load();
    } catch (e) {
      setNotice(e.response?.data?.message || 'Delete failed.');
    }
  }
  const visiblePatients = useMemo(
    () =>
      patients.filter((p) => {
        const matchesFilter = filter === 'all' || p.status === filter;
        const q = search.toLowerCase();
        return (
          matchesFilter &&
          (!q ||
            p.fullname.toLowerCase().includes(q) ||
            p.queueNo.toLowerCase().includes(q) ||
            p.contact.includes(q))
        );
      }),
    [patients, filter, search],
  );
  const waiting = patients
    .filter((p) => p.status === 'waiting')
    .sort(
      (a, b) =>
        (b.priorityScore || 0) - (a.priorityScore || 0) ||
        new Date(a.createdAt) - new Date(b.createdAt),
    );
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  if (monitor)
    return (
      <div className="monitor-page">
        <button className="btn btn-light monitor-exit" onClick={() => setMonitor(false)}>
          Back to app
        </button>
        <div className="monitor-brand">
          <HeartPulse size={25} /> CAREFLOW CLINIC
        </div>
        <p className="eyebrow">LIVE QUEUE DISPLAY</p>
        <h1>Now serving</h1>
        <div className="monitor-token">{current?.queueNo || '----'}</div>
        <h2>{current?.fullname || 'Waiting for next patient'}</h2>
        <p className="monitor-hint">
          {current
            ? 'Please proceed to the front desk.'
            : 'The next patient will appear here when called.'}
        </p>
        <div className="monitor-bottom">Patient privacy matters · Please keep your token ready</div>
      </div>
    );

  if (!token)
    return (
      <div className="login-shell">
        <div className="login-art">
          <div className="brand">
            <span className="brand-mark">
              <HeartPulse />
            </span>{' '}
            CareFlow
          </div>
          <div className="login-message">
            <span className="eyebrow">CLINIC QUEUING SYSTEM</span>
            <h1>
              Less waiting.
              <br />
              More caring.
            </h1>
            <p>A calmer, clearer way to manage patient flow — from check-in to consultation.</p>
            <div className="login-mini">
              <div className="mini-icon">
                <Users />
              </div>
              <div>
                <b>One queue, one clear flow</b>
                <small>FIFO + emergency priority queue</small>
              </div>
            </div>
          </div>
          <div className="art-orb orb-one" />
          <div className="art-orb orb-two" />
        </div>
        <div className="login-panel">
          <form className="login-form" onSubmit={doLogin}>
            <div className="mobile-brand">
              <HeartPulse /> CareFlow
            </div>
            <span className="eyebrow">WELCOME BACK</span>
            <h2>Sign in to your workspace</h2>
            <p className="muted">Enter your clinic account details to continue.</p>
            {notice && <div className="alert alert-warning py-2">{notice}</div>}
            <label className="form-label">Username</label>
            <input
              className="form-control form-control-lg"
              value={login.username}
              onChange={(e) => setLogin({ ...login, username: e.target.value })}
              required
              autoComplete="username"
            />
            <label className="form-label mt-3">Password</label>
            <input
              className="form-control form-control-lg"
              type="password"
              value={login.password}
              onChange={(e) => setLogin({ ...login, password: e.target.value })}
              required
              autoComplete="current-password"
            />
            <button className="btn btn-dark btn-lg w-100 mt-4" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'} <ChevronRight size={18} />
            </button>
            <p className="login-foot">
              <ShieldCheck size={15} /> Secure staff access
            </p>
          </form>
        </div>
      </div>
    );

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'show' : ''}`}>
        <div className="brand">
          <span className="brand-mark">
            <HeartPulse />
          </span>
          <span>
            CareFlow<small>CLINIC WORKSPACE</small>
          </span>
          <button className="nav-close" onClick={() => setMobileNav(false)}>
            <X />
          </button>
        </div>
        <div className="side-label">WORKSPACE</div>
        <nav>
          {[
            { name: 'Overview', icon: Activity },
            { name: 'Patients', icon: Users },
            { name: 'Queue management', icon: ClipboardList },
          ].map((item) => (
            <button
              key={item.name}
              className={`nav-item ${page === item.name ? 'active' : ''}`}
              onClick={() => {
                setPage(item.name);
                setMobileNav(false);
              }}
            >
              <item.icon size={18} />
              {item.name}
              {page === item.name && <span className="active-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-help">
          <div className="help-icon">
            <Stethoscope size={18} />
          </div>
          <b>Care starts here.</b>
          <p>Keep the queue moving and give every patient a better visit.</p>
          <button onClick={() => setMonitor(true)}>
            Open queue display <ChevronRight size={15} />
          </button>
        </div>
        <div className="user-mini">
          <div className="avatar">
            {(user?.fullname || 'A')
              .split(' ')
              .map((s) => s[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div className="user-mini-text">
            <b>{user?.fullname || 'Clinic staff'}</b>
            <small>{user?.role || 'staff'}</small>
          </div>
          <button title="Sign out" onClick={logout}>
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      {mobileNav && <div className="nav-scrim" onClick={() => setMobileNav(false)} />}
      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileNav(true)}>
            <Menu />
          </button>
          <div className="crumb">
            Clinic workspace <ChevronRight size={14} />
            <b>{page}</b>
          </div>
          <div className="top-actions">
            <span className="live-pill">
              <span /> System live
            </span>
            <button className="icon-btn" title="Queue display" onClick={() => setMonitor(true)}>
              <BellRing size={18} />
            </button>
            <div className="top-avatar">{(user?.fullname || 'A')[0].toUpperCase()}</div>
          </div>
        </header>
        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">{today}</div>
              <h1>
                {page === 'Overview'
                  ? 'Good day, ' + (user?.fullname || 'there').split(' ')[0] + '.'
                  : page}
              </h1>
              <p>
                {page === 'Overview'
                  ? 'Here’s what’s happening at your clinic today.'
                  : page === 'Patients'
                    ? 'Manage patient details and keep every visit organized.'
                    : 'Staff-assessed emergency priority first; FIFO order for equal priorities.'}
              </p>
            </div>
            <div className="heading-actions">
              <button
                className="btn btn-danger emergency-add-btn"
                onClick={() => setShowEmergencyForm(true)}
              >
                <AlertTriangle size={17} /> Register emergency
              </button>
              <button className="btn btn-dark add-btn" onClick={() => setShowForm(true)}>
                <Plus size={17} /> Add patient
              </button>
            </div>
          </div>
          {notice && (
            <div className="alert alert-info alert-dismissible py-2 notice">
              {notice}
              <button className="btn-close" onClick={() => setNotice('')} />
            </div>
          )}
          {page === 'Overview' && (
            <>
              <div className="stat-grid">
                {[
                  {
                    label: 'Patients today',
                    value: stats.total,
                    sub: 'Registered today',
                    icon: Users,
                    tone: 'sage',
                  },
                  {
                    label: 'Waiting in queue',
                    value: stats.waiting,
                    sub: 'Awaiting consultation',
                    icon: Clock3,
                    tone: 'amber',
                  },
                  {
                    label: 'Now serving',
                    value: stats.serving,
                    sub: 'At the front desk',
                    icon: Activity,
                    tone: 'blue',
                  },
                  {
                    label: 'Completed visits',
                    value: stats.completed,
                    sub: 'Finished today',
                    icon: CheckCircle2,
                    tone: 'violet',
                  },
                ].map((s) => (
                  <div className="stat-card" key={s.label}>
                    <div className={`stat-icon ${s.tone}`}>
                      <s.icon size={20} />
                    </div>
                    <div className="stat-label">{s.label}</div>
                    <div className="stat-value">{s.value}</div>
                    <div className="stat-sub">{s.sub}</div>
                  </div>
                ))}
              </div>
              <div className="dashboard-grid">
                <section className="panel serving-panel">
                  <div className="panel-head">
                    <div>
                      <span className="eyebrow">CURRENT PATIENT</span>
                      <h3>Now serving</h3>
                    </div>
                    <span className="live-pill">
                      <span /> Live
                    </span>
                  </div>
                  {current ? (
                    <div className="serving-body">
                      <div className="serving-number">
                        <small>TOKEN NUMBER</small>
                        <strong>{current.queueNo}</strong>
                      </div>
                      <div className="serving-info">
                        <h4>{current.fullname}</h4>
                        <p>
                          {current.age == null ? 'Age unknown' : `${current.age} years`} ·{' '}
                          {current.contact || 'Contact unavailable'}
                        </p>
                        <span className="status status-serving">In consultation</span>
                        {current.isEmergency && (
                          <span className={`priority-label priority-${current.priority} ms-2`}>
                            {current.priority.toUpperCase()} PRIORITY
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="empty-serving">
                      <div className="empty-icon">
                        <Stethoscope />
                      </div>
                      <b>No patient is being served</b>
                      <p>Call the next patient when you're ready.</p>
                    </div>
                  )}
                  <div className="serving-footer">
                    <span>
                      <Clock3 size={15} />{' '}
                      {current ? `Called at ${fmt(current.calledAt)}` : 'Queue is ready'}
                    </span>
                    <button className="btn btn-dark" onClick={queueNext} disabled={busy}>
                      {busy ? 'Please wait…' : 'Call next patient'} <ChevronRight size={16} />
                    </button>
                  </div>
                </section>
                <section className="panel queue-panel">
                  <div className="panel-head">
                    <div>
                      <span className="eyebrow">UP NEXT</span>
                      <h3>
                        Waiting queue <span className="count-badge">{waiting.length}</span>
                      </h3>
                    </div>
                    <button className="text-button" onClick={() => setPage('Queue management')}>
                      View queue <ChevronRight size={15} />
                    </button>
                  </div>
                  {waiting.length === 0 ? (
                    <div className="empty-queue">No patients waiting right now.</div>
                  ) : (
                    <div className="queue-list">
                      {waiting.slice(0, 5).map((p, i) => (
                        <div className="queue-row" key={p._id}>
                          <div className="queue-pos">{String(i + 1).padStart(2, '0')}</div>
                          <div className="patient-initial">{p.fullname[0]?.toUpperCase()}</div>
                          <div className="queue-person">
                            <b>{p.fullname}</b>
                            <small>
                              Token {p.queueNo} · {p.age == null ? 'Age unknown' : `${p.age} years`}
                              {p.isEmergency ? ` · ${p.priority.toUpperCase()} PRIORITY` : ''}
                            </small>
                          </div>
                          <span className="status status-waiting">Waiting</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="queue-foot">
                    Priority queue · Staff-assessed emergencies first; FIFO within the same priority
                  </div>
                </section>
              </div>
              <section className="panel recent-panel">
                <div className="panel-head">
                  <div>
                    <span className="eyebrow">LATEST ACTIVITY</span>
                    <h3>Recently registered</h3>
                  </div>
                  <button className="text-button" onClick={() => setPage('Patients')}>
                    All patients <ChevronRight size={15} />
                  </button>
                </div>
                <PatientTable
                  patients={patients.slice(0, 5)}
                  onAction={patientAction}
                  onDelete={deletePatient}
                />
              </section>
            </>
          )}
          {page === 'Patients' && (
            <section className="panel table-panel">
              <div className="table-tools">
                <div className="search-box">
                  <Search size={17} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, token or contact…"
                  />
                </div>
                <select
                  className="form-select status-filter"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  <option value="waiting">Waiting</option>
                  <option value="serving">Now serving</option>
                  <option value="completed">Completed</option>
                  <option value="skipped">Skipped</option>
                </select>
              </div>
              <PatientTable
                patients={visiblePatients}
                onAction={patientAction}
                onDelete={deletePatient}
              />
              <div className="table-summary">
                Showing {visiblePatients.length} patient record
                {visiblePatients.length !== 1 ? 's' : ''}
              </div>
            </section>
          )}
          {page === 'Queue management' && (
            <div className="queue-management">
              <section className="panel queue-current">
                <div className="panel-head">
                  <div>
                    <span className="eyebrow">PRIORITY QUEUE · DEQUEUE</span>
                    <h3>Current patient</h3>
                  </div>
                  <Activity color="#4c8b70" />
                </div>
                {current ? (
                  <>
                    <div className="current-token">{current.queueNo}</div>
                    <h4>{current.fullname}</h4>
                    {current.isEmergency && (
                      <div className="current-priority">
                        <span className={`priority-label priority-${current.priority}`}>
                          {current.priority.toUpperCase()} PRIORITY
                        </span>
                      </div>
                    )}
                    <p className="muted">
                      {current.age == null ? 'Age unknown' : `${current.age} years`} ·{' '}
                      {current.contact || 'Contact unavailable'}
                    </p>
                    <button
                      className="btn btn-dark w-100"
                      onClick={() => patientAction(current._id, 'complete')}
                    >
                      {' '}
                      <CheckCircle2 size={17} /> Mark consultation complete
                    </button>
                  </>
                ) : (
                  <div className="empty-serving">
                    <p>No patient currently serving.</p>
                  </div>
                )}
                <button
                  className="btn btn-outline-dark w-100 mt-2"
                  onClick={queueNext}
                  disabled={busy}
                >
                  <SkipForward size={17} /> Call next patient
                </button>
              </section>
              <section className="panel queue-panel">
                <div className="panel-head">
                  <div>
                    <span className="eyebrow">WAITING · PRIORITY ORDER</span>
                    <h3>
                      Patients waiting <span className="count-badge">{waiting.length}</span>
                    </h3>
                  </div>
                </div>
                {waiting.length === 0 ? (
                  <div className="empty-queue">
                    The queue is empty. Add a patient to get started.
                  </div>
                ) : (
                  <div className="queue-list">
                    {waiting.map((p, i) => (
                      <div className="queue-row" key={p._id}>
                        <div className="queue-pos">{i + 1}</div>
                        <div className="patient-initial">{p.fullname[0]?.toUpperCase()}</div>
                        <div className="queue-person">
                          <b>{p.fullname}</b>
                          <small>
                            Token {p.queueNo} · {p.contact || 'Contact unavailable'}
                          </small>
                          {p.isEmergency && (
                            <span className={`priority-label priority-${p.priority}`}>
                              {p.priority.toUpperCase()} PRIORITY
                            </span>
                          )}
                        </div>
                        {!p.isEmergency && (
                          <button
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => patientAction(p._id, 'skip')}
                          >
                            Skip
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                <div className="queue-foot">
                  Higher staff-assigned priority is called first; ties follow FIFO order.
                </div>
              </section>
            </div>
          )}
          <footer className="app-footer">
            <span>CareFlow Clinic Queuing System</span>
            <span>
              Built with React · Express · MongoDB <i>•</i> DSA FIFO + Priority Queue
            </span>
          </footer>
        </div>
      </main>
      {showEmergencyForm && (
        <div
          className="modal-backdrop-custom"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowEmergencyForm(false);
          }}
        >
          <div className="patient-modal emergency-modal">
            <div className="modal-title">
              <div>
                <span className="eyebrow text-danger">QUICK EMERGENCY INTAKE</span>
                <h3>
                  <AlertTriangle size={22} className="me-2 text-danger" />
                  Register emergency patient
                </h3>
                <p>
                  Save the essential details first. Unknown identity, age, and contact are allowed.
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowEmergencyForm(false)}
                aria-label="Close emergency form"
              >
                <X />
              </button>
            </div>
            <div className="alert alert-danger py-2">
              <b>Emergency care comes first.</b> Do not delay immediate care to complete this form.
              Priority must be assigned by authorized clinical staff.
            </div>
            <form onSubmit={addEmergencyPatient}>
              <div className="row g-3">
                <div className="col-12">
                  <div className="form-check form-switch mb-2">
                    <input
                      id="identityUnknown"
                      className="form-check-input"
                      type="checkbox"
                      checked={emergencyForm.identityUnknown}
                      onChange={(e) =>
                        setEmergencyForm({
                          ...emergencyForm,
                          identityUnknown: e.target.checked,
                          fullname: '',
                        })
                      }
                    />
                    <label className="form-check-label" htmlFor="identityUnknown">
                      Patient identity is unknown / patient cannot provide details
                    </label>
                  </div>
                  <label className="form-label">
                    Patient name{' '}
                    {emergencyForm.identityUnknown ? '(will be saved as Unknown patient)' : '*'}
                  </label>
                  <input
                    className="form-control"
                    value={emergencyForm.fullname}
                    onChange={(e) =>
                      setEmergencyForm({ ...emergencyForm, fullname: e.target.value })
                    }
                    disabled={emergencyForm.identityUnknown}
                    required={!emergencyForm.identityUnknown}
                    placeholder="Enter name if known"
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Approximate age (optional)</label>
                  <input
                    type="number"
                    min="0"
                    max="120"
                    className="form-control"
                    value={emergencyForm.age}
                    onChange={(e) => setEmergencyForm({ ...emergencyForm, age: e.target.value })}
                    placeholder="Leave blank if unknown"
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Contact number (optional)</label>
                  <input
                    className="form-control"
                    value={emergencyForm.contact}
                    onChange={(e) =>
                      setEmergencyForm({ ...emergencyForm, contact: e.target.value })
                    }
                    placeholder="Leave blank if unavailable"
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Arrival method</label>
                  <select
                    className="form-select"
                    value={emergencyForm.arrivalMode}
                    onChange={(e) =>
                      setEmergencyForm({ ...emergencyForm, arrivalMode: e.target.value })
                    }
                  >
                    <option>Ambulance</option>
                    <option>Brought by another person</option>
                    <option>Walk-in</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Companion / informant</label>
                  <select
                    className="form-select"
                    value={emergencyForm.companionStatus}
                    onChange={(e) =>
                      setEmergencyForm({ ...emergencyForm, companionStatus: e.target.value })
                    }
                  >
                    <option>No companion available</option>
                    <option>Companion available</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Reported condition</label>
                  <select
                    className="form-select"
                    value={emergencyForm.reportedCondition}
                    onChange={(e) =>
                      setEmergencyForm({ ...emergencyForm, reportedCondition: e.target.value })
                    }
                  >
                    <option>Severe injury</option>
                    <option>Unconscious / unable to respond</option>
                    <option>Breathing difficulty</option>
                    <option>Other emergency</option>
                    <option>Details not yet available</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Priority assigned by staff *</label>
                  <select
                    className="form-select"
                    value={emergencyForm.priority}
                    onChange={(e) =>
                      setEmergencyForm({ ...emergencyForm, priority: e.target.value })
                    }
                    required
                  >
                    <option value="">Select assessed priority</option>
                    <option value="critical">Critical — highest priority</option>
                    <option value="urgent">Urgent</option>
                    <option value="routine">Routine</option>
                  </select>
                </div>
                <div className="col-12">
                  <label className="form-label">Staff notes (optional)</label>
                  <textarea
                    className="form-control"
                    rows="2"
                    maxLength="1000"
                    value={emergencyForm.triageNotes}
                    onChange={(e) =>
                      setEmergencyForm({ ...emergencyForm, triageNotes: e.target.value })
                    }
                    placeholder="Only relevant observations; avoid delaying care"
                  />
                </div>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => setShowEmergencyForm(false)}
                >
                  Cancel
                </button>
                <button className="btn btn-danger" disabled={busy}>
                  {busy ? 'Saving…' : 'Create emergency record'} <ChevronRight size={16} />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showForm && (
        <div
          className="modal-backdrop-custom"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowForm(false);
          }}
        >
          <div className="patient-modal">
            <div className="modal-title">
              <div>
                <span className="eyebrow">PATIENT INTAKE</span>
                <h3>Add new patient</h3>
                <p>Register a patient and generate their queue token.</p>
              </div>
              <button className="icon-btn" onClick={() => setShowForm(false)}>
                <X />
              </button>
            </div>
            <form onSubmit={addPatient}>
              <div className="row g-3">
                <div className="col-12">
                  <label className="form-label">Full name *</label>
                  <input
                    className="form-control"
                    value={patientForm.fullname}
                    onChange={(e) => setPatientForm({ ...patientForm, fullname: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Contact number *</label>
                  <input
                    className="form-control"
                    value={patientForm.contact}
                    onChange={(e) => setPatientForm({ ...patientForm, contact: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Age *</label>
                  <input
                    type="number"
                    min="0"
                    max="120"
                    className="form-control"
                    value={patientForm.age}
                    onChange={(e) => setPatientForm({ ...patientForm, age: e.target.value })}
                    required
                  />
                </div>
                <div className="col-12">
                  <label className="form-label">Address</label>
                  <input
                    className="form-control"
                    value={patientForm.address}
                    onChange={(e) => setPatientForm({ ...patientForm, address: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Weight (kg)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    className="form-control"
                    value={patientForm.weight}
                    onChange={(e) => setPatientForm({ ...patientForm, weight: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Blood pressure</label>
                  <input
                    className="form-control"
                    placeholder="e.g. 120/80"
                    value={patientForm.bpRate}
                    onChange={(e) => setPatientForm({ ...patientForm, bpRate: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-light" onClick={() => setShowForm(false)}>
                  Cancel
                </button>
                <button className="btn btn-dark" disabled={busy}>
                  {busy ? 'Saving…' : 'Register patient'} <ChevronRight size={16} />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
function PatientTable({ patients, onAction, onDelete }) {
  if (!patients.length)
    return (
      <div className="table-empty">
        <div className="empty-icon">
          <Users />
        </div>
        <b>No patient records found</b>
        <p>New registrations will appear here.</p>
      </div>
    );
  return (
    <div className="table-responsive">
      <table className="table align-middle patient-table">
        <thead>
          <tr>
            <th>Patient</th>
            <th>Token</th>
            <th>Contact</th>
            <th>Registered</th>
            <th>Status</th>
            <th className="text-end">Actions</th>
          </tr>
        </thead>
        <tbody>
          {patients.map((p) => (
            <tr key={p._id}>
              <td>
                <div className="table-person">
                  <span className="patient-initial">{p.fullname[0]?.toUpperCase()}</span>
                  <span>
                    <b>{p.fullname}</b>
                    <small>
                      {p.age == null ? 'Age unknown' : `${p.age} years old`}
                      {p.isEmergency ? ' · Emergency' : ''}
                    </small>
                  </span>
                </div>
              </td>
              <td>
                <span className="token-chip">{p.queueNo}</span>
              </td>
              <td>{p.contact || 'Not available'}</td>
              <td>{fmt(p.createdAt)}</td>
              <td>
                <span className={`status status-${p.status}`}>{statusLabel(p.status)}</span>
                {p.isEmergency && (
                  <div className={`priority-label priority-${p.priority}`}>
                    {p.priority.toUpperCase()} PRIORITY
                  </div>
                )}
              </td>
              <td className="text-end">
                <div className="table-actions">
                  {p.status === 'waiting' && !p.isEmergency && (
                    <button title="Skip patient" onClick={() => onAction(p._id, 'skip')}>
                      <SkipForward size={15} />
                    </button>
                  )}
                  {p.status === 'serving' && (
                    <button
                      title="Complete consultation"
                      onClick={() => onAction(p._id, 'complete')}
                    >
                      <CheckCircle2 size={15} />
                    </button>
                  )}
                  <button title="Delete patient" onClick={() => onDelete(p._id)}>
                    <X size={15} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export default App;