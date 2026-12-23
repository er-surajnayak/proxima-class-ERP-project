from __future__ import annotations

from .models import (
    AssessmentCell,
    AssessmentComparisonRow,
    InstitutionConfig,
    InternalAssessmentEntry,
    SemesterProgressPoint,
    SemesterResult,
    SubjectExamMark,
    SubjectInsight,
    Ward,
    WardProgressSummary,
)


def round_one_decimal(value: float) -> float:
    return round(value, 1)


def format_mark(value: float) -> float | int:
    return int(value) if float(value).is_integer() else round_one_decimal(value)


def calculate_grade(percentage: float, is_pass: bool) -> str:
    if not is_pass or percentage < 40:
        return "F"
    if percentage >= 90:
        return "O"
    if percentage >= 80:
        return "A+"
    if percentage >= 70:
        return "A"
    if percentage >= 60:
        return "B+"
    if percentage >= 50:
        return "B"
    return "C"


def grade_to_points(grade: str) -> int:
    return {
        "O": 10,
        "A+": 9,
        "A": 8,
        "B+": 7,
        "B": 6,
        "C": 5,
    }.get(grade, 0)


def evaluate_subject_mark(
    subject_code: str,
    subject_name: str,
    internal_marks: float,
    max_internal: float,
    external_marks: float,
    max_external: float,
    config: InstitutionConfig,
) -> SubjectExamMark:
    clamped_int = max(0.0, min(float(internal_marks), float(max_internal)))
    clamped_ext = max(0.0, min(float(external_marks), float(max_external)))
    total_marks = clamped_int + clamped_ext
    max_total = float(max_internal) + float(max_external)
    percentage = round_one_decimal((total_marks / max_total) * 100) if max_total > 0 else 0.0

    internal_pct = (clamped_int / max_internal) * 100 if max_internal > 0 else 100.0
    external_pct = (clamped_ext / max_external) * 100 if max_external > 0 else 100.0

    is_pass = (
        percentage >= config.passPercentageRule
        and internal_pct >= config.internalPassMinPercent
        and external_pct >= config.externalPassMinPercent
    )
    grade = calculate_grade(percentage, is_pass)

    return SubjectExamMark(
        subjectCode=subject_code,
        subjectName=subject_name,
        internalMarks=format_mark(clamped_int),
        maxInternal=format_mark(max_internal),
        externalMarks=format_mark(clamped_ext),
        maxExternal=format_mark(max_external),
        totalMarks=format_mark(total_marks),
        maxTotal=format_mark(max_total),
        percentage=percentage,
        grade=grade,
        status="Pass" if is_pass else "Fail",
    )


def summarize_semester_result(subjects: list[SubjectExamMark]) -> dict[str, object]:
    total_marks = sum(s.totalMarks for s in subjects)
    max_total = sum(s.maxTotal for s in subjects)
    percentage = round_one_decimal((total_marks / max_total) * 100) if max_total > 0 else 0.0
    sgpa = (
        round_one_decimal(sum(grade_to_points(s.grade) for s in subjects) / len(subjects))
        if subjects
        else 0.0
    )
    result_status = "Pass" if subjects and all(s.status == "Pass" for s in subjects) else "Fail"
    return {
        "totalMarks": format_mark(total_marks),
        "maxTotal": format_mark(max_total),
        "percentage": percentage,
        "sgpa": sgpa,
        "resultStatus": result_status,
    }


def compute_internal_comparison(
    entries: list[InternalAssessmentEntry],
) -> tuple[list[AssessmentComparisonRow], list[str]]:
    sorted_entries = sorted(entries, key=lambda e: (e.examDate, e.assessmentCode))
    assessment_order: list[str] = []
    for entry in sorted_entries:
        if entry.assessmentCode not in assessment_order:
            assessment_order.append(entry.assessmentCode)

    by_subject: dict[str, AssessmentComparisonRow] = {}
    for entry in sorted_entries:
        row = by_subject.get(entry.subjectCode)
        if row is None:
            row = AssessmentComparisonRow(
                subjectCode=entry.subjectCode,
                subjectName=entry.subjectName,
                assessments={},
                trend="single",
            )
            by_subject[entry.subjectCode] = row

        pct = (
            round_one_decimal((entry.marksObtained / entry.maxMarks) * 100)
            if entry.maxMarks > 0
            else 0.0
        )
        row.assessments[entry.assessmentCode] = AssessmentCell(
            marksObtained=format_mark(entry.marksObtained),
            maxMarks=format_mark(entry.maxMarks),
            percentage=pct,
        )

    for row in by_subject.values():
        present = [
            row.assessments[code].marksObtained
            for code in assessment_order
            if code in row.assessments
        ]
        if len(present) >= 2:
            latest = present[-1]
            previous = present[-2]
            delta = round_one_decimal(latest - previous)
            row.latestMarks = latest
            row.previousMarks = previous
            row.delta = format_mark(delta)
            row.trend = "improved" if delta > 0 else "declined" if delta < 0 else "steady"
        elif len(present) == 1:
            row.latestMarks = present[0]
            row.trend = "single"

    rows = sorted(by_subject.values(), key=lambda r: r.subjectCode)
    return rows, assessment_order


