import type { ParentRelationship } from "@/lib/db/schema/people";

export const PARENT_RELATIONSHIP_LABELS: Record<ParentRelationship, string> = {
  father: "Father",
  mother: "Mother",
  guardian: "Guardian",
  other: "Other",
};

export const PARENT_RELATIONSHIP_OPTIONS = (
  Object.keys(PARENT_RELATIONSHIP_LABELS) as ParentRelationship[]
).map((value) => ({
  value,
  label: PARENT_RELATIONSHIP_LABELS[value],
}));

export function formatParentRelationship(
  relationship: ParentRelationship | string,
): string {
  return (
    PARENT_RELATIONSHIP_LABELS[relationship as ParentRelationship] ??
    relationship
  );
}
