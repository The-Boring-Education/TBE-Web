import { type FormEvent, useState } from "react";
import { toast } from "sonner";

import { useGrantAccess } from "@/api/purchasesApi";
import { Button } from "@/components/ui/button";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ONE_TIME_PRODUCT_LABELS,
  type OneTimeProductType,
} from "@/types/payments";
import { apiErrorMessage } from "@/utils/format";

export const MAX_NOTE_LENGTH = 500;

interface GrantAccessDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const GrantAccessDialog = ({ open, onOpenChange }: GrantAccessDialogProps) => {
  const grantAccess = useGrantAccess();
  const [email, setEmail] = useState("");
  const [productType, setProductType] =
    useState<OneTimeProductType>("DSA_YATRA");
  const [note, setNote] = useState("");

  const close = () => {
    onOpenChange(false);
    setEmail("");
    setNote("");
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim().includes("@")) {
      toast.error("Enter the learner's email");
      return;
    }
    if (!note.trim()) {
      toast.error("Add a note saying why");
      return;
    }
    try {
      await grantAccess.mutateAsync({
        email: email.trim(),
        productType,
        note: note.trim(),
      });
      toast.success(
        `${ONE_TIME_PRODUCT_LABELS[productType]} access granted to ${email.trim()}`,
      );
      close();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not grant access"));
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(next) : close())}
    >
      <DialogContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Grant access</DialogTitle>
            <DialogDescription>
              Gives an existing learner lifetime access. They must have signed
              up already.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="grant-email">Learner email</Label>
            <Input
              id="grant-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="learner@example.com"
              maxLength={254}
            />
          </div>

          <div className="space-y-2">
            <Label>Product</Label>
            <Select
              value={productType}
              onValueChange={(value) =>
                setProductType(value as OneTimeProductType)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(ONE_TIME_PRODUCT_LABELS).map(
                  ([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="grant-note">Note</Label>
            <Textarea
              id="grant-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Why this learner gets access"
              maxLength={MAX_NOTE_LENGTH}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={grantAccess.isPending}>
              {grantAccess.isPending ? "Granting..." : "Grant access"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default GrantAccessDialog;
