import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';

// ─── Constants ────────────────────────────────────────────────────────────────

const PRIORITIES = [
  { value: 'critical', label: 'Critical', color: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
  { value: 'high',     label: 'High',     color: '#f97316', bg: 'rgba(249,115,22,0.12)' },
  { value: 'medium',   label: 'Medium',   color: '#eab308', bg: 'rgba(234,179,8,0.12)'  },
  { value: 'low',      label: 'Low',      color: '#10b981', bg: 'rgba(16,185,129,0.12)' },
];

const STATUSES = [
  { value: 'not_started', label: 'Not Started', color: '#9ca3af', bg: 'rgba(156,163,175,0.12)' },
  { value: 'in_progress', label: 'In Progress', color: '#3b82f6', bg: 'rgba(59,130,246,0.12)'  },
  { value: 'waiting',     label: 'Waiting',     color: '#a78bfa', bg: 'rgba(167,139,250,0.12)' },
  { value: 'blocked',     label: 'Blocked',     color: '#ef4444', bg: 'rgba(239,68,68,0.12)'   },
  { value: 'completed',   label: 'Completed',   color: '#10b981', bg: 'rgba(16,185,129,0.12)'  },
  { value: 'cancelled',   label: 'Cancelled',   color: '#6b7280', bg: 'rgba(107,114,128,0.12)' },
];

const RECURRENCE_TYPES = [
  { value: 'none',     label: 'Does not repeat' },
  { value: 'daily',    label: 'Daily' },
  { value: 'weekly',   label: 'Weekly' },
  { value: 'biweekly', label: 'Every 2 weeks' },
  { value: 'monthly',  label: 'Monthly' },
  { value: 'yearly',   label: 'Yearly' },
  { value: 'custom',   label: 'Custom interval' },
];

const WEEKDAYS = [
  { value: 'mon', label: 'Mon' },
  { value: 'tue', label: 'Tue' },
  { value: 'wed', label: 'Wed' },
  { value: 'thu', label: 'Thu' },
  { value: 'fri', label: 'Fri' },
  { value: 'sat', label: 'Sat' },
  { value: 'sun', label: 'Sun' },
];

const EMPTY_FORM = {
  title: '',
  description: '',
  priority: 'medium',
  due_date: '',
  due_time: '',
  estimated_duration: '',
  status: 'not_started',
  category: '',
  tags: '',
  location: '',
  attachments: '',
  notes: '',
  // Recurrence
  is_recurring: false,
  recurrence_type: 'none',
  recurrence_interval: 1,
  recurrence_days: [],
  recurrence_end_date: '',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const getPriority  = (v) => PRIORITIES.find(p => p.value === v) || PRIORITIES[2];
const getStatus    = (v) => STATUSES.find(s => s.value === v)   || STATUSES[0];

const getRecurrenceLabel = (type) => RECURRENCE_TYPES.find(r => r.value === type)?.label || '';

const getNextDueDate = (dueDateStr, type, interval = 1) => {
  if (!dueDateStr || type === 'none') return null;
  const d = new Date(dueDateStr + 'T00:00:00');
  switch (type) {
    case 'daily':    d.setDate(d.getDate() + 1);        break;
    case 'weekly':   d.setDate(d.getDate() + 7);        break;
    case 'biweekly': d.setDate(d.getDate() + 14);       break;
    case 'monthly':  d.setMonth(d.getMonth() + 1);      break;
    case 'yearly':   d.setFullYear(d.getFullYear() + 1); break;
    case 'custom':   d.setDate(d.getDate() + Math.max(1, parseInt(interval, 10))); break;
    default: return null;
  }
  return d.toISOString().split('T')[0];
};

const formatDate = (d) => {
  if (!d) return null;
  const dt = new Date(d + 'T00:00:00');
  return dt.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatTime = (t) => {
  if (!t) return null;
  const [h, m] = t.split(':');
  const d = new Date(); d.setHours(+h, +m);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const isOverdue = (task) => {
  if (!task.due_date || task.status === 'completed' || task.status === 'cancelled') return false;
  const due = new Date(task.due_date + 'T23:59:59');
  return due < new Date();
};

// ─── SVG Icons ────────────────────────────────────────────────────────────────

const IconPlus       = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>;
const IconEdit       = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>;
const IconTrash      = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>;
const IconCopy       = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>;
const IconArchive    = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>;
const IconUnarchive  = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><polyline points="10 14 12 12 14 14"/><line x1="12" y1="12" x2="12" y2="17"/></svg>;
const IconCheck      = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>;
const IconUncheck    = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="8" y1="12" x2="16" y2="12"/></svg>;
const IconSearch     = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>;
const IconChevron    = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>;
const IconX          = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
const IconTag        = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>;
const IconClock      = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>;
const IconMapPin     = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>;
const IconCalendar   = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>;
const IconClipboard  = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>;
const IconRepeat     = ({ size = 13 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>;

// ─── Sub-components ───────────────────────────────────────────────────────────

function PriorityBadge({ value }) {
  const p = getPriority(value);
  return (
    <span className="td-badge priority-badge" style={{ color: p.color, background: p.bg, borderColor: `${p.color}33` }}>
      <span className="badge-dot" style={{ background: p.color }} />
      {p.label}
    </span>
  );
}

function StatusBadge({ value }) {
  const s = getStatus(value);
  return (
    <span className="td-badge status-badge" style={{ color: s.color, background: s.bg, borderColor: `${s.color}33` }}>
      {s.label}
    </span>
  );
}

// ─── Task Modal ───────────────────────────────────────────────────────────────

function TaskModal({ task, onClose, onSave, saving, saveError }) {
  const isEditing = !!task?.id;
  const [form, setForm] = useState(
    isEditing
      ? {
          ...task,
          tags: Array.isArray(task.tags) ? task.tags.join(', ') : (task.tags || ''),
          recurrence_days: Array.isArray(task.recurrence_days) ? task.recurrence_days : [],
          recurrence_type: task.recurrence_type || 'none',
          recurrence_interval: task.recurrence_interval || 1,
          recurrence_end_date: task.recurrence_end_date || '',
          is_recurring: task.is_recurring || false,
        }
      : { ...EMPTY_FORM }
  );

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const toggleDay = (day) => {
    const days = form.recurrence_days || [];
    set('recurrence_days', days.includes(day) ? days.filter(d => d !== day) : [...days, day]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const isRecurring = form.is_recurring && form.recurrence_type !== 'none';
    const payload = {
      ...form,
      tags: form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
      estimated_duration: form.estimated_duration ? parseInt(form.estimated_duration, 10) : null,
      is_recurring: isRecurring,
      recurrence_type: isRecurring ? form.recurrence_type : 'none',
      recurrence_interval: form.recurrence_type === 'custom' ? parseInt(form.recurrence_interval, 10) || 1 : null,
      recurrence_days: form.recurrence_type === 'weekly' ? (form.recurrence_days || []) : [],
      recurrence_end_date: isRecurring && form.recurrence_end_date ? form.recurrence_end_date : null,
    };
    onSave(payload);
  };

  // Close on backdrop click
  const handleBackdropClick = (e) => { if (e.target === e.currentTarget) onClose(); };

  return (
    <div className="td-modal-backdrop" onClick={handleBackdropClick}>
      <div className="td-modal" role="dialog" aria-modal="true" aria-label={isEditing ? 'Edit Task' : 'New Task'}>
        {/* Modal Header */}
        <div className="td-modal-header">
          <div className="td-modal-title">
            <IconClipboard />
            <h2>{isEditing ? 'Edit Task' : 'Create New Task'}</h2>
          </div>
          <button className="td-modal-close" onClick={onClose} aria-label="Close modal"><IconX /></button>
        </div>

        <form onSubmit={handleSubmit} className="td-modal-body">
          {saveError && (
            <div className="td-form-error" role="alert">
              {saveError}
            </div>
          )}

          {/* Title */}
          <div className="td-field td-field--full">
            <label htmlFor="td-title">Task Title <span className="td-required">*</span></label>
            <input
              id="td-title"
              type="text"
              placeholder="What needs to be done?"
              value={form.title}
              onChange={e => set('title', e.target.value)}
              required
              autoFocus
            />
          </div>

          {/* Description */}
          <div className="td-field td-field--full">
            <label htmlFor="td-desc">Description</label>
            <textarea
              id="td-desc"
              placeholder="Add more details about this task..."
              value={form.description}
              onChange={e => set('description', e.target.value)}
              rows={3}
            />
          </div>

          {/* Priority + Status */}
          <div className="td-field-row">
            <div className="td-field">
              <label htmlFor="td-priority">Priority</label>
              <div className="td-select-wrapper">
                <select id="td-priority" value={form.priority} onChange={e => set('priority', e.target.value)}>
                  {PRIORITIES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
                <IconChevron />
              </div>
            </div>
            <div className="td-field">
              <label htmlFor="td-status">Status</label>
              <div className="td-select-wrapper">
                <select id="td-status" value={form.status} onChange={e => set('status', e.target.value)}>
                  {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
                <IconChevron />
              </div>
            </div>
          </div>

          {/* Due Date + Due Time */}
          <div className="td-field-row">
            <div className="td-field">
              <label htmlFor="td-due-date">Due Date</label>
              <input id="td-due-date" type="date" value={form.due_date} onChange={e => set('due_date', e.target.value)} className="td-date-input" />
            </div>
            <div className="td-field">
              <label htmlFor="td-due-time">Due Time</label>
              <input id="td-due-time" type="time" value={form.due_time} onChange={e => set('due_time', e.target.value)} className="td-date-input" />
            </div>
          </div>

          {/* Estimated Duration + Category */}
          <div className="td-field-row">
            <div className="td-field">
              <label htmlFor="td-duration">Estimated Duration (mins)</label>
              <input id="td-duration" type="number" min="0" placeholder="e.g. 30" value={form.estimated_duration} onChange={e => set('estimated_duration', e.target.value)} />
            </div>
            <div className="td-field">
              <label htmlFor="td-category">Category</label>
              <input id="td-category" type="text" placeholder="e.g. Work, Personal…" value={form.category} onChange={e => set('category', e.target.value)} />
            </div>
          </div>

          {/* Tags */}
          <div className="td-field td-field--full">
            <label htmlFor="td-tags">Tags <span className="td-hint">(comma-separated)</span></label>
            <input id="td-tags" type="text" placeholder="design, frontend, urgent…" value={form.tags} onChange={e => set('tags', e.target.value)} />
          </div>

          {/* Location */}
          <div className="td-field td-field--full">
            <label htmlFor="td-location">Location <span className="td-hint">(optional)</span></label>
            <input id="td-location" type="text" placeholder="Office, Remote, Meeting Room 3…" value={form.location} onChange={e => set('location', e.target.value)} />
          </div>

          {/* Attachments */}
          <div className="td-field td-field--full">
            <label htmlFor="td-attachments">Attachments <span className="td-hint">(URL or link reference)</span></label>
            <input id="td-attachments" type="text" placeholder="https://drive.google.com/… or file reference" value={form.attachments} onChange={e => set('attachments', e.target.value)} />
          </div>

          {/* Notes */}
          <div className="td-field td-field--full">
            <label htmlFor="td-notes">Notes</label>
            <textarea id="td-notes" placeholder="Additional context, blockers, or reminders…" value={form.notes} onChange={e => set('notes', e.target.value)} rows={3} />
          </div>

          {/* ── Recurrence Section ── */}
          <div className="td-field td-field--full td-recurrence-section">
            <div className="td-recurrence-header">
              <label className="td-recurrence-toggle-label">
                <div className="td-toggle-switch">
                  <input
                    type="checkbox"
                    id="td-recurring"
                    checked={!!form.is_recurring}
                    onChange={e => {
                      set('is_recurring', e.target.checked);
                      if (e.target.checked && form.recurrence_type === 'none') set('recurrence_type', 'daily');
                      if (!e.target.checked) set('recurrence_type', 'none');
                    }}
                  />
                  <span className="td-toggle-slider" />
                </div>
                <span className="td-recurrence-label-text">
                  <IconRepeat size={14} />
                  Recurring Task
                </span>
              </label>
            </div>

            {form.is_recurring && (
              <div className="td-recurrence-body">
                {/* Repeat frequency */}
                <div className="td-field-row">
                  <div className="td-field">
                    <label htmlFor="td-recurrence-type">Repeats</label>
                    <div className="td-select-wrapper">
                      <select
                        id="td-recurrence-type"
                        value={form.recurrence_type}
                        onChange={e => set('recurrence_type', e.target.value)}
                      >
                        {RECURRENCE_TYPES.filter(r => r.value !== 'none').map(r => (
                          <option key={r.value} value={r.value}>{r.label}</option>
                        ))}
                      </select>
                      <IconChevron />
                    </div>
                  </div>

                  {/* Custom interval */}
                  {form.recurrence_type === 'custom' && (
                    <div className="td-field">
                      <label htmlFor="td-recurrence-interval">Every (days)</label>
                      <input
                        id="td-recurrence-interval"
                        type="number"
                        min="1"
                        max="365"
                        value={form.recurrence_interval}
                        onChange={e => set('recurrence_interval', e.target.value)}
                        placeholder="e.g. 3"
                      />
                    </div>
                  )}

                  {/* Recurrence end date */}
                  <div className="td-field">
                    <label htmlFor="td-recurrence-end">End Date <span className="td-hint">(optional)</span></label>
                    <input
                      id="td-recurrence-end"
                      type="date"
                      value={form.recurrence_end_date}
                      onChange={e => set('recurrence_end_date', e.target.value)}
                      className="td-date-input"
                    />
                  </div>
                </div>

                {/* Weekly day picker */}
                {form.recurrence_type === 'weekly' && (
                  <div className="td-field td-field--full">
                    <label>Repeat on days</label>
                    <div className="td-weekday-picker">
                      {WEEKDAYS.map(day => (
                        <button
                          key={day.value}
                          type="button"
                          className={`td-weekday-btn ${(form.recurrence_days || []).includes(day.value) ? 'is-selected' : ''}`}
                          onClick={() => toggleDay(day.value)}
                        >
                          {day.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="td-modal-actions">
            <button type="button" className="td-btn td-btn--ghost" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="td-btn td-btn--primary" disabled={saving || !form.title.trim()}>
              {saving ? <><span className="td-spinner" /> Saving…</> : <><IconCheck /> {isEditing ? 'Save Changes' : 'Create Task'}</> }
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Delete Confirm Modal ─────────────────────────────────────────────────────

function ConfirmModal({ message, onConfirm, onCancel }) {
  return (
    <div className="td-modal-backdrop" onClick={e => e.target === e.currentTarget && onCancel()}>
      <div className="td-modal td-modal--confirm" role="alertdialog">
        <div className="td-confirm-icon">
          <IconTrash />
        </div>
        <h3 className="td-confirm-title">Delete Task</h3>
        <p className="td-confirm-msg">{message}</p>
        <div className="td-modal-actions">
          <button className="td-btn td-btn--ghost" onClick={onCancel}>Cancel</button>
          <button className="td-btn td-btn--danger" onClick={onConfirm}><IconTrash /> Delete</button>
        </div>
      </div>
    </div>
  );
}

// ─── Task Card ────────────────────────────────────────────────────────────────

function TaskCard({ task, index, onEdit, onDelete, onToggleComplete, onDuplicate, onArchive }) {
  const isCompleted = task.status === 'completed';
  const overdue = isOverdue(task);
  const tags = Array.isArray(task.tags) ? task.tags : [];

  return (
    <article className={`td-task-card ${isCompleted ? 'is-completed' : ''} ${overdue ? 'is-overdue' : ''}`}>
      {/* Left accent bar by priority */}
      <div className="td-card-accent" style={{ background: getPriority(task.priority).color }} />

      <div className="td-card-main">
        {/* Header row */}
        <div className="td-card-header">
          <div className="td-card-badges">
            <PriorityBadge value={task.priority} />
            <StatusBadge value={task.status} />
            {overdue && <span className="td-badge overdue-badge">Overdue</span>}
            {task.is_recurring && (
              <span className="td-badge td-recurring-badge" title={`Repeats: ${getRecurrenceLabel(task.recurrence_type)}`}>
                <IconRepeat size={10} />
                {getRecurrenceLabel(task.recurrence_type)}
              </span>
            )}
          </div>
          <span className="td-card-index">#{index}</span>
        </div>

        {/* Title */}
        <h3 className={`td-card-title ${isCompleted ? 'is-struck' : ''}`}>{task.title}</h3>

        {/* Description */}
        {task.description && <p className="td-card-desc">{task.description}</p>}

        {/* Meta row */}
        <div className="td-card-meta">
          {task.due_date && (
            <span className="td-meta-item">
              <IconCalendar />
              {formatDate(task.due_date)}{task.due_time ? ` · ${formatTime(task.due_time)}` : ''}
            </span>
          )}
          {task.estimated_duration && (
            <span className="td-meta-item">
              <IconClock />
              {task.estimated_duration}m
            </span>
          )}
          {task.location && (
            <span className="td-meta-item">
              <IconMapPin />
              {task.location}
            </span>
          )}
          {task.category && (
            <span className="td-meta-item td-meta-category">
              {task.category}
            </span>
          )}
        </div>

        {/* Tags */}
        {tags.length > 0 && (
          <div className="td-card-tags">
            <IconTag />
            {tags.map((tag, i) => (
              <span key={i} className="td-tag">{tag}</span>
            ))}
          </div>
        )}
      </div>

      {/* Action bar */}
      <div className="td-card-actions">
        <button
          className={`td-action-btn ${isCompleted ? 'td-action-btn--uncheck' : 'td-action-btn--check'}`}
          onClick={() => onToggleComplete(task)}
          title={isCompleted ? 'Mark Incomplete' : 'Mark Complete'}
        >
          {isCompleted ? <><IconUncheck /><span>Incomplete</span></> : <><IconCheck /><span>Complete</span></>}
        </button>

        <div className="td-action-group">
          <button className="td-action-btn td-action-btn--icon" onClick={() => onEdit(task)} title="Edit Task"><IconEdit /></button>
          <button className="td-action-btn td-action-btn--icon" onClick={() => onDuplicate(task)} title="Duplicate Task"><IconCopy /></button>
          <button className="td-action-btn td-action-btn--icon" onClick={() => onArchive(task)} title={task.archived ? 'Restore Task' : 'Archive Task'}>
            {task.archived ? <IconUnarchive /> : <IconArchive />}
          </button>
          <button className="td-action-btn td-action-btn--icon td-action-btn--delete" onClick={() => onDelete(task)} title="Delete Task"><IconTrash /></button>
        </div>
      </div>
    </article>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function TodoPage({ user }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [activeTab, setActiveTab] = useState('active'); // 'active' | 'archive'

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [filterPriority, setFilterPriority] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');

  // ── Data Fetching ──────────────────────────────────────────────────────────

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('todo_tasks')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (!error && data) setTasks(data);
    setLoading(false);
  }, [user.id]);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);

  // ── CRUD Operations ────────────────────────────────────────────────────────

  const handleSave = async (formData) => {
    setSaving(true);
    setSaveError('');
    const isEditing = !!editingTask?.id;
    const payload = { ...formData, user_id: user.id };

    if (isEditing) {
      const { error } = await supabase.from('todo_tasks').update(payload).eq('id', editingTask.id);
      if (error) {
        setSaveError(error.message);
        setSaving(false);
        return;
      }

      setTasks(prev => prev.map(t => t.id === editingTask.id ? { ...t, ...payload } : t));
    } else {
      const { data, error } = await supabase.from('todo_tasks').insert([{ ...payload, archived: false }]).select();
      if (error) {
        setSaveError(error.message);
        setSaving(false);
        return;
      }

      if (data) setTasks(prev => [data[0], ...prev]);
    }

    setSaving(false);
    setModalOpen(false);
    setEditingTask(null);
  };

  const handleDelete = async () => {
    if (!deletingTask) return;
    const { error } = await supabase.from('todo_tasks').delete().eq('id', deletingTask.id);
    if (!error) setTasks(prev => prev.filter(t => t.id !== deletingTask.id));
    setDeletingTask(null);
  };

  const handleToggleComplete = async (task) => {
    const isCompleting = task.status !== 'completed';
    const newStatus = isCompleting ? 'completed' : 'not_started';

    const { error } = await supabase.from('todo_tasks').update({ status: newStatus }).eq('id', task.id);
    if (error) return;

    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: newStatus } : t));

    // Auto-spawn next occurrence when completing a recurring task
    if (isCompleting && task.is_recurring && task.recurrence_type && task.recurrence_type !== 'none') {
      const nextDue = getNextDueDate(task.due_date, task.recurrence_type, task.recurrence_interval);

      // Don't spawn if past the recurrence end date
      if (task.recurrence_end_date && nextDue && nextDue > task.recurrence_end_date) return;

      const { id, created_at, ...rest } = task;
      const nextTask = {
        ...rest,
        status: 'not_started',
        due_date: nextDue,
        archived: false,
      };

      const { data: newData } = await supabase.from('todo_tasks').insert([nextTask]).select();
      if (newData) setTasks(prev => [newData[0], ...prev]);
    }
  };

  const handleDuplicate = async (task) => {
    const { id, created_at, ...rest } = task;
    const payload = { ...rest, title: `${task.title} (Copy)`, status: 'not_started', archived: false };
    const { data, error } = await supabase.from('todo_tasks').insert([payload]).select();
    if (!error && data) setTasks(prev => [data[0], ...prev]);
  };

  const handleArchiveToggle = async (task) => {
    const archived = !task.archived;
    const { error } = await supabase.from('todo_tasks').update({ archived }).eq('id', task.id);
    if (!error) setTasks(prev => prev.map(t => t.id === task.id ? { ...t, archived } : t));
  };

  // ── Open Modals ────────────────────────────────────────────────────────────

  const openCreate = () => { setEditingTask(null); setSaveError(''); setModalOpen(true); };
  const openEdit   = (task) => { setEditingTask(task); setSaveError(''); setModalOpen(true); };
  const closeModal = () => { setModalOpen(false); setEditingTask(null); setSaveError(''); };

  // ── Filtering ──────────────────────────────────────────────────────────────

  const categories = [...new Set(tasks.map(t => t.category).filter(Boolean))];

  const visibleTasks = tasks.filter(task => {
    if (activeTab === 'active' && task.archived) return false;
    if (activeTab === 'archive' && !task.archived) return false;

    if (search && !task.title.toLowerCase().includes(search.toLowerCase()) &&
        !task.description?.toLowerCase().includes(search.toLowerCase())) return false;

    if (filterPriority !== 'all' && task.priority !== filterPriority) return false;
    if (filterStatus !== 'all' && task.status !== filterStatus) return false;
    if (filterCategory !== 'all' && task.category !== filterCategory) return false;

    return true;
  });

  // ── KPIs ───────────────────────────────────────────────────────────────────

  const activeTasks    = tasks.filter(t => !t.archived);
  const totalActive    = activeTasks.length;
  const inProgress     = activeTasks.filter(t => t.status === 'in_progress').length;
  const completedCount = activeTasks.filter(t => t.status === 'completed').length;
  const archivedCount  = tasks.filter(t => t.archived).length;
  const overdueCount   = activeTasks.filter(isOverdue).length;

  const hasFilters = search || filterPriority !== 'all' || filterStatus !== 'all' || filterCategory !== 'all';
  const clearFilters = () => { setSearch(''); setFilterPriority('all'); setFilterStatus('all'); setFilterCategory('all'); };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="td-container">

      {/* ── Stats Bar ──────────────────────────────────── */}
      <section className="td-stats-grid" aria-label="To-Do Statistics">
        <div className="td-stat-card">
          <div className="td-stat-icon td-stat-icon--total">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
          </div>
          <div className="td-stat-details">
            <span className="td-stat-value">{totalActive}</span>
            <span className="td-stat-label">Total Tasks</span>
          </div>
        </div>

        <div className="td-stat-card">
          <div className="td-stat-icon td-stat-icon--progress">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
          </div>
          <div className="td-stat-details">
            <span className="td-stat-value">{inProgress}</span>
            <span className="td-stat-label">In Progress</span>
          </div>
        </div>

        <div className="td-stat-card">
          <div className="td-stat-icon td-stat-icon--done">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </div>
          <div className="td-stat-details">
            <span className="td-stat-value">{completedCount}</span>
            <span className="td-stat-label">Completed</span>
          </div>
        </div>

        <div className="td-stat-card">
          <div className="td-stat-icon td-stat-icon--overdue">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <div className="td-stat-details">
            <span className="td-stat-value">{overdueCount}</span>
            <span className="td-stat-label">Overdue</span>
          </div>
        </div>

        <div className="td-stat-card">
          <div className="td-stat-icon td-stat-icon--archive">
            <IconArchive />
          </div>
          <div className="td-stat-details">
            <span className="td-stat-value">{archivedCount}</span>
            <span className="td-stat-label">Archived</span>
          </div>
        </div>
      </section>

      {/* ── Control Panel ──────────────────────────────── */}
      <div className="td-control-panel">
        <div className="td-control-row td-control-row--top">
          {/* Search */}
          <div className="td-search-wrapper">
            <IconSearch />
            <input
              type="text"
              placeholder="Search tasks by title or description…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              id="td-search"
            />
            {search && (
              <button className="td-clear-search" onClick={() => setSearch('')} aria-label="Clear search"><IconX /></button>
            )}
          </div>

          {/* New Task Button */}
          <button className="td-btn td-btn--primary td-btn--create" onClick={openCreate} id="td-new-task-btn">
            <IconPlus /> New Task
          </button>
        </div>

        {/* Filters row */}
        <div className="td-control-row td-control-row--filters">
          {/* Priority Filter */}
          <div className="td-select-wrapper">
            <select id="td-filter-priority" value={filterPriority} onChange={e => setFilterPriority(e.target.value)}>
              <option value="all">All Priorities</option>
              {PRIORITIES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
            <IconChevron />
          </div>

          {/* Status Filter */}
          <div className="td-select-wrapper">
            <select id="td-filter-status" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
              <option value="all">All Statuses</option>
              {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <IconChevron />
          </div>

          {/* Category Filter */}
          {categories.length > 0 && (
            <div className="td-select-wrapper">
              <select id="td-filter-category" value={filterCategory} onChange={e => setFilterCategory(e.target.value)}>
                <option value="all">All Categories</option>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <IconChevron />
            </div>
          )}

          {/* Result count + clear */}
          <div className="td-filter-meta">
            <span className="td-result-count">{visibleTasks.length} task{visibleTasks.length !== 1 ? 's' : ''}</span>
            {hasFilters && (
              <button className="td-btn td-btn--ghost td-btn--sm" onClick={clearFilters}>Reset Filters</button>
            )}
          </div>
        </div>

        {/* Tab switcher */}
        <div className="td-tab-switcher" role="tablist">
          <button
            role="tab"
            aria-selected={activeTab === 'active'}
            className={`td-tab ${activeTab === 'active' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('active')}
            id="td-tab-active"
          >
            Active Tasks
            <span className="td-tab-count">{activeTasks.length}</span>
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'archive'}
            className={`td-tab ${activeTab === 'archive' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('archive')}
            id="td-tab-archive"
          >
            <IconArchive /> Archive
            <span className="td-tab-count">{archivedCount}</span>
          </button>
        </div>
      </div>

      {/* ── Task Cards Grid ─────────────────────────────── */}
      <div className="td-cards-grid" role="list">
        {loading ? (
          <div className="td-empty-state">
            <div className="td-spinner td-spinner--lg" />
            <p>Loading your tasks…</p>
          </div>
        ) : visibleTasks.length === 0 ? (
          <div className="td-empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
            </svg>
            {activeTab === 'archive'
              ? <p>No archived tasks yet.</p>
              : hasFilters
                ? <><p>No tasks match your current filters.</p><button className="td-btn td-btn--ghost" onClick={clearFilters}>Clear Filters</button></>
                : <><p>No tasks yet. Create your first one!</p><button className="td-btn td-btn--primary" onClick={openCreate}><IconPlus /> New Task</button></>
            }
          </div>
        ) : (
          visibleTasks.map((task, i) => (
            <TaskCard
              key={task.id}
              task={task}
              index={visibleTasks.length - i}
              onEdit={openEdit}
              onDelete={setDeletingTask}
              onToggleComplete={handleToggleComplete}
              onDuplicate={handleDuplicate}
              onArchive={handleArchiveToggle}
            />
          ))
        )}
      </div>

      {/* ── Modals ─────────────────────────────────────── */}
      {modalOpen && (
        <TaskModal
          task={editingTask}
          onClose={closeModal}
          onSave={handleSave}
          saving={saving}
          saveError={saveError}
        />
      )}

      {deletingTask && (
        <ConfirmModal
          message={`"${deletingTask.title}" will be permanently deleted. This cannot be undone.`}
          onConfirm={handleDelete}
          onCancel={() => setDeletingTask(null)}
        />
      )}
    </div>
  );
}
