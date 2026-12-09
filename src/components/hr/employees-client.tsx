"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Download,
  FileText,
  FolderPlus,
  IdCard,
  Loader2,
  Plus,
  Search,
  Upload,
} from "lucide-react";
import {
  createDepartmentAction,
  createEmployeeAction,
  getEmployeeDocumentUrlAction,
  updateEmployeeAction,
  uploadEmployeeDocumentAction,
} from "@/app/actions/employees";
import { formatInitials } from "@/lib/utils";
import type {
  Database,
  DocumentCategory,
  EmployeeStatus,
  EmploymentType,
} from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/shared/empty-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type BranchRow = Database["public"]["Tables"]["branches"]["Row"];
type DepartmentRow = Database["public"]["Tables"]["departments"]["Row"];
type EmployeeRow = Database["public"]["Tables"]["employees"]["Row"];
type EmployeeDocRow = Database["public"]["Tables"]["employee_documents"]["Row"];

interface EmployeesClientProps {
  employees: EmployeeRow[];
  departments: DepartmentRow[];
  branches: BranchRow[];
  documents: EmployeeDocRow[];
  activeBranchId: string | "all" | null;
  canManage: boolean;
}

export function EmployeesClient({
  employees,
  departments,
  branches,
  documents,
  activeBranchId,
  canManage,
}: EmployeesClientProps) {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const [empDialogOpen, setEmpDialogOpen] = React.useState(false);
  const [deptDialogOpen, setDeptDialogOpen] = React.useState(false);
  const [docsEmployee, setDocsEmployee] = React.useState<EmployeeRow | null>(
    null
  );
  const [editingEmployee, setEditingEmployee] =
    React.useState<EmployeeRow | null>(null);

  const defaultBranch =
    activeBranchId && activeBranchId !== "all"
      ? activeBranchId
      : (branches[0]?.id ?? "");

  const [empForm, setEmpForm] = React.useState({
    branchId: defaultBranch,
    departmentId: "" as string,
    employeeCode: "",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    jobTitle: "",
    employmentType: "full_time" as EmploymentType,
    status: "active" as EmployeeStatus,
    hireDate: new Date().toISOString().slice(0, 10),
  });

  const [deptForm, setDeptForm] = React.useState({
    name: "",
    code: "",
    branchId: "",
    description: "",
  });

  const [docTitle, setDocTitle] = React.useState("");
  const [docCategory, setDocCategory] =
    React.useState<DocumentCategory>("contract");
  const [docFile, setDocFile] = React.useState<File | null>(null);

  const [pending, setPending] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const branchMap = React.useMemo(() => {
    const map = new Map<string, BranchRow>();
    for (const b of branches) map.set(b.id, b);
    return map;
  }, [branches]);

  const deptMap = React.useMemo(() => {
    const map = new Map<string, DepartmentRow>();
    for (const d of departments) map.set(d.id, d);
    return map;
  }, [departments]);

  const filteredEmployees = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        `${e.first_name} ${e.last_name}`.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        e.employee_code.toLowerCase().includes(q) ||
        e.job_title.toLowerCase().includes(q)
    );
  }, [employees, search]);

  function openAddEmployee() {
    setEditingEmployee(null);
    setEmpForm({
      branchId: defaultBranch,
      departmentId: "",
      employeeCode: `EMP-${String(employees.length + 1).padStart(3, "0")}`,
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      jobTitle: "",
      employmentType: "full_time",
      status: "active",
      hireDate: new Date().toISOString().slice(0, 10),
    });
    setEmpDialogOpen(true);
  }

  function openEditEmployee(emp: EmployeeRow) {
    setEditingEmployee(emp);
    setEmpForm({
      branchId: emp.branch_id,
      departmentId: emp.department_id ?? "",
      employeeCode: emp.employee_code,
      firstName: emp.first_name,
      lastName: emp.last_name,
      email: emp.email,
      phone: emp.phone ?? "",
      jobTitle: emp.job_title,
      employmentType: emp.employment_type,
      status: emp.status,
      hireDate: emp.hire_date,
    });
    setEmpDialogOpen(true);
  }

  async function handleSaveEmployee(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setFeedback(null);
    try {
      const payload = {
        ...empForm,
        departmentId: empForm.departmentId || null,
      };
      const res = editingEmployee
        ? await updateEmployeeAction(editingEmployee.id, payload)
        : await createEmployeeAction(payload);
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: res.message ?? "Unable to save employee.",
        });
        return;
      }
      setEmpDialogOpen(false);
      setFeedback({ type: "success", message: res.message ?? "Saved." });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleSaveDepartment(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setFeedback(null);
    try {
      const res = await createDepartmentAction({
        ...deptForm,
        branchId: deptForm.branchId || null,
      });
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: res.message ?? "Unable to create department.",
        });
        return;
      }
      setDeptDialogOpen(false);
      setDeptForm({ name: "", code: "", branchId: "", description: "" });
      setFeedback({ type: "success", message: res.message ?? "Created." });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleUploadDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!docsEmployee || !docFile) return;
    setPending(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.set("employeeId", docsEmployee.id);
      fd.set("title", docTitle);
      fd.set("category", docCategory);
      fd.set("file", docFile);

      const res = await uploadEmployeeDocumentAction(fd);
      setFeedback({
        type: res.ok ? "success" : "error",
        message: res.message ?? "Upload completed.",
      });
      if (res.ok) {
        setDocTitle("");
        setDocFile(null);
        router.refresh();
      }
    } finally {
      setPending(false);
    }
  }

  async function handleDownloadDoc(docId: string) {
    const res = await getEmployeeDocumentUrlAction(docId);
    if (!res.ok || !res.data?.signedUrl) {
      setFeedback({
        type: "error",
        message: res.message ?? "Unable to download document.",
      });
      return;
    }
    window.open(res.data.signedUrl, "_blank", "noopener,noreferrer");
  }

  const employeeDocs = docsEmployee
    ? documents.filter((d) => d.employee_id === docsEmployee.id)
    : [];

  return (
    <div className="space-y-5">
      {feedback ? (
        <Alert variant={feedback.type}>{feedback.message}</Alert>
      ) : null}

      <Tabs defaultValue="directory">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="directory">
              Employees ({employees.length})
            </TabsTrigger>
            <TabsTrigger value="departments">
              Departments ({departments.length})
            </TabsTrigger>
          </TabsList>

          {canManage ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setDeptDialogOpen(true)}>
                <FolderPlus className="size-4" />
                Add Department
              </Button>
              <Button onClick={openAddEmployee}>
                <Plus className="size-4" />
                Add Employee
              </Button>
            </div>
          ) : null}
        </div>

        <TabsContent value="directory" className="space-y-4">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, code, email, or title..."
              className="pl-9"
            />
          </div>

          {filteredEmployees.length === 0 ? (
            <EmptyState
              icon={IdCard}
              title={search ? "No matching employees" : "No employees yet"}
              description={
                search
                  ? "Adjust your search query or branch filter."
                  : "Add employees to assign shifts, track attendance, manage leave, and store onboarding documents."
              }
              action={
                canManage && !search ? (
                  <Button onClick={openAddEmployee}>
                    <Plus className="size-4" />
                    Add First Employee
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  People Directory ({filteredEmployees.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Role / Dept</TableHead>
                      <TableHead>Branch</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEmployees.map((emp) => {
                      const branch = branchMap.get(emp.branch_id);
                      const dept = emp.department_id
                        ? deptMap.get(emp.department_id)
                        : null;
                      const docCount = documents.filter(
                        (d) => d.employee_id === emp.id
                      ).length;

                      return (
                        <TableRow key={emp.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-800">
                                {formatInitials(
                                  `${emp.first_name} ${emp.last_name}`
                                )}
                              </div>
                              <div>
                                <p className="font-semibold text-slate-900">
                                  {emp.first_name} {emp.last_name}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {emp.email}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
                              {emp.employee_code}
                            </code>
                          </TableCell>
                          <TableCell>
                            <p className="text-sm font-medium text-slate-800">
                              {emp.job_title}
                            </p>
                            <p className="text-xs text-slate-500">
                              {dept?.name ?? "General"} ·{" "}
                              {emp.employment_type.replace("_", " ")}
                            </p>
                          </TableCell>
                          <TableCell>
                            <Badge variant="blue">
                              {branch?.name ?? "Branch"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                emp.status === "active"
                                  ? "emerald"
                                  : emp.status === "onboarding"
                                    ? "violet"
                                    : emp.status === "on_leave"
                                      ? "amber"
                                      : "neutral"
                              }
                            >
                              {emp.status.replace("_", " ")}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setDocsEmployee(emp)}
                              >
                                <FileText className="size-3.5" />
                                Docs ({docCount})
                              </Button>
                              {canManage ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openEditEmployee(emp)}
                                >
                                  Edit
                                </Button>
                              ) : null}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="departments">
          {departments.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No departments configured"
              description="Group staff by Engineering, Coaching, Front Desk, Operations, Clinical, or Retail."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {departments.map((dept) => (
                <Card key={dept.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base">{dept.name}</CardTitle>
                      <Badge variant="violet" className="font-mono">
                        {dept.code}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0 text-xs text-slate-500 space-y-2">
                    <p>{dept.description || "No description provided."}</p>
                    <div className="text-slate-600 font-medium">
                      Scope:{" "}
                      {dept.branch_id
                        ? (branchMap.get(dept.branch_id)?.name ?? "Branch")
                        : "Organization-wide"}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Add/Edit Employee Dialog */}
      <Dialog open={empDialogOpen} onOpenChange={setEmpDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editingEmployee
                ? `Edit ${editingEmployee.first_name} ${editingEmployee.last_name}`
                : "Add Employee Record"}
            </DialogTitle>
            <DialogDescription>
              Employees are scoped by organization and branch for strict RLS
              isolation.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEmployee} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="emp-first">First Name</Label>
                <Input
                  id="emp-first"
                  required
                  value={empForm.firstName}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, firstName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emp-last">Last Name</Label>
                <Input
                  id="emp-last"
                  required
                  value={empForm.lastName}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, lastName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emp-code">Employee Code</Label>
                <Input
                  id="emp-code"
                  required
                  value={empForm.employeeCode}
                  onChange={(e) =>
                    setEmpForm({
                      ...empForm,
                      employeeCode: e.target.value.toUpperCase(),
                    })
                  }
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="emp-email">Work Email</Label>
                <Input
                  id="emp-email"
                  type="email"
                  required
                  value={empForm.email}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, email: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emp-title">Job Title</Label>
                <Input
                  id="emp-title"
                  required
                  value={empForm.jobTitle}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, jobTitle: e.target.value })
                  }
                  placeholder="Head Coach / Senior Engineer"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="emp-branch">Branch</Label>
                <Select
                  value={empForm.branchId}
                  onValueChange={(v) => setEmpForm({ ...empForm, branchId: v })}
                >
                  <SelectTrigger id="emp-branch">
                    <SelectValue placeholder="Select branch" />
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emp-dept">Department (Optional)</Label>
                <Select
                  value={empForm.departmentId || "none"}
                  onValueChange={(v) =>
                    setEmpForm({
                      ...empForm,
                      departmentId: v === "none" ? "" : v,
                    })
                  }
                >
                  <SelectTrigger id="emp-dept">
                    <SelectValue placeholder="No department" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">General / Unassigned</SelectItem>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="emp-type">Employment Type</Label>
                <Select
                  value={empForm.employmentType}
                  onValueChange={(v) =>
                    setEmpForm({
                      ...empForm,
                      employmentType: v as EmploymentType,
                    })
                  }
                >
                  <SelectTrigger id="emp-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full_time">Full Time</SelectItem>
                    <SelectItem value="part_time">Part Time</SelectItem>
                    <SelectItem value="contract">Contract</SelectItem>
                    <SelectItem value="intern">Intern</SelectItem>
                    <SelectItem value="freelance">Freelance</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emp-status">Status</Label>
                <Select
                  value={empForm.status}
                  onValueChange={(v) =>
                    setEmpForm({ ...empForm, status: v as EmployeeStatus })
                  }
                >
                  <SelectTrigger id="emp-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="onboarding">Onboarding</SelectItem>
                    <SelectItem value="on_leave">On Leave</SelectItem>
                    <SelectItem value="terminated">Terminated</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emp-hire">Hire Date</Label>
                <Input
                  id="emp-hire"
                  type="date"
                  required
                  value={empForm.hireDate}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, hireDate: e.target.value })
                  }
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEmpDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Saving...
                  </>
                ) : editingEmployee ? (
                  "Save Employee"
                ) : (
                  "Create Employee"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Department Dialog */}
      <Dialog open={deptDialogOpen} onOpenChange={setDeptDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Department</DialogTitle>
            <DialogDescription>
              Organize staff across universal or branch-specific teams.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveDepartment} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="dept-name">Department Name</Label>
                <Input
                  id="dept-name"
                  required
                  value={deptForm.name}
                  onChange={(e) =>
                    setDeptForm({ ...deptForm, name: e.target.value })
                  }
                  placeholder="Personal Training"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dept-code">Code</Label>
                <Input
                  id="dept-code"
                  required
                  value={deptForm.code}
                  onChange={(e) =>
                    setDeptForm({
                      ...deptForm,
                      code: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="TRAIN"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dept-desc">Description</Label>
              <Input
                id="dept-desc"
                value={deptForm.description}
                onChange={(e) =>
                  setDeptForm({ ...deptForm, description: e.target.value })
                }
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeptDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                Create Department
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Employee Documents Vault Dialog */}
      <Dialog
        open={Boolean(docsEmployee)}
        onOpenChange={(open) => !open && setDocsEmployee(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Document Vault · {docsEmployee?.first_name}{" "}
              {docsEmployee?.last_name}
            </DialogTitle>
            <DialogDescription>
              Files are encrypted at rest in Supabase Storage and isolated by{" "}
              <code className="font-mono text-xs">organization_id</code>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {employeeDocs.length === 0 ? (
              <p className="text-sm text-slate-500 py-2">
                No documents uploaded for this employee yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {employeeDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {doc.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {doc.category} · {(doc.file_size_bytes / 1024).toFixed(1)}{" "}
                        KB
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDownloadDoc(doc.id)}
                    >
                      <Download className="size-3.5" />
                      Open
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {canManage ? (
              <form
                onSubmit={handleUploadDoc}
                className="space-y-3 border-t border-slate-200 pt-4"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="doc-title">Document Title</Label>
                    <Input
                      id="doc-title"
                      required
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder="Employment Contract"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="doc-cat">Category</Label>
                    <Select
                      value={docCategory}
                      onValueChange={(v) =>
                        setDocCategory(v as DocumentCategory)
                      }
                    >
                      <SelectTrigger id="doc-cat">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="contract">Contract</SelectItem>
                        <SelectItem value="id_proof">ID Proof</SelectItem>
                        <SelectItem value="certification">
                          Certification
                        </SelectItem>
                        <SelectItem value="tax_form">Tax Form</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="doc-file">File (PDF, PNG, JPEG · max 15 MB)</Label>
                  <Input
                    id="doc-file"
                    type="file"
                    accept="application/pdf,image/png,image/jpeg"
                    required
                    onChange={(e) =>
                      setDocFile(e.target.files?.[0] ?? null)
                    }
                  />
                </div>
                <Button type="submit" size="sm" disabled={pending || !docFile}>
                  {pending ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="size-3.5" />
                      Upload to Secure Storage
                    </>
                  )}
                </Button>
              </form>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
