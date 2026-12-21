"use client";

import React from "react";
import {
  DataTable,
  InlineLoading,
  InlineNotification,
  Modal,
  ProgressBar,
  Select,
  SelectItem,
  Stack,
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
import { Locked } from "@carbon/icons-react";
import type {
  AttendanceStatusFilter,
  SubjectDetailResponse,
} from "@/types/parent-attendance";

interface SubjectDetailModalProps {
  open: boolean;
  onClose: () => void;
  detail: SubjectDetailResponse | null;
  isLoading: boolean;
  errorMessage: string | null;
  statusFilter: AttendanceStatusFilter;
  onStatusFilterChange: (next: AttendanceStatusFilter) => void;
}

const HEADERS = [
  { key: "date", header: "Date" },
  { key: "session_label", header: "Session" },
  { key: "status", header: "Status" },
];

export default function SubjectDetailModal({
  open,
  onClose,
  detail,
  isLoading,
  errorMessage,
  statusFilter,
  onStatusFilterChange,
}: SubjectDetailModalProps) {
  const subject = detail?.subject;

  const rows = (detail?.records ?? []).map((rec) => ({
    id: String(rec.attendance_id),
    date: rec.date,
    session_label: rec.session_label,
    status: rec.status,
  }));

  return (
    <Modal
      open={open}
      onRequestClose={onClose}
      modalHeading={
        subject
          ? `${subject.subject_name} (${subject.subject_code}) — Daily Attendance`
          : "Subject Daily Attendance"
      }
      modalLabel={
        detail
          ? `Ward: ${detail.ward.name} (${detail.ward.usn}) • Read-Only`
          : "Subject Attendance History"
      }
      passiveModal
      size="lg"
    >
      <Stack gap={5}>
        {errorMessage && (
          <InlineNotification
            kind="error"
            title="Could not load subject records"
            subtitle={errorMessage}
            lowContrast
            hideCloseButton
          />
        )}

        {subject && (
          <Tile className="parent-modal-summary">
            <div className="parent-modal-stats">
              <div>
                <span className="parent-stat-label">Faculty</span>
                <strong>{subject.faculty_name}</strong>
              </div>
              <div>
                <span className="parent-stat-label">Classes Conducted</span>
                <strong>{subject.total_classes}</strong>
              </div>
              <div>
                <span className="parent-stat-label">Attended</span>
                <strong>{subject.attended_classes}</strong>
              </div>
              <div>
                <span className="parent-stat-label">Absent</span>
                <strong>{subject.absent_classes}</strong>
              </div>
              <div>
                <span className="parent-stat-label">Attendance</span>
                <Tag type={subject.is_low_attendance ? "red" : "green"}>
                  {subject.attendance_percentage.toFixed(1)}%
                </Tag>
              </div>
            </div>
            <div className="parent-modal-progress">
              <ProgressBar
                label={`Threshold: ${subject.threshold}%`}
                value={subject.attendance_percentage}
                max={100}
                status={subject.is_low_attendance ? "error" : "finished"}
              />
            </div>
          </Tile>
        )}

        <div className="parent-modal-controls">
          <Select
            id="subject-detail-status-filter"
            labelText="Filter daily records by status"
            value={statusFilter}
            onChange={(e) =>
              onStatusFilterChange(e.target.value as AttendanceStatusFilter)
            }
            inline
          >
            <SelectItem value="All" text="All Sessions" />
            <SelectItem value="Present" text="Present Only" />
            <SelectItem value="Absent" text="Absent Only" />
          </Select>

          <Tag type="cool-gray" renderIcon={Locked}>
            Read-Only Records
          </Tag>
        </div>

        {isLoading ? (
          <InlineLoading description="Loading daily attendance records..." />
        ) : (
          <DataTable rows={rows} headers={HEADERS}>
            {({ rows: tableRows, headers, getHeaderProps, getRowProps, getTableProps }) => (
              <TableContainer
                title="Daily Attendance History"
                description={`Showing ${rows.length} recorded session(s) for your linked ward.`}
              >
                <Table {...getTableProps()} size="md">
                  <TableHead>
                    <TableRow>
                      {headers.map((header) => {
                        const { key, ...rest } = getHeaderProps({ header });
                        return (
                          <TableHeader key={key} {...rest}>
                            {header.header}
                          </TableHeader>
                        );
                      })}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tableRows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3}>
                          No attendance records match the selected filter.
                        </TableCell>
                      </TableRow>
                    ) : (
                      tableRows.map((row) => {
                        const { key, ...rowProps } = getRowProps({ row });
                        const statusVal = row.cells[2]?.value as string;
                        return (
                          <TableRow key={key} {...rowProps}>
                            <TableCell>{row.cells[0]?.value}</TableCell>
                            <TableCell>{row.cells[1]?.value}</TableCell>
                            <TableCell>
                              <Tag
                                type={statusVal === "Present" ? "green" : "red"}
                                size="sm"
                              >
                                {statusVal}
                              </Tag>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </DataTable>
        )}
      </Stack>
    </Modal>
  );
}
