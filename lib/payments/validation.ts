import { z } from "zod";

import { PAYMENT_METHODS } from "@/lib/fees/constants";

const paymentAmountSchema = z
  .number("Amount must be a number.")
  .finite("Amount must be a finite number.")
  .positive("Amount must be greater than zero.")
  .max(10000000, "Amount must be at most 10,000,000.");

const optionalPaidAtSchema = z
  .string()
  .trim()
  .max(64, "Payment date is too long.")
  .nullable()
  .refine(
    (value) => value === null || !Number.isNaN(Date.parse(value)),
    "Enter a valid payment date and time.",
  );

const methodSchema = z.enum(PAYMENT_METHODS, {
  error: "Select a valid payment method.",
});

const referenceSchema = z
  .string()
  .trim()
  .max(120, "Reference must be at most 120 characters.")
  .nullable();

const notesSchema = z
  .string()
  .trim()
  .max(500, "Notes must be at most 500 characters.")
  .nullable();

export const recordFeePaymentSchema = z.object({
  studentFeeId: z.uuid("Select a valid student fee."),
  amount: paymentAmountSchema,
  method: methodSchema,
  paidAt: optionalPaidAtSchema,
  reference: referenceSchema,
  notes: notesSchema,
});

export type RecordFeePaymentInput = z.infer<typeof recordFeePaymentSchema>;

export const recordFeeRefundSchema = z.object({
  paymentId: z.uuid("Select a valid payment transaction."),
  amount: paymentAmountSchema,
  method: methodSchema,
  paidAt: optionalPaidAtSchema,
  reference: referenceSchema,
  notes: notesSchema,
});

export type RecordFeeRefundInput = z.infer<typeof recordFeeRefundSchema>;

export const voidFeePaymentSchema = z.object({
  paymentId: z.uuid("Select a valid payment transaction."),
  notes: z
    .string()
    .trim()
    .min(2, "Enter a reason for voiding this payment.")
    .max(500, "Reason must be at most 500 characters."),
});

export type VoidFeePaymentInput = z.infer<typeof voidFeePaymentSchema>;
