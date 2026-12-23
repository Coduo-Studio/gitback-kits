export type {
  FailedAnswer,
  GitbackKitClient,
  KitMatch,
  KitPost,
  PostAnswer,
  PostEmail,
  PostType,
  SaveEmailAnswer,
  StopEmailsAnswer,
  SupportAnswer,
  SupportMessage,
} from "./client";
export { FeedbackDialog, type FeedbackDialogProps } from "./feedback-dialog";
export { createGitbackKitClient } from "./gitback-client";
export { SupportDialog, type SupportDialogProps } from "./support-dialog";
export { localStorageGitbackStorage } from "./storage";
