/**
 * Agilisium Executive Leaderboard Controller
 * Powers sticky compact Executive Ribbon header badges, robust multi-criteria filtering across all candidates, 
 * 7 storytelling sections, Early Warning System, Candidate Spotlight Radar Modal, Executive Story Lenses,
 * Deployment Readiness Matrix, Executive Presenter Mode, and CSV/PDF export.
 */

let dashboardData = null;
let driversChart = null;
let modalRadarChart = null;
let activeLens = 'ALL';
let currentModalCandidateIndex = 0;
let filteredCandidatesList = [];
let currentStoryStep = 0;
let isDeptChartMode = false;

const STORY_STEPS = [
  {
    id: 'section-1',
    title: '1. Executive Snapshot & Cohort Health',
    subtitle: 'Overall vitality, 6 core KPIs, and deployment readiness summary.'
  },
  {
    id: 'section-2',
    title: '2. Executive Leaderboard',
    subtitle: 'Candidate rankings, overall performance scores, and story context.'
  },
  {
    id: 'section-3',
    title: '3. Performance Drivers & Department Benchmarks',
    subtitle: 'Methodology formula weights and departmental performance breakdown.'
  },
  {
    id: 'section-4',
    title: '4. Momentum & Rising Stars',
    subtitle: 'Top 5 velocity movers demonstrating rapid improvement.'
  },
  {
    id: 'section-5',
    title: '5. Leadership Attention',
    subtitle: 'Candidates requiring targeted support and positive action plans.'
  },
  {
    id: 'section-6',
    title: '6. Executive Insights',
    subtitle: 'Strategic takeaways and high-level leadership observations.'
  },
  {
    id: 'section-7',
    title: '7. Early Warning System',
    subtitle: 'Trainees needing immediate intervention and targeted area focus.'
  }
];

document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

async function initApp() {
  setupEventListeners();

  if (typeof window.DASHBOARD_DATA !== 'undefined' && window.DASHBOARD_DATA) {
    dashboardData = window.DASHBOARD_DATA;
    renderDashboard();
    return;
  }

  try {
    const res = await fetch('dashboard_data.json');
    if (res.ok) {
      dashboardData = await res.json();
      renderDashboard();
      return;
    }
  } catch (e) {
    console.warn("JSON fetch fallback active.", e);
  }

  if (typeof window.DASHBOARD_DATA !== 'undefined' && window.DASHBOARD_DATA) {
    dashboardData = window.DASHBOARD_DATA;
    renderDashboard();
  }
}

function setupEventListeners() {
  // Executive Filter Input Controls
  document.getElementById('search-input')?.addEventListener('input', applyFilters);
  document.getElementById('filter-dept')?.addEventListener('change', applyFilters);
  document.getElementById('filter-batch')?.addEventListener('change', applyFilters);
  document.getElementById('filter-mentor')?.addEventListener('change', applyFilters);

  // Story Lens Buttons
  const lensContainer = document.getElementById('story-lenses-bar');
  if (lensContainer) {
    lensContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('.lens-pill');
      if (!btn) return;

      lensContainer.querySelectorAll('.lens-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeLens = btn.getAttribute('data-lens') || 'ALL';
      applyFilters();
    });
  }

  // Section 3 Chart View Tabs
  document.getElementById('tab-chart-weights')?.addEventListener('click', () => switchDriverChart(false));
  document.getElementById('tab-chart-depts')?.addEventListener('click', () => switchDriverChart(true));

  // Modal Controls
  const modalOverlay = document.getElementById('candidate-modal-overlay');
  document.getElementById('modal-close-btn')?.addEventListener('click', closeModal);
  modalOverlay?.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  document.getElementById('modal-prev-btn')?.addEventListener('click', () => navigateModal(-1));
  document.getElementById('modal-next-btn')?.addEventListener('click', () => navigateModal(1));

  // Presenter / Story Mode Buttons
  document.getElementById('btn-story-mode')?.addEventListener('click', startStoryMode);
  document.getElementById('story-exit-btn')?.addEventListener('click', exitStoryMode);
  document.getElementById('story-prev-btn')?.addEventListener('click', () => changeStoryStep(-1));
  document.getElementById('story-next-btn')?.addEventListener('click', () => changeStoryStep(1));

  // Export Dropdown & Sub-actions
  const exportToggle = document.getElementById('btn-export-toggle');
  const exportMenu = document.getElementById('export-menu');
  if (exportToggle && exportMenu) {
    exportToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      exportMenu.classList.toggle('active');
    });

    document.addEventListener('click', () => {
      exportMenu.classList.remove('active');
    });
  }

  document.getElementById('btn-export-csv')?.addEventListener('click', exportToCSV);
  document.getElementById('btn-export-pdf')?.addEventListener('click', () => window.print());
}

