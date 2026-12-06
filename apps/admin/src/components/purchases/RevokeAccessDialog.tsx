import { useState } from "react";
import { toast } from "sonner";

import { useRevokeAccess } from "@/api/purchasesApi";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  type AccessRecordRow,
  ONE_TIME_PRODUCT_LABELS,
} from "@/types/payments";
import { apiErrorMessage } from "@/utils/format";

import { MAX_NOTE_LENGTH } from "./GrantAccessDialog";

interface RevokeAccessDialogProps {
  record: AccessRecordRow | null;
  onClose: () => void;
}

const RevokeAccessDialog = ({ record, onClose }: RevokeAccessDialogProps) => {
  const revokeAccess = useRevokeAccess();
  const [note, setNote] = useState("");

  const close = () => {
    setNote("");
    onClose();
  };

  const onRevoke = async () => {
    if (!record?.learner) return;
    if (!note.trim()) {
      toast.error("Add a note saying why");
      return;
    }
    try {
      await revokeAccess.mutateAsync({
        userId: record.learner.id,
        productType: record.productType,
        note: note.trim(),
      });
      toast.success("Access revoked");
      close();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not revoke access"));
    }
  };

  const product = record ? ONE_TIME_PRODUCT_LABELS[record.productType] : "";

  return (
    <AlertDialog
      open={record !== null}
      onOpenChange={(open) => !open && close()}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Revoke {product} access?</AlertDialogTitle>
          <AlertDialogDescription>
            {record?.learner?.email} loses {product} access straight away, even
            if they paid. Their payments are not changed. You can grant access
            again later.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-2">
          <Label htmlFor="revoke-note">Note</Label>
          <Textarea
            id="revoke-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Why access is being revoked"
            maxLength={MAX_NOTE_LENGTH}
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={revokeAccess.isPending}>
            Cancel
          </AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={onRevoke}
            disabled={revokeAccess.isPending || !note.trim()}
          >
            {revokeAccess.isPending ? "Revoking..." : "Revoke access"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default RevokeAccessDialog;
