/// Working on one project from several computers through a synced folder
/// (OneDrive, Google Drive, Dropbox…). ScribeForge never talks to the cloud:
/// these dialogs only explain what the files on disk say.
///
/// This index is the folder's public face. Everything else in the folder is
/// internal to it.
///
/// - `useGuardedOpen`: checks a project before opening it.
/// - `SyncConflictDialog`: combines two versions, document by document.
/// - `ConflictCopiesDialog`: offers the copies a cloud app made.
/// - `BackupsDialog`: this computer's backups of the open project.
/// - `SyncHelpDialog` and `SyncTip`: how to set up a synced folder.

import "../../shared/styles/dialogs.css";
import "../writing/writing.css";
import "./sync.css";

export { deviceLabel, providerFolderLabel } from "./lib/syncFormat";
export { useGuardedOpen } from "./hooks/useGuardedOpen";
export { SyncConflictDialog } from "./components/SyncConflictDialog";
export { ConflictCopiesDialog } from "./components/ConflictCopiesDialog";
export { BackupsDialog } from "./components/BackupsDialog";
export { SyncHelpDialog } from "./components/SyncHelpDialog";
export { SyncTip } from "./components/SyncTip";
