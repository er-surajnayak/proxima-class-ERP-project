import sqlite3
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BASE_DIR / "data"
UPLOAD_DIR = BASE_DIR / "uploads" / "notes"
DB_PATH = DATA_DIR / "notes.db"


def get_connection() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = get_connection()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS notes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                topic_name TEXT NOT NULL,
                subject TEXT NOT NULL,
                semester INTEGER NOT NULL,
                department TEXT NOT NULL,
                description TEXT NOT NULL,
                file_name TEXT NOT NULL,
                stored_name TEXT NOT NULL,
                file_ext TEXT NOT NULL,
                file_size INTEGER NOT NULL,
                uploader_id TEXT NOT NULL,
                uploader_name TEXT NOT NULL,
                upload_date TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending'
            );

            CREATE TABLE IF NOT EXISTS note_bookmarks (
                user_id TEXT NOT NULL,
                note_id INTEGER NOT NULL,
                PRIMARY KEY (user_id, note_id)
            );

            CREATE TABLE IF NOT EXISTS note_likes (
                user_id TEXT NOT NULL,
                note_id INTEGER NOT NULL,
                PRIMARY KEY (user_id, note_id)
            );

            CREATE TABLE IF NOT EXISTS note_ratings (
                user_id TEXT NOT NULL,
                note_id INTEGER NOT NULL,
                rating INTEGER NOT NULL,
                PRIMARY KEY (user_id, note_id)
            );

            CREATE TABLE IF NOT EXISTS note_reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                note_id INTEGER NOT NULL,
                user_id TEXT NOT NULL,
                reporter_name TEXT NOT NULL,
                reason TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )
        conn.commit()

        _seed_sample_notes(conn)
    finally:
        conn.close()


def _pdf_bytes(title: str, body_lines: list[str]) -> bytes:
    """Build a small but structurally valid one-page PDF (correct xref offsets)."""

    def esc(text: str) -> str:
        return text.replace("\\", r"\\").replace("(", r"\(").replace(")", r"\)")

    ops = [f"BT /F1 16 Tf 60 760 Td ({esc(title)}) Tj ET"]
    y = 726
    for line in body_lines:
        ops.append(f"BT /F1 11 Tf 60 {y} Td ({esc(line)}) Tj ET")
        y -= 18
    stream = "\n".join(ops).encode("latin-1")

    objects: list[bytes] = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        (
            b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>"
        ),
        b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]

    out = bytearray(b"%PDF-1.4\n")
    offsets: list[int] = []
    for index, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out += f"{index} 0 obj\n".encode() + obj + b"\nendobj\n"

    xref_pos = len(out)
    out += f"xref\n0 {len(objects) + 1}\n".encode()
    out += b"0000000000 65535 f \n"
    for off in offsets:
        out += f"{off:010d} 00000 n \n".encode()
    out += (
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
        f"startxref\n{xref_pos}\n%%EOF\n"
    ).encode()
    return bytes(out)


