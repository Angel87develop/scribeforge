/// Image attachments of a document.
///
/// Mirrors `src-tauri/src/commands/images.rs`.

import { invoke } from "@tauri-apps/api/core";

export interface ImageAttachmentDto {
    id: string;
    document_id: string;
    filename: string;
    mime_type: string;
    display_width: number;
    display_height: number;
    data_url: string;
}

export const imageApi = {
    addImageAttachment: (
        documentId: string,
        dataUrl: string,
        filename?: string,
    ): Promise<ImageAttachmentDto> =>
        invoke("add_image_attachment", { documentId, dataUrl, filename }),
    listImageAttachments: (documentId: string): Promise<ImageAttachmentDto[]> =>
        invoke("list_image_attachments", { documentId }),
    resizeImageAttachment: (
        documentId: string,
        attachmentId: string,
        width: number,
        height: number,
    ): Promise<ImageAttachmentDto> =>
        invoke("resize_image_attachment", { documentId, attachmentId, width, height }),
    removeImageAttachment: (documentId: string, attachmentId: string): Promise<void> =>
        invoke("remove_image_attachment", { documentId, attachmentId }),
    exportImageAttachment: (attachmentId: string): Promise<string | null> =>
        invoke("export_image_attachment", { attachmentId }),
};
