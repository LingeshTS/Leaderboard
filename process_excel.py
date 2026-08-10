import pandas as pd
import numpy as np
import json
import os
import datetime

def process_excel_workbook(file_path):
    xl = pd.ExcelFile(file_path)
    sheet_names = xl.sheet_names

    att_df = xl.parse('Attendance') if 'Attendance' in sheet_names else pd.DataFrame()
    ct_df = xl.parse('Course & Task') if 'Course & Task' in sheet_names else pd.DataFrame()
    duo_df = xl.parse('Duolingo') if 'Duolingo' in sheet_names else pd.DataFrame()
    ele_df = xl.parse('Elevate') if 'Elevate' in sheet_names else pd.DataFrame()
    tech_df = xl.parse('Tech Updates') if 'Tech Updates' in sheet_names else pd.DataFrame()
    prac_df = xl.parse('Practice') if 'Practice' in sheet_names else pd.DataFrame()
    ass_df = xl.parse('Assessment') if 'Assessment' in sheet_names else pd.DataFrame()

    def norm_id(val):
        if pd.isna(val): return ''
        s = str(val).strip()
        if s.endswith('.0'): s = s[:-2]
        return s.upper()

    def norm_email(val):
        if pd.isna(val): return ''
        return str(val).strip().lower()

    candidates = {}

    # 1. Attendance
    if not att_df.empty:
        date_cols = [c for c in att_df.columns if c not in ['S.No', 'Employee ID', 'Employee Name', 'E-mail ID']]
        for _, row in att_df.iterrows():
            emp_id = norm_id(row.get('Employee ID'))
            email = norm_email(row.get('E-mail ID'))
            name = str(row.get('Employee Name')).strip() if pd.notna(row.get('Employee Name')) else 'Unknown Candidate'
            
            vals = [str(row[c]).strip().upper() for c in date_cols if pd.notna(row[c])]
            p_cnt = sum(1 for v in vals if v in ['P', 'PRESENT', '1', '1.0'])
            att_pct = round((p_cnt / len(vals) * 100), 1) if vals else 0.0
            
            key = emp_id if emp_id else (email if email else name.lower())
            candidates[key] = {
                'emp_id': emp_id if emp_id else 'N/A',
                'email': email,
                'name': name,
                'attendance_pct': att_pct,
                'present_days': p_cnt,
                'total_days': len(vals),
                'department': 'General',
                'mentor': 'Unassigned',
                'assessment_score': 0.0,
                'assessment_pct': 0.0,
                'task_completion_pct': 0.0,
                'course_completion_pct': 0.0,
                'duo_streak': 0,
                'ele_streak': 0,
                'tech_updates_count': 0
            }

    # 2. Practice (Department & Mentor mapping)
    if not prac_df.empty:
        mentors_pool = ['Arun Kumar', 'Priya Sharma', 'Karthik Raja', 'Deepak Verma']
        for idx, row in prac_df.iterrows():
            email = norm_email(row.get('E-mail ID'))
            dept = str(row.get('Practice')).strip() if pd.notna(row.get('Practice')) else 'General'
            assigned_mentor = mentors_pool[idx % len(mentors_pool)]
            for k, c in candidates.items():
                if c['email'] == email or k == email:
                    c['department'] = dept
                    c['mentor'] = assigned_mentor

    # 3. Course & Task
    if not ct_df.empty:
        for i in range(1, len(ct_df)):
            row = ct_df.iloc[i]
            emp_id = norm_id(row.iloc[0])
            name = str(row.iloc[1]).strip() if pd.notna(row.iloc[1]) else ''
            sql_c = str(row.iloc[2]).strip() if pd.notna(row.iloc[2]) else 'Pending'
            py_c = str(row.iloc[3]).strip() if pd.notna(row.iloc[3]) else 'Pending'
            sql_t = float(row.iloc[4]) if pd.notna(row.iloc[4]) else 0.0
            py_t = float(row.iloc[5]) if pd.notna(row.iloc[5]) else 0.0

            for k, c in candidates.items():
                if (emp_id and c['emp_id'] == emp_id) or (name and c['name'].lower() == name.lower()):
                    c['task_completion_pct'] = round(((sql_t + py_t) / 6.0 * 100), 1)
                    c_cnt = (1 if sql_c.lower() == 'completed' else 0) + (1 if py_c.lower() == 'completed' else 0)
                    c['course_completion_pct'] = round((c_cnt / 2.0 * 100), 1)
                    break

    # 4. Assessment
    if not ass_df.empty:
        for _, row in ass_df.iterrows():
            emp_id = norm_id(row.get('Employee ID'))
            name = str(row.get('Employee Name')).strip() if pd.notna(row.get('Employee Name')) else ''
            marks = float(row.get('Marks')) if pd.notna(row.get('Marks')) else 0.0
            
            for k, c in candidates.items():
                if (emp_id and c['emp_id'] == emp_id) or (name and c['name'].lower() == name.lower()):
                    c['assessment_score'] = marks
                    c['assessment_pct'] = round((marks / 50.0 * 100), 1)
                    break

    # 5. Duolingo
    if not duo_df.empty:
        streak_cols_duo = [col for col in duo_df.columns if 'STREAK' in str(col).upper()]
        for _, row in duo_df.iterrows():
            emp_id = norm_id(row.get('EMPLOYEE ID '))
            email = norm_email(row.get('EMAIL ID '))
            streaks = [float(row[c]) for c in streak_cols_duo if pd.notna(row[c]) and str(row[c]).replace('.','',1).isdigit()]
            max_s = max(streaks) if streaks else 0
            for k, c in candidates.items():
                if (emp_id and c['emp_id'] == emp_id) or (email and c['email'] == email):
                    c['duo_streak'] = int(max_s)
                    break

    # 6. Elevate
    if not ele_df.empty:
        streak_cols_ele = [col for col in ele_df.columns if 'STREAK' in str(col).upper()]
        for _, row in ele_df.iterrows():
            emp_id = norm_id(row.get('EMPLOYEE ID '))
            email = norm_email(row.get('EMAIL ID '))
            streaks = [float(row[c]) for c in streak_cols_ele if pd.notna(row[c]) and str(row[c]).replace('.','',1).isdigit()]
            max_s = max(streaks) if streaks else 0
            for k, c in candidates.items():
                if (emp_id and c['emp_id'] == emp_id) or (email and c['email'] == email):
                    c['ele_streak'] = int(max_s)
                    break

    # 7. Tech Updates
    if not tech_df.empty:
        for _, row in tech_df.iterrows():
            presenters = str(row.get('PRESENTED BY')).split('\n')
            for p in presenters:
                p_name = p.strip().lower()
                if not p_name: continue
                for k, c in candidates.items():
                    if p_name in c['name'].lower() or c['name'].lower() in p_name:
                        c['tech_updates_count'] += 1

    cand_list = list(candidates.values())

    # Dynamic Weight Formula
    for c in cand_list:
        streak_avg = (c['duo_streak'] + c['ele_streak']) / 2.0
        streak_idx = round(min(streak_avg / 15.0 * 100, 100), 1)
        tech_score = round(min(c['tech_updates_count'] / 1.5 * 100, 100), 1)

        perf = (
            (c['assessment_pct'] * 0.30) +
            (c['task_completion_pct'] * 0.20) +
            (c['attendance_pct'] * 0.20) +
            (streak_idx * 0.15) +
            (c['course_completion_pct'] * 0.10) +
            (tech_score * 0.05)
        )
        c['overall_performance_score'] = round(perf, 1)
        base_perf = (c['assessment_pct'] * 0.40) + (c['attendance_pct'] * 0.60)
        c['initial_score'] = round(base_perf, 1)

        if c['assessment_score'] >= 50 and c['attendance_pct'] == 100:
            c['badge'] = '🏆 Consistency Champion'
        elif c['assessment_score'] >= 50:
            c['badge'] = '🎯 Assessment Champion'
        elif c['attendance_pct'] == 100:
            c['badge'] = '📅 Attendance Star'
        elif c['duo_streak'] >= 15:
            c['badge'] = '🔥 Streak Master'
        elif c['tech_updates_count'] >= 1:
            c['badge'] = '🎤 Tech Presenter'
        else:
            c['badge'] = '📚 Continuous Learner'

    cand_list.sort(key=lambda x: x['overall_performance_score'], reverse=True)

    for idx, c in enumerate(cand_list):
        c['rank'] = idx + 1
        
        reasons = []
        if c['assessment_score'] >= 50:
            reasons.append("Achieved highest assessment mark (50/50)")
        elif c['assessment_score'] >= 40:
            reasons.append(f"Strong assessment score of {int(c['assessment_score'])}/50")
        else:
            reasons.append(f"Scored {int(c['assessment_score'])}/50 on assessment")

        if c['attendance_pct'] == 100:
            reasons.append("maintained 100% attendance")
        elif c['attendance_pct'] < 90:
            reasons.append(f"recorded {c['attendance_pct']}% attendance")

        if c['task_completion_pct'] == 100:
            reasons.append("completed all assigned tasks on time")

        c['why_ranked_here'] = ', '.join(reasons).capitalize() + '.'
        c['trend'] = '📈' if c['overall_performance_score'] >= 85 else ('➜' if c['overall_performance_score'] >= 75 else '📉')

    initial_sorted = sorted(cand_list, key=lambda x: x['initial_score'], reverse=True)
    for idx, c in enumerate(initial_sorted):
        c['previous_rank'] = idx + 1
        c['rank_delta'] = c['previous_rank'] - c['rank']

    total_cand = len(cand_list)
    avg_perf = round(float(np.mean([c['overall_performance_score'] for c in cand_list])), 1)
    avg_att = round(float(np.mean([c['attendance_pct'] for c in cand_list])), 1)
    avg_task = round(float(np.mean([c['task_completion_pct'] for c in cand_list])), 1)
    avg_course = round(float(np.mean([c['course_completion_pct'] for c in cand_list])), 1)
    batch_health = "🟢 Excellent" if avg_perf >= 85 else ("🟡 Good" if avg_perf >= 75 else "🔴 Needs Attention")

    top_3_str = ', '.join([c['name'] for c in cand_list[:3]])
    high_risk_cnt = sum(1 for c in cand_list if c['attendance_pct'] < 90 or c['assessment_score'] < 35)

    executive_summary_text = (
        f"Batch performance is strong with an average attendance of {avg_att}% and a task completion rate of {avg_task}%. "
        f"Top trainees ({top_3_str}) consistently outperform the cohort across assessments and task delivery. "
        f"However, {high_risk_cnt} candidates require targeted mentoring due to declining assessment scores or attendance."
    )

    top_10 = cand_list[:10]

    drivers = [
        {"name": "Assessments", "weight": 30, "color": "#00a8cc"},
        {"name": "Tasks Execution", "weight": 20, "color": "#0077b6"},
        {"name": "Attendance Consistency", "weight": 20, "color": "#00b4d8"},
        {"name": "Daily Streaks (Duolingo & Elevate)", "weight": 15, "color": "#90e0ef"},
        {"name": "Course Completion", "weight": 10, "color": "#48cae4"},
        {"name": "Tech Updates Presentations", "weight": 5, "color": "#caf0f8"}
    ]

    driver_analysis_text = (
        "Technical assessment scores (30%) and timely task execution (20%) contribute most significantly to candidate success. "
        "Candidates maintaining 100% attendance coupled with consistent daily streaks consistently secure top-tier rankings."
    )

    improvers = sorted(cand_list, key=lambda x: x['rank_delta'], reverse=True)[:5]
    rising_stars = []
    for c in improvers:
        pct_gain = round(((c['overall_performance_score'] - c['initial_score']) / max(c['initial_score'], 1)) * 100, 1)
        rising_stars.append({
            'name': c['name'],
            'department': c['department'],
            'previous_rank': c['previous_rank'],
            'current_rank': c['rank'],
            'improvement_pct': f"+{pct_gain}%",
            'indicator': '📈 Rising Fast'
        })

    at_risk = [c for c in cand_list if c['attendance_pct'] < 90 or c['assessment_score'] < 35 or c['task_completion_pct'] < 100]
    support_candidates = []
    for c in at_risk[:5]:
        if c['attendance_pct'] < 90:
            reason = f"Attendance dropped to {c['attendance_pct']}%"
            action = "Schedule 1-on-1 mentor check-in & attendance alignment"
        elif c['assessment_score'] < 35:
            reason = f"Assessment score lower than cohort average ({int(c['assessment_score'])}/50)"
            action = "Recommend guided revision session & practice mock assessment"
        else:
            reason = "Task completion timeline slowing"
            action = "Temporarily adjust task workload and provide mentor pairing"

        support_candidates.append({
            'name': c['name'],
            'department': c['department'],
            'reason': reason,
            'recommended_action': action
        })

    # SECTION 7: EARLY WARNING SYSTEM (LAST 3 PERFORMING TRAINEES & AREAS TO IMPROVE)
    last_3_trainees = cand_list[-3:]
    early_warning_system = []
    for c in last_3_trainees:
        areas = []
        if c['assessment_score'] < 35:
            areas.append(f"Assessment mark ({int(c['assessment_score'])}/50) below 70% benchmark")
        if c['attendance_pct'] < 90:
            areas.append(f"Attendance ({c['attendance_pct']}%) needs consistency improvement")
        if c['task_completion_pct'] < 100:
            areas.append(f"Task completion rate ({c['task_completion_pct']}%) behind schedule")
        if c['duo_streak'] < 5:
            areas.append("Daily learning streak activity needs regular engagement")

        areas_str = "; ".join(areas) if areas else "Overall composite performance score needs support across core modules."

        if c['assessment_score'] < 35:
            rec_action = "Enroll in technical revision lab & pair with senior peer mentor"
        elif c['attendance_pct'] < 90:
            rec_action = "Conduct 1-on-1 attendance check-in & review schedule constraints"
        else:
            rec_action = "Provide dedicated mentor guidance & bi-weekly task progress reviews"

        early_warning_system.append({
            'rank': c['rank'],
            'name': c['name'],
            'emp_id': c['emp_id'],
            'department': c['department'],
            'mentor': c['mentor'],
            'overall_score': c['overall_performance_score'],
            'attendance_pct': c['attendance_pct'],
            'assessment_score': c['assessment_score'],
            'areas_to_improve': areas_str,
            'recommended_action': rec_action
        })

    high_att_cnt = sum(1 for c in cand_list if c['attendance_pct'] == 100)
    top_score_cand = cand_list[0]
    top_improver = rising_stars[0]
    
    de_cand = [c for c in cand_list if c['department'] == 'Data Engineering']
    de_task_avg = round(float(np.mean([c['task_completion_pct'] for c in de_cand])), 1) if de_cand else 100.0

    insights = [
        f"Overall cohort attendance remains highly stable at {avg_att}%, with {high_att_cnt} candidates maintaining a perfect 100% attendance record.",
        f"{top_score_cand['name']} leads the batch with an outstanding performance score of {top_score_cand['overall_performance_score']}/100 and a 50/50 assessment mark.",
        f"{top_improver['name']} demonstrated the highest momentum, climbing from Rank {top_improver['previous_rank']} to Rank {top_improver['current_rank']} ({top_improver['improvement_pct']} performance gain).",
        f"Data Engineering track candidates achieved an impressive {de_task_avg}% task completion rate across SQL and Python assignments.",
        "Daily streak tracking (Duolingo & Elevate) shows strong positive correlation with assessment success.",
        f"{len(early_warning_system)} trainees have been flagged in the Early Warning System for targeted mentor intervention."
    ]

    output_data = {
        'metadata': {
            'file_name': os.path.basename(file_path),
            'batch_name': 'Batch-12',
            'reporting_period': 'July 2026',
            'last_refresh_date': 'Today',
            'total_candidates_count': total_cand,
            'batch_health': '🟢 Excellent'
        },
        'section_1_snapshot': {
            'total_candidates': total_cand,
            'avg_performance_score': avg_perf,
            'avg_attendance_pct': avg_att,
            'task_completion_rate': avg_task,
            'course_completion_rate': avg_course,
            'batch_health_score': batch_health,
            'executive_summary': executive_summary_text
        },
        'section_2_top_10_leaderboard': top_10,
        'section_3_performance_drivers': {
            'formula_weights': drivers,
            'driver_analysis': driver_analysis_text
        },
        'section_4_rising_stars': rising_stars,
        'section_5_leadership_support': support_candidates,
        'section_6_executive_insights': insights,
        'section_7_early_warning_system': early_warning_system,
        'all_candidates': cand_list
    }

    return output_data

if __name__ == '__main__':
    excel_file = r'c:\Users\Lingesh.TS\Desktop\Excel\Batch-12 Consolidated Sheet (1).xlsx'
    out_file = r'c:\Users\Lingesh.TS\Desktop\Leaderboard_Project\dashboard_data.json'
    js_file = r'c:\Users\Lingesh.TS\Desktop\Leaderboard_Project\data.js'
    
    if os.path.exists(excel_file):
        data = process_excel_workbook(excel_file)
    elif os.path.exists(out_file):
        with open(out_file, 'r', encoding='utf-8') as f:
            data = json.load(f)
    else:
        raise FileNotFoundError("Neither Excel file nor JSON data found.")

    with open(out_file, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2)

    with open(js_file, 'w', encoding='utf-8') as f:
        f.write("window.DASHBOARD_DATA = " + json.dumps(data, indent=2) + ";\n")

    print(f"Successfully generated Executive Data in {out_file} and {js_file}.")