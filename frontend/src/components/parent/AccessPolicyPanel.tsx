"use client";

import React, { useState } from "react";
import {
  Button,
  Column,
  DataTable,
  Grid,
  InlineNotification,
  Select,
  SelectItem,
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
import { CheckmarkFilled, Locked, Misuse, Security } from "@carbon/icons-react";
import type { AccessPolicyResponse, BlockedAttempt } from "./types";

interface AccessPolicyPanelProps {
  apiBase: string;
  token: string;
  studentId: string;
  policy: AccessPolicyResponse | null;
  auditLog: BlockedAttempt[];
  onRefreshAuditLog: () => Promise<void>;
}

const GUARD_TEST_TARGETS = [
  {
    key: "profile-patch",
    label: "Edit Student Profile (PATCH)",
    method: "PATCH",
    pathSuffix: (studentId: string) => `/parents/children/${studentId}`,
  },
  {
    key: "attendance-put",
    label: "Modify Attendance Record (PUT)",
    method: "PUT",
    pathSuffix: (studentId: string) => `/parents/children/${studentId}/attendance`,
  },
  {
    key: "marks-post",
    label: "Submit or Alter Marks (POST)",
    method: "POST",
    pathSuffix: (studentId: string) => `/parents/children/${studentId}/marks`,
  },
  {
    key: "fees-delete",
    label: "Delete Fee Invoice (DELETE)",
    method: "DELETE",
    pathSuffix: (studentId: string) => `/parents/children/${studentId}/fees`,
  },
  {
    key: "announcements-post",
    label: "Publish Announcement (POST)",
    method: "POST",
    pathSuffix: () => "/parents/announcements",
  },
];

export function AccessPolicyPanel({
  apiBase,
  token,
  studentId,
  policy,
  auditLog,
  onRefreshAuditLog,
}: AccessPolicyPanelProps) {
  const [selectedProbe, setSelectedProbe] = useState(GUARD_TEST_TARGETS[0].key);
  const [probeLoading, setProbeLoading] = useState(false);
  const [probeResult, setProbeResult] = useState<{
    status: number;
    detail: string;
    method: string;
    path: string;
  } | null>(null);

  const runWriteGuardTest = async () => {
    const target =
      GUARD_TEST_TARGETS.find((item) => item.key === selectedProbe) ??
      GUARD_TEST_TARGETS[0];
    const path = target.pathSuffix(studentId);

    setProbeLoading(true);
    try {
      const response = await fetch(`${apiBase}${path}`, {
        method: target.method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ attempted_change: "parent-write-probe" }),
      });
      const data = await response.json();
      setProbeResult({
        status: response.status,
        detail: data.detail ?? "Write operation blocked.",
        method: target.method,
        path,
      });
      await onRefreshAuditLog();
    } catch {
      setProbeResult({
        status: 0,
        detail: "Could not reach FastAPI backend to verify write guard.",
        method: target.method,
        path,
      });
    } finally {
      setProbeLoading(false);
    }
  };

  if (!policy) {
    return (
      <Tile style={{ padding: "1.5rem" }}>
        Loading access policy from FastAPI...
      </Tile>
    );
  }

  const permissionRows = policy.permissions.map((perm) => ({
    id: perm.module,
    module: perm.module,
    view: perm.view ? "Allowed" : "Blocked",
    create: perm.create ? "Allowed" : "Blocked",
    update: perm.update ? "Allowed" : "Blocked",
    delete: perm.delete ? "Allowed" : "Blocked",
    scope: perm.scope,
  }));

  const permissionHeaders = [
    { key: "module", header: "Portal Module" },
    { key: "view", header: "View (GET)" },
    { key: "create", header: "Create (POST)" },
    { key: "update", header: "Edit (PUT/PATCH)" },
    { key: "delete", header: "Delete (DELETE)" },
    { key: "scope", header: "Data Scope" },
  ];

  const auditRows = auditLog.map((entry, idx) => ({
    id: `${entry.timestamp}-${idx}`,
    timestamp: entry.timestamp,
    method: entry.method,
    path: entry.path,
    status: entry.status,
    reason: entry.reason,
  }));

  const auditHeaders = [
    { key: "timestamp", header: "UTC Timestamp" },
    { key: "method", header: "HTTP Method" },
    { key: "path", header: "Target Endpoint" },
    { key: "status", header: "Result" },
    { key: "reason", header: "Policy Message" },
  ];

  return (
    <Grid fullWidth style={{ padding: "1rem 0" }}>
      <Column lg={16} md={8} sm={4} style={{ marginBottom: "1rem" }}>
        <Tile style={{ padding: "1.25rem" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "0.75rem",
              marginBottom: "1rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Security size={20} />
              <h3>Role &amp; View-Only Access Matrix</h3>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              <Tag type="purple">Role: {policy.role}</Tag>
              <Tag type="green">Allowed: {policy.allowed_methods.join(", ")}</Tag>
              <Tag type="red">Blocked: {policy.blocked_methods.join(", ")}</Tag>
            </div>
          </div>

          <DataTable rows={permissionRows} headers={permissionHeaders}>
            {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
              <TableContainer>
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
                    {rows.map((row) => {
                      const { key, ...rowRest } = getRowProps({ row });
                      return (
                        <TableRow key={key} {...rowRest}>
                          {row.cells.map((cell) => {
                            if (cell.info.header === "view") {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type="green" renderIcon={CheckmarkFilled}>
                                    {String(cell.value)}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (
                              cell.info.header === "create" ||
                              cell.info.header === "update" ||
                              cell.info.header === "delete"
                            ) {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type="red" renderIcon={Misuse}>
                                    {String(cell.value)}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            return (
                              <TableCell key={cell.id}>
                                {String(cell.value)}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </DataTable>
        </Tile>
      </Column>

      <Column lg={16} md={8} sm={4}>
        <Tile style={{ padding: "1.25rem" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              marginBottom: "0.5rem",
            }}
          >
            <Locked size={20} />
            <h3>FastAPI Write-Guard Verification</h3>
          </div>
          <p style={{ color: "#525252", marginBottom: "1rem", fontSize: "0.875rem" }}>
            Test live backend enforcement by sending a simulated write request from
            the parent session. FastAPI rejects any mutation with HTTP 403 Forbidden
            and logs it below.
          </p>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "1rem",
              alignItems: "flex-end",
              marginBottom: "1rem",
            }}
          >
            <div style={{ minWidth: "280px", flex: "1 1 280px" }}>
              <Select
                id="write-guard-probe-select"
                labelText="Simulated Mutation Request"
                value={selectedProbe}
                onChange={(e) => setSelectedProbe(e.target.value)}
              >
                {GUARD_TEST_TARGETS.map((target) => (
                  <SelectItem
                    key={target.key}
                    value={target.key}
                    text={target.label}
                  />
                ))}
              </Select>
            </div>
            <Button
              kind="danger--tertiary"
              renderIcon={Locked}
              onClick={runWriteGuardTest}
              disabled={probeLoading}
            >
              {probeLoading ? "Testing Guard..." : "Run Write-Guard Check"}
            </Button>
          </div>

          {probeResult && (
            <InlineNotification
              kind={probeResult.status === 403 ? "success" : "warning"}
              lowContrast
              title={`HTTP ${probeResult.status} (${probeResult.method} ${probeResult.path})`}
              subtitle={probeResult.detail}
              style={{ marginBottom: "1rem" }}
            />
          )}

          <h4 style={{ marginBottom: "0.75rem", fontSize: "1rem" }}>
            Blocked Write Attempts Audit Log ({auditLog.length})
          </h4>
          {auditRows.length === 0 ? (
            <p style={{ color: "#525252", fontSize: "0.875rem" }}>
              No write attempts logged in this session yet. Run a write-guard check
              above to observe backend enforcement.
            </p>
          ) : (
            <DataTable rows={auditRows} headers={auditHeaders}>
              {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                <TableContainer>
                  <Table {...getTableProps()} size="sm">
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
                      {rows.map((row) => {
                        const { key, ...rowRest } = getRowProps({ row });
                        return (
                          <TableRow key={key} {...rowRest}>
                            {row.cells.map((cell) => (
                              <TableCell key={cell.id}>
                                {cell.info.header === "status" ? (
                                  <Tag type="red">{String(cell.value)}</Tag>
                                ) : (
                                  String(cell.value)
                                )}
                              </TableCell>
                            ))}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </DataTable>
          )}
        </Tile>
      </Column>
    </Grid>
  );
}
