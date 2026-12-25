"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  INITIAL_ACADEMIC_FORM_STATE,
  type AcademicFormState,
} from "@/lib/academic/action-state";

type AcademicFormDialogProps = {
  trigger: ReactNode;
  title: string;
  description?: string;
  submitLabel?: string;
  action: (
    state: AcademicFormState,
    formData: FormData,
  ) => Promise<AcademicFormState>;
  children: (state: AcademicFormState, pending: boolean) => ReactNode;
};

type DialogFormContentProps = Omit<AcademicFormDialogProps, "trigger"> & {
  onDone: () => void;
};

function DialogFormContent({
  title,
  description,
  submitLabel = "Save",
  action,
  children,
  onDone,
}: DialogFormContentProps) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_ACADEMIC_FORM_STATE,
  );

  useEffect(() => {
    if (state.status !== "success") {
      return;
    }

    if (state.message) {
      toast.success(state.message);
    }

    onDone();
    router.refresh();
  }, [onDone, router, state]);

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description ? (
          <DialogDescription>{description}</DialogDescription>
        ) : null}
      </DialogHeader>

      <form action={formAction} className="space-y-4" noValidate>
        {children(state, pending)}

        {state.status === "error" && state.message ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {state.message}
          </p>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={onDone}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                Saving...
              </>
            ) : (
              submitLabel
            )}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

export function AcademicFormDialog(props: AcademicFormDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{props.trigger}</DialogTrigger>
      {open ? (
        <DialogFormContent
          {...props}
          onDone={() => setOpen(false)}
        />
      ) : null}
    </Dialog>
  );
}
