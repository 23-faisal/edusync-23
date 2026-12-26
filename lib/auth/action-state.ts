export type SignInActionState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Partial<Record<"schoolId" | "username" | "password", string>>;
};

export type ChangePasswordActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<
    Record<"currentPassword" | "newPassword" | "confirmPassword", string>
  >;
};