function renderDashboard() {
  if (!dashboardData) return;

  renderHeaderBadges();
  renderSection1_Snapshot();
  renderSection2_Leaderboard();
  renderSection3_Drivers();
  renderSection4_RisingStars();
  renderSection5_LeadershipSupport();
  renderSection6_ExecutiveInsights();
  renderSection7_EarlyWarningSystem();
  populateDropdownFilters();
}

function renderHeaderBadges() {
  const meta = dashboardData.metadata;
  const snap = dashboardData.section_1_snapshot;

  if (meta.batch_name) document.getElementById('badge-batch').innerText = meta.batch_name;
  if (meta.reporting_period) document.getElementById('badge-period').innerText = meta.reporting_period;
  if (meta.last_refresh_date) document.getElementById('badge-refresh').innerText = meta.last_refresh_date;
  if (meta.total_candidates_count) document.getElementById('badge-candidates').innerText = meta.total_candidates_count;
  if (snap && snap.batch_health_score) document.getElementById('badge-health').innerText = snap.batch_health_score;
}

// Helper: Compute Deployment Readiness Category
function getCandidateReadiness(c) {
  const score = c.overall_performance_score || 0;
  const tasks = c.task_completion_pct || 0;

  if (score >= 90 && tasks >= 90) {
    return { label: 'Client Ready 🟢', class: 'readiness-ready', key: 'ready', color: '#10b981' };
  } else if (score >= 82) {
    return { label: 'Solid Contributor 🔵', class: 'readiness-solid', key: 'solid', color: '#3b82f6' };
  } else if (score >= 75) {
    return { label: 'Upskilling Track 🟡', class: 'readiness-dev', key: 'dev', color: '#f59e0b' };
  } else {
    return { label: 'Action Required 🔴', class: 'readiness-risk', key: 'risk', color: '#ef4444' };
  }
}

