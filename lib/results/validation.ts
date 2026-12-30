import { z } from "zod";

export const resultSelectionSchema = z.object({
  examId: z.uuid("Select a valid examination."),
  classId: z.uuid("Select a valid class."),
  sectionId: z.uuid("Select a valid section."),
});

export type ResultSelectionInput = z.infer<typeof resultSelectionSchema>;
