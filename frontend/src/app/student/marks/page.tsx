"use client";

import "@carbon/styles/css/styles.css";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Breadcrumb,
  BreadcrumbItem,
  Button,
  Column,
  DataTable,
  DataTableSkeleton,
  Dropdown,
  Grid,
  Header,
  HeaderName,
  InlineNotification,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
  Tile,
} from "@carbon/react";
import { Download } from "@carbon/icons-react";

interface SubjectMark {
  subject_code: string;
  subject_name: string;
  credits: number;
  ia_marks: number;
  ia_max: number;
  see_marks: number;
  see_max: number;
  total_obtained: number;
  total_max: number;
  percentage: number;
  grade: string;
  grade_point: number;
  faculty_name: string;
}

interface SemesterMarksReport {
  semester: number;
  semester_label: string;
  academic_year: string;
  is_published: boolean;
  published_at: string | null;
  total_obtained: number;
  total_max: number;
  overall_percentage: number;
  total_credits: number;
  sgpa: number | null;
  subjects: SubjectMark[];
}

interface StudentMarksResponse {
  student_id: string;
  student_name: string;
  program: string;
  cgpa: number | null;
  completed_semesters: number;
  semesters: SemesterMarksReport[];
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";
const DEMO_STUDENT_ID = "STU-2026-001";

const SEMESTER_OPTIONS = Array.from({ length: 8 }, (_, idx) => ({
  id: idx + 1,
  label: `Semester ${idx + 1}`,
}));

const TABLE_HEADERS = [
  { key: "subject_code", header: "Code" },
  { key: "subject_name", header: "Subject" },
  { key: "credits", header: "Credits" },
  { key: "ia_marks", header: "IA Marks" },
  { key: "see_marks", header: "SEE Marks" },
  { key: "total_marks", header: "Total Marks" },
  { key: "grade", header: "Grade" },
  { key: "grade_point", header: "Grade Points" },
];

function gradeTagType(
  grade: string
): "green" | "blue" | "teal" | "warm-gray" | "red" {
  if (grade === "O" || grade === "A+") return "green";
  if (grade === "A" || grade === "B+") return "blue";
  if (grade === "B" || grade === "C") return "teal";
  if (grade === "P") return "warm-gray";
  return "red";
}

export default function StudentMarksPage() {
  const [selectedSemester, setSelectedSemester] = useState<{
    id: number;
    label: string;
  }>(SEMESTER_OPTIONS[0]);
  const [data, setData] = useState<StudentMarksResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function fetchMarks() {
      setLoading(true);
      setError(null);
      try {
        const url = `${API_BASE}/students/marks?semester=${selectedSemester.id}`;
        const res = await fetch(url, {
          headers: {
            "X-Student-Id": DEMO_STUDENT_ID,
          },
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(
            body.detail || `Failed to load semester marks (${res.status})`
          );
        }
        const json: StudentMarksResponse = await res.json();
        if (active) setData(json);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to load marks."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchMarks();
    return () => {
      active = false;
    };
  }, [selectedSemester]);

  const currentSemester = data?.semesters[0] ?? null;

  const handleDownloadPdf = () => {
    const url = `${API_BASE}/students/marks/report/pdf?semester=${selectedSemester.id}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="min-h-screen bg-[#f4f4f4]">
      <Header aria-label="Proxima Class ERP B.Tech My Marks">
        <HeaderName href="/student" prefix="Proxima Class">
          B.Tech Student Portal
        </HeaderName>
      </Header>

      <main className="pt-16 pb-16">
        <Grid>
          <Column lg={16} md={8} sm={4} className="mb-4">
            <Breadcrumb noTrailingSlash>
              <BreadcrumbItem>
                <Link href="/student">Student Dashboard</Link>
              </BreadcrumbItem>
              <BreadcrumbItem isCurrentPage>My Marks</BreadcrumbItem>
            </Breadcrumb>
          </Column>

          <Column lg={16} md={8} sm={4} className="mb-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-3xl font-semibold text-[#161616]">
                  My Marks
                </h1>
                {data && (
                  <p className="mt-1 text-sm text-[#525252]">
                    {data.student_name} ({data.student_id}) &bull;{" "}
                    {data.program}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <div className="w-52">
                  <Dropdown
                    id="semester-selector"
                    titleText="Select Semester"
                    label="Choose semester"
                    items={SEMESTER_OPTIONS}
                    itemToString={(item) => (item ? item.label : "")}
                    selectedItem={selectedSemester}
                    onChange={({ selectedItem }) => {
                      if (selectedItem) setSelectedSemester(selectedItem);
                    }}
                  />
                </div>
                <Button
                  kind="primary"
                  renderIcon={Download}
                  onClick={handleDownloadPdf}
                  disabled={
                    loading || !currentSemester || !currentSemester.is_published
                  }
                >
                  Download PDF Report
                </Button>
              </div>
            </div>
          </Column>

          {error && (
            <Column lg={16} md={8} sm={4} className="mb-6">
              <InlineNotification
                kind="error"
                title="Error loading marks"
                subtitle={error}
                lowContrast
              />
            </Column>
          )}

          {loading ? (
            <Column lg={16} md={8} sm={4}>
              <DataTableSkeleton
                columnCount={TABLE_HEADERS.length}
                rowCount={5}
              />
            </Column>
          ) : (
            <>
              <Column lg={4} md={4} sm={4} className="mb-6">
                <Tile>
                  <p className="text-xs uppercase tracking-wider text-[#525252]">
                    {selectedSemester.label} SGPA
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-[#161616]">
                    {currentSemester?.is_published &&
                    currentSemester.sgpa !== null
                      ? currentSemester.sgpa.toFixed(2)
                      : "N/A"}
                  </p>
                </Tile>
              </Column>

              <Column lg={4} md={4} sm={4} className="mb-6">
                <Tile>
                  <p className="text-xs uppercase tracking-wider text-[#525252]">
                    Cumulative CGPA
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-[#161616]">
                    {data?.cgpa !== null && data?.cgpa !== undefined
                      ? data.cgpa.toFixed(2)
                      : "N/A"}
                  </p>
                </Tile>
              </Column>

              <Column lg={4} md={4} sm={4} className="mb-6">
                <Tile>
                  <p className="text-xs uppercase tracking-wider text-[#525252]">
                    Total Marks &amp; Percentage
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-[#161616]">
                    {currentSemester?.is_published
                      ? `${currentSemester.total_obtained} / ${currentSemester.total_max} (${currentSemester.overall_percentage.toFixed(2)}%)`
                      : "N/A"}
                  </p>
                </Tile>
              </Column>

              <Column lg={4} md={4} sm={4} className="mb-6">
                <Tile>
                  <p className="text-xs uppercase tracking-wider text-[#525252]">
                    Semester Credits
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-[#161616]">
                    {currentSemester?.is_published
                      ? currentSemester.total_credits
                      : 0}
                  </p>
                </Tile>
              </Column>

              {currentSemester && !currentSemester.is_published ? (
                <Column lg={16} md={8} sm={4}>
                  <InlineNotification
                    kind="info"
                    title="Results Not Published Yet"
                    subtitle={`${currentSemester.semester_label} results have not been entered and published by faculty/administration yet.`}
                    lowContrast
                  />
                </Column>
              ) : (
                currentSemester && (
                  <Column lg={16} md={8} sm={4}>
                    <DataTable
                      rows={currentSemester.subjects.map((s) => ({
                        id: s.subject_code,
                        subject_code: s.subject_code,
                        subject_name: s.subject_name,
                        credits: String(s.credits),
                        ia_marks: `${s.ia_marks} / ${s.ia_max}`,
                        see_marks: `${s.see_marks} / ${s.see_max}`,
                        total_marks: `${s.total_obtained} / ${s.total_max}`,
                        grade: s.grade,
                        grade_point: String(s.grade_point),
                      }))}
                      headers={TABLE_HEADERS}
                    >
                      {({
                        rows: tableRows,
                        headers,
                        getTableProps,
                        getHeaderProps,
                        getRowProps,
                      }) => (
                        <TableContainer
                          title={`${currentSemester.semester_label} (${currentSemester.academic_year})`}
                          description={`Published on ${currentSemester.published_at ?? "—"} • View-Only Official Record`}
                        >
                          <div className="overflow-x-auto">
                            <Table {...getTableProps()}>
                              <TableHead>
                                <TableRow>
                                  {headers.map((header) => (
                                    <TableHeader
                                      {...getHeaderProps({ header })}
                                      key={header.key}
                                    >
                                      {header.header}
                                    </TableHeader>
                                  ))}
                                </TableRow>
                              </TableHead>
                              <TableBody>
                                {tableRows.map((row) => (
                                  <TableRow
                                    {...getRowProps({ row })}
                                    key={row.id}
                                  >
                                    {row.cells.map((cell) => (
                                      <TableCell key={cell.id}>
                                        {cell.info.header === "grade" ? (
                                          <Tag
                                            type={gradeTagType(
                                              String(cell.value)
                                            )}
                                            size="sm"
                                          >
                                            {cell.value}
                                          </Tag>
                                        ) : (
                                          cell.value
                                        )}
                                      </TableCell>
                                    ))}
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        </TableContainer>
                      )}
                    </DataTable>
                  </Column>
                )
              )}
            </>
          )}
        </Grid>
      </main>
    </div>
  );
}