// ----------------------------------------------------
// SECTION 1: EXECUTIVE SNAPSHOT & READINESS BANNER
// ----------------------------------------------------
function renderSection1_Snapshot() {
  const snap = dashboardData.section_1_snapshot;
  const grid = document.getElementById('kpi-grid');
  if (!snap || !grid) return;

  const kpis = [
    { title: 'Total Candidates', val: snap.total_candidates, sub: 'Active Trainees' },
    { title: 'Avg Performance Score', val: `${snap.avg_performance_score}/100`, sub: 'Cohort Composite Avg' },
    { title: 'Average Attendance', val: `${snap.avg_attendance_pct}%`, sub: 'Presence Level' },
    { title: 'Task Completion Rate', val: `${snap.task_completion_rate}%`, sub: 'Assignment Execution' },
    { title: 'Course Completion Rate', val: `${snap.course_completion_rate}%`, sub: 'Learning Modules' },
    { title: 'Batch Health Score', val: snap.batch_health_score, sub: 'Overall Vitality' }
  ];

  grid.innerHTML = kpis.map(k => `
    <div class="kpi-card">
      <div class="kpi-title">${k.title}</div>
      <div class="kpi-value">${k.val}</div>
      <div class="kpi-sub">${k.sub}</div>
    </div>
  `).join('');

  document.getElementById('executive-summary-text').innerText = snap.executive_summary;

  // Render Deployment Readiness Strip
  const banner = document.getElementById('readiness-banner');
  if (banner && dashboardData.all_candidates) {
    const counts = { ready: 0, solid: 0, dev: 0, risk: 0 };
    dashboardData.all_candidates.forEach(c => {
      const r = getCandidateReadiness(c);
      counts[r.key]++;
    });

    banner.innerHTML = `
      <div class="readiness-card" style="border-left: 4px solid #10b981;">
        <span class="readiness-card-label">🟢 Client Ready</span>
        <span class="readiness-card-val" style="color: #34d399;">${counts.ready}</span>
      </div>
      <div class="readiness-card" style="border-left: 4px solid #3b82f6;">
        <span class="readiness-card-label">🔵 Solid Contributors</span>
        <span class="readiness-card-val" style="color: #60a5fa;">${counts.solid}</span>
      </div>
      <div class="readiness-card" style="border-left: 4px solid #f59e0b;">
        <span class="readiness-card-label">🟡 Upskilling Track</span>
        <span class="readiness-card-val" style="color: #fbbf24;">${counts.dev}</span>
      </div>
      <div class="readiness-card" style="border-left: 4px solid #ef4444;">
        <span class="readiness-card-label">🔴 Action Required</span>
        <span class="readiness-card-val" style="color: #f87171;">${counts.risk}</span>
      </div>
    `;
  }
}

// ----------------------------------------------------
// SECTION 2: EXECUTIVE LEADERBOARD & STORY LENSES
// ----------------------------------------------------
function getFilteredLeaderboard() {
  if (!dashboardData || !dashboardData.all_candidates) return [];

  let list = [...dashboardData.all_candidates];

  const search = document.getElementById('search-input')?.value.toLowerCase().trim() || '';
  const dept = document.getElementById('filter-dept')?.value || 'ALL';
  const mentor = document.getElementById('filter-mentor')?.value || 'ALL';

  if (search) {
    list = list.filter(c => 
      c.name.toLowerCase().includes(search) || 
      c.emp_id.toLowerCase().includes(search)
    );
  }

  if (dept !== 'ALL') {
    list = list.filter(c => c.department === dept);
  }

  if (mentor !== 'ALL') {
    list = list.filter(c => c.mentor === mentor);
  }

  // Apply Executive Story Lens Filter
  if (activeLens === 'TOP') {
    list = list.filter(c => c.rank <= 10);
  } else if (activeLens === 'STARS') {
    const starNames = (dashboardData.section_4_rising_stars || []).map(s => s.name.toLowerCase());
    list = list.filter(c => starNames.includes(c.name.toLowerCase()));
  } else if (activeLens === 'ATTENTION') {
    const suppNames = (dashboardData.section_5_leadership_support || []).map(s => s.name.toLowerCase());
    list = list.filter(c => suppNames.includes(c.name.toLowerCase()));
  } else if (activeLens === 'WARNING') {
    const warnNames = (dashboardData.section_7_early_warning_system || []).map(s => s.name.toLowerCase());
    list = list.filter(c => warnNames.includes(c.name.toLowerCase()));
  } else if (activeLens === 'READY') {
    list = list.filter(c => getCandidateReadiness(c).key === 'ready');
  }

  const isFilteringActive = search || dept !== 'ALL' || mentor !== 'ALL' || activeLens !== 'ALL';

  const countText = document.getElementById('leaderboard-count-text');
  if (countText) {
    if (isFilteringActive) {
      countText.innerText = `Showing ${list.length} matching candidate${list.length === 1 ? '' : 's'}`;
    } else {
      countText.innerText = `Showing Top 10 of ${dashboardData.all_candidates.length} Trainees`;
    }
  }

  filteredCandidatesList = list;
  return isFilteringActive ? list : list.slice(0, 10);
}