def compute_ward_progress(
    ward: Ward,
    results: list[SemesterResult],
    internals: list[InternalAssessmentEntry],
    threshold_percent: float,
) -> WardProgressSummary:
    sorted_results = sorted(results, key=lambda r: r.semester)
    semester_history = [
        SemesterProgressPoint(
            semester=res.semester,
            termLabel=res.termLabel,
            totalMarks=res.totalMarks,
            maxTotal=res.maxTotal,
            percentage=res.percentage,
            sgpa=res.sgpa,
            resultStatus=res.resultStatus,
        )
        for res in sorted_results
    ]

    overall_total = sum(r.totalMarks for r in sorted_results)
    overall_max = sum(r.maxTotal for r in sorted_results)
    overall_pct = round_one_decimal((overall_total / overall_max) * 100) if overall_max > 0 else 0.0
    cgpa = (
        round_one_decimal(sum(r.sgpa for r in sorted_results) / len(sorted_results))
        if sorted_results
        else 0.0
    )

    latest_result = sorted_results[-1] if sorted_results else None
    previous_result = sorted_results[-2] if len(sorted_results) >= 2 else None

    latest_semester = latest_result.semester if latest_result else ward.currentSemester
    latest_percentage = latest_result.percentage if latest_result else 0.0
    semester_delta = (
        round_one_decimal(latest_result.percentage - previous_result.percentage)
        if latest_result and previous_result
        else None
    )

    current_internals = [e for e in internals if e.semester == ward.currentSemester]
    target_internals = (
        current_internals
        if current_internals
        else [e for e in internals if e.semester == latest_semester]
    )

    comparison_rows, assessment_order = compute_internal_comparison(target_internals)
    comp_map = {row.subjectCode: row for row in comparison_rows}

    subject_insights: list[SubjectInsight] = []
    if latest_result and latest_result.semester == ward.currentSemester:
        for subj in latest_result.subjects:
            comp = comp_map.get(subj.subjectCode)
            category = (
                "attention"
                if subj.percentage < threshold_percent or subj.status == "Fail"
                else "strength"
                if subj.percentage >= 80
                else "on-track"
            )
            subject_insights.append(
                SubjectInsight(
                    subjectCode=subj.subjectCode,
                    subjectName=subj.subjectName,
                    percentage=subj.percentage,
                    totalMarks=subj.totalMarks,
                    maxTotal=subj.maxTotal,
                    trend=comp.trend if comp else "single",
                    delta=comp.delta if comp else None,
                    category=category,
                )
            )
    else:
        for comp in comparison_rows:
            present_codes = [c for c in assessment_order if c in comp.assessments]
            latest_cell = comp.assessments[present_codes[-1]] if present_codes else None
            pct = latest_cell.percentage if latest_cell else 0.0
            category = (
                "attention"
                if pct < threshold_percent
                else "strength"
                if pct >= 80
                else "on-track"
            )
            subject_insights.append(
                SubjectInsight(
                    subjectCode=comp.subjectCode,
                    subjectName=comp.subjectName,
                    percentage=pct,
                    totalMarks=latest_cell.marksObtained if latest_cell else 0,
                    maxTotal=latest_cell.maxMarks if latest_cell else 0,
                    trend=comp.trend,
                    delta=comp.delta,
                    category=category,
                )
            )

    strengths = sorted(
        [s for s in subject_insights if s.category == "strength"],
        key=lambda s: s.percentage,
        reverse=True,
    )
    needs_attention = sorted(
        [s for s in subject_insights if s.category == "attention" or s.trend == "declined"],
        key=lambda s: s.percentage,
    )

    if semester_delta is None:
        trend_phrase = "Baseline academic record is available."
    elif semester_delta > 0:
        trend_phrase = (
            f"Overall percentage improved by +{semester_delta}% compared to the previous semester."
        )
    elif semester_delta < 0:
        trend_phrase = (
            f"Overall percentage decreased by {semester_delta}% compared to the previous semester."
        )
    else:
        trend_phrase = "Overall percentage remained steady compared to the previous semester."

    strength_names = [s.subjectName for s in strengths[:2]]
    attention_names = [s.subjectName for s in needs_attention[:2]]
    strength_phrase = (
        f" Strongest performance in {' and '.join(strength_names)}." if strength_names else ""
    )
    attention_phrase = (
        f" Focus recommended for {' and '.join(attention_names)}."
        if attention_names
        else " All tracked subjects are meeting target thresholds."
    )

    return WardProgressSummary(
        ward=ward,
        overallTotalMarks=format_mark(overall_total),
        overallMaxTotal=format_mark(overall_max),
        overallPercentage=overall_pct,
        cgpa=cgpa,
        latestSemester=latest_semester,
        latestPercentage=latest_percentage,
        semesterDelta=semester_delta,
        semesterHistory=semester_history,
        assessmentComparison=comparison_rows,
        assessmentOrder=assessment_order,
        subjectInsights=subject_insights,
        strengths=strengths,
        needsAttention=needs_attention,
        narrativeSummary=f"{trend_phrase}{strength_phrase}{attention_phrase}",
        thresholdPercent=threshold_percent,
    )
