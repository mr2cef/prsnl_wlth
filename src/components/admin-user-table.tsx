"use client";

import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Plus } from "lucide-react";
import { AdminCreateUserDialog } from "@/components/admin-create-user-dialog";
import { AdminDeleteUserDialog } from "@/components/admin-delete-user-dialog";
import { AdminResetPasswordDialog } from "@/components/admin-reset-password-dialog";

export type EnrichedUser = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  createdAt: Date;
  depotCount: number;
  lastActive: Date | null;
};

interface AdminUserTableProps {
  users: EnrichedUser[];
  currentUserId: string;
}

export function AdminUserTable({ users, currentUserId }: AdminUserTableProps) {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [resetTarget, setResetTarget] = useState<{ id: string; name: string } | null>(null);

  return (
    <>
      <div className="flex items-center justify-end mb-4">
        <Button onClick={() => setCreateDialogOpen(true)} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Create User
        </Button>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Created</TableHead>
            <TableHead>Depots</TableHead>
            <TableHead>Last Active</TableHead>
            <TableHead className="w-[50px]"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell className="font-medium">
                <span className="flex items-center gap-2">
                  {user.name}
                  {user.id === currentUserId && (
                    <Badge variant="secondary" className="text-xs">
                      You
                    </Badge>
                  )}
                </span>
              </TableCell>
              <TableCell className="text-muted-foreground">{user.email}</TableCell>
              <TableCell>
                <Badge variant={user.role === "admin" ? "default" : "secondary"}>
                  {user.role ?? "user"}
                </Badge>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {new Date(user.createdAt).toLocaleDateString("de-DE")}
              </TableCell>
              <TableCell className="text-muted-foreground">{user.depotCount}</TableCell>
              <TableCell className="text-muted-foreground">
                {user.lastActive
                  ? new Date(user.lastActive).toLocaleDateString("de-DE")
                  : "Never"}
              </TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreHorizontal className="h-4 w-4" />
                      <span className="sr-only">Actions</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => setResetTarget({ id: user.id, name: user.name })}
                    >
                      Reset password
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      disabled={user.id === currentUserId}
                      className="text-destructive focus:text-destructive"
                      onClick={() =>
                        user.id !== currentUserId &&
                        setDeleteTarget({ id: user.id, name: user.name })
                      }
                    >
                      Delete user
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <AdminCreateUserDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
      <AdminDeleteUserDialog
        user={deleteTarget}
        onClose={() => setDeleteTarget(null)}
      />
      <AdminResetPasswordDialog
        user={resetTarget}
        onClose={() => setResetTarget(null)}
      />
    </>
  );
}