function renderSection2_Leaderboard() {
  const list = getFilteredLeaderboard();
  const tbody = document.getElementById('leaderboard-tbody');
  if (!tbody) return;

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align:center; padding: 30px; color: var(--text-muted);">
          🔍 No candidates match the selected filter criteria. Clear filters to restore full list.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = list.map((c, index) => {
    let rankBadgeHtml = `<span style="font-family:var(--font-mono); font-weight:700;">#${c.rank}</span>`;
    if (c.rank === 1) rankBadgeHtml = `<span class="rank-badge rank-gold">🥇</span>`;
    else if (c.rank === 2) rankBadgeHtml = `<span class="rank-badge rank-silver">🥈</span>`;
    else if (c.rank === 3) rankBadgeHtml = `<span class="rank-badge rank-bronze">🥉</span>`;

    const readiness = getCandidateReadiness(c);
    const scoreVal = c.overall_performance_score || 0;

    return `
      <tr class="cand-row" data-emp-id="${c.emp_id}" title="Click to view detailed competency radar profile">
        <td style="text-align:center;">${rankBadgeHtml}</td>
        <td>
          <div class="cand-name-title">${c.name}</div>
          <div class="cand-name-sub">ID: ${c.emp_id} | ${c.department}</div>
        </td>
        <td>
          <div class="table-score-wrapper">
            <div class="table-score-row">
              <span class="score-badge">${scoreVal}</span>
              <span class="readiness-pill ${readiness.class}">${readiness.label}</span>
            </div>
            <div class="mini-progress-track">
              <div class="mini-progress-fill" style="width: ${scoreVal}%; background: ${readiness.color};"></div>
            </div>
          </div>
        </td>
        <td style="text-align:center; font-size:1.1rem;">${c.trend}</td>
        <td><span class="badge-tag">${c.badge}</span></td>
        <td class="why-column">${c.why_ranked_here}</td>
      </tr>
    `;
  }).join('');

  // Attach row click listeners for Spotlight Modal
  tbody.querySelectorAll('.cand-row').forEach(row => {
    row.addEventListener('click', () => {
      const empId = row.getAttribute('data-emp-id');
      openCandidateModal(empId);
    });
  });
}

// ----------------------------------------------------
// SECTION 3: PERFORMANCE DRIVERS & DEPT BENCHMARKS
// ----------------------------------------------------
function renderSection3_Drivers() {
  const drivers = dashboardData.section_3_performance_drivers;
  if (!drivers) return;

  document.getElementById('driver-analysis-text').innerText = drivers.driver_analysis;

  const listEl = document.getElementById('driver-weights-list');
  listEl.innerHTML = drivers.formula_weights.map(w => `
    <div class="driver-item" style="border-left-color: ${w.color};">
      <span>${w.name}</span>
      <strong>${w.weight}% Weight</strong>
    </div>
  `).join('');

  renderDriverChart();
}

function switchDriverChart(isDept) {
  isDeptChartMode = isDept;
  document.getElementById('tab-chart-weights')?.classList.toggle('active', !isDept);
  document.getElementById('tab-chart-depts')?.classList.toggle('active', isDept);
  document.getElementById('driver-chart-title').innerText = isDept ? 'Department Average Performance' : 'Formula Weight Distribution';
  renderDriverChart();
}

