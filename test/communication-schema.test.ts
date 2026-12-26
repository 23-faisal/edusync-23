import { getTableColumns } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  announcementAudienceEnum,
  announcements,
  auditLogs,
  notificationTypeEnum,
  notifications,
} from "@/lib/db/schema";

describe("communication and audit schema", () => {
  it("defines audience and notification enums", () => {
    expect(announcementAudienceEnum.enumValues).toEqual([
      "all",
      "admin",
      "teacher",
      "student",
      "parent",
    ]);
    expect(notificationTypeEnum.enumValues).toEqual([
      "info",
      "success",
      "warning",
      "error",
    ]);
  });

  it("defines announcements, notifications, and audit logs", () => {
    expect(Object.keys(getTableColumns(announcements))).toEqual(
      expect.arrayContaining([
        "schoolId",
        "title",
        "content",
        "audience",
        "isPublished",
        "publishedAt",
        "expiresAt",
        "authorId",
      ]),
    );
    expect(Object.keys(getTableColumns(notifications))).toEqual(
      expect.arrayContaining([
        "schoolId",
        "userId",
        "title",
        "message",
        "type",
        "readAt",
      ]),
    );
    expect(Object.keys(getTableColumns(auditLogs))).toEqual(
      expect.arrayContaining([
        "schoolId",
        "actorId",
        "action",
        "entityType",
        "entityId",
        "metadata",
        "createdAt",
      ]),
    );
  });

  it("adds indexes for published announcements, unread notifications, and audit queries", () => {
    expect(
      getTableConfig(announcements).indexes.map(
        (index) => index.config.name,
      ),
    ).toContain("announcements_published_idx");
    expect(
      getTableConfig(notifications).indexes.map(
        (index) => index.config.name,
      ),
    ).toContain("notifications_user_read_idx");
    expect(
      getTableConfig(auditLogs).indexes.map((index) => index.config.name),
    ).toEqual(
      expect.arrayContaining([
        "audit_logs_actor_id_idx",
        "audit_logs_entity_idx",
        "audit_logs_created_at_idx",
      ]),
    );
  });
});
