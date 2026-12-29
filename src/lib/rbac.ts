import type { Role } from "@prisma/client";

export type Permission =
  | "students.view"
  | "students.manage"
  | "students.export"
  | "schools.view"
  | "schools.manage"
  | "classes.view"
  | "classes.manage"
  | "quran.content.manage"
  | "quran.recitation.review"
  | "prayer.content.manage"
  | "ai.provider.manage"
  | "ai.agent.manage"
  | "ai.observability.view"
  | "rag.collection.manage"
  | "rag.document.upload"
  | "rag.document.delete"
  | "whiteboard.create"
  | "whiteboard.share"
  | "whiteboard.manage"
  | "library.manage"
  | "missions.manage"
  | "content.publish"
  | "content.review"
  | "analytics.view"
  | "analytics.school"
  | "analytics.district"
  | "analytics.province"
  | "analytics.national"
  | "reports.view"
  | "reports.export"
  | "moderation.review"
  | "moderation.action"
  | "settings.manage"
  | "audit.view"
  | "users.impersonate";

const ALL: Permission[] = [
  "students.view",
  "students.manage",
  "students.export",
  "schools.view",
  "schools.manage",
  "classes.view",
  "classes.manage",
  "quran.content.manage",
  "quran.recitation.review",
  "prayer.content.manage",
  "ai.provider.manage",
  "ai.agent.manage",
  "ai.observability.view",
  "rag.collection.manage",
  "rag.document.upload",
  "rag.document.delete",
  "whiteboard.create",
  "whiteboard.share",
  "whiteboard.manage",
  "library.manage",
  "missions.manage",
  "content.publish",
  "content.review",
  "analytics.view",
  "analytics.school",
  "analytics.district",
  "analytics.province",
  "analytics.national",
  "reports.view",
  "reports.export",
  "moderation.review",
  "moderation.action",
  "settings.manage",
  "audit.view",
  "users.impersonate",
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: ALL,
  NATIONAL_ADMIN: ALL.filter((p) => p !== "users.impersonate"),
  PROVINCE_ADMIN: [
    "students.view",
    "schools.view",
    "classes.view",
    "analytics.view",
    "analytics.province",
    "reports.view",
    "reports.export",
    "content.publish",
    "content.review",
  ],
  DISTRICT_ADMIN: [
    "students.view",
    "schools.view",
    "classes.view",
    "analytics.view",
    "analytics.district",
    "reports.view",
    "reports.export",
  ],
  SCHOOL_ADMIN: [
    "students.view",
    "students.manage",
    "schools.view",
    "classes.view",
    "classes.manage",
    "analytics.view",
    "analytics.school",
    "reports.view",
    "reports.export",
    "content.publish",
  ],
  PRINCIPAL: [
    "students.view",
    "schools.view",
    "classes.view",
    "analytics.view",
    "analytics.school",
    "reports.view",
  ],
  EDUCATIONAL_DEPUTY: [
    "students.view",
    "classes.view",
    "analytics.view",
    "analytics.school",
    "reports.view",
    "content.publish",
  ],
  CULTURAL_DEPUTY: [
    "students.view",
    "classes.view",
    "analytics.view",
    "analytics.school",
    "reports.view",
    "content.publish",
    "missions.manage",
  ],
  TEACHER: [
    "students.view",
    "classes.view",
    "whiteboard.create",
    "whiteboard.share",
    "whiteboard.manage",
    "content.publish",
  ],
  CULTURAL_MENTOR: [
    "students.view",
    "classes.view",
    "content.review",
    "missions.manage",
  ],
  COUNSELOR: ["students.view", "classes.view"],
  STUDENT: ["whiteboard.create", "whiteboard.share", "whiteboard.manage"],
  PARENT: ["students.view"],
  CONTENT_EDITOR: ["content.publish", "content.review", "library.manage"],
  QURAN_EXPERT: [
    "quran.content.manage",
    "quran.recitation.review",
    "content.publish",
    "content.review",
  ],
  AI_ADMIN: [
    "ai.provider.manage",
    "ai.agent.manage",
    "ai.observability.view",
    "settings.manage",
  ],
  RAG_ADMIN: [
    "rag.collection.manage",
    "rag.document.upload",
    "rag.document.delete",
    "ai.observability.view",
  ],
  SUPPORT_ADMIN: ["moderation.review", "moderation.action", "audit.view"],
  REPORT_VIEWER: ["reports.view", "reports.export", "analytics.view"],
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export const ROLE_LABELS_FA: Record<Role, string> = {
  SUPER_ADMIN: "مدیر ارشد",
  NATIONAL_ADMIN: "مدیر ملی",
  PROVINCE_ADMIN: "مدیر استان",
  DISTRICT_ADMIN: "مدیر منطقه",
  SCHOOL_ADMIN: "مدیر مدرسه",
  PRINCIPAL: "رهبر مدرسه",
  EDUCATIONAL_DEPUTY: "معاون آموزشی",
  CULTURAL_DEPUTY: "معاون پرورشی",
  TEACHER: "معلم",
  CULTURAL_MENTOR: "مربی پرورشی",
  COUNSELOR: "مشاور",
  STUDENT: "دانش‌آموز",
  PARENT: "والد",
  CONTENT_EDITOR: "ویراستار محتوا",
  QURAN_EXPERT: "کارشناس قرآن",
  AI_ADMIN: "مدیر هوش مصنوعی",
  RAG_ADMIN: "مدیر پایگاه دانش",
  SUPPORT_ADMIN: "پشتیبان",
  REPORT_VIEWER: "ناظر گزارش‌ها",
};