function renderDriverChart() {
  const ctx = document.getElementById('driversChart')?.getContext('2d');
  if (!ctx || typeof Chart === 'undefined') return;

  if (driversChart) driversChart.destroy();

  if (!isDeptChartMode) {
    const drivers = dashboardData.section_3_performance_drivers;
    driversChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: drivers.formula_weights.map(w => w.name),
        datasets: [{
          data: drivers.formula_weights.map(w => w.weight),
          backgroundColor: drivers.formula_weights.map(w => w.color),
          borderWidth: 2,
          borderColor: '#0f172a'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '70%',
        plugins: {
          legend: { display: false }
        }
      }
    });
  } else {
    // Department Averages Horizontal Bar Chart
    const candidates = dashboardData.all_candidates || [];
    const deptsMap = {};
    candidates.forEach(c => {
      if (!deptsMap[c.department]) deptsMap[c.department] = { sum: 0, count: 0 };
      deptsMap[c.department].sum += (c.overall_performance_score || 0);
      deptsMap[c.department].count++;
    });

    const labels = Object.keys(deptsMap);
    const data = labels.map(d => Math.round((deptsMap[d].sum / deptsMap[d].count) * 10) / 10);

    driversChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Avg Score',
          data: data,
          backgroundColor: '#00b4d8',
          borderRadius: 4
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { min: 60, max: 100, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: '#cbd5e1' }, grid: { display: false } }
        },
        plugins: { legend: { display: false } }
      }
    });
  }
}

// ----------------------------------------------------
// SECTION 4: RISING STARS
// ----------------------------------------------------
function renderSection4_RisingStars() {
  const grid = document.getElementById('rising-stars-grid');
  const stars = dashboardData.section_4_rising_stars;
  if (!grid || !stars) return;

  grid.innerHTML = stars.map(s => `
    <div class="star-card">
      <div class="star-name">${s.name}</div>
      <div class="star-dept">${s.department}</div>
      <div class="star-ranks">
        <span class="rank-old">Rank #${s.previous_rank}</span>
        <span>→</span>
        <span class="rank-new">Rank #${s.current_rank}</span>
      </div>
      <div class="star-gain">${s.improvement_pct} (${s.indicator})</div>
    </div>
  `).join('');
}

// ----------------------------------------------------
// SECTION 5: LEADERSHIP ATTENTION
// ----------------------------------------------------
function renderSection5_LeadershipSupport() {
  const grid = document.getElementById('support-grid');
  const list = dashboardData.section_5_leadership_support;
  if (!grid || !list) return;

  grid.innerHTML = list.map(item => `
    <div class="support-card">
      <div class="support-name">${item.name} <span style="font-size:0.78rem; color:var(--text-muted); font-weight:normal;">(${item.department})</span></div>
      <div class="support-reason">⚠️ ${item.reason}</div>
      <div class="support-action">💡 <strong>Action:</strong> ${item.recommended_action}</div>
    </div>
  `).join('');
}

// ----------------------------------------------------
// SECTION 6: EXECUTIVE INSIGHTS
// ----------------------------------------------------
function renderSection6_ExecutiveInsights() {
  const listEl = document.getElementById('insights-list');
  const insights = dashboardData.section_6_executive_insights;
  if (!listEl || !insights) return;

  listEl.innerHTML = insights.map(text => `<li>${text}</li>`).join('');
}

// ----------------------------------------------------
// SECTION 7: EARLY WARNING SYSTEM
// ----------------------------------------------------
function renderSection7_EarlyWarningSystem() {
  const grid = document.getElementById('early-warning-grid');
  const warningList = dashboardData.section_7_early_warning_system || [];
  if (!grid) return;

  grid.innerHTML = warningList.map(item => `
    <div class="warning-card">
      <div class="warning-card-header">
        <div>
          <div class="warning-cand-name">🚨 #${item.rank} ${item.name}</div>
          <div class="warning-cand-sub">ID: ${item.emp_id} | Track: ${item.department} | Mentor: ${item.mentor}</div>
        </div>
        <span class="warning-score-badge">${item.overall_score}/100</span>
      </div>

      <div class="warning-areas-box">
        <strong>Areas to Improve</strong>
        ${item.areas_to_improve}
      </div>

      <div class="warning-action-box">
        <strong>💡 Recommended Action Plan</strong>
        ${item.recommended_action}
      </div>
    </div>
  `).join('');
}