def _sample_notes() -> list[dict[str, Any]]:
    return [
        {
            "topic_name": "Asymptotic Notation & Recurrence Relations",
            "subject": "Data Structures & Algorithms",
            "semester": 3,
            "department": "CSE",
            "description": "Complete lecture notes covering Big-O, Theta, Omega, and Master Theorem with solved examples.",
            "file_name": "DSA_Asymptotic_Analysis.pdf",
            "stored_name": "seed_dsa_1.pdf",
            "file_ext": ".pdf",
            "uploader_id": "fac-001",
            "uploader_name": "Dr. Meera Nair",
            "upload_date": "2026-12-14T10:00:00Z",
            "status": "approved",
            "content": _pdf_bytes(
                "DSA - Asymptotic Notation & Recurrence Relations",
                [
                    "Big-O, Big-Theta and Big-Omega definitions.",
                    "Solving recurrences: substitution, recursion tree, Master Theorem.",
                    "Worked examples on merge sort and binary search.",
                    "Practice: analyse the running time of nested loops.",
                ],
            ),
        },
        {
            "topic_name": "Stacks, Queues & Linked Lists",
            "subject": "Data Structures & Algorithms",
            "semester": 3,
            "department": "CSE",
            "description": "Linear data structures with operations, complexity analysis and interview-style problems.",
            "file_name": "DSA_Linear_Structures.pdf",
            "stored_name": "seed_dsa_4.pdf",
            "file_ext": ".pdf",
            "uploader_id": "fac-001",
            "uploader_name": "Dr. Meera Nair",
            "upload_date": "2026-12-17T11:20:00Z",
            "status": "approved",
            "content": _pdf_bytes(
                "DSA - Stacks, Queues & Linked Lists",
                [
                    "Stack: push, pop, peek - all O(1) at the top.",
                    "Queue, deque and circular queue representations.",
                    "Singly vs doubly linked lists; traversal complexity.",
                    "Applications: balanced parentheses, BFS, LRU cache.",
                ],
            ),
        },
        {
            "topic_name": "Graph Traversal: BFS & DFS",
            "subject": "Data Structures & Algorithms",
            "semester": 3,
            "department": "CSE",
            "description": "Breadth-first and depth-first traversal, topological sort and minimum spanning trees.",
            "file_name": "DSA_Graph_Traversal.doc",
            "stored_name": "seed_dsa_5.doc",
            "file_ext": ".doc",
            "uploader_id": "fac-002",
            "uploader_name": "Prof. R. Sundaram",
            "upload_date": "2026-12-18T09:05:00Z",
            "status": "approved",
            "content": (
                "Graph Traversal - BFS & DFS\n"
                "BFS uses a queue and finds the shortest path in unweighted graphs.\n"
                "DFS uses a stack (or recursion) and is used for cycle detection.\n"
                "Topological ordering works only on directed acyclic graphs.\n"
                "Kruskal and Prim algorithms compute the minimum spanning tree.\n"
            ).encode("utf-8"),
        },
        {
            "topic_name": "Normalization (1NF, 2NF, 3NF, BCNF)",
            "subject": "Database Management Systems",
            "semester": 4,
            "department": "CSE",
            "description": "Step-by-step normalization slides with functional dependency diagrams and ER-to-table mapping.",
            "file_name": "DBMS_Normalization_Slides.pptx",
            "stored_name": "seed_dbms_2.pptx",
            "file_ext": ".pptx",
            "uploader_id": "fac-003",
            "uploader_name": "Dr. Kavitha Rao",
            "upload_date": "2026-12-15T14:30:00Z",
            "status": "approved",
            "content": b"PK\x03\x04Sample PPTX for DBMS Normalization.",
        },
        {
            "topic_name": "SQL Joins, Indexes & Transactions",
            "subject": "Database Management Systems",
            "semester": 4,
            "department": "CSE",
            "description": "Inner/outer joins, B-tree indexing, ACID properties and isolation levels with SQL examples.",
            "file_name": "DBMS_SQL_Transactions.pdf",
            "stored_name": "seed_dbms_4.pdf",
            "file_ext": ".pdf",
            "uploader_id": "fac-003",
            "uploader_name": "Dr. Kavitha Rao",
            "upload_date": "2026-12-19T15:45:00Z",
            "status": "approved",
            "content": _pdf_bytes(
                "DBMS - SQL Joins, Indexes & Transactions",
                [
                    "INNER, LEFT, RIGHT and FULL OUTER joins.",
                    "Clustered vs non-clustered indexes; when an index is skipped.",
                    "ACID: atomicity, consistency, isolation, durability.",
                    "Isolation levels: read uncommitted up to serializable.",
                ],
            ),
        },
        {
            "topic_name": "ER Modeling & Relational Algebra",
            "subject": "Database Management Systems",
            "semester": 4,
            "department": "CSE",
            "description": "Entity-relationship diagrams, cardinality constraints and relational algebra operators.",
            "file_name": "DBMS_ER_Modeling.doc",
            "stored_name": "seed_dbms_5.doc",
            "file_ext": ".doc",
            "uploader_id": "fac-003",
            "uploader_name": "Dr. Kavitha Rao",
            "upload_date": "2026-12-20T10:10:00Z",
            "status": "approved",
            "content": (
                "ER Modeling & Relational Algebra\n"
                "Entities, attributes, weak entities and composite attributes.\n"
                "Relationships: 1:1, 1:M, M:N with total and partial participation.\n"
                "Relational algebra: select, project, join, cartesian product.\n"
                "Converting an ER diagram into relational tables.\n"
            ).encode("utf-8"),
        },
        {
            "topic_name": "CPU Scheduling & Deadlock Avoidance",
            "subject": "Operating Systems",
            "semester": 5,
            "department": "IT",
            "description": "Banker's algorithm, FCFS, SJF, and Round Robin scheduling comparison.",
            "file_name": "OS_CPU_Scheduling.doc",
            "stored_name": "seed_os_3.doc",
            "file_ext": ".doc",
            "uploader_id": "stu-ramya",
            "uploader_name": "Ramyashree S",
            "upload_date": "2026-12-16T09:15:00Z",
            "status": "pending",
            "content": b"Operating Systems - CPU Scheduling & Banker's Algorithm.\n",
        },
    ]


def _seed_sample_notes(conn: sqlite3.Connection) -> None:
    for item in _sample_notes():
        # Always refresh the seed file so in-page previews stay valid...
        (UPLOAD_DIR / item["stored_name"]).write_bytes(item["content"])
        # ...but never duplicate a note that already exists.
        exists = conn.execute(
            "SELECT 1 FROM notes WHERE stored_name = ?", (item["stored_name"],)
        ).fetchone()
        if exists:
            # Keep seed metadata (faculty uploader, approved status) in sync.
            conn.execute(
                """
                UPDATE notes
                SET topic_name = ?, subject = ?, semester = ?, department = ?,
                    description = ?, file_name = ?, file_ext = ?, file_size = ?,
                    uploader_id = ?, uploader_name = ?, upload_date = ?, status = ?
                WHERE stored_name = ?
                """,
                (
                    item["topic_name"],
                    item["subject"],
                    item["semester"],
                    item["department"],
                    item["description"],
                    item["file_name"],
                    item["file_ext"],
                    len(item["content"]),
                    item["uploader_id"],
                    item["uploader_name"],
                    item["upload_date"],
                    item["status"],
                    item["stored_name"],
                ),
            )
            continue
        conn.execute(
            """
            INSERT INTO notes (
                topic_name, subject, semester, department, description,
                file_name, stored_name, file_ext, file_size,
                uploader_id, uploader_name, upload_date, status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                item["topic_name"],
                item["subject"],
                item["semester"],
                item["department"],
                item["description"],
                item["file_name"],
                item["stored_name"],
                item["file_ext"],
                len(item["content"]),
                item["uploader_id"],
                item["uploader_name"],
                item["upload_date"],
                item["status"],
            ),
        )
    conn.commit()
