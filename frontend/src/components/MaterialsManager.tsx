"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Column,
  DataTable,
  FileUploaderDropContainer,
  FileUploaderItem,
  Form,
  Grid,
  InlineNotification,
  Modal,
  Search,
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
  TableToolbar,
  TableToolbarContent,
  Tag,
  TextArea,
  TextInput,
  Tile,
  Toggle,
} from "@carbon/react";
import {
  Add,
  Download,
  Edit,
  TrashCan,
  View,
  ViewOff,
} from "@carbon/icons-react";

import { API_BASE, authFetch, downloadFile } from "@/lib/api";

export interface MaterialItem {
  id: string;
  title: string;
  description: string;
  class_name: string;
  subject: string;
  chapter: string;
  date: string;
  file_name: string;
  file_ext: string;
  file_size: number;
  content_type: string;
  is_published: boolean;
  teacher_id: string;
  created_at: string;
  updated_at: string;
}

interface UploadSettings {
  max_upload_size_mb: number;
  allowed_extensions: string[];
}

interface MaterialsManagerProps {
  mode: "teacher" | "student";
  embedded?: boolean;
}

const CLASSES = ["Class 8", "Class 9", "Class 10", "Class 11", "Class 12"];
const SUBJECTS = [
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "Computer Science",
  "English",
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function MaterialsManager({ mode, embedded = false }: MaterialsManagerProps) {
  const isTeacher = mode === "teacher";

  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [settings, setSettings] = useState<UploadSettings>({
    max_upload_size_mb: 10,
    allowed_extensions: [
      ".pdf",
      ".ppt",
      ".pptx",
      ".doc",
      ".docx",
      ".png",
      ".jpg",
      ".jpeg",
      ".gif",
      ".webp",
    ],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // FR-08: Organization & Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterChapter, setFilterChapter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState<"date" | "subject" | "chapter" | "title">("date");

  // Upload / Edit modal state (FR-05 & FR-06)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MaterialItem | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [className, setClassName] = useState(CLASSES[2]);
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [chapter, setChapter] = useState("");
  const [materialDate, setMaterialDate] = useState("");
  useEffect(() => {
    setMaterialDate(new Date().toISOString().split("T")[0]);
  }, []);
  const [isPublished, setIsPublished] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchSettings = useCallback(async () => {
    try {
      const res = await authFetch(`${API_BASE}/materials/settings`, {}, mode);
      if (res.ok) {
        setSettings(await res.json());
      }
    } catch {
      // Keep default settings if backend is starting up
    }
  }, []);

  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ role: mode, sort_by: sortBy });
      if (filterClass) params.set("class_name", filterClass);
      if (filterSubject) params.set("subject", filterSubject);
      if (filterChapter) params.set("chapter", filterChapter);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());

      const res = await authFetch(`${API_BASE}/materials?${params.toString()}`, {}, mode);
      if (!res.ok) {
        throw new Error(`Failed to load materials (${res.status})`);
      }
      setMaterials(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load materials.");
    } finally {
      setLoading(false);
    }
  }, [mode, sortBy, filterClass, filterSubject, filterChapter, dateFrom, dateTo, searchQuery]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials]);

  const openCreateModal = () => {
    setEditingItem(null);
    setTitle("");
    setDescription("");
    setClassName(CLASSES[2]);
    setSubject(SUBJECTS[0]);
    setChapter("");
    setMaterialDate(new Date().toISOString().split("T")[0]);
    setIsPublished(true);
    setSelectedFile(null);
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: MaterialItem) => {
    setEditingItem(item);
    setTitle(item.title);
    setDescription(item.description);
    setClassName(item.class_name);
    setSubject(item.subject);
    setChapter(item.chapter);
    setMaterialDate(item.date);
    setIsPublished(item.is_published);
    setSelectedFile(null);
    setError(null);
    setModalOpen(true);
  };

  const validateClientFile = (file: File): string | null => {
    const ext = `.${file.name.split(".").pop()?.toLowerCase() || ""}`;
    if (!settings.allowed_extensions.includes(ext)) {
      return `Unsupported file type "${ext}". Allowed: ${settings.allowed_extensions.join(", ")}`;
    }
    const maxBytes = settings.max_upload_size_mb * 1024 * 1024;
    if (file.size > maxBytes) {
      return `File size (${formatBytes(file.size)}) exceeds the ${settings.max_upload_size_mb} MB limit.`;
    }
    return null;
  };

  const handleFileAdd = (
    _evt: unknown,
    { addedFiles }: { addedFiles: File[] }
  ) => {
    const file = addedFiles?.[0];
    if (!file) return;
    const validationError = validateClientFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setSelectedFile(file);
  };

  const handleSave = async () => {
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    if (!editingItem && !selectedFile) {
      setError("Please select a PDF, PPT, DOC, or image file to upload.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("description", description.trim());
      formData.append("class_name", className);
      formData.append("subject", subject);
      formData.append("chapter", chapter.trim() || "General");
      formData.append("material_date", materialDate);
      if (!editingItem) {
        formData.append("is_published", String(isPublished));
      }
      if (selectedFile) {
        formData.append("file", selectedFile);
      }

      const url = editingItem
        ? `${API_BASE}/materials/${editingItem.id}`
        : `${API_BASE}/materials`;
      const method = editingItem ? "PATCH" : "POST";

      const res = await authFetch(url, { method, body: formData }, "teacher");
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || `Request failed (${res.status})`);
      }

      setModalOpen(false);
      setNotice(
        editingItem
          ? "Study material updated successfully."
          : "Study material uploaded successfully."
      );
      await fetchMaterials();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save material.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleVisibility = async (item: MaterialItem) => {
    setError(null);
    try {
      const res = await authFetch(`${API_BASE}/materials/${item.id}/visibility`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_published: !item.is_published }),
      }, "teacher");
      if (!res.ok) {
        throw new Error("Failed to update visibility.");
      }
      setNotice(
        !item.is_published
          ? `"${item.title}" is now published to ${item.class_name}.`
          : `"${item.title}" is now hidden from students.`
      );
      await fetchMaterials();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Visibility update failed.");
    }
  };

  const handleDelete = async (item: MaterialItem) => {
    setError(null);
    try {
      const res = await authFetch(`${API_BASE}/materials/${item.id}`, {
        method: "DELETE",
      }, "teacher");
      if (!res.ok) {
        throw new Error("Failed to delete material.");
      }
      setNotice(`Deleted "${item.title}".`);
      await fetchMaterials();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  const headers = useMemo(() => {
    const base = [
      { key: "title", header: "Title" },
      { key: "subject", header: "Subject" },
      { key: "chapter", header: "Chapter" },
      { key: "class_name", header: "Class" },
      { key: "date", header: "Date" },
      { key: "file", header: "File" },
    ];
    if (isTeacher) {
      base.push({ key: "status", header: "Status" });
    }
    base.push({ key: "actions", header: "Actions" });
    return base;
  }, [isTeacher]);

  const rows = useMemo(
    () =>
      materials.map((m) => ({
        id: m.id,
        title: m.title,
        subject: m.subject,
        chapter: m.chapter,
        class_name: m.class_name,
        date: m.date,
        file: `${m.file_name} (${formatBytes(m.file_size)})`,
        status: m.is_published ? "Published" : "Hidden",
        actions: m.id,
      })),
    [materials]
  );

  const materialMap = useMemo(() => {
    const map = new Map<string, MaterialItem>();
    materials.forEach((m) => map.set(m.id, m));
    return map;
  }, [materials]);

  return (
    <Grid fullWidth className="cds--grid--full-width" style={{ padding: "2rem" }}>
      <Column lg={16} md={8} sm={4}>
        <Stack gap={6}>
          {!embedded && (
          <div>
            <h1 style={{ fontSize: "2rem", fontWeight: 400 }}>
              {isTeacher
                ? "Notes & Study Material Manager"
                : "Notes & Study Materials"}
            </h1>
            <p style={{ color: "#525252", marginTop: "0.25rem" }}>
              {isTeacher
                ? `Upload, edit, replace, publish/hide, and organize study materials (Max ${settings.max_upload_size_mb} MB: ${settings.allowed_extensions.join(", ")})`
                : "Browse and download published notes organized by subject, chapter, and date."}
            </p>
          </div>
          )}

          {error && (
            <InlineNotification
              kind="error"
              title="Error"
              subtitle={error}
              onCloseButtonClick={() => setError(null)}
            />
          )}
          {notice && (
            <InlineNotification
              kind="success"
              title="Success"
              subtitle={notice}
              onCloseButtonClick={() => setNotice(null)}
            />
          )}

          {/* FR-08: Organization & Filter Bar */}
          <Tile>
            <Grid narrow>
              <Column lg={4} md={4} sm={4}>
                <Select
                  id="filter-class"
                  labelText="Class"
                  value={filterClass}
                  onChange={(e) => setFilterClass(e.target.value)}
                >
                  <SelectItem value="" text="All Classes" />
                  {CLASSES.map((c) => (
                    <SelectItem key={c} value={c} text={c} />
                  ))}
                </Select>
              </Column>
              <Column lg={4} md={4} sm={4}>
                <Select
                  id="filter-subject"
                  labelText="Subject"
                  value={filterSubject}
                  onChange={(e) => setFilterSubject(e.target.value)}
                >
                  <SelectItem value="" text="All Subjects" />
                  {SUBJECTS.map((s) => (
                    <SelectItem key={s} value={s} text={s} />
                  ))}
                </Select>
              </Column>
              <Column lg={3} md={4} sm={4}>
                <TextInput
                  id="filter-chapter"
                  labelText="Chapter"
                  placeholder="Filter by chapter..."
                  value={filterChapter}
                  onChange={(e) => setFilterChapter(e.target.value)}
                />
              </Column>
              <Column lg={2} md={4} sm={4}>
                <TextInput
                  id="filter-date-from"
                  type="date"
                  labelText="From Date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
              </Column>
              <Column lg={3} md={4} sm={4}>
                <Select
                  id="sort-by"
                  labelText="Sort By"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as "date" | "subject" | "chapter" | "title"
                    )
                  }
                >
                  <SelectItem value="date" text="Date (Newest)" />
                  <SelectItem value="subject" text="Subject" />
                  <SelectItem value="chapter" text="Chapter" />
                  <SelectItem value="title" text="Title" />
                </Select>
              </Column>
            </Grid>
          </Tile>

          {/* Carbon DataTable */}
          <DataTable rows={rows} headers={headers}>
            {({
              rows: tableRows,
              headers: tableHeaders,
              getHeaderProps,
              getRowProps,
              getTableProps,
            }) => (
              <TableContainer
                title="Study Materials"
                description={
                  loading
                    ? "Loading materials..."
                    : `${materials.length} material(s) found`
                }
              >
                <TableToolbar>
                  <TableToolbarContent>
                    <Search
                      id="materials-keyword-search"
                      labelText="Search notes"
                      placeholder="Search by keyword, title, subject, chapter..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onClear={() => setSearchQuery("")}
                    />
                    {isTeacher && (
                      <Button renderIcon={Add} onClick={openCreateModal}>
                        Upload Material
                      </Button>
                    )}
                  </TableToolbarContent>
                </TableToolbar>
                <Table {...getTableProps()}>
                  <TableHead>
                    <TableRow>
                      {tableHeaders.map((header) => {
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
                        <TableCell colSpan={tableHeaders.length}>
                          No study materials match your current filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      tableRows.map((row) => {
                        const item = materialMap.get(row.id);
                        const { key, ...rowProps } = getRowProps({ row });
                        return (
                          <TableRow key={key} {...rowProps}>
                            {row.cells.map((cell) => {
                              if (cell.info.header === "status" && item) {
                                return (
                                  <TableCell key={cell.id}>
                                    <Tag
                                      type={
                                        item.is_published ? "green" : "cool-gray"
                                      }
                                    >
                                      {item.is_published ? "Published" : "Hidden"}
                                    </Tag>
                                  </TableCell>
                                );
                              }
                              if (cell.info.header === "actions" && item) {
                                return (
                                  <TableCell key={cell.id}>
                                    <div style={{ display: "flex", gap: "0.25rem" }}>
                                      <Button
                                        kind="ghost"
                                        size="sm"
                                        hasIconOnly
                                        renderIcon={Download}
                                        iconDescription="Download"
                                        onClick={() =>
                                          void downloadFile(
                                            `/materials/${item.id}/download?role=${mode}`,
                                            item.file_name,
                                            mode
                                          )
                                        }
                                      />
                                      {isTeacher && (
                                        <>
                                          <Button
                                            kind="ghost"
                                            size="sm"
                                            hasIconOnly
                                            renderIcon={
                                              item.is_published ? ViewOff : View
                                            }
                                            iconDescription={
                                              item.is_published
                                                ? "Hide from students"
                                                : "Publish to students"
                                            }
                                            onClick={() =>
                                              handleToggleVisibility(item)
                                            }
                                          />
                                          <Button
                                            kind="ghost"
                                            size="sm"
                                            hasIconOnly
                                            renderIcon={Edit}
                                            iconDescription="Edit / Replace file"
                                            onClick={() => openEditModal(item)}
                                          />
                                          <Button
                                            kind="danger--ghost"
                                            size="sm"
                                            hasIconOnly
                                            renderIcon={TrashCan}
                                            iconDescription="Delete"
                                            onClick={() => handleDelete(item)}
                                          />
                                        </>
                                      )}
                                    </div>
                                  </TableCell>
                                );
                              }
                              return (
                                <TableCell key={cell.id}>{cell.value}</TableCell>
                              );
                            })}
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </DataTable>
        </Stack>
      </Column>

      {/* FR-05 & FR-06: Upload / Edit / Replace Modal */}
      {isTeacher && (
        <Modal
          open={modalOpen}
          modalHeading={
            editingItem ? "Edit / Replace Study Material" : "Upload Study Material"
          }
          primaryButtonText={
            submitting ? "Saving..." : editingItem ? "Save Changes" : "Upload"
          }
          secondaryButtonText="Cancel"
          primaryButtonDisabled={submitting}
          onRequestClose={() => setModalOpen(false)}
          onRequestSubmit={handleSave}
        >
          <Form>
            <Stack gap={5}>
              <TextInput
                id="material-title"
                labelText="Title"
                placeholder="e.g. Quadratic Equations Lecture Notes"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <TextArea
                id="material-description"
                labelText="Description"
                placeholder="Brief summary of what this material covers..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <Grid narrow>
                <Column lg={8} md={4} sm={4}>
                  <Select
                    id="material-class"
                    labelText="Class"
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                  >
                    {CLASSES.map((c) => (
                      <SelectItem key={c} value={c} text={c} />
                    ))}
                  </Select>
                </Column>
                <Column lg={8} md={4} sm={4}>
                  <Select
                    id="material-subject"
                    labelText="Subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  >
                    {SUBJECTS.map((s) => (
                      <SelectItem key={s} value={s} text={s} />
                    ))}
                  </Select>
                </Column>
              </Grid>
              <Grid narrow>
                <Column lg={8} md={4} sm={4}>
                  <TextInput
                    id="material-chapter"
                    labelText="Chapter"
                    placeholder="e.g. Chapter 4: Quadratics"
                    value={chapter}
                    onChange={(e) => setChapter(e.target.value)}
                  />
                </Column>
                <Column lg={8} md={4} sm={4}>
                  <TextInput
                    id="material-date"
                    type="date"
                    labelText="Date"
                    value={materialDate}
                    onChange={(e) => setMaterialDate(e.target.value)}
                  />
                </Column>
              </Grid>
              {!editingItem && (
                <Toggle
                  id="material-publish-toggle"
                  labelText="Visibility"
                  labelA="Hidden (Draft)"
                  labelB="Published to students"
                  toggled={isPublished}
                  onToggle={(checked) => setIsPublished(checked)}
                />
              )}
              <div>
                <p style={{ fontSize: "0.75rem", marginBottom: "0.5rem" }}>
                  {editingItem
                    ? `Current file: ${editingItem.file_name}. Upload a new file to replace it (optional).`
                    : `Allowed: ${settings.allowed_extensions.join(", ")} (Max ${settings.max_upload_size_mb} MB)`}
                </p>
                <FileUploaderDropContainer
                  accept={settings.allowed_extensions}
                  labelText="Drag and drop a file here or click to upload"
                  multiple={false}
                  onAddFiles={handleFileAdd}
                />
                {selectedFile && (
                  <FileUploaderItem
                    name={`${selectedFile.name} (${formatBytes(selectedFile.size)})`}
                    status="edit"
                    onDelete={() => setSelectedFile(null)}
                  />
                )}
              </div>
            </Stack>
          </Form>
        </Modal>
      )}
    </Grid>
  );
}