// ----------------------------------------------------
// CANDIDATE SPOTLIGHT RADAR MODAL
// ----------------------------------------------------
function openCandidateModal(empId) {
  if (!dashboardData || !dashboardData.all_candidates) return;

  const candidates = dashboardData.all_candidates;
  const index = candidates.findIndex(c => c.emp_id === empId);
  if (index === -1) return;

  currentModalCandidateIndex = index;
  renderModalContent();

  const overlay = document.getElementById('candidate-modal-overlay');
  if (overlay) overlay.classList.add('active');
}

function closeModal() {
  const overlay = document.getElementById('candidate-modal-overlay');
  if (overlay) overlay.classList.remove('active');
}

function navigateModal(direction) {
  if (!dashboardData || !dashboardData.all_candidates) return;
  const candidates = dashboardData.all_candidates;
  currentModalCandidateIndex = (currentModalCandidateIndex + direction + candidates.length) % candidates.length;
  renderModalContent();
}

function renderModalContent() {
  const candidates = dashboardData.all_candidates;
  const c = candidates[currentModalCandidateIndex];
  if (!c) return;

  // Initials for avatar
  const initials = c.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  document.getElementById('modal-avatar').innerText = initials;
  document.getElementById('modal-name').innerText = c.name;
  document.getElementById('modal-sub').innerText = `ID: ${c.emp_id} | Dept: ${c.department} | Mentor: ${c.mentor || 'Unassigned'}`;
  document.getElementById('modal-score').innerText = c.overall_performance_score;
  document.getElementById('modal-badge-tag').innerText = c.badge;

  const readiness = getCandidateReadiness(c);
  const pill = document.getElementById('modal-readiness-pill');
  if (pill) {
    pill.className = `readiness-pill ${readiness.class}`;
    pill.innerText = readiness.label;
  }

  document.getElementById('m-assessment').innerText = `${c.assessment_score || 0}/50 (${c.assessment_pct || 0}%)`;
  document.getElementById('m-attendance').innerText = `${c.attendance_pct || 0}% (${c.present_days || 0}/${c.total_days || 15} days)`;
  document.getElementById('m-tasks').innerText = `${c.task_completion_pct || 0}%`;
  document.getElementById('m-courses').innerText = `${c.course_completion_pct || 0}%`;
  document.getElementById('m-duo').innerText = `${c.duo_streak || 0} days`;
  document.getElementById('m-ele').innerText = `${c.ele_streak || 0} days`;

  document.getElementById('m-why').innerText = c.why_ranked_here || 'Consistently maintaining strong evaluation marks.';

  // Check if candidate is in leadership support or early warning for specific action plan
  const supp = (dashboardData.section_5_leadership_support || []).find(s => s.name.toLowerCase() === c.name.toLowerCase());
  const warn = (dashboardData.section_7_early_warning_system || []).find(w => w.name.toLowerCase() === c.name.toLowerCase());

  let actionText = 'Maintain high execution consistency and prepare for client billable project alignment.';
  if (warn) actionText = warn.recommended_action;
  else if (supp) actionText = supp.recommended_action;
  else if (c.overall_performance_score >= 90) actionText = 'Fast-track candidate for lead roles and client technical interviews.';

  document.getElementById('m-action').innerText = actionText;
  document.getElementById('modal-nav-info').innerText = `Candidate ${currentModalCandidateIndex + 1} of ${candidates.length}`;

  // Render Competency Radar Chart
  renderModalRadarChart(c);
}

