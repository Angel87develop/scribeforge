/// Tauri IPC bindings for ScribeForge.
///
/// One module per backend domain (see `src-tauri/src/commands/`). Each module
/// holds its DTO types and command wrappers. Every command returns a Promise that
/// rejects with the serialised `AppError` string on failure.
///
/// `api` keeps the flat object the interface has always used (`api.getDocument(…)`).

export * from "./projects";
export * from "./current-project";
export * from "./documents";
export * from "./images";
export * from "./search";
export * from "./compile";
export * from "./preferences";
export * from "./writing";
export * from "./snapshots";
export * from "./spelling";
export * from "./organization";
export * from "./sync";
export * from "./backups";

import { projectApi } from "./projects";
import { currentProjectApi } from "./current-project";
import { documentApi } from "./documents";
import { imageApi } from "./images";
import { searchApi } from "./search";
import { compileApi } from "./compile";
import { preferencesApi } from "./preferences";
import { writingApi } from "./writing";
import { snapshotApi } from "./snapshots";
import { spellingApi } from "./spelling";
import { organizationApi } from "./organization";
import { syncApi } from "./sync";
import { backupApi } from "./backups";

export const api = {
    ...projectApi,
    ...currentProjectApi,
    ...documentApi,
    ...imageApi,
    ...searchApi,
    ...compileApi,
    ...preferencesApi,
    ...writingApi,
    ...snapshotApi,
    ...spellingApi,
    ...organizationApi,
    ...syncApi,
    ...backupApi,
};
