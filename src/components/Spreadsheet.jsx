import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';

export default function Spreadsheet({ user }) {
  const [logs, setLogs] = useState([]);
  const [newTask, setNewTask] = useState('');
  const [filterText, setFilterText] = useState('');
  const [loading, setLoading] = useState(true);

  // Advanced Date Filters State
  const [filterType, setFilterType] = useState('all'); // all, day, month, range
  const [filterDay, setFilterDay] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterRangeStart, setFilterRangeStart] = useState('');
  const [filterRangeEnd, setFilterRangeEnd] = useState('');

  useEffect(() => {
    fetchTasks();
  }, []);

  const fetchTasks = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data) setLogs(data);
    setLoading(false);
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!newTask.trim()) return;

    const { data, error } = await supabase
      .from('tasks')
      .insert([{ task: newTask, user_id: user.id }])
      .select();

    if (!error && data) {
      setLogs([data[0], ...logs]);
      setNewTask('');
    }
  };

  const handleStartCheck = async (id) => {
    const startTime = new Date().toISOString();
    const { error } = await supabase
      .from('tasks')
      .update({ start_time: startTime })
      .eq('id', id);

    if (!error) {
      setLogs(logs.map(log => log.id === id ? { ...log, start_time: startTime } : log));
    }
  };

  const handleEndCheck = async (id, startTimeStr) => {
    const endTime = new Date().toISOString();
    const start = new Date(startTimeStr);
    const end = new Date(endTime);
    const durationMinutes = Math.max(0, Math.round((end - start) / 1000 / 60));

    const { error } = await supabase
      .from('tasks')
      .update({ end_time: endTime, duration_minutes: durationMinutes })
      .eq('id', id);

    if (!error) {
      setLogs(logs.map(log => 
        log.id === id ? { ...log, end_time: endTime, duration_minutes: durationMinutes } : log
      ));
    }
  };

  const handleLogout = () => supabase.auth.signOut();

  // Reset filter inputs
  const handleClearFilters = () => {
    setFilterText('');
    setFilterType('all');
    setFilterDay('');
    setFilterMonth('');
    setFilterRangeStart('');
    setFilterRangeEnd('');
  };

  // Complex multi-parameter filtering logic
  const filteredLogs = logs.filter(log => {
    // 1. Task Name Filter (case-insensitive substring match)
    const matchesTask = log.task.toLowerCase().includes(filterText.toLowerCase());
    if (!matchesTask) return false;

    // 2. Date Filtering
    if (filterType === 'all') return true;

    // Use created_at timestamp to compare days/months
    if (!log.created_at) return false;
    const taskDate = new Date(log.created_at);

    // Convert taskDate to local date components for comparison
    const year = taskDate.getFullYear();
    const month = String(taskDate.getMonth() + 1).padStart(2, '0');
    const day = String(taskDate.getDate()).padStart(2, '0');
    const ymd = `${year}-${month}-${day}`;
    const ym = `${year}-${month}`;

    if (filterType === 'day') {
      if (!filterDay) return true;
      return ymd === filterDay;
    }

    if (filterType === 'month') {
      if (!filterMonth) return true;
      return ym === filterMonth;
    }

    if (filterType === 'range') {
      if (!filterRangeStart && !filterRangeEnd) return true;
      if (filterRangeStart && ymd < filterRangeStart) return false;
      if (filterRangeEnd && ymd > filterRangeEnd) return false;
      return true;
    }

    return true;
  });

  const downloadCSV = () => {
    const headers = ['Task', 'Start Time', 'End Time', 'Duration (Mins)'];
    const rows = filteredLogs.map(log => [
      `"${log.task.replace(/"/g, '""')}"`,
      log.start_time ? log.start_time : '',
      log.end_time ? log.end_time : '',
      log.duration_minutes
    ]);

    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `tasker_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Formatted date-time with local time zone name/abbreviation
  const formatTime = (isoString) => {
    if (!isoString) return '—';
    const date = new Date(isoString);
    return date.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      timeZoneName: 'short'
    });
  };

  // KPI calculations (derived from the filtered logs list to reflect active query state)
  const totalTasks = filteredLogs.length;
  const activeTasks = filteredLogs.filter(log => log.start_time && !log.end_time).length;
  const completedTasks = filteredLogs.filter(log => log.end_time).length;
  const totalDuration = filteredLogs.reduce((acc, log) => acc + (log.duration_minutes || 0), 0);

  const userInitials = user.email ? user.email.charAt(0).toUpperCase() : 'U';

  return (
    <div className="spreadsheet-container">
      <header className="sheet-header">
        <div className="header-brand">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
          </svg>
          <h1>Tasker Workbook</h1>
        </div>
        <div className="user-profile">
          <div className="user-avatar" title={user.email}>
            {userInitials}
          </div>
          <span>{user.email}</span>
          <button className="btn-logout" onClick={handleLogout}>
            <span>Logout</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </header>

      {/* KPI Dashboard Section */}
      <section className="stats-grid" aria-label="Tasker Statistics">
        <div className="stat-card">
          <div className="stat-icon-wrapper total">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
              <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
            </svg>
          </div>
          <div className="stat-details">
            <span className="stat-value">{totalTasks}</span>
            <span className="stat-label">Total Logs</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper active">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          </div>
          <div className="stat-details">
            <span className="stat-value">{activeTasks}</span>
            <span className="stat-label">Running Tasks</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper completed">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div className="stat-details">
            <span className="stat-value">{completedTasks}</span>
            <span className="stat-label">Completed</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper duration">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div className="stat-details">
            <span className="stat-value">{totalDuration}m</span>
            <span className="stat-label">Tracked Time</span>
          </div>
        </div>
      </section>

      <div className="control-panel">
        {/* Row 1: Quick Task Add & Export Actions */}
        <div className="control-row creation-row">
          <form onSubmit={handleAddTask} className="task-form">
            <div className="input-wrapper">
              <input 
                type="text" 
                placeholder="What task are we tracking today?" 
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
              />
              {/* Plus Icon inside Input */}
              <svg className="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
            </div>
            <button type="submit">
              <span>Add Row</span>
            </button>
          </form>

          <button className="btn-download" onClick={downloadCSV} disabled={filteredLogs.length === 0}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>Export CSV ({filteredLogs.length})</span>
          </button>
        </div>

        {/* Row 2: Advanced Search and Date Filters */}
        <div className="control-row filter-row">
          {/* Task search input */}
          <div className="filter-input-wrapper">
            <input 
              type="text" 
              placeholder="Search task by name..." 
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              className="filter-input"
            />
            {/* Search Icon */}
            <svg className="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </div>

          {/* Filter Select Dropdown */}
          <div className="select-wrapper">
            <select 
              value={filterType} 
              onChange={(e) => setFilterType(e.target.value)}
              className="filter-select"
            >
              <option value="all">All Dates</option>
              <option value="day">Specific Day</option>
              <option value="month">Specific Month</option>
              <option value="range">Date Range</option>
            </select>
            {/* Chevron Arrow */}
            <svg className="select-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
          </div>

          {/* Dynamic inputs based on filterType */}
          {filterType === 'day' && (
            <div className="date-input-group animate-fade-in">
              <input 
                type="date" 
                value={filterDay} 
                onChange={(e) => setFilterDay(e.target.value)} 
                className="date-picker-input"
              />
            </div>
          )}

          {filterType === 'month' && (
            <div className="date-input-group animate-fade-in">
              <input 
                type="month" 
                value={filterMonth} 
                onChange={(e) => setFilterMonth(e.target.value)} 
                className="date-picker-input"
              />
            </div>
          )}

          {filterType === 'range' && (
            <div className="date-range-group animate-fade-in">
              <input 
                type="date" 
                placeholder="Start Date"
                value={filterRangeStart} 
                onChange={(e) => setFilterRangeStart(e.target.value)} 
                className="date-picker-input"
              />
              <span className="range-to-separator">to</span>
              <input 
                type="date" 
                placeholder="End Date"
                value={filterRangeEnd} 
                onChange={(e) => setFilterRangeEnd(e.target.value)} 
                className="date-picker-input"
              />
            </div>
          )}

          {/* Clear filters action button */}
          {(filterText || filterType !== 'all') && (
            <button 
              type="button" 
              onClick={handleClearFilters} 
              className="btn-clear-filters animate-fade-in"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      <div className="excel-grid">
        <div className="grid-header row">
          <div className="cell index-col">#</div>
          <div className="cell">Task</div>
          <div className="cell center-align">Start</div>
          <div className="cell">Start Datetime</div>
          <div className="cell center-align">End</div>
          <div className="cell">End Datetime</div>
          <div className="cell right-align">Duration</div>
        </div>

        <div className="grid-body">
          {loading ? (
            <div className="no-data">
              <div className="spinner" style={{ width: '24px', height: '24px', border: '2px solid rgba(255, 255, 255, 0.1)', borderTopColor: 'var(--excel-accent)', borderRadius: '50%', animation: 'spin 0.8s infinite linear' }}></div>
              <p>Loading spreadsheet context...</p>
            </div>
          ) : filteredLogs.map((log, index) => (
            <div className="grid-row row" key={log.id}>
              <div className="cell index-col" data-label="Task ID">{filteredLogs.length - index}</div>
              <div className="cell task-cell" data-label="Task" title={log.task}>{log.task}</div>
              
              <div className="cell center-align" data-label="Start Timer">
                <label className="action-checkbox-wrapper" title="Start Task Timer">
                  <input 
                    type="checkbox" 
                    checked={!!log.start_time} 
                    disabled={!!log.start_time}
                    onChange={() => handleStartCheck(log.id)}
                  />
                  <span className="slider"></span>
                </label>
              </div>
              <div className="cell time-cell" data-label="Start Time">{formatTime(log.start_time)}</div>

              <div className="cell center-align" data-label="Stop Timer">
                <label className="action-checkbox-wrapper" title="Stop Task Timer">
                  <input 
                    type="checkbox" 
                    checked={!!log.end_time} 
                    disabled={!log.start_time || !!log.end_time}
                    onChange={() => handleEndCheck(log.id, log.start_time)}
                  />
                  <span className="slider"></span>
                </label>
              </div>
              <div className="cell time-cell" data-label="End Time">{formatTime(log.end_time)}</div>

              <div className={`cell right-align duration-cell ${log.start_time && !log.end_time ? 'running' : ''}`} data-label="Duration">
                {log.end_time ? `${log.duration_minutes}m` : log.start_time ? 'Running...' : '—'}
              </div>
            </div>
          ))}
          {!loading && filteredLogs.length === 0 && (
            <div className="no-data">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M8 12h8" />
              </svg>
              <p>No active logs visible matching parameters.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}