function renderModalRadarChart(c) {
  const ctx = document.getElementById('modalRadarChart')?.getContext('2d');
  if (!ctx || typeof Chart === 'undefined') return;

  if (modalRadarChart) modalRadarChart.destroy();

  const assessmentVal = c.assessment_pct || (c.overall_performance_score || 0);
  const attendanceVal = c.attendance_pct || 0;
  const taskVal = c.task_completion_pct || 0;
  const courseVal = c.course_completion_pct || 0;
  const streakVal = Math.min(100, ((c.duo_streak || 0) + (c.ele_streak || 0)) * 3.3);

  modalRadarChart = new Chart(ctx, {
    type: 'radar',
    data: {
      labels: ['Assessments', 'Attendance', 'Task Execution', 'Course Modules', 'Streaks & Practice'],
      datasets: [{
        label: c.name,
        data: [assessmentVal, attendanceVal, taskVal, courseVal, streakVal],
        backgroundColor: 'rgba(0, 180, 216, 0.25)',
        borderColor: '#00b4d8',
        borderWidth: 2,
        pointBackgroundColor: '#38bdf8',
        pointBorderColor: '#fff',
        pointRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        r: {
          min: 0,
          max: 100,
          grid: { color: 'rgba(255, 255, 255, 0.1)' },
          angleLines: { color: 'rgba(255, 255, 255, 0.1)' },
          pointLabels: { color: '#94a3b8', font: { size: 10, weight: '600' } },
          ticks: { display: false }
        }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });
}

// ----------------------------------------------------
// GUIDED EXECUTIVE STORY MODE / PRESENTER TOUR
// ----------------------------------------------------
function startStoryMode() {
  currentStoryStep = 0;
  const bar = document.getElementById('story-presenter-bar');
  if (bar) bar.classList.add('active');
  updateStoryStepView();
}

function exitStoryMode() {
  const bar = document.getElementById('story-presenter-bar');
  if (bar) bar.classList.remove('active');
  STORY_STEPS.forEach(s => {
    document.getElementById(s.id)?.classList.remove('story-section-focus');
  });
}

function changeStoryStep(direction) {
  currentStoryStep = (currentStoryStep + direction + STORY_STEPS.length) % STORY_STEPS.length;
  updateStoryStepView();
}

function updateStoryStepView() {
  const step = STORY_STEPS[currentStoryStep];
  if (!step) return;

  document.getElementById('story-step-title').innerText = step.title;
  document.getElementById('story-step-subtitle').innerText = step.subtitle;
  document.getElementById('story-step-counter').innerText = `Step ${currentStoryStep + 1} of ${STORY_STEPS.length}`;

  STORY_STEPS.forEach(s => {
    document.getElementById(s.id)?.classList.remove('story-section-focus');
  });

  const sec = document.getElementById(step.id);
  if (sec) {
    sec.classList.add('story-section-focus');
    sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function populateDropdownFilters() {
  if (!dashboardData || !dashboardData.all_candidates) return;

  const depts = [...new Set(dashboardData.all_candidates.map(c => c.department))];
  const mentors = [...new Set(dashboardData.all_candidates.map(c => c.mentor).filter(Boolean))];

  const deptSelect = document.getElementById('filter-dept');
  if (deptSelect) {
    deptSelect.innerHTML = `<option value="ALL">All Departments</option>` + 
      depts.map(d => `<option value="${d}">${d}</option>`).join('');
  }

  const mentorSelect = document.getElementById('filter-mentor');
  if (mentorSelect) {
    mentorSelect.innerHTML = `<option value="ALL">All Mentors</option>` + 
      mentors.map(m => `<option value="${m}">${m}</option>`).join('');
  }
}

function applyFilters() {
  renderSection2_Leaderboard();
}

// ----------------------------------------------------
// CSV EXPORTER
// ----------------------------------------------------
function exportToCSV() {
  if (!dashboardData || !dashboardData.all_candidates) return;

  const headers = ['Rank', 'Employee ID', 'Name', 'Department', 'Mentor', 'Overall Performance Score', 'Trend', 'Badge', 'Why Ranked Here'];
  const rows = dashboardData.all_candidates.map(c => [
    c.rank,
    `"${c.emp_id}"`,
    `"${c.name}"`,
    `"${c.department}"`,
    `"${c.mentor}"`,
    c.overall_performance_score,
    `"${c.trend}"`,
    `"${c.badge}"`,
    `"${c.why_ranked_here}"`
  ]);

  const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `Executive_Leaderboard_${new Date().toISOString().slice(0,10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}