import React, { useEffect, useMemo, useState } from 'react';
import {
  Check, CheckCheck, Circle, ClipboardList, Clock3, Filter, ListTodo,
  Plus, Search, Sparkles, Trash2, X, CalendarDays, Pencil, Menu
} from 'lucide-react';

const STORAGE_KEY = 'taskflow.tasks.v1';
const starterTasks = [
  { id: 1, title: 'Explore the TaskFlow dashboard', description: 'Get familiar with your task manager.', priority: 'Medium', dueDate: '', completed: false, createdAt: Date.now() },
  { id: 2, title: 'Plan this week\'s priorities', description: 'Choose the most important tasks to complete first.', priority: 'High', dueDate: '', completed: false, createdAt: Date.now() - 1000 },
  { id: 3, title: 'Take a short break', description: 'A little reset goes a long way.', priority: 'Low', dueDate: '', completed: true, createdAt: Date.now() - 2000 }
];

function readTasks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : starterTasks;
  } catch {
    return starterTasks;
  }
}

const todayString = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

function App() {
  const [tasks, setTasks] = useState(readTasks);
  const [filter, setFilter] = useState('All tasks');
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', priority: 'Medium', dueDate: '' });

  useEffect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)), [tasks]);

  const completed = tasks.filter(task => task.completed).length;
  const pending = tasks.length - completed;
  const today = todayString();
  const dueToday = tasks.filter(task => !task.completed && task.dueDate === today).length;

  const visibleTasks = useMemo(() => tasks
    .filter(task => {
      if (filter === 'Pending') return !task.completed;
      if (filter === 'Completed') return task.completed;
      if (filter === 'Due today') return !task.completed && task.dueDate === today;
      return true;
    })
    .filter(task => `${task.title} ${task.description}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => Number(a.completed) - Number(b.completed) || b.createdAt - a.createdAt),
  [tasks, filter, query, today]);

  const openNewTask = () => {
    setEditingId(null);
    setForm({ title: '', description: '', priority: 'Medium', dueDate: '' });
    setShowForm(true);
  };

  const openEditTask = task => {
    setEditingId(task.id);
    setForm({ title: task.title, description: task.description || '', priority: task.priority, dueDate: task.dueDate || '' });
    setShowForm(true);
  };

  const saveTask = event => {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) return;
    if (editingId !== null) {
      setTasks(current => current.map(task => task.id === editingId ? { ...task, ...form, title } : task));
    } else {
      setTasks(current => [{ id: Date.now(), ...form, title, completed: false, createdAt: Date.now() }, ...current]);
    }
    setShowForm(false);
  };

  const toggleTask = id => setTasks(current => current.map(task => task.id === id ? { ...task, completed: !task.completed } : task));
  const deleteTask = id => setTasks(current => current.filter(task => task.id !== id));

  const navItems = [
    { label: 'All tasks', icon: ListTodo, count: tasks.length },
    { label: 'Pending', icon: Circle, count: pending },
    { label: 'Completed', icon: CheckCheck, count: completed },
    { label: 'Due today', icon: CalendarDays, count: dueToday }
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        <div className="brand"><div className="brand-mark"><Check size={21} strokeWidth={3} /></div><span>taskflow</span></div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="nav-list" aria-label="Task filters">
          {navItems.map(({ label, icon: Icon, count }) => (
            <button key={label} className={`nav-item ${filter === label ? 'active' : ''}`} onClick={() => { setFilter(label); setMobileNav(false); }}>
              <Icon size={18} /><span>{label}</span><span className="nav-count">{count}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="tip-card"><div className="tip-icon"><Sparkles size={17} /></div><strong>Small steps add up.</strong><p>Focus on one task at a time. You’re making progress.</p></div>
          <div className="profile"><div className="avatar">Y</div><div><strong>My workspace</strong><span>Personal plan</span></div></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileNav(!mobileNav)}><Menu size={20} /></button>
          <div className="breadcrumb">Workspace <span>/</span> <strong>{filter}</strong></div>
          <div className="topbar-right"><span className="today-label"><Clock3 size={15} /> {new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span><div className="avatar small-avatar">Y</div></div>
        </header>

        <section className="content">
          <div className="page-heading">
            <div><div className="eyebrow">YOUR PERSONAL SPACE</div><h1>{filter === 'All tasks' ? 'Good things start here.' : filter}</h1><p className="subtitle">Keep your day clear and your priorities in focus.</p></div>
            <button className="primary-button" onClick={openNewTask}><Plus size={18} /> Add a task</button>
          </div>

          <div className="stats-grid">
            <div className="stat-card"><div className="stat-icon purple"><ClipboardList size={19} /></div><div><span>Total tasks</span><strong>{tasks.length}</strong></div><span className="stat-note">In your workspace</span></div>
            <div className="stat-card"><div className="stat-icon orange"><Circle size={19} /></div><div><span>Pending</span><strong>{pending}</strong></div><span className="stat-note">Ready when you are</span></div>
            <div className="stat-card"><div className="stat-icon green"><CheckCheck size={19} /></div><div><span>Completed</span><strong>{completed}</strong></div><span className="stat-note">One step at a time</span></div>
          </div>

          <section className="task-panel">
            <div className="panel-heading"><div><h2>Tasks</h2><p>You’ve got this. Make today count.</p></div><div className="task-tools"><label className="search-box"><Search size={17} /><input aria-label="Search tasks" placeholder="Search tasks..." value={query} onChange={e => setQuery(e.target.value)} />{query && <button aria-label="Clear search" onClick={() => setQuery('')}><X size={15} /></button>}</label><span className="filter-indicator"><Filter size={15} /> {filter}</span></div></div>
            <div className="task-list">
              {visibleTasks.length === 0 ? (
                <div className="empty-state"><div className="empty-icon"><ClipboardList size={25} /></div><h3>{query ? 'No matching tasks' : 'Nothing here yet'}</h3><p>{query ? 'Try another search term.' : 'Add a task and it will show up here.'}</p>{!query && <button className="text-button" onClick={openNewTask}><Plus size={16} /> Create your first task</button>}</div>
              ) : visibleTasks.map(task => (
                <article className={`task-row ${task.completed ? 'is-complete' : ''}`} key={task.id}>
                  <button className={`complete-button ${task.completed ? 'checked' : ''}`} aria-label={task.completed ? 'Mark as pending' : 'Mark as completed'} onClick={() => toggleTask(task.id)}>{task.completed && <Check size={15} strokeWidth={3} />}</button>
                  <div className="task-copy"><div className="task-title-line"><h3>{task.title}</h3><span className={`priority priority-${task.priority.toLowerCase()}`}>{task.priority}</span></div>{task.description && <p>{task.description}</p>}{task.dueDate && <span className={`due-date ${!task.completed && task.dueDate < today ? 'overdue' : ''}`}><CalendarDays size={13} /> {new Date(`${task.dueDate}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}{!task.completed && task.dueDate < today ? ' · Overdue' : ''}</span>}</div>
                  <div className="task-actions"><button className="icon-button" aria-label="Edit task" onClick={() => openEditTask(task)}><Pencil size={16} /></button><button className="icon-button delete-button" aria-label="Delete task" onClick={() => deleteTask(task.id)}><Trash2 size={16} /></button></div>
                </article>
              ))}
            </div>
            <div className="panel-footer"><span>Showing <strong>{visibleTasks.length}</strong> of <strong>{tasks.length}</strong> tasks</span><span>{completed} completed <span className="footer-dot">·</span> {pending} remaining</span></div>
          </section>
          <footer className="page-footer">Made for a more focused day <span>✦</span></footer>
        </section>
      </main>

      {showForm && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setShowForm(false); }}><section className="task-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><div><span className="eyebrow">TASK DETAILS</span><h2 id="modal-title">{editingId !== null ? 'Edit task' : 'Create a task'}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={() => setShowForm(false)}><X size={20} /></button></div><form onSubmit={saveTask}><label className="field-label">Task name <span>*</span><input autoFocus required maxLength={120} placeholder="What needs to get done?" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></label><label className="field-label">Description <span className="optional">Optional</span><textarea rows="3" maxLength={500} placeholder="Add a few details..." value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label><div className="form-row"><label className="field-label">Priority<select value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}><option>Low</option><option>Medium</option><option>High</option></select></label><label className="field-label">Due date<input type="date" value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })} /></label></div><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShowForm(false)}>Cancel</button><button type="submit" className="primary-button"><Plus size={17} /> {editingId !== null ? 'Save changes' : 'Create task'}</button></div></form></section></div>}
    </div>
  );
}

export default App;
