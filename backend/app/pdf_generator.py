from __future__ import annotations

from io import BytesIO
from .calculations import round_one_decimal
from .models import InternalAssessmentEntry, SemesterResult, Ward


def _minimal_pdf_fallback(title: str, lines: list[str]) -> bytes:
    """Produce a minimal valid single-page PDF if ReportLab is unavailable."""
    safe_lines = [title, ""] + lines[:40]
    text_ops = ["BT", "/F1 10 Tf", "50 760 Td", "14 TL"]
    for idx, line in enumerate(safe_lines):
        escaped = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        if idx == 0:
            text_ops.append(f"({escaped}) Tj")
        else:
            text_ops.append(f"T* ({escaped}) Tj")
    text_ops.append("ET")
    stream_bytes = "\n".join(text_ops).encode("latin-1", errors="replace")

    objects = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj\n",
        b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
        f"5 0 obj << /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
        + stream_bytes
        + b"\nendstream endobj\n",
    ]

    buffer = BytesIO()
    buffer.write(b"%PDF-1.4\n")
    offsets: list[int] = []
    for obj in objects:
        offsets.append(buffer.tell())
        buffer.write(obj)
    xref_start = buffer.tell()
    buffer.write(f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode("ascii"))
    for offset in offsets:
        buffer.write(f"{offset:010d} 00000 n \n".encode("ascii"))
    buffer.write(
        f"trailer << /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_start}\n%%EOF\n".encode(
            "ascii"
        )
    )
    return buffer.getvalue()


def generate_semester_report_pdf(
    institution_name: str,
    ward: Ward,
    parent_name: str,
    result: SemesterResult,
) -> bytes:
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
    except ImportError:
        lines = [
            f"{institution_name} - Academic Performance Report",
            f"Student: {ward.name} ({ward.usn}) | {ward.program}",
            f"Term: {result.termLabel} | Parent: {parent_name}",
            "-" * 72,
        ]
        for s in result.subjects:
            lines.append(
                f"{s.subjectCode} {s.subjectName}: Int {s.internalMarks}/{s.maxInternal}, Ext {s.externalMarks}/{s.maxExternal}, Total {s.totalMarks}/{s.maxTotal}, Grade {s.grade} ({s.status})"
            )
        lines.append("-" * 72)
        lines.append(
            f"Total = {result.totalMarks}/{result.maxTotal} | Percentage = {result.percentage}% | SGPA = {result.sgpa} | Result = {result.resultStatus}"
        )
        return _minimal_pdf_fallback(institution_name, lines)

    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=36, rightMargin=36, topMargin=36, bottomMargin=36)
    styles = getSampleStyleSheet()
    elements = [
        Paragraph(f"<b>{institution_name}</b>", styles["Title"]),
        Paragraph(f"Parents Portal — Official Academic Performance Report ({result.termLabel})", styles["Heading3"]),
        Spacer(1, 10),
    ]

    meta_table = Table(
        [
            ["Student Name", ward.name, "USN / ID", ward.usn],
            ["Program", ward.program, "Section & Year", f"Sec {ward.section} ({ward.academicYear})"],
            ["Parent / Guardian", parent_name, "Faculty Mentor", ward.mentorName],
        ],
        colWidths=[95, 165, 95, 165],
    )
    meta_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#f4f4f4")),
                ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#f4f4f4")),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#c6c6c6")),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.extend([meta_table, Spacer(1, 14)])

    rows = [["Code", "Subject", "Internal", "External", "Total", "%", "Grade", "Status"]]
    for s in result.subjects:
        rows.append(
            [
                s.subjectCode,
                s.subjectName,
                f"{s.internalMarks}/{s.maxInternal}",
                f"{s.externalMarks}/{s.maxExternal}",
                f"{s.totalMarks}/{s.maxTotal}",
                f"{s.percentage}%",
                s.grade,
                s.status,
            ]
        )

    marks_table = Table(rows, colWidths=[58, 152, 58, 58, 58, 42, 42, 52])
    marks_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f62fe")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("ALIGN", (2, 0), (-1, -1), "CENTER"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f4f4f4")]),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#c6c6c6")),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.extend([marks_table, Spacer(1, 14)])
    elements.append(
        Paragraph(
            f"<b>Summary:</b> Total = {result.totalMarks}/{result.maxTotal} &nbsp;&nbsp;|&nbsp;&nbsp; Percentage = {result.percentage}% &nbsp;&nbsp;|&nbsp;&nbsp; SGPA = {result.sgpa} &nbsp;&nbsp;|&nbsp;&nbsp; Result = {result.resultStatus}",
            styles["Normal"],
        )
    )
    elements.append(Spacer(1, 6))
    elements.append(Paragraph(f"Remarks: {result.remarks}", styles["Normal"]))
    doc.build(elements)
    return buf.getvalue()


def generate_internal_report_pdf(
    institution_name: str,
    ward: Ward,
    parent_name: str,
    semester_label: str,
    entries: list[InternalAssessmentEntry],
) -> bytes:
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
    except ImportError:
        lines = [
            f"{institution_name} - Internal Assessment Report ({semester_label})",
            f"Student: {ward.name} ({ward.usn}) | Parent: {parent_name}",
            "-" * 72,
        ]
        for e in entries:
            pct = round_one_decimal((e.marksObtained / e.maxMarks) * 100) if e.maxMarks > 0 else 0
            lines.append(
                f"{e.assessmentCode} ({e.examDate}) | {e.subjectCode} {e.subjectName}: {e.marksObtained}/{e.maxMarks} ({pct}%)"
            )
        return _minimal_pdf_fallback(institution_name, lines)

    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=36, rightMargin=36, topMargin=36, bottomMargin=36)
    styles = getSampleStyleSheet()
    elements = [
        Paragraph(f"<b>{institution_name}</b>", styles["Title"]),
        Paragraph(f"Internal Assessment Marks Report — {semester_label}", styles["Heading3"]),
        Paragraph(f"Student: <b>{ward.name}</b> ({ward.usn}) | Parent: {parent_name}", styles["Normal"]),
        Spacer(1, 12),
    ]

    rows = [["Assessment", "Exam Date", "Code", "Subject", "Obtained", "Max", "%"]]
    for e in entries:
        pct = round_one_decimal((e.marksObtained / e.maxMarks) * 100) if e.maxMarks > 0 else 0
        rows.append(
            [
                e.assessmentCode,
                e.examDate,
                e.subjectCode,
                e.subjectName,
                str(e.marksObtained),
                str(e.maxMarks),
                f"{pct}%",
            ]
        )

    table = Table(rows, colWidths=[68, 70, 62, 165, 55, 45, 55])
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f62fe")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("ALIGN", (4, 0), (-1, -1), "CENTER"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f4f4f4")]),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#c6c6c6")),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(table)
    doc.build(elements)
    return buf.getvalue()
