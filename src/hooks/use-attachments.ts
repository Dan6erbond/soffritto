import { useRef, useState } from "react";
import { toast } from "sonner";
import {
	type AttachmentType,
	attachmentTypeSchema,
	MAX_ATTACHMENTS,
	MAX_FILE_BYTES,
	MAX_ORIGINAL_PHOTO_BYTES,
	PDF,
	type UploadedFile,
} from "#/lib/schemas/file";
import { m } from "#/paraglide/messages";
import { useFileUpload } from "./use-file-upload";

export type Attachment = {
	key: string;
	name: string;
	type: AttachmentType;
	percent: number;
	/** Missing until it's uploaded. */
	storageId?: UploadedFile["storageId"];
};

/** The files of a message that isn't sent yet. They upload as soon as they're picked. */
export function useAttachments() {
	const upload = useFileUpload();
	const [attachments, setAttachments] = useState<Attachment[]>([]);
	const count = useRef(0);

	const change = (key: string, changes: Partial<Attachment>) =>
		setAttachments((all) =>
			all.map((one) => (one.key === key ? { ...one, ...changes } : one)),
		);
	const remove = (key: string) =>
		setAttachments((all) => all.filter((one) => one.key !== key));

	async function addOne(file: File) {
		const { data: type } = attachmentTypeSchema.safeParse(file.type);
		if (!type) return toast.error(m.chat_file_wrong_type());
		if (
			file.size > (type === PDF ? MAX_FILE_BYTES : MAX_ORIGINAL_PHOTO_BYTES)
		) {
			return toast.error(m.chat_file_too_large({ name: file.name }));
		}
		count.current += 1;
		const key = String(count.current);
		const name = file.name.slice(0, 200) || type;
		setAttachments((all) => [...all, { key, name, type, percent: 0 }]);
		try {
			const storageId = await upload(file, (percent) =>
				change(key, { percent }),
			);
			change(key, { storageId });
		} catch (error) {
			console.error(error);
			toast.error(m.chat_file_failed({ name }));
			remove(key);
		}
	}

	return {
		attachments,
		remove,
		clear: () => setAttachments([]),
		add: (files: Iterable<File>) => {
			const free = MAX_ATTACHMENTS - attachments.length;
			const picked = [...files];
			if (picked.length > free) {
				toast.error(m.chat_file_too_many({ count: MAX_ATTACHMENTS }));
			}
			for (const file of picked.slice(0, free)) addOne(file);
		},
		isUploading: attachments.some(({ storageId }) => !storageId),
		uploaded: attachments.flatMap(({ storageId, name }) =>
			storageId ? { storageId, name } : [],
		),
	};
}
