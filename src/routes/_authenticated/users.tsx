import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { deleteAppUser, getStaffDirectory, saveAppUser } from "@/lib/users.functions";
import { callManageUser } from "@/lib/manage-user-client";
import { ACCESS_ROLES, ROLE_LABELS, type AccessRole, type AppUserEntry } from "@/lib/access.shared";
import { PageHeader, Panel, RouteError, ErrorBanner } from "@/components/page-bits";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const staffQuery = queryOptions({ queryKey: ["staff"], queryFn: () => getStaffDirectory() });

export const Route = createFileRoute("/_authenticated/users")({
  loader: ({ context }) => context.queryClient.ensureQueryData(staffQuery),
  head: () => ({
    meta: [
      { title: "Users — Asset Management System" },
      {
        name: "description",
        content: "Manage app users, access roles, assigned regions and active status.",
      },
      { property: "og:title", content: "Users — Asset Management System" },
      {
        property: "og:description",
        content: "Manage app users, access roles, assigned regions and active status.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  pendingComponent: () => <p className="text-sm text-muted-foreground">Loading app users…</p>,
  errorComponent: ({ error }) => <RouteError error={error} />,
  notFoundComponent: () => <p>Not found.</p>,
  component: UsersPage,
});

type FormState = {
  fullName: string;
  email: string;
  password: string;
  role: AccessRole;
  active: boolean;
  regions: string[];
};
const blank: FormState = {
  fullName: "",
  email: "",
  password: "",
  role: "user",
  active: true,
  regions: [],
};

function UsersPage() {
  const { data } = useSuspenseQuery(staffQuery);
  const queryClient = useQueryClient();
  const save = useServerFn(saveAppUser);
  const remove = useServerFn(deleteAppUser);
  const [editing, setEditing] = useState<AppUserEntry | null>(null);
  const [open, setOpen] = useState(false);
  const [googleAccess, setGoogleAccess] = useState(false);
  const [form, setForm] = useState<FormState>(blank);
  const [resetTarget, setResetTarget] = useState<AppUserEntry | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AppUserEntry | null>(null);

  function refreshUsers() {
    void queryClient.invalidateQueries({ queryKey: ["staff"] });
    void queryClient.invalidateQueries({ queryKey: ["my-access"] });
  }

  // Create: the manage-user edge function creates the sign-in account AND the app_users
  // row (with regions) in one step, so no second save call is needed.
  const createAccount = useMutation({
    mutationFn: (input: {
      username: string;
      password: string;
      role: AccessRole;
      regions: string[];
    }) => callManageUser({ action: "create", ...input }),
    onSuccess: () => {
      refreshUsers();
      setOpen(false);
      toast.success("User created. Share the temporary password securely.");
    },
  });

  // Edit: name, email, role, regions and active status.
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: () => {
      refreshUsers();
      setOpen(false);
      toast.success("User access updated");
    },
  });

  const resetMutation = useMutation({
    mutationFn: (input: { userId: string; newTempPassword: string }) =>
      callManageUser({
        action: "reset_password",
        userId: input.userId,
        newTempPassword: input.newTempPassword,
      }),
    onSuccess: () => {
      setResetTarget(null);
      setResetPassword("");
      toast.success("Temporary password set. Share it with the user securely.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: remove,
    onSuccess: () => {
      refreshUsers();
      setDeleteTarget(null);
      toast.success("Account deleted permanently.");
    },
  });

  const formError = editing || googleAccess ? mutation.error : createAccount.error;
  const formPending = editing || googleAccess ? mutation.isPending : createAccount.isPending;

  function openAdd() {
    setEditing(null);
    setGoogleAccess(false);
    setForm(blank);
    mutation.reset();
    createAccount.reset();
    setOpen(true);
  }
  function openEdit(user: AppUserEntry) {
    setEditing(user);
    setGoogleAccess(!user.email.endsWith("@app.local"));
    setForm({
      fullName: user.fullName,
      email: user.email,
      password: "",
      role: user.role,
      active: user.active,
      regions: user.regions,
    });
    mutation.reset();
    createAccount.reset();
    setOpen(true);
  }
  function toggleRegion(region: string, checked: boolean) {
    setForm((current) => ({
      ...current,
      regions: checked
        ? [...current.regions, region]
        : current.regions.filter((item) => item !== region),
    }));
  }
  function submit() {
    const regions = form.role === "super_admin" ? [] : form.regions;
    if (!editing && !googleAccess) {
      if (form.password.length < 6) {
        toast.error("The temporary password must be at least 6 characters.");
        return;
      }
      // Check before creating the account so a failed validation can't leave one behind.
      if (form.role !== "super_admin" && regions.length === 0) {
        toast.error("Assign at least one region.");
        return;
      }
      createAccount.mutate({
        username: form.fullName.trim(),
        password: form.password,
        role: form.role,
        regions,
      });
      return;
    }
    mutation.mutate({
      data: {
        ...(editing ? { id: editing.id } : {}),
        fullName: form.fullName,
        email: form.email,
        role: form.role,
        active: form.active,
        regions,
      },
    });
  }

  return (
    <>
      <PageHeader
        title="Users"
        subtitle={`${data.users.length} people with app access`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => {
                openAdd();
                setGoogleAccess(true);
              }}
            >
              Authorize Google user
            </Button>
            <Button onClick={openAdd}>
              <UserPlus className="size-4" /> Add person
            </Button>
          </div>
        }
      />
      <Panel title="Creating a user" className="mb-4">
        <p className="text-sm text-muted-foreground">
          Pick a username, a role and a temporary password. Their sign-in email becomes{" "}
          <span className="font-medium">username@app.local</span>, and they must set their own
          password at first sign-in. Passwords are never stored in the app database. For Google
          sign-in, choose Authorize Google user and enter their exact Google email, role and
          regions. They use Google, not a temporary password.
        </p>
      </Panel>
      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="p-2">Name / Username</th>
                <th className="p-2">Role</th>
                <th className="p-2">Regions</th>
                <th className="p-2">Sign-in account</th>
                <th className="p-2">Active</th>
                <th className="p-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((user) => (
                <tr key={user.id} className="border-t align-top">
                  <td className="p-2 font-medium">
                    {user.fullName}
                    {user.userId === data.currentUserId ? " (you)" : ""}
                    <p className="mt-1 text-xs font-normal text-muted-foreground">{user.email}</p>
                  </td>
                  <td className="p-2 whitespace-nowrap">{ROLE_LABELS[user.role]}</td>
                  <td className="max-w-72 p-2" title={user.regions.join(", ")}>
                    {user.role === "super_admin"
                      ? "All regions"
                      : user.regions.length
                        ? `${user.regions.slice(0, 2).join(", ")}${user.regions.length > 2 ? ` +${user.regions.length - 2} more` : ""}`
                        : "No regions"}
                  </td>
                  <td className="p-2 text-xs text-muted-foreground">
                    {user.userId ? "Linked" : "Waiting for account"}
                  </td>
                  <td className="p-2">
                    <Badge variant={user.active ? "default" : "secondary"}>
                      {user.active ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                  <td className="p-2">
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => openEdit(user)}>
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!user.userId || !user.email.endsWith("@app.local")}
                        title={
                          user.userId
                            ? undefined
                            : "This person has no sign-in account yet. Create one first."
                        }
                        onClick={() => {
                          setResetTarget(user);
                          setResetPassword("");
                          resetMutation.reset();
                        }}
                      >
                        <KeyRound className="size-3.5" /> Reset Password
                      </Button>
                      {user.userId !== data.currentUserId ? (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => {
                            setDeleteTarget(user);
                            deleteMutation.reset();
                          }}
                        >
                          <Trash2 className="size-3.5" /> Delete Account
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? "Edit user access"
                : googleAccess
                  ? "Authorize Google user"
                  : "Add user access"}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? "Update this person's name, role, regions and active status."
                : googleAccess
                  ? "Authorize an exact Google email. This grants app access, not a new password or Google account."
                  : "The username becomes their sign-in email (username@app.local). They'll set their own password at first sign-in."}
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            {!editing && !googleAccess && (
              <div className="space-y-2">
                <Label htmlFor="access-username">Name (username)</Label>
                <Input
                  id="access-username"
                  required
                  autoCapitalize="none"
                  autoComplete="off"
                  pattern="[A-Za-z0-9._\-]{2,64}"
                  title="2–64 characters: letters, numbers, dots, dashes or underscores"
                  value={form.fullName}
                  onChange={(event) => setForm({ ...form, fullName: event.target.value })}
                />
                {form.fullName.trim() ? (
                  <p className="text-xs text-muted-foreground">
                    Sign-in email: {form.fullName.trim().toLowerCase()}@app.local
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Letters, numbers, dots, dashes and underscores only.
                  </p>
                )}
              </div>
            )}
            {(editing || googleAccess) && (
              <div className="space-y-2">
                <Label htmlFor="access-name">
                  {googleAccess ? "Full name" : "Name (username)"}
                </Label>
                <Input
                  id="access-name"
                  required
                  maxLength={120}
                  value={form.fullName}
                  onChange={(event) => setForm({ ...form, fullName: event.target.value })}
                />
              </div>
            )}
            {googleAccess && (
              <div className="space-y-2">
                <Label htmlFor="access-google-email">Google email</Label>
                <Input
                  id="access-google-email"
                  type="email"
                  required
                  autoCapitalize="none"
                  disabled={editing !== null}
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                />
              </div>
            )}
            {!editing && !googleAccess && (
              <div className="space-y-2">
                <Label htmlFor="access-temp-password">Temporary Password</Label>
                <PasswordInput
                  id="access-temp-password"
                  value={form.password}
                  onValueChange={(password) => setForm({ ...form, password })}
                  autoComplete="new-password"
                />
                <p className="text-xs text-muted-foreground">
                  At least 6 characters. The user must replace it with their own password at first
                  sign-in.
                </p>
              </div>
            )}
            <div className="space-y-2">
              <Label>Role</Label>
              <Select
                value={form.role}
                onValueChange={(role) => setForm({ ...form, role: role as AccessRole })}
              >
                <SelectTrigger aria-label="Role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACCESS_ROLES.map((role) => (
                    <SelectItem key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {form.role === "user"
                  ? "Views assigned regions and raises tickets."
                  : form.role === "region_admin"
                    ? "Also edits assets and approves tickets in assigned regions."
                    : "Sees every region and manages users."}
              </p>
            </div>
            {form.role !== "super_admin" ? (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">
                  Regions{" "}
                  <span className="font-normal text-muted-foreground">
                    ({form.regions.length} selected)
                  </span>
                </legend>
                <div className="grid max-h-56 gap-1 overflow-y-auto rounded-md border p-2 sm:grid-cols-2">
                  {data.availableRegions.map((region) => (
                    <label
                      key={region}
                      className="flex cursor-pointer items-start gap-2 rounded p-1.5 text-xs hover:bg-accent"
                    >
                      <Checkbox
                        checked={form.regions.includes(region)}
                        onCheckedChange={(checked) => toggleRegion(region, checked === true)}
                      />
                      <span>{region}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}
            {editing && (
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <Label htmlFor="access-active">Active</Label>
                  <p className="text-xs text-muted-foreground">
                    Inactive people cannot open app data.
                  </p>
                </div>
                <Switch
                  id="access-active"
                  checked={form.active}
                  onCheckedChange={(active) => setForm({ ...form, active })}
                />
              </div>
            )}
            {formError ? (
              <ErrorBanner
                message={
                  formError instanceof Error ? formError.message : "Couldn't save user access."
                }
              />
            ) : null}
            <Button className="w-full" disabled={formPending}>
              {formPending
                ? "Saving…"
                : editing
                  ? "Save changes"
                  : googleAccess
                    ? "Authorize user"
                    : "Create user"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(next) => {
          if (!next && !deleteMutation.isPending) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete account permanently?</DialogTitle>
            <DialogDescription>
              Delete {deleteTarget?.fullName} ({deleteTarget?.email})? Their sign-in account, app
              access and region assignments will be removed. Existing tickets are kept. This cannot
              be undone.
            </DialogDescription>
          </DialogHeader>
          {deleteMutation.error ? (
            <ErrorBanner
              message={
                deleteMutation.error instanceof Error
                  ? deleteMutation.error.message
                  : "Couldn't delete this account."
              }
            />
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={deleteMutation.isPending}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (deleteTarget) deleteMutation.mutate({ data: { id: deleteTarget.id } });
              }}
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete permanently"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={resetTarget !== null}
        onOpenChange={(next) => {
          if (!next) {
            setResetTarget(null);
            setResetPassword("");
            resetMutation.reset();
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription>
              Set a new temporary password for {resetTarget?.fullName}. They'll be asked to choose
              their own password the next time they sign in.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (resetTarget?.userId) {
                resetMutation.mutate({
                  userId: resetTarget.userId,
                  newTempPassword: resetPassword,
                });
              }
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="reset-password">New temporary password</Label>
              <PasswordInput
                id="reset-password"
                value={resetPassword}
                onValueChange={setResetPassword}
                autoComplete="new-password"
              />
              <p className="text-xs text-muted-foreground">At least 6 characters.</p>
            </div>
            {resetMutation.error ? (
              <ErrorBanner
                message={
                  resetMutation.error instanceof Error
                    ? resetMutation.error.message
                    : "Couldn't reset the password."
                }
              />
            ) : null}
            <Button className="w-full" disabled={resetMutation.isPending}>
              {resetMutation.isPending ? "Saving…" : "Set temporary password"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